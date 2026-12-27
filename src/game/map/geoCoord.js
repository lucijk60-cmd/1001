import { FENI_BOUNDS } from './feniConfig';

const EARTH_RADIUS_M = 6378137;
const DEG2RAD = Math.PI / 180;

const centerLatRad = FENI_BOUNDS.center.lat * DEG2RAD;
const metersPerLat = EARTH_RADIUS_M * DEG2RAD;
const metersPerLon = EARTH_RADIUS_M * Math.cos(centerLatRad) * DEG2RAD;

// True meter span of the configured geographic bounding box
export const RAW_SPAN_X_M = (FENI_BOUNDS.east - FENI_BOUNDS.west) * metersPerLon;
export const RAW_SPAN_Z_M = (FENI_BOUNDS.north - FENI_BOUNDS.south) * metersPerLat;
const scaleX = FENI_BOUNDS.sizeMeters / RAW_SPAN_X_M;
const scaleZ = FENI_BOUNDS.sizeMeters / RAW_SPAN_Z_M;

export function lonLatToWorld(lon, lat) {
  const dx = (lon - FENI_BOUNDS.center.lon) * metersPerLon * scaleX;
  // -Z points North in Three.js so compass and north-up map alignment stay accurate
  const dz = -(lat - FENI_BOUNDS.center.lat) * metersPerLat * scaleZ;
  return { x: dx, z: dz };
}

export function worldToLonLat(x, z) {
  const lon = FENI_BOUNDS.center.lon + x / (metersPerLon * scaleX);
  const lat = FENI_BOUNDS.center.lat - z / (metersPerLat * scaleZ);
  return { lon, lat };
}

export function isInsideFeniBounds(lon, lat) {
  return (
    lon >= FENI_BOUNDS.west &&
    lon <= FENI_BOUNDS.east &&
    lat >= FENI_BOUNDS.south &&
    lat <= FENI_BOUNDS.north
  );
}

export function clampWorldPoint(x, z) {
  const half = FENI_BOUNDS.sizeMeters * 0.5;
  return {
    x: Math.max(-half, Math.min(half, x)),
    z: Math.max(-half, Math.min(half, z)),
  };
}

export function worldToChunkCoords(x, z) {
  const half = FENI_BOUNDS.sizeMeters * 0.5;
  const cx = Math.floor((x + half) / FENI_BOUNDS.chunkSizeMeters);
  const cz = Math.floor((z + half) / FENI_BOUNDS.chunkSizeMeters);
  return { cx, cz };
}

export function worldToChunkKey(x, z) {
  const { cx, cz } = worldToChunkCoords(x, z);
  return `${cx},${cz}`;
}

export function chunkKeyToWorldCenter(key) {
  const [cx, cz] = key.split(',').map(Number);
  const half = FENI_BOUNDS.sizeMeters * 0.5;
  return {
    x: (cx + 0.5) * FENI_BOUNDS.chunkSizeMeters - half,
    z: (cz + 0.5) * FENI_BOUNDS.chunkSizeMeters - half,
  };
}

/**
 * Returns every 250m chunk key overlapped by a polyline bounding box.
 * Ensures long highways and canals spanning multiple chunks stay rendered in every chunk they cross.
 */
export function getChunkKeysForPoints(pts, maxSpanChunks = 24) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const c0 = worldToChunkCoords(minX, minZ);
  const c1 = worldToChunkCoords(maxX, maxZ);
  const keys = [];
  const xEnd = Math.min(c1.cx, c0.cx + maxSpanChunks);
  const zEnd = Math.min(c1.cz, c0.cz + maxSpanChunks);
  for (let cx = c0.cx; cx <= xEnd; cx++) {
    for (let cz = c0.cz; cz <= zEnd; cz++) {
      keys.push(`${cx},${cz}`);
    }
  }
  return keys;
}

/**
 * Cohen-Sutherland-style segment clamping against [-half, +half] world bounds
 * so roads entering/exiting the 5km Feni bbox never drop vertices or warp diagonally.
 */
export function clipPolylineToBounds(pts) {
  if (!pts || pts.length < 2) return [];
  const half = FENI_BOUNDS.sizeMeters * 0.5;
  const inside = (p) => p.x >= -half && p.x <= half && p.z >= -half && p.z <= half;

  const clipSegment = (a, b) => {
    let t0 = 0;
    let t1 = 1;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const checks = [
      [-dx, a.x + half],
      [dx, half - a.x],
      [-dz, a.z + half],
      [dz, half - a.z],
    ];
    for (const [p, q] of checks) {
      if (Math.abs(p) < 1e-9) {
        if (q < 0) return null;
      } else {
        const r = q / p;
        if (p < 0) {
          if (r > t1) return null;
          if (r > t0) t0 = r;
        } else {
          if (r < t0) return null;
          if (r < t1) t1 = r;
        }
      }
    }
    return [
      { x: a.x + t0 * dx, z: a.z + t0 * dz },
      { x: a.x + t1 * dx, z: a.z + t1 * dz },
    ];
  };

  const runs = [];
  let current = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const seg = clipSegment(pts[i], pts[i + 1]);
    if (!seg) {
      if (current.length >= 2) runs.push(current);
      current = [];
      continue;
    }
    const [p0, p1] = seg;
    if (current.length === 0) {
      current.push(p0, p1);
    } else {
      const last = current[current.length - 1];
      if (Math.hypot(last.x - p0.x, last.z - p0.z) > 0.25) {
        runs.push(current);
        current = [p0, p1];
      } else {
        current.push(p1);
      }
    }
    if (!inside(pts[i + 1])) {
      runs.push(current);
      current = [];
    }
  }
  if (current.length >= 2) runs.push(current);
  return runs;
}
