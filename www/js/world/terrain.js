import { T } from '../config.js';
import { createNoise } from '../core/noise.js';
import { mulberry32 } from '../core/rng.js';

function classify(e, m) {
  if (e < 0.22) return T.DEEP;
  if (e < 0.32) return T.WATER;
  if (e < 0.36) return T.SAND;
  if (e < 0.62) return m > 0.55 ? T.FOREST : T.GRASS;
  if (e < 0.72) return T.HILL;
  if (e < 0.82) return T.MOUNTAIN;
  return T.SNOW;
}

export function generateTerrain(size, seed) {
  const rand = mulberry32(seed);
  const elevation = createNoise(Math.floor(rand() * 1e9));
  const moisture = createNoise(Math.floor(rand() * 1e9));
  const tiles = new Uint8Array(size * size);
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const ny = y / size;
      let e = elevation.fbm(nx * 4, ny * 4, 5);
      e = (e - 0.5) * 1.6 + 0.5;
      const d = Math.min(1, Math.hypot((x - half) / half, (y - half) / half));
      e -= d * d * 0.5;
      const m = moisture.fbm(nx * 6 + 20, ny * 6 + 20, 4);
      tiles[y * size + x] = classify(e, m);
    }
  }

  return tiles;
}
