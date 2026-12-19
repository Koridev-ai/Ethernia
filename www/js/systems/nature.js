import { T, FOOD_MAX } from '../config.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function updateNature(world, dt) {
  const size = world.size;
  const total = size * size;
  const food = world.food;
  const tiles = world.tiles;
  const gain = 0.005 * dt;

  for (let i = 0; i < total; i++) {
    const max = FOOD_MAX[tiles[i]];
    if (food[i] < max) food[i] = Math.min(max, food[i] + gain);
    else if (food[i] > max) food[i] = max;
  }

  const picks = Math.ceil(total / 150);
  for (let k = 0; k < picks; k++) {
    const i = (Math.random() * total) | 0;
    const tile = tiles[i];
    const x = i % size;
    const y = Math.floor(i / size);

    if (tile === T.BURNT) {
      if (Math.random() < 0.15) world.setTile(x, y, T.GRASS);
    } else if (tile === T.GRASS && !world.buildings.has(i) && Math.random() < 0.03) {
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (world.inBounds(nx, ny) && tiles[world.idx(nx, ny)] === T.FOREST) {
          world.setTile(x, y, T.FOREST);
          break;
        }
      }
    }
  }
}
