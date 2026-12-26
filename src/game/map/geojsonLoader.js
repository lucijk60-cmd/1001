import { isInsideFeniBounds, lonLatToWorld, worldToChunkKey } from './geoCoord';

function projectRing(ring) {
  if (!Array.isArray(ring)) return null;
  const pts = [];
  for (const coord of ring) {
    if (!Array.isArray(coord) || coord.length < 2) continue;
    const [lon, lat] = coord;
    if (typeof lon !== 'number' || typeof lat !== 'number') continue;
    if (!isInsideFeniBounds(lon, lat)) continue;
    pts.push(lonLatToWorld(lon, lat));
  }
  return pts.length >= 2 ? pts : null;
}

/**
 * Loads genuine OpenStreetMap GeoJSON exported to /maps/Feni_5km.geojson.
 * Never invents fake buildings or landmarks when the file is missing or empty.
 */
export async function loadFeniGeoJSON(url = '/maps/Feni_5km.geojson') {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load GeoJSON (${res.status}): ${url}`);
  }

  // Guard against Vite/SPA HTML fallback returning HTTP 200 with index.html
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    throw new Error(`GeoJSON not found at ${url} (server returned HTML fallback)`);
  }

  const raw = await res.json();
  if (!raw || raw.type !== 'FeatureCollection' || !Array.isArray(raw.features)) {
    throw new Error(`Invalid GeoJSON FeatureCollection at ${url}`);
  }

  const features = raw.features;
  const chunks = new Map();
  const stats = {
    totalFeatures: features.length,
    buildings: 0,
    roads: 0,
    water: 0,
    landuse: 0,
    vegetation: 0,
    parks: 0,
    hasOsmData: features.length > 0,
  };

  const pushToChunk = (key, bucket, item) => {
    if (!chunks.has(key)) {
      chunks.set(key, {
        key,
        buildings: [],
        roads: [],
        water: [],
        landuse: [],
        vegetation: [],
        parks: [],
      });
    }
    chunks.get(key)[bucket].push(item);
  };

  for (const f of features) {
    const props = f.properties || {};
    const geom = f.geometry;
    if (!geom) continue;

    // For Polygon / MultiPolygon, use the outer ring (index 0) so inner holes are never extruded as solid buildings
    const rings = [];
    if (geom.type === 'Polygon' && Array.isArray(geom.coordinates[0])) {
      rings.push(geom.coordinates[0]);
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) {
        if (Array.isArray(poly?.[0])) rings.push(poly[0]);
      }
    } else if (geom.type === 'LineString') {
      rings.push(geom.coordinates);
    } else if (geom.type === 'MultiLineString') {
      for (const line of geom.coordinates) rings.push(line);
    }

    for (const ring of rings) {
      const pts = projectRing(ring);
      if (!pts) continue;

      const anchor = pts[0];
      const chunkKey = worldToChunkKey(anchor.x, anchor.z);

      if (props.building) {
        stats.buildings++;
        pushToChunk(chunkKey, 'buildings', { pts, props, id: f.id });
      } else if (props.highway) {
        stats.roads++;
        pushToChunk(chunkKey, 'roads', { pts, props, id: f.id });
      } else if (props.waterway || props.natural === 'water') {
        stats.water++;
        pushToChunk(chunkKey, 'water', { pts, props, id: f.id });
      } else if (props.leisure && /^(park|garden|playground)$/.test(props.leisure)) {
        stats.parks++;
        pushToChunk(chunkKey, 'parks', { pts, props, id: f.id });
      } else if (props.natural && /^(wood|scrub|wetland|grassland)$/.test(props.natural)) {
        stats.vegetation++;
        pushToChunk(chunkKey, 'vegetation', { pts, props, id: f.id });
      } else if (props.landuse) {
        stats.landuse++;
        pushToChunk(chunkKey, 'landuse', { pts, props, id: f.id });
      }
    }
  }

  return { chunks, stats };
}
