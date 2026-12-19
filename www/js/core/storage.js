import { World } from '../world/world.js';
import { SAVE_SLOTS } from '../config.js';

const PREFIX = 'ethernia.slot.';
export const AUTO_SLOT = 'auto';
export const SLOTS = [AUTO_SLOT, ...Array.from({ length: SAVE_SLOTS }, (_, i) => String(i + 1))];

function toBase64(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    out += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  }
  return btoa(out);
}

function fromBase64(text) {
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

const HUMAN_FIELDS = ['id', 'x', 'y', 'female', 'age', 'maxAge', 'name', 'hp', 'hunger', 'wood', 'villageId', 'cooldown', 'kills', 'skin', 'partnerId', 'momId', 'dadId'];

export function serializeWorld(world) {
  return {
    v: 1,
    size: world.size,
    seed: world.seed,
    time: world.time,
    nextId: world.nextId,
    tiles: toBase64(world.tiles),
    buildings: [...world.buildings].map(([i, b]) => [i, b.villageId, Math.round(b.hp), b.type]),
    villages: [...world.villages.values()].map((v) => ({ id: v.id, name: v.name, kingdomId: v.kingdomId, center: v.center, food: Math.round(v.food || 0) })),
    kingdoms: [...world.kingdoms.values()].map((k) => ({ id: k.id, name: k.name, hue: k.hue })),
    humans: world.humans.map((h) => {
      const o = {};
      for (const f of HUMAN_FIELDS) o[f] = h[f];
      return o;
    })
  };
}

export function deserializeWorld(data) {
  const world = new World(data.size, data.seed, fromBase64(data.tiles));
  world.time = data.time;
  world.nextId = data.nextId;

  for (const [i, villageId, hp, type] of data.buildings) {
    world.buildings.set(i, { type: type || 'house', villageId, hp });
  }
  for (const v of data.villages) {
    world.villages.set(v.id, { ...v, food: v.food || 0, pop: 0, adults: 0, houses: 0, farms: 0, granary: -1, empty: 0, bare: 0 });
  }
  for (const k of data.kingdoms) {
    world.kingdoms.set(k.id, {
      ...k,
      color: `hsl(${Math.round(k.hue)},70%,55%)`,
      war: 0,
      warEnds: 0,
      aggressor: false,
      pop: 0,
      villages: 0
    });
  }
  for (const o of data.humans) {
    const h = world.spawnHuman(o.x, o.y, { female: o.female, age: o.age });
    world.nextId--;
    for (const f of HUMAN_FIELDS) h[f] = o[f] ?? h[f];
  }
  world.nextId = data.nextId;
  return world;
}

export function saveSlot(slot, world) {
  const data = serializeWorld(world);
  const meta = { year: world.year(), pop: world.humans.length, size: world.size, date: Date.now() };
  localStorage.setItem(PREFIX + slot, JSON.stringify(data));
  localStorage.setItem(PREFIX + slot + '.meta', JSON.stringify(meta));
}

export function loadSlot(slot) {
  try {
    const raw = localStorage.getItem(PREFIX + slot);
    return raw ? deserializeWorld(JSON.parse(raw)) : null;
  } catch (error) {
    return null;
  }
}

export function slotInfo(slot) {
  try {
    const raw = localStorage.getItem(PREFIX + slot + '.meta');
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}
