import { T, FOOD_MAX, FLAMMABLE } from '../config.js';

export const CATEGORIES = [
  { id: 'humans', icon: '🧍', name: 'Humanos' },
  { id: 'terrain', icon: '⛰️', name: 'Terreno' },
  { id: 'disasters', icon: '☄️', name: 'Desastres' },
  { id: 'tools', icon: '🛠️', name: 'Herramientas' }
];

function circle(world, cx, cy, r, fn) {
  const limit = (r + 0.5) * (r + 0.5);
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (!world.inBounds(x, y)) continue;
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= limit) fn(x, y, world.idx(x, y));
    }
  }
}

function terrainPower(id, tile, name, icon) {
  return {
    id,
    cat: 'terrain',
    icon,
    name,
    rate: 0,
    apply: (w, x, y, r) => circle(w, x, y, r, (tx, ty) => w.setTile(tx, ty, tile))
  };
}

const BRUSH_POWER = [0.7, 1, 1.4, 2];

function blastScale(w, game) {
  const mapScale = Math.min(1.6, Math.max(0.7, w.size / 160));
  return mapScale * BRUSH_POWER[game ? game.brushIdx : 1];
}

function blast(w, x, y, killR, buildR, tileR) {
  w.rebuildGrid();
  for (const h of w.queryHumans(x + 0.5, y + 0.5, killR)) w.kill(h);
  circle(w, x, y, Math.ceil(buildR), (tx, ty, i) => {
    w.destroyBuilding(i);
    w.fires.delete(i);
  });
  circle(w, x, y, Math.ceil(tileR), (tx, ty, i) => {
    const t = w.tiles[i];
    if (t === T.GRASS || t === T.FOREST || t === T.SAND) w.setTile(tx, ty, T.BURNT);
  });
  circle(w, x, y, Math.ceil(tileR) + 2, (tx, ty, i) => {
    if ((FLAMMABLE[w.tiles[i]] > 0 || w.buildings.has(i)) && Math.random() < 0.25) w.igniteTile(i);
  });
  w.addEffect({ type: 'boom', x: x + 0.5, y: y + 0.5, r: killR }, 1100);
}

export const POWERS = [
  {
    id: 'human',
    cat: 'humans',
    icon: '🧍',
    name: 'Humano',
    rate: 140,
    apply: (w, x, y, r, game) => {
      const count = [1, 2, 4, 8][game.brushIdx];
      for (let k = 0; k < count; k++) {
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * (r + 0.4);
        const tx = x + 0.5 + Math.cos(a) * d;
        const ty = y + 0.5 + Math.sin(a) * d;
        if (w.isWalkable(Math.floor(tx), Math.floor(ty))) w.spawnHuman(tx, ty);
      }
    }
  },
  {
    id: 'couple',
    cat: 'humans',
    icon: '👫',
    name: 'Pareja',
    rate: 300,
    apply: (w, x, y) => {
      if (!w.isWalkable(x, y)) return;
      const man = w.spawnHuman(x + 0.3, y + 0.5, { female: false, age: 20 });
      const woman = w.spawnHuman(x + 0.7, y + 0.5, { female: true, age: 20 });
      man.partnerId = woman.id;
      woman.partnerId = man.id;
    }
  },
  {
    id: 'child',
    cat: 'humans',
    icon: '🧒',
    name: 'Niño',
    rate: 200,
    apply: (w, x, y) => {
      if (w.isWalkable(x, y)) w.spawnHuman(x + 0.5, y + 0.5, { age: 2 });
    }
  },
  terrainPower('deep', T.DEEP, 'Océano', '🌊'),
  terrainPower('water', T.WATER, 'Agua', '💧'),
  terrainPower('sand', T.SAND, 'Arena', '🏖️'),
  terrainPower('grass', T.GRASS, 'Hierba', '🌱'),
  terrainPower('forest', T.FOREST, 'Bosque', '🌲'),
  terrainPower('hill', T.HILL, 'Colina', '⛰️'),
  terrainPower('mountain', T.MOUNTAIN, 'Montaña', '🏔️'),
  terrainPower('snow', T.SNOW, 'Nieve', '❄️'),
  {
    id: 'fire',
    cat: 'disasters',
    icon: '🔥',
    name: 'Fuego',
    rate: 100,
    apply: (w, x, y, r) => circle(w, x, y, r, (tx, ty, i) => w.igniteTile(i))
  },
  {
    id: 'rain',
    cat: 'disasters',
    icon: '🌧️',
    name: 'Lluvia',
    rate: 200,
    apply: (w, x, y, r) => {
      const radius = Math.max(r, 3) + 2;
      const until = w.time + 35;
      circle(w, x, y, radius, (tx, ty, i) => {
        w.fires.delete(i);
        if (w.tiles[i] !== T.DEEP && w.tiles[i] !== T.WATER) w.wet.set(i, until);
        w.food[i] = Math.min(FOOD_MAX[w.tiles[i]], w.food[i] + 0.3);
      });
      w.addEffect({ type: 'rain', x: x + 0.5, y: y + 0.5, r: radius }, 1500);
    }
  },
  {
    id: 'lightning',
    cat: 'disasters',
    icon: '⚡',
    name: 'Rayo',
    rate: 250,
    apply: (w, x, y, r, game) => {
      const power = BRUSH_POWER[game ? game.brushIdx : 1];
      w.rebuildGrid();
      for (const h of w.queryHumans(x + 0.5, y + 0.5, 1.5 * power)) w.kill(h);
      circle(w, x, y, Math.floor(r / 2), (tx, ty, i) => w.igniteTile(i));
      w.addEffect({ type: 'bolt', x: x + 0.5, y: y + 0.5, r: 1.5 * power }, 550);
    }
  },
  {
    id: 'bomb',
    cat: 'disasters',
    icon: '💣',
    name: 'Bomba',
    once: true,
    apply: (w, x, y, r, game) => {
      const s = blastScale(w, game);
      blast(w, x, y, Math.round(6 * s), Math.round(5 * s), Math.round(3 * s));
    }
  },
  {
    id: 'meteor',
    cat: 'disasters',
    icon: '☄️',
    name: 'Meteorito',
    once: true,
    apply: (w, x, y, r, game) => {
      const s = blastScale(w, game);
      blast(w, x, y, Math.round(12 * s), Math.round(10 * s), Math.round(7 * s));
    }
  },
  {
    id: 'pan',
    cat: 'tools',
    icon: '✋',
    name: 'Mover',
    apply: () => {}
  },
  {
    id: 'inspect',
    cat: 'tools',
    icon: '🔍',
    name: 'Inspeccionar',
    once: true,
    apply: () => {}
  },
  {
    id: 'erase',
    cat: 'tools',
    icon: '🧽',
    name: 'Borrar',
    rate: 80,
    apply: (w, x, y, r) => {
      w.rebuildGrid();
      for (const h of w.queryHumans(x + 0.5, y + 0.5, r + 0.7)) w.kill(h);
      circle(w, x, y, r, (tx, ty, i) => {
        w.destroyBuilding(i);
        w.fires.delete(i);
      });
    }
  }
];

export const POWER_MAP = Object.fromEntries(POWERS.map((p) => [p.id, p]));
