import { TILE_DEFS, FOOD_MAX, TIME } from '../config.js';
import { generateTerrain } from './terrain.js';
import { Human } from '../entities/human.js';
import { updateHuman } from '../systems/ai.js';
import { updateSociety } from '../systems/society.js';
import { updateNature } from '../systems/nature.js';
import { updateFire } from '../systems/fire.js';

const CELL = 6;

export class World {
  constructor(size, seed, tiles = null) {
    this.size = size;
    this.seed = seed;
    this.tiles = tiles || generateTerrain(size, seed);
    this.food = new Float32Array(size * size);
    for (let i = 0; i < this.food.length; i++) this.food[i] = FOOD_MAX[this.tiles[i]];
    this.fires = new Map();
    this.wet = new Map();
    this.buildings = new Map();
    this.humans = [];
    this.byId = new Map();
    this.grid = new Map();
    this.villages = new Map();
    this.kingdoms = new Map();
    this.dirty = new Set();
    this.fullDirty = true;
    this.effects = [];
    this.logs = [];
    this.logSeq = 0;
    this.time = 0;
    this.nextId = 1;
    this.nomads = 0;
    this.accFire = 0;
    this.accNature = 0;
    this.accSociety = 0;
    this.stats = { births: 0, deaths: 0 };
  }

  idx(x, y) {
    return y * this.size + x;
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.size && y < this.size;
  }

  year() {
    return Math.floor(this.time / TIME.yearSeconds);
  }

  isWalkable(x, y) {
    return this.inBounds(x, y) && TILE_DEFS[this.tiles[this.idx(x, y)]].walk;
  }

  canBuild(x, y, spaced = false) {
    if (!this.inBounds(x, y)) return false;
    const i = this.idx(x, y);
    if (!TILE_DEFS[this.tiles[i]].buildable) return false;
    if (this.buildings.has(i) || this.fires.has(i)) return false;
    if (spaced) {
      if (x > 0 && this.buildings.has(i - 1)) return false;
      if (x < this.size - 1 && this.buildings.has(i + 1)) return false;
      if (y > 0 && this.buildings.has(i - this.size)) return false;
      if (y < this.size - 1 && this.buildings.has(i + this.size)) return false;
    }
    return true;
  }

  setTile(x, y, t) {
    if (!this.inBounds(x, y)) return;
    const i = this.idx(x, y);
    if (this.tiles[i] === t) return;
    this.tiles[i] = t;
    if (this.food[i] > FOOD_MAX[t]) this.food[i] = FOOD_MAX[t];
    const def = TILE_DEFS[t];
    if (!def.buildable) this.buildings.delete(i);
    if (def.water) this.fires.delete(i);
    this.dirty.add(i);
  }

  igniteTile(i) {
    const def = TILE_DEFS[this.tiles[i]];
    if (!def.walk || this.fires.has(i) || this.isWet(i)) return;
    this.fires.set(i, 4 + Math.random() * 5);
  }

  isWet(i) {
    const until = this.wet.get(i);
    if (until === undefined) return false;
    if (until <= this.time) {
      this.wet.delete(i);
      return false;
    }
    return true;
  }

  destroyBuilding(i) {
    this.buildings.delete(i);
  }

  spawnHuman(x, y, opts = {}) {
    const h = new Human(this.nextId++, x, y, opts);
    this.humans.push(h);
    return h;
  }

  kill(h) {
    if (h.dead) return;
    h.dead = true;
    this.stats.deaths++;
  }

  addLog(text) {
    this.logs.push({ id: ++this.logSeq, text });
    if (this.logs.length > 50) this.logs.shift();
  }

  addEffect(effect, duration) {
    const now = performance.now();
    this.effects.push({ ...effect, start: now, until: now + duration });
  }

  kingdomOf(h) {
    const v = this.villages.get(h.villageId);
    return v ? v.kingdomId : 0;
  }

  humanById(id) {
    return this.byId.get(id) || null;
  }

  rebuildGrid() {
    this.grid.clear();
    this.byId.clear();
    for (const h of this.humans) {
      if (h.dead) continue;
      this.byId.set(h.id, h);
      const key = Math.floor(h.y / CELL) * 1024 + Math.floor(h.x / CELL);
      const bucket = this.grid.get(key);
      if (bucket) bucket.push(h);
      else this.grid.set(key, [h]);
    }
  }

  queryHumans(x, y, r) {
    const out = [];
    const r2 = r * r;
    const x0 = Math.floor((x - r) / CELL);
    const x1 = Math.floor((x + r) / CELL);
    const y0 = Math.floor((y - r) / CELL);
    const y1 = Math.floor((y + r) / CELL);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const bucket = this.grid.get(cy * 1024 + cx);
        if (!bucket) continue;
        for (const h of bucket) {
          if (h.dead) continue;
          const dx = h.x - x;
          const dy = h.y - y;
          if (dx * dx + dy * dy <= r2) out.push(h);
        }
      }
    }
    return out;
  }

  nearestVillage(x, y, maxDist, filter = null) {
    let best = null;
    let bd = maxDist * maxDist;
    for (const v of this.villages.values()) {
      if (!v.center) continue;
      if (filter && !filter(v)) continue;
      const dx = v.center.x - x;
      const dy = v.center.y - y;
      const d = dx * dx + dy * dy;
      if (d <= bd) {
        bd = d;
        best = v;
      }
    }
    return best;
  }

  nearestBuilding(x, y, villageId) {
    let best = -1;
    let bd = Infinity;
    for (const [i, b] of this.buildings) {
      if (b.villageId !== villageId) continue;
      const dx = (i % this.size) + 0.5 - x;
      const dy = Math.floor(i / this.size) + 0.5 - y;
      const d = dx * dx + dy * dy;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  update(dt) {
    this.time += dt;
    this.rebuildGrid();

    const list = this.humans;
    const count = list.length;
    for (let k = 0; k < count; k++) {
      const h = list[k];
      if (!h.dead) updateHuman(this, h, dt);
    }
    this.humans = list.filter((h) => !h.dead);

    this.accFire += dt;
    if (this.accFire >= 0.3) {
      updateFire(this, this.accFire);
      this.accFire = 0;
    }

    this.accNature += dt;
    if (this.accNature >= 0.5) {
      updateNature(this, this.accNature);
      this.accNature = 0;
    }

    this.accSociety += dt;
    if (this.accSociety >= 1) {
      updateSociety(this);
      this.accSociety = 0;
    }
  }
}
