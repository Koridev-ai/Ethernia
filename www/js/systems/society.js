import { randomVillageName, randomKingdomName } from '../entities/names.js';

const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

function pickHue(world) {
  const used = [...world.kingdoms.values()].map((k) => k.hue);
  let best = Math.random() * 360;
  let bestDist = -1;
  for (let t = 0; t < 12; t++) {
    const hue = Math.random() * 360;
    let d = 360;
    for (const u of used) d = Math.min(d, Math.min(Math.abs(hue - u), 360 - Math.abs(hue - u)));
    if (d > bestDist) {
      bestDist = d;
      best = hue;
    }
  }
  return best;
}

export function createKingdom(world) {
  const hue = pickHue(world);
  const kingdom = {
    id: world.nextId++,
    name: randomKingdomName(),
    hue,
    color: `hsl(${Math.round(hue)},70%,55%)`,
    war: 0,
    warEnds: 0,
    aggressor: false,
    pop: 0,
    villages: 0
  };
  world.kingdoms.set(kingdom.id, kingdom);
  return kingdom;
}

export function foundVillage(world, x, y) {
  const near = world.nearestVillage(x, y, 24);
  let kingdom = near ? world.kingdoms.get(near.kingdomId) : null;
  if (!kingdom) kingdom = createKingdom(world);
  const village = {
    id: world.nextId++,
    name: randomVillageName(),
    kingdomId: kingdom.id,
    center: { x: x + 0.5, y: y + 0.5 },
    pop: 0,
    adults: 0,
    houses: 0,
    farms: 0,
    granary: -1,
    food: 0,
    empty: 0,
    bare: 0
  };
  world.villages.set(village.id, village);
  world.addLog(`🏘️ Nace ${village.name} en ${kingdom.name}`);
  return village;
}

export function storageCap(village) {
  return 20 + village.houses * 5;
}

export function placeHouse(world, h, x, y, type = 'house') {
  let village = world.villages.get(h.villageId);
  if (village && village.center && dist(village.center.x, village.center.y, x, y) > 22) village = null;
  if (!village) village = world.nearestVillage(x + 0.5, y + 0.5, 14);
  if (!village && type !== 'house') return;
  if (!village) village = foundVillage(world, x, y);
  if (h.villageId !== village.id) {
    h.villageId = village.id;
    village.pop++;
  }
  const i = world.idx(x, y);
  world.buildings.set(i, { type, villageId: village.id, hp: 100 });
  if (type === 'house') village.houses++;
  else if (type === 'farm') village.farms++;
  else if (village.granary < 0) village.granary = i;
}

function removeVillage(world, village, message) {
  for (const [i, b] of world.buildings) {
    if (b.villageId === village.id) world.buildings.delete(i);
  }
  for (const h of world.humans) {
    if (h.villageId === village.id) h.villageId = 0;
  }
  world.villages.delete(village.id);
  world.addLog(`${message} ${village.name}`);
}

function recount(world) {
  for (const v of world.villages.values()) {
    v.pop = 0;
    v.adults = 0;
    v.houses = 0;
    v.farms = 0;
    v.granary = -1;
  }
  world.nomads = 0;

  for (const h of world.humans) {
    if (h.dead) continue;
    const v = world.villages.get(h.villageId);
    if (v) {
      v.pop++;
      if (h.adult) v.adults++;
    } else {
      h.villageId = 0;
      world.nomads++;
    }
  }

  const first = new Map();
  for (const [i, b] of world.buildings) {
    const v = world.villages.get(b.villageId);
    if (!v) {
      world.buildings.delete(i);
      continue;
    }
    if (b.type === 'farm') v.farms++;
    else if (b.type === 'granary') {
      if (v.granary < 0) v.granary = i;
    } else v.houses++;
    if (!first.has(v.id)) first.set(v.id, i);
  }

  for (const v of world.villages.values()) {
    v.food = v.granary < 0 ? 0 : Math.min(v.food || 0, storageCap(v));
  }

  for (const v of world.villages.values()) {
    const first_i = first.get(v.id);
    if (first_i === undefined) continue;
    const ci = world.idx(Math.floor(v.center.x), Math.floor(v.center.y));
    const b = world.buildings.get(ci);
    if (!b || b.villageId !== v.id) {
      v.center = { x: (first_i % world.size) + 0.5, y: Math.floor(first_i / world.size) + 0.5 };
    }
  }
}

function cleanup(world) {
  for (const v of [...world.villages.values()]) {
    if (v.pop === 0) {
      v.empty++;
      if (v.empty > 30) removeVillage(world, v, '🏚️ Queda abandonada');
    } else {
      v.empty = 0;
      if (v.houses === 0) {
        v.bare++;
        if (v.bare > 25) removeVillage(world, v, '💥 Es destruida');
      } else {
        v.bare = 0;
      }
    }
  }

  for (const k of world.kingdoms.values()) {
    k.pop = 0;
    k.villages = 0;
  }
  for (const v of world.villages.values()) {
    const k = world.kingdoms.get(v.kingdomId);
    if (!k) continue;
    k.pop += v.pop;
    k.villages++;
  }
  for (const k of [...world.kingdoms.values()]) {
    if (k.villages === 0) {
      world.kingdoms.delete(k.id);
      world.addLog(`👑 Cae ${k.name}`);
    }
  }
}

function endWar(world, k, enemy) {
  if (enemy && enemy.war === k.id) {
    enemy.war = 0;
    enemy.aggressor = false;
    enemy.truce = world.time + 40;
    world.addLog(`🕊️ Paz entre ${k.name} y ${enemy.name}`);
  }
  k.war = 0;
  k.aggressor = false;
  k.truce = world.time + 40;
}

function resolveWar(world, winner, loser, mode) {
  const villages = [...world.villages.values()].filter((v) => v.kingdomId === loser.id);
  if (mode === 'raze') {
    for (const v of villages) removeVillage(world, v, `🔥 ${winner.name} arrasa`);
    world.addLog(`💀 ${winner.name} aniquila a ${loser.name}`);
  } else {
    for (const v of villages) v.kingdomId = winner.id;
    world.addLog(`🏴 ${winner.name} conquista a ${loser.name}`);
  }
  world.kingdoms.delete(loser.id);
  winner.war = 0;
  winner.aggressor = false;
  winner.truce = world.time + 40;
}

function settleWar(world, a, b, strong, weak, ratio) {
  const roll = Math.random();
  if (ratio >= 1.5) {
    if (roll < 0.25) return resolveWar(world, strong, weak, 'conquer');
    if (roll < 0.3) return resolveWar(world, strong, weak, 'raze');
    if (roll < 0.65) return endWar(world, a, b);
  } else {
    if (roll < 0.05) return resolveWar(world, strong, weak, 'conquer');
    if (roll < 0.45) return endWar(world, a, b);
  }
  for (const k of [a, b]) {
    k.war = 0;
    k.aggressor = false;
    k.truce = world.time + 10;
  }
  world.addLog(`🏳️ ${a.name} y ${b.name} dejan la guerra sin vencedor`);
}

function diplomacy(world) {
  for (const k of [...world.kingdoms.values()]) {
    if (!k.war || !world.kingdoms.has(k.id)) continue;
    const enemy = world.kingdoms.get(k.war);
    if (!enemy || enemy.war !== k.id || k.pop < 4 || enemy.pop < 4) {
      endWar(world, k, enemy);
      continue;
    }
    if (k.id > enemy.id) continue;
    const strong = k.pop >= enemy.pop ? k : enemy;
    const weak = strong === k ? enemy : k;
    const ratio = strong.pop / Math.max(1, weak.pop);
    if (ratio >= 3.5) {
      resolveWar(world, strong, weak, Math.random() < 0.15 ? 'raze' : 'conquer');
    } else if (world.time > k.warEnds) {
      settleWar(world, k, enemy, strong, weak, ratio);
    }
  }

  const villages = [...world.villages.values()];
  if (villages.length < 2) return;
  const a = villages[Math.floor(Math.random() * villages.length)];
  const b = villages[Math.floor(Math.random() * villages.length)];
  if (a.kingdomId === b.kingdomId) return;
  const ka = world.kingdoms.get(a.kingdomId);
  const kb = world.kingdoms.get(b.kingdomId);
  if (!ka || !kb || ka.war || kb.war) return;

  const d = dist(a.center.x, a.center.y, b.center.x, b.center.y);

  if (d < 26 && Math.random() < 0.08) {
    const large = ka.pop >= kb.pop ? ka : kb;
    const small = large === ka ? kb : ka;
    for (const v of world.villages.values()) {
      if (v.kingdomId === small.id) v.kingdomId = large.id;
    }
    world.kingdoms.delete(small.id);
    world.addLog(`🤝 ${small.name} se une a ${large.name}`);
    return;
  }

  if (world.time < (ka.truce || 0) || world.time < (kb.truce || 0)) return;

  if (d < 50 && a.pop >= 8 && b.pop >= 6 && ka.pop >= kb.pop * 0.7 && Math.random() < 0.12) {
    const end = world.time + 60 + Math.random() * 60;
    ka.war = kb.id;
    kb.war = ka.id;
    ka.aggressor = true;
    kb.aggressor = false;
    ka.warEnds = end;
    kb.warEnds = end;
    world.addLog(`⚔️ ${ka.name} declara la guerra a ${kb.name}`);
  }
}

export function updateSociety(world) {
  recount(world);
  cleanup(world);
  diplomacy(world);
}
