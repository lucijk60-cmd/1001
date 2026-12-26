import { FENI_BOUNDS } from './feniConfig';

const EARTH_RADIUS_M = 6378137;
const DEG2RAD = Math.PI / 180;

const centerLatRad = FENI_BOUNDS.center.lat * DEG2RAD;
const metersPerLat = EARTH_RADIUS_M * DEG2RAD;
const metersPerLon = EARTH_RADIUS_M * Math.cos(centerLatRad) * DEG2RAD;

// Scale real meter span to exact 5000m playable square to prevent edge gaps
const rawSpanX = (FENI_BOUNDS.east - FENI_BOUNDS.west) * metersPerLon;
const rawSpanZ = (FENI_BOUNDS.north - FENI_BOUNDS.south) * metersPerLat;
const scaleX = FENI_BOUNDS.sizeMeters / rawSpanX;
const scaleZ = FENI_BOUNDS.sizeMeters / rawSpanZ;

export function lonLatToWorld(lon, lat) {
  const dx = (lon - FENI_BOUNDS.center.lon) * metersPerLon * scaleX;
  // -Z points North in Three.js so compass and map alignment stay accurate
  const dz = -(lat - FENI_BOUNDS.center.lat) * metersPerLat * scaleZ;
  return { x: dx, z: dz };
}

export function isInsideFeniBounds(lon, lat) {
  return (
    lon >= FENI_BOUNDS.west &&
    lon <= FENI_BOUNDS.east &&
    lat >= FENI_BOUNDS.south &&
    lat <= FENI_BOUNDS.north
  );
}

export function worldToChunkKey(x, z) {
  const half = FENI_BOUNDS.sizeMeters / 2;
  const cx = Math.floor((x + half) / FENI_BOUNDS.chunkSizeMeters);
  const cz = Math.floor((z + half) / FENI_BOUNDS.chunkSizeMeters);
  return `${cx},${cz}`;
}
