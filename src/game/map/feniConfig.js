/**
 * Configurable real-world geographic anchor for DON'T LOOK BEHIND.
 * Default region: Feni District center, Bangladesh (5,000m x 5,000m = 25 km^2).
 * Designed so additional Bangladesh districts can be plugged in via setRegionConfig().
 */
export const FENI_BOUNDS = {
  regionId: 'feni_5km',
  regionName: 'Feni, Bangladesh',
  center: { lat: 23.0068, lon: 91.3965 },
  west: 91.37205,
  east: 91.42095,
  south: 22.98432,
  north: 23.02928,
  sizeMeters: 5000,
  chunkSizeMeters: 250, // 20x20 = 400 chunks for Android RAM / draw-call streaming
  attribution: 'Map data © OpenStreetMap contributors (ODbL)',
};

export const TIME_PRESETS = {
  day: {
    label: 'Day',
    sky: 0x7eaac8,
    horizon: 0xa6c5d8,
    fog: 0x99b8cc,
    fogDensity: 0.0012,
    sunColor: 0xfff3d4,
    sunIntensity: 2.15,
    hemiSky: 0xbadcf2,
    hemiGround: 0x454a3a,
    hemiIntensity: 1.05,
    lampIntensity: 0.0,
    exposure: 1.04,
    wet: false,
    rain: false,
  },
  foggy_dawn: {
    label: 'Foggy Dawn',
    sky: 0x3b5369,
    horizon: 0x8ea1ab,
    fog: 0x738896,
    fogDensity: 0.0036,
    sunColor: 0xffe4bc,
    sunIntensity: 1.25,
    hemiSky: 0xc2d8e4,
    hemiGround: 0x383e36,
    hemiIntensity: 0.95,
    lampIntensity: 1.2,
    exposure: 1.08,
    wet: false,
    rain: false,
  },
  evening: {
    label: 'Dusk',
    sky: 0x1e2038,
    horizon: 0x8d4945,
    fog: 0x4e2d33,
    fogDensity: 0.0024,
    sunColor: 0xff985a,
    sunIntensity: 1.35,
    hemiSky: 0xd9927a,
    hemiGround: 0x2b2421,
    hemiIntensity: 0.85,
    lampIntensity: 3.6,
    exposure: 1.12,
    wet: false,
    rain: false,
  },
  night: {
    label: 'Night',
    sky: 0x070d19,
    horizon: 0x16263b,
    fog: 0x0d1726,
    fogDensity: 0.0038,
    sunColor: 0x8cb3e2,
    sunIntensity: 0.85,
    hemiSky: 0x5c7ca3,
    hemiGround: 0x1d2326,
    hemiIntensity: 0.72,
    lampIntensity: 9.5,
    exposure: 1.24,
    wet: false,
    rain: false,
  },
  storm: {
    label: 'Monsoon Storm',
    sky: 0x0c141e,
    horizon: 0x263544,
    fog: 0x18232e,
    fogDensity: 0.0046,
    sunColor: 0x9bb5cc,
    sunIntensity: 0.68,
    hemiSky: 0x6c869f,
    hemiGround: 0x1d2424,
    hemiIntensity: 0.68,
    lampIntensity: 11.0,
    exposure: 1.2,
    wet: true,
    rain: true,
  },
};

export const QUALITY_PRESETS = {
  low: { chunkRadius: 2, shadowSize: 512, shadows: false, anisotropy: 1, pixelRatioCap: 1.0, maxTreesPerChunk: 40, streetProps: false, rainCount: 220 },
  medium: { chunkRadius: 3, shadowSize: 1024, shadows: true, anisotropy: 2, pixelRatioCap: 1.25, maxTreesPerChunk: 90, streetProps: true, rainCount: 480 },
  high: { chunkRadius: 4, shadowSize: 2048, shadows: true, anisotropy: 4, pixelRatioCap: 1.65, maxTreesPerChunk: 150, streetProps: true, rainCount: 860 },
  ultra: { chunkRadius: 5, shadowSize: 2048, shadows: true, anisotropy: 8, pixelRatioCap: 2.0, maxTreesPerChunk: 220, streetProps: true, rainCount: 1200 },
};

/**
 * Generates an authoritative Overpass QL query for the configured bounding box.
 * Users can paste this at https://overpass-turbo.eu and export as GeoJSON
 * to public/maps/Feni_5km.geojson (respecting ODbL attribution).
 */
export function buildFeniOverpassQuery(bounds = FENI_BOUNDS) {
  const b = `${bounds.south},${bounds.west},${bounds.north},${bounds.east}`;
  return `[out:json][timeout:60];
(
  way["building"](${b});
  relation["building"](${b});
  way["highway"](${b});
  way["waterway"](${b});
  way["natural"~"water|wood|scrub|wetland|grassland"](${b});
  relation["natural"="water"](${b});
  way["landuse"](${b});
  way["leisure"~"park|garden|playground"](${b});
  node["amenity"~"hospital|clinic|school|college|university|place_of_worship|marketplace|police|bus_station"](${b});
  way["amenity"~"hospital|clinic|school|college|university|place_of_worship|marketplace|police|bus_station"](${b});
  node["railway"="station"](${b});
);
out body;
>;
out skel qt;`;
}

export const GAME_HOOKS = {
  playerSpawn: { x: 0, y: 0, z: 0 },
  extractionPoints: [],
  lootAnchors: [],
  ghostPatrolNodes: [],
  // Deterministic seed anchored to Feni center coords (23.0068, 91.3965)
  worldSeed: 2300689139,
};
