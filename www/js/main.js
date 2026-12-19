import { TILE_SIZE, TIME, SPEEDS, BRUSHES, WORLD_SIZES } from './config.js';
import { World } from './world/world.js';
import { Camera } from './render/camera.js';
import { Renderer } from './render/renderer.js';
import { POWER_MAP } from './ui/powers.js';
import { setupInput } from './ui/input.js';
import { initHud } from './ui/hud.js';
import { initTitle } from './ui/title.js';
import { saveSlot, loadSlot, AUTO_SLOT } from './core/storage.js';
import { randomSeed } from './core/rng.js';

const canvas = document.getElementById('game');
const camera = new Camera();

const game = {
  world: null,
  camera,
  renderer: new Renderer(canvas, camera),
  paused: false,
  menuOpen: false,
  playing: false,
  speedIdx: 0,
  toolId: 'human',
  brushIdx: 1,
  selected: null,
  hover: null
};

const lastUse = {};

function startWorld(world) {
  game.world = world;
  game.selected = null;
  game.renderer.setWorld(world);
  camera.fit(world.size * TILE_SIZE);
  if (hud) hud.resetLogs();
}

function newWorld(sizeKey, seed) {
  startWorld(new World(WORLD_SIZES[sizeKey] || WORLD_SIZES.mediano, seed));
}

function startBackdrop() {
  const world = new World(WORLD_SIZES.pequeno, randomSeed());
  let placed = 0;
  for (let tries = 0; tries < 400 && placed < 4; tries++) {
    const cx = 12 + Math.floor(Math.random() * (world.size - 24));
    const cy = 12 + Math.floor(Math.random() * (world.size - 24));
    if (!world.isWalkable(cx, cy)) continue;
    for (let k = 0; k < 6; k++) {
      const x = cx + (Math.random() - 0.5) * 3;
      const y = cy + (Math.random() - 0.5) * 3;
      if (world.isWalkable(Math.floor(x), Math.floor(y))) world.spawnHuman(x, y);
    }
    placed++;
  }
  for (let s = 0; s < 2000; s++) world.update(TIME.step);
  startWorld(world);
  camera.cover();
}

function beginPlay() {
  game.playing = true;
  game.paused = false;
  game.selected = null;
  hud.syncControls();
}

function toTitle() {
  if (game.playing && game.world) saveSlot(AUTO_SLOT, game.world);
  game.playing = false;
  game.paused = false;
  hud.syncControls();
  startBackdrop();
  title.open();
}

function select(tx, ty) {
  const world = game.world;
  world.rebuildGrid();
  let best = null;
  let bd = 2.5 * 2.5;
  for (const h of world.queryHumans(tx + 0.5, ty + 0.5, 2.5)) {
    const d = (h.x - tx - 0.5) ** 2 + (h.y - ty - 0.5) ** 2;
    if (d < bd) {
      bd = d;
      best = h;
    }
  }
  if (best) {
    game.selected = { type: 'human', id: best.id };
    return;
  }
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (!world.inBounds(tx + dx, ty + dy)) continue;
      const b = world.buildings.get(world.idx(tx + dx, ty + dy));
      if (b) {
        game.selected = { type: 'village', id: b.villageId };
        return;
      }
    }
  }
  game.selected = null;
}

function useTool(tx, ty, first) {
  const world = game.world;
  const power = POWER_MAP[game.toolId];
  if (!world || !power || !world.inBounds(tx, ty)) return;
  if (power.id === 'inspect') {
    if (first) select(tx, ty);
    return;
  }
  if (power.id === 'pan') return;
  if (power.once && !first) return;
  const now = performance.now();
  if (power.rate && now - (lastUse[power.id] || 0) < power.rate) return;
  lastUse[power.id] = now;
  power.apply(world, tx, ty, BRUSHES[game.brushIdx], game);
}

const hud = initHud(game, {
  newWorld,
  toTitle,
  save(slot) {
    if (game.world) saveSlot(slot, game.world);
  },
  load(slot) {
    const world = loadSlot(slot);
    if (!world) return false;
    startWorld(world);
    return true;
  }
});

const title = initTitle(game, {
  create(sizeKey, seed) {
    newWorld(sizeKey, seed);
    beginPlay();
  },
  load(slot) {
    const world = loadSlot(slot);
    if (!world) return false;
    startWorld(world);
    beginPlay();
    return true;
  }
});

setupInput(canvas, game, useTool);

window.addEventListener('resize', () => game.renderer.resize());
game.renderer.resize();

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.world && game.playing) saveSlot(AUTO_SLOT, game.world);
});

startBackdrop();
title.open();

let last = performance.now();
let acc = 0;
let hudTimer = 0;
let autoTimer = 0;

function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;

  if (!game.paused && !game.menuOpen && game.world) {
    acc += dt * SPEEDS[game.speedIdx];
    let steps = 0;
    while (acc >= TIME.step && steps < 12) {
      game.world.update(TIME.step);
      acc -= TIME.step;
      steps++;
    }
    if (steps >= 12) acc = 0;
    autoTimer += dt;
    if (autoTimer > 60 && game.playing) {
      autoTimer = 0;
      saveSlot(AUTO_SLOT, game.world);
    }
  }

  game.renderer.render(game, now);

  hudTimer += dt;
  if (hudTimer > 0.25) {
    hudTimer = 0;
    hud.update();
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
