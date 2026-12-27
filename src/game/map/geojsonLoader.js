import {
  clampWorldPoint,
  clipPolylineToBounds,
  getChunkKeysForPoints,
  isInsideFeniBounds,
  lonLatToWorld,
  worldToChunkKey,
} from './geoCoord';

function projectRawCoords(coords) {
  if (!Array.isArray(coords)) return [];
  const pts = [];
  for (const coord of coords) {
    if (!Array.isArray(coord) || coord.length < 2) continue;
    const [lon, lat] = coord;
    if (typeof lon !== 'number' || typeof lat !== 'number') continue;
    pts.push(lonLatToWorld(lon, lat));
  }
  return pts;
}

function projectPolygonRing(ring) {
  const raw = projectRawCoords(ring);
  if (raw.length < 3) return null;
  let insideCount = 0;
  for (const coord of ring) {
    if (Array.isArray(coord) && isInsideFeniBounds(coord[0], coord[1])) insideCount++;
  }
  if (insideCount === 0) return null;
  return raw.map((p) => clampWorldPoint(p.x, p.z));
}

function polygonCentroid(pts) {
  let sx = 0;
  let sz = 0;
  for (const p of pts) {
    sx += p.x;
    sz += p.z;
  }
  const n = Math.max(1, pts.length);
  return { x: sx / n, z: sz / n };
}

function getOrCreateChunk(chunks, key) {
  let c = chunks.get(key);
  if (!c) {
    c = {
      key,
      buildings: [],
      roads: [],
      waterPolys: [],
      waterways: [],
      landuse: [],
      vegetation: [],
      parks: [],
      landmarks: [],
    };
    chunks.set(key, c);
  }
  return c;
}

function classifyLandmark(props) {
  const amenity = String(props.amenity || '');
  if (/^(hospital|clinic)$/.test(amenity)) return 'hospital';
  if (/^(school|college|university)$/.test(amenity)) return 'school';
  if (amenity === 'place_of_worship') return props.religion === 'muslim' ? 'mosque' : 'worship';
  if (amenity === 'marketplace') return 'market';
  if (amenity === 'bus_station' || props.railway === 'station') return 'transit';
  if (amenity === 'police') return 'police';
  return null;
}

/**
 * Parses a genuine OpenStreetMap GeoJSON FeatureCollection into chunked 250m buckets.
 * Preserves polygon inner holes, clips long roads/canals across chunk boundaries,
 * extracts real OSM-named landmarks ONLY (never invents names or coordinates),
 * and accurately counts measured vs estimated building heights.
 */
export function parseFeniGeoJSON(raw, sourceLabel = 'OSM GeoJSON') {
  if (!raw || raw.type !== 'FeatureCollection' || !Array.isArray(raw.features)) {
    throw new Error(`Invalid GeoJSON FeatureCollection (${sourceLabel})`);
  }

  const features = raw.features;
  const chunks = new Map();
  const landmarks = [];
  const seenLandmarkKeys = new Set();

  const stats = {
    sourceLabel,
    attribution: '© OpenStreetMap contributors (ODbL)',
    totalFeatures: features.length,
    buildings: 0,
    measuredHeights: 0,
    estimatedHeights: 0,
    roads: 0,
    bridges: 0,
    water: 0,
    waterways: 0,
    landuse: 0,
    vegetation: 0,
    parks: 0,
    landmarks: 0,
    hasOsmData: features.length > 0,
  };

  const registerLandmark = (props, x, z, id) => {
    const kind = classifyLandmark(props);
    const realName = typeof props.name === 'string' && props.name.trim().length > 0 ? props.name.trim() : null;
    if (!kind || !realName) return;
    const dedupeKey = `${kind}:${realName.toLowerCase()}:${Math.round(x / 30)}:${Math.round(z / 30)}`;
    if (seenLandmarkKeys.has(dedupeKey)) return;
    seenLandmarkKeys.add(dedupeKey);
    const lm = { id: String(id || dedupeKey), name: realName, kind, x, z };
    landmarks.push(lm);
    getOrCreateChunk(chunks, worldToChunkKey(x, z)).landmarks.push(lm);
    stats.landmarks++;
  };

  for (let fi = 0; fi < features.length; fi++) {
    const f = features[fi];
    if (!f || !f.geometry) continue;
    const props = f.properties || {};
    const geom = f.geometry;
    const fid = f.id ?? `f_${fi}`;

    // Point POIs (only real OSM-named facilities)
    if (geom.type === 'Point' && Array.isArray(geom.coordinates)) {
      const [lon, lat] = geom.coordinates;
      if (typeof lon === 'number' && typeof lat === 'number' && isInsideFeniBounds(lon, lat)) {
        const p = lonLatToWorld(lon, lat);
        registerLandmark(props, p.x, p.z, fid);
      }
      continue;
    }

    // LineString / MultiLineString: Roads & Waterways (clipped + multi-chunk indexed!)
    if (geom.type === 'LineString' || geom.type === 'MultiLineString') {
      const lines = geom.type === 'LineString' ? [geom.coordinates] : geom.coordinates;
      for (const line of lines) {
        const worldPts = projectRawCoords(line);
        const clippedRuns = clipPolylineToBounds(worldPts);
        for (const pts of clippedRuns) {
          if (pts.length < 2) continue;
          const keys = getChunkKeysForPoints(pts);
          if (props.highway) {
            stats.roads++;
            if (props.bridge === 'yes') stats.bridges++;
            for (const key of keys) {
              getOrCreateChunk(chunks, key).roads.push({ pts, props, id: fid });
            }
          } else if (props.waterway) {
            stats.waterways++;
            for (const key of keys) {
              getOrCreateChunk(chunks, key).waterways.push({ pts, props, id: fid });
            }
          }
        }
      }
      continue;
    }

    // Polygon / MultiPolygon: Buildings (with holes), Water bodies, Parks, Vegetation, Landuse
    if (geom.type === 'Polygon' || geom.type === 'MultiPolygon') {
      const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
      for (const poly of polys) {
        if (!Array.isArray(poly) || !Array.isArray(poly[0])) continue;
        const outer = projectPolygonRing(poly[0]);
        if (!outer) continue;
        const holes = [];
        for (let hi = 1; hi < poly.length; hi++) {
          const hole = projectPolygonRing(poly[hi]);
          if (hole && hole.length >= 3) holes.push(hole);
        }

        const center = polygonCentroid(outer);
        const chunkKey = worldToChunkKey(center.x, center.z);
        registerLandmark(props, center.x, center.z, fid);

        if (props.building) {
          stats.buildings++;
          const hasHeight =
            (props.height && !Number.isNaN(parseFloat(String(props.height)))) ||
            (props['building:levels'] && !Number.isNaN(parseFloat(String(props['building:levels']))));
          if (hasHeight) stats.measuredHeights++;
          else stats.estimatedHeights++;
          getOrCreateChunk(chunks, chunkKey).buildings.push({ pts: outer, holes, props, id: fid });
        } else if (props.waterway || props.natural === 'water') {
          stats.water++;
          const keys = getChunkKeysForPoints(outer, 6);
          for (const key of keys) {
            getOrCreateChunk(chunks, key).waterPolys.push({ pts: outer, holes, props, id: fid });
          }
        } else if (props.leisure && /^(park|garden|playground|pitch)$/.test(props.leisure)) {
          stats.parks++;
          getOrCreateChunk(chunks, chunkKey).parks.push({ pts: outer, holes, props, id: fid });
        } else if (props.natural && /^(wood|scrub|wetland|grassland|tree_row)$/.test(props.natural)) {
          stats.vegetation++;
          getOrCreateChunk(chunks, chunkKey).vegetation.push({ pts: outer, holes, props, id: fid });
        } else if (props.landuse) {
          stats.landuse++;
          getOrCreateChunk(chunks, chunkKey).landuse.push({ pts: outer, holes, props, id: fid });
        }
      }
    }
  }

  return { chunks, landmarks, stats };
}

/**
 * Loads genuine OpenStreetMap GeoJSON exported to /maps/Feni_5km.geojson.
 * Never invents fake buildings, road names, or landmarks when the file is missing.
 */
export async function loadFeniGeoJSON(url = '/maps/Feni_5km.geojson') {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load GeoJSON (${res.status}): ${url}`);
  }
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    throw new Error(`GeoJSON not found at ${url} (server returned HTML fallback)`);
  }
  const raw = await res.json();
  return parseFeniGeoJSON(raw, url);
}
