import { T, FLAMMABLE } from '../config.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function updateFire(world, dt) {
  if (world.fires.size === 0) return;
  const size = world.size;
  const entries = [...world.fires.entries()];

  for (const [i, time] of entries) {
    const x = i % size;
    const y = Math.floor(i / size);
    const building = world.buildings.get(i);
    if (building) {
      building.hp -= 25 * dt;
      if (building.hp <= 0) world.destroyBuilding(i);
    }

    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!world.inBounds(nx, ny)) continue;
      const ni = world.idx(nx, ny);
      if (world.fires.has(ni) || world.isWet(ni)) continue;
      let chance = FLAMMABLE[world.tiles[ni]];
      if (world.buildings.has(ni)) chance = Math.max(chance, 0.5);
      if (chance > 0 && Math.random() < chance * dt * 0.4) {
        world.fires.set(ni, 5 + Math.random() * 5);
      }
    }

    const left = time - dt;
    if (left <= 0) {
      world.fires.delete(i);
      const tile = world.tiles[i];
      if (tile === T.FOREST || tile === T.GRASS) world.setTile(x, y, T.BURNT);
    } else {
      world.fires.set(i, left);
    }
  }
}
