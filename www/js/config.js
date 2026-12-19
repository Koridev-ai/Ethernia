export const TILE_SIZE = 8;

export const WORLD_SIZES = { pequeno: 96, mediano: 160, grande: 256 };

export const T = {
  DEEP: 0,
  WATER: 1,
  SAND: 2,
  GRASS: 3,
  FOREST: 4,
  HILL: 5,
  MOUNTAIN: 6,
  SNOW: 7,
  BURNT: 8
};

export const TILE_DEFS = [
  { name: 'Agua profunda', color: [31, 79, 158], walk: false, water: true, buildable: false, food: 0, flammable: 0 },
  { name: 'Agua', color: [47, 111, 208], walk: false, water: true, buildable: false, food: 0, flammable: 0 },
  { name: 'Arena', color: [227, 208, 138], walk: true, water: false, buildable: true, food: 0, flammable: 0 },
  { name: 'Hierba', color: [95, 174, 74], walk: true, water: false, buildable: true, food: 0.6, flammable: 0.2 },
  { name: 'Bosque', color: [58, 139, 66], walk: true, water: false, buildable: false, food: 1, flammable: 0.5, wood: true },
  { name: 'Colina', color: [138, 123, 90], walk: true, water: false, buildable: false, food: 0, flammable: 0 },
  { name: 'Montaña', color: [107, 107, 115], walk: false, water: false, buildable: false, food: 0, flammable: 0 },
  { name: 'Nieve', color: [238, 243, 249], walk: false, water: false, buildable: false, food: 0, flammable: 0 },
  { name: 'Tierra quemada', color: [62, 50, 44], walk: true, water: false, buildable: true, food: 0, flammable: 0 }
];

export const FOOD_MAX = new Float32Array(TILE_DEFS.map((d) => d.food));
export const FLAMMABLE = new Float32Array(TILE_DEFS.map((d) => d.flammable));

export const TIME = { yearSeconds: 8, step: 0.1 };

export const HUMAN = {
  adultAge: 16,
  hungerRate: 1.4,
  perHouse: 4,
  houseWood: 5,
  buildWood: { house: 5, farm: 3, granary: 6 },
  farmYield: 3,
  farmCooldown: 10,
  densityMax: 0.06,
  ration: 48,
  speed: 2.4,
  damage: 14,
  femaleCooldown: 24,
  maleCooldown: 12,
  skins: ['#f1c9a5', '#e0ac82', '#c68642', '#8d5524']
};

export const SPEEDS = [1, 2, 4, 8];
export const BRUSHES = [0, 1, 2, 4];
export const SAVE_SLOTS = 3;
