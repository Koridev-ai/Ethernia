import { TILE_DEFS, HUMAN, TIME } from '../config.js';
import { placeHouse, storageCap } from './society.js';
import { findPath, lineClear } from './pathfinding.js';

function speedOf(h) {
  if (!h.adult) return HUMAN.speed * 0.75;
  if (h.age > 60) return HUMAN.speed * 0.7;
  return HUMAN.speed;
}

function tryMove(world, h, nx, ny) {
  if (!world.isWalkable(Math.floor(nx), Math.floor(ny))) return false;
  if (nx > h.x + 0.001) h.dir = 1;
  else if (nx < h.x - 0.001) h.dir = -1;
  h.x = nx;
  h.y = ny;
  return true;
}

function moveDirect(world, h, tx, ty, speed, dt) {
  const dx = tx - h.x;
  const dy = ty - h.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) return true;
  const step = Math.min(speed * dt, dist);
  const sx = (dx / dist) * step;
  const sy = (dy / dist) * step;
  return tryMove(world, h, h.x + sx, h.y + sy) || tryMove(world, h, h.x + sx, h.y) || tryMove(world, h, h.x, h.y + sy);
}

function walkTo(world, h, tx, ty, speed, dt) {
  const dist = Math.hypot(tx - h.x, ty - h.y);
  if (dist < 0.4) {
    h.path = null;
    return true;
  }

  const gx = Math.min(world.size - 1, Math.max(0, Math.floor(tx)));
  const gy = Math.min(world.size - 1, Math.max(0, Math.floor(ty)));
  const goal = world.idx(gx, gy);

  if (h.path && h.pathGoal !== goal && h.repath <= 0) h.path = null;

  if (!h.path && dist > 1.5 && h.repath <= 0 && !lineClear(world, h.x, h.y, tx, ty)) {
    h.repath = 0.6;
    const route = findPath(world, Math.floor(h.x), Math.floor(h.y), gx, gy);
    if (route) {
      h.path = route;
      h.pathI = 0;
      h.pathGoal = goal;
    }
  }

  if (h.path) {
    while (h.pathI < h.path.length) {
      const n = h.path[h.pathI];
      if (Math.hypot((n % world.size) + 0.5 - h.x, Math.floor(n / world.size) + 0.5 - h.y) < 0.3) h.pathI++;
      else break;
    }
    if (h.pathI < h.path.length) {
      const n = h.path[h.pathI];
      if (moveDirect(world, h, (n % world.size) + 0.5, Math.floor(n / world.size) + 0.5, speed, dt)) {
        h.stuck = 0;
      } else {
        h.path = null;
        h.stuck++;
      }
      return false;
    }
    h.path = null;
  }

  if (moveDirect(world, h, tx, ty, speed, dt)) {
    h.stuck = 0;
  } else {
    h.stuck++;
    const a = Math.random() * Math.PI * 2;
    const step = speed * dt;
    tryMove(world, h, h.x + Math.cos(a) * step, h.y + Math.sin(a) * step);
  }
  return false;
}

function findTile(world, h, radius, test, jitter = 0) {
  const cx = Math.floor(h.x);
  const cy = Math.floor(h.y);
  let best = -1;
  let bd = Infinity;
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (!world.inBounds(x, y)) continue;
      const i = world.idx(x, y);
      if (!test(i)) continue;
      const d = ((x + 0.5 - h.x) ** 2 + (y + 0.5 - h.y) ** 2) * (1 + Math.random() * jitter);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
  }
  return best;
}

function setTarget(world, h, task, i) {
  h.task = task;
  h.tx = (i % world.size) + 0.5;
  h.ty = Math.floor(i / world.size) + 0.5;
}

function fireNearby(world, h) {
  if (world.fires.size === 0) return null;
  const cx = Math.floor(h.x);
  const cy = Math.floor(h.y);
  for (let y = cy - 2; y <= cy + 2; y++) {
    for (let x = cx - 2; x <= cx + 2; x++) {
      if (world.inBounds(x, y) && world.fires.has(world.idx(x, y))) return { x: x + 0.5, y: y + 0.5 };
    }
  }
  return null;
}

function flee(world, h, from) {
  for (let k = 0; k < 8; k++) {
    const base = Math.atan2(h.y - from.y, h.x - from.x);
    const a = base + (Math.random() - 0.5) * 1.6;
    const tx = h.x + Math.cos(a) * 6;
    const ty = h.y + Math.sin(a) * 6;
    if (world.isWalkable(Math.floor(tx), Math.floor(ty)) && !world.fires.has(world.idx(Math.floor(tx), Math.floor(ty)))) {
      h.task = 'flee';
      h.tx = tx;
      h.ty = ty;
      return;
    }
  }
  h.task = 'idle';
}

function seekFood(world, h, radius) {
  const i = findTile(world, h, radius, (t) => world.food[t] >= 0.3 && TILE_DEFS[world.tiles[t]].walk, 0.5);
  if (i < 0) return false;
  setTarget(world, h, 'food', i);
  return true;
}

function nearestEnemy(world, h, kingdom, x, y, radius) {
  let best = null;
  let bd = Infinity;
  for (const m of world.queryHumans(x, y, radius)) {
    if (m === h || world.kingdomOf(m) !== kingdom.war) continue;
    const d = (m.x - h.x) ** 2 + (m.y - h.y) ** 2;
    if (d < bd) {
      bd = d;
      best = m;
    }
  }
  return best;
}

function seekGranary(world, h, village) {
  if (!village || village.granary < 0 || village.food < 1) return false;
  const gx = (village.granary % world.size) + 0.5;
  const gy = Math.floor(village.granary / world.size) + 0.5;
  if (Math.hypot(gx - h.x, gy - h.y) > 40) return false;
  setTarget(world, h, 'eat', village.granary);
  return true;
}

function farmsNeeded(village) {
  return Math.ceil(village.pop / 12);
}

function wantedBuilding(village) {
  const needHouse = !village || village.pop >= village.houses * HUMAN.perHouse;
  if (!village) return needHouse ? 'house' : null;
  if (village.granary < 0 && village.houses >= 3) return 'granary';
  const needFarm = village.granary >= 0 && village.farms < farmsNeeded(village);
  if (needFarm && (!needHouse || Math.random() < 0.5)) return 'farm';
  return needHouse ? 'house' : null;
}

function nearestFarm(world, h, villageId) {
  let best = -1;
  let bd = Infinity;
  for (const [i, b] of world.buildings) {
    if (b.type !== 'farm' || b.villageId !== villageId || b.ready > world.time) continue;
    const d = ((i % world.size) + 0.5 - h.x) ** 2 + (Math.floor(i / world.size) + 0.5 - h.y) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

function seekEnemy(world, h, kingdom, village) {
  let best = nearestEnemy(world, h, kingdom, h.x, h.y, 9);
  if (!best && village && village.center) best = nearestEnemy(world, h, kingdom, village.center.x, village.center.y, 16);
  if (best) {
    h.task = 'fight';
    h.targetId = best.id;
    h.raidVillage = 0;
    return true;
  }
  if (kingdom.aggressor) {
    const enemy = world.nearestVillage(h.x, h.y, 9999, (v) => v.kingdomId === kingdom.war);
    if (enemy) {
      h.task = 'fight';
      h.targetId = 0;
      h.raidVillage = enemy.id;
      return true;
    }
  }
  return false;
}

function pickBuildSpot(world, h, village) {
  const c = village && village.center ? village.center : { x: h.x, y: h.y };
  const reach = village ? 4 + Math.sqrt(village.houses) * 2 : 6;
  for (let k = 0; k < 20; k++) {
    const a = Math.random() * Math.PI * 2;
    const r = 2 + Math.random() * reach;
    const x = Math.floor(c.x + Math.cos(a) * r);
    const y = Math.floor(c.y + Math.sin(a) * r);
    if (world.canBuild(x, y, true)) return world.idx(x, y);
  }
  return -1;
}

function partnerOf(world, h) {
  if (!h.partnerId) return null;
  const p = world.humanById(h.partnerId);
  if (!p || p.dead || p.partnerId !== h.id) {
    h.partnerId = 0;
    return null;
  }
  return p;
}

function related(a, b) {
  return a.id === b.momId || a.id === b.dadId || b.id === a.momId || b.id === a.dadId || (a.momId && a.momId === b.momId) || (a.dadId && a.dadId === b.dadId);
}

function seekPartner(world, h) {
  if (h.partnerId || !h.adult || h.age > 50) return;
  for (const m of world.queryHumans(h.x, h.y, 8)) {
    if (m === h || m.female === h.female || !m.adult || m.age > 50 || Math.abs(m.age - h.age) > 15) continue;
    if (m.villageId !== h.villageId || partnerOf(world, m) || related(h, m)) continue;
    h.partnerId = m.id;
    m.partnerId = h.id;
    return;
  }
}

function breed(world, h, village) {
  if (!h.adult || !h.female || h.age > 42 || h.cooldown > 0 || h.hunger > 55) return;
  const mate = partnerOf(world, h);
  if (!mate || mate.cooldown > 0 || mate.hunger >= 65 || mate.age >= 65 || Math.hypot(mate.x - h.x, mate.y - h.y) > 8) return;
  const room = village ? village.pop < village.houses * HUMAN.perHouse + 2 : world.nomads < 24;
  if (world.humans.length >= world.size * world.size * HUMAN.densityMax) return;
  if (!room || Math.random() > 0.6) return;
  world.spawnHuman(h.x, h.y, { age: 0, villageId: h.villageId, momId: h.id, dadId: mate.id });
  h.cooldown = HUMAN.femaleCooldown;
  mate.cooldown = HUMAN.maleCooldown;
  world.stats.births++;
  if (village) village.pop++;
  else world.nomads++;
}

function wander(world, h, village) {
  let cx = h.x;
  let cy = h.y;
  let r = 6;
  const guardian = h.adult ? null : [world.humanById(h.momId), world.humanById(h.dadId)].find((p) => p && !p.dead);
  const partner = partnerOf(world, h);
  if (h.hunger > 80) r = 30;
  else if (h.hunger > 45) r = 18;
  else if (guardian) {
    cx = guardian.x;
    cy = guardian.y;
    r = 3;
  } else if (partner && Math.hypot(partner.x - h.x, partner.y - h.y) > 4) {
    cx = partner.x;
    cy = partner.y;
    r = 2.5;
  } else if (village && village.center) {
    const d = Math.hypot(village.center.x - h.x, village.center.y - h.y);
    if (d > 10) {
      cx = village.center.x;
      cy = village.center.y;
      r = 5;
    }
  }
  for (let k = 0; k < 6; k++) {
    const a = Math.random() * Math.PI * 2;
    const rr = Math.random() * r;
    const tx = cx + Math.cos(a) * rr;
    const ty = cy + Math.sin(a) * rr;
    if (world.isWalkable(Math.floor(tx), Math.floor(ty))) {
      h.task = 'wander';
      h.tx = tx;
      h.ty = ty;
      return;
    }
  }
  h.task = 'idle';
}

function decide(world, h, onFire) {
  let village = world.villages.get(h.villageId) || null;
  if (h.villageId && !village) h.villageId = 0;

  const flame = onFire ? { x: h.x, y: h.y } : fireNearby(world, h);
  if (flame) {
    flee(world, h, flame);
    return;
  }

  if (!village && h.adult) {
    const v = world.nearestVillage(h.x, h.y, 22, (c) => c.pop < c.houses * HUMAN.perHouse);
    if (v) {
      h.villageId = v.id;
      v.pop++;
      village = v;
    }
  }

  const kingdom = village ? world.kingdoms.get(village.kingdomId) : null;
  const atWar = !!(kingdom && kingdom.war);
  const soldier = h.adult && !h.female && h.age < 55 && h.hp > 35;

  if (h.task === 'fight' && !(atWar && soldier)) {
    h.task = 'idle';
    h.targetId = 0;
    h.raidVillage = 0;
  }

  const committed = h.task === 'food' || h.task === 'eat' || h.task === 'wood' || h.task === 'build' || h.task === 'farm' || h.task === 'fight' || h.task === 'flee';
  const eating = h.task === 'food' || h.task === 'eat' || h.task === 'flee';
  if (committed && !(h.hunger > 80 && !eating)) return;

  if (atWar && !soldier) {
    const threat = nearestEnemy(world, h, kingdom, h.x, h.y, 5);
    if (threat) {
      flee(world, h, threat);
      return;
    }
  }

  const vulnerable = !h.adult || h.age > 60;
  if ((h.hunger > 80 || (h.hunger > 45 && vulnerable)) && seekGranary(world, h, village)) return;
  if (h.hunger > 80) {
    if (seekFood(world, h, 14)) return;
    if (seekFood(world, h, 32)) return;
    h.think = 2;
  }
  if (atWar && soldier && seekEnemy(world, h, kingdom, village)) return;
  if (h.hunger > 45 && seekFood(world, h, 14)) return;
  if (h.hunger > 45 && seekGranary(world, h, village)) return;

  seekPartner(world, h);
  breed(world, h, village);

  if (h.adult && !(atWar && soldier) && Math.random() < 0.4) {
    const kind = wantedBuilding(village);
    if (kind) {
      if (h.wood >= HUMAN.buildWood[kind]) {
        const spot = pickBuildSpot(world, h, village);
        if (spot >= 0) {
          h.buildKind = kind;
          setTarget(world, h, 'build', spot);
          return;
        }
      } else {
        const tree = findTile(world, h, 16, (t) => TILE_DEFS[world.tiles[t]].wood);
        if (tree >= 0) {
          setTarget(world, h, 'wood', tree);
          return;
        }
      }
    }
  }

  if (h.adult && village && village.granary >= 0 && village.farms > 0 && village.food < storageCap(village) && !(atWar && soldier) && Math.random() < 0.3) {
    const farm = nearestFarm(world, h, village.id);
    if (farm >= 0) {
      setTarget(world, h, 'farm', farm);
      return;
    }
  }

  wander(world, h, village);
}

function hasForestNeighbor(world, x, y) {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (world.inBounds(x + dx, y + dy) && world.tiles[world.idx(x + dx, y + dy)] === 4) return true;
  }
  return false;
}

function finish(world, h) {
  const x = Math.floor(h.x);
  const y = Math.floor(h.y);
  const i = world.idx(x, y);

  if (h.task === 'food') {
    const take = Math.min(world.food[i], 0.6);
    world.food[i] -= take;
    h.hunger = Math.max(0, h.hunger - take * 80);
  } else if (h.task === 'wood') {
    if (TILE_DEFS[world.tiles[i]].wood) {
      h.wood += 2;
      if (Math.random() < 0.15 && hasForestNeighbor(world, x, y)) world.setTile(x, y, 3);
    }
  } else if (h.task === 'build') {
    const home = world.villages.get(h.villageId);
    const kind = h.buildKind;
    let needed;
    if (kind === 'granary') needed = !!home && home.granary < 0;
    else if (kind === 'farm') needed = !!home && home.granary >= 0 && home.farms < farmsNeeded(home);
    else needed = !home || home.pop >= home.houses * HUMAN.perHouse;
    const cost = HUMAN.buildWood[kind];
    if (needed && h.wood >= cost && world.canBuild(x, y)) {
      placeHouse(world, h, x, y, kind);
      h.wood -= cost;
    }
  } else if (h.task === 'farm') {
    const home = world.villages.get(h.villageId);
    const farm = world.buildings.get(i);
    if (home && home.granary >= 0 && farm && farm.type === 'farm' && !(farm.ready > world.time)) {
      home.food = Math.min(storageCap(home), home.food + HUMAN.farmYield);
      farm.ready = world.time + HUMAN.farmCooldown;
    }
  } else if (h.task === 'eat') {
    const home = world.villages.get(h.villageId);
    if (home && home.granary >= 0 && home.food >= 1) {
      home.food -= 1;
      h.hunger = Math.max(0, h.hunger - HUMAN.ration);
    }
  }

  h.task = 'idle';
  h.think = 0;
}

function arrive(h) {
  if (h.task === 'food') h.busy = 1;
  else if (h.task === 'wood') h.busy = 1.6;
  else if (h.task === 'build') h.busy = 3;
  else if (h.task === 'farm') h.busy = 2.5;
  else if (h.task === 'eat') h.busy = 1;
  else {
    h.busy = 0.5 + Math.random() * 1.5;
    h.task = 'idle';
  }
}

function fight(world, h, dt) {
  let target = h.targetId ? world.humanById(h.targetId) : null;
  if (target && target.dead) target = null;

  if (target) {
    const d = Math.hypot(target.x - h.x, target.y - h.y);
    if (d > 1.1) {
      walkTo(world, h, target.x, target.y, speedOf(h) * 1.1, dt);
    } else if (h.attackCd <= 0) {
      h.attackCd = 0.7;
      target.hp -= HUMAN.damage * (0.7 + Math.random() * 0.6);
      if (target.hp <= 0) {
        h.kills++;
        world.kill(target);
        h.targetId = 0;
      }
    }
    return;
  }

  h.targetId = 0;
  const village = world.villages.get(h.raidVillage);
  if (!village) {
    h.task = 'idle';
    h.think = 0;
    return;
  }

  const valid = h.tb >= 0 && world.buildings.has(h.tb) && world.buildings.get(h.tb).villageId === village.id;
  if (!valid) h.tb = world.nearestBuilding(h.x, h.y, village.id);
  if (h.tb < 0) {
    h.task = 'idle';
    h.think = 0;
    return;
  }

  const bx = (h.tb % world.size) + 0.5;
  const by = Math.floor(h.tb / world.size) + 0.5;
  if (Math.hypot(bx - h.x, by - h.y) > 1.4) {
    walkTo(world, h, bx, by, speedOf(h), dt);
  } else {
    const b = world.buildings.get(h.tb);
    b.hp -= 18 * dt;
    if (b.hp <= 0) world.destroyBuilding(h.tb);
  }
}

function act(world, h, dt) {
  if (h.busy > 0) {
    h.busy -= dt;
    if (h.busy <= 0) finish(world, h);
    return;
  }
  if (h.task === 'fight') {
    fight(world, h, dt);
    return;
  }
  if (h.task === 'idle') return;
  if (walkTo(world, h, h.tx, h.ty, speedOf(h), dt)) {
    arrive(h);
  } else if (h.stuck > 10) {
    h.task = 'idle';
    h.stuck = 0;
    h.think = 0;
  }
}

export function updateHuman(world, h, dt) {
  h.age += dt / TIME.yearSeconds;
  h.hunger = Math.min(120, h.hunger + HUMAN.hungerRate * dt);
  h.cooldown = Math.max(0, h.cooldown - dt);
  h.attackCd = Math.max(0, h.attackCd - dt);
  h.repath = Math.max(0, h.repath - dt);
  h.think -= dt;

  const i = world.idx(Math.floor(h.x), Math.floor(h.y));
  const def = TILE_DEFS[world.tiles[i]];
  const onFire = world.fires.has(i);
  const drowning = def.water;

  if (drowning) h.hp -= 35 * dt;
  else if (!def.walk) h.hp -= 20 * dt;
  if (onFire) {
    h.hp -= 25 * dt;
    h.busy = 0;
  }
  if (h.hunger >= 100) h.hp -= 6 * dt;
  else if (h.hp < 100 && h.hunger < 60 && !drowning && !onFire) h.hp = Math.min(100, h.hp + 3 * dt);

  if (h.hp <= 0 || h.age >= h.maxAge) {
    world.kill(h);
    return;
  }

  if (h.busy <= 0 && (h.think <= 0 || onFire)) {
    h.think = 0.5 + Math.random() * 0.5;
    decide(world, h, onFire);
  }

  act(world, h, dt);
}
