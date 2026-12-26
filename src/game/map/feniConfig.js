export const FENI_BOUNDS = {
  center: { lat: 23.0068, lon: 91.3965 },
  west: 91.37205,
  east: 91.42095,
  south: 22.98432,
  north: 23.02928,
  sizeMeters: 5000,
  chunkSizeMeters: 250, // 20x20 chunks for mobile RAM / draw-call control
};

export const TIME_PRESETS = {
  day: {
    sky: 0x8fb8d8,
    fog: 0x9cb8cc,
    fogDensity: 0.0014,
    sunColor: 0xfff3d6,
    sunIntensity: 2.2,
    ambientIntensity: 0.65,
    lampIntensity: 0.2,
  },
  evening: {
    sky: 0x4b3b5c,
    fog: 0x6b4754,
    fogDensity: 0.0028,
    sunColor: 0xff8c5a,
    sunIntensity: 1.1,
    ambientIntensity: 0.35,
    lampIntensity: 2.5,
  },
  night: {
    sky: 0x070b14,
    fog: 0x0b1220,
    fogDensity: 0.0055,
    sunColor: 0x4b6cb7,
    sunIntensity: 0.22,
    ambientIntensity: 0.14,
    lampIntensity: 6.5,
  },
};

export const GAME_HOOKS = {
  playerSpawn: { x: 0, y: 0, z: 0 },
  extractionPoints: [],
  lootAnchors: [],
  ghostPatrolNodes: [],
  // Deterministic seed for multiplayer synchronization
  worldSeed: 2300689139,
};
