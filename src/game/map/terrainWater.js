import * as THREE from 'three';

function buildShapeWithHoles(pts, holes) {
  if (!pts || pts.length < 3) return null;
  const shape = new THREE.Shape();
  shape.moveTo(pts[0].x, -pts[0].z);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i].x, -pts[i].z);
  shape.closePath();

  if (Array.isArray(holes)) {
    for (const hPts of holes) {
      if (!hPts || hPts.length < 3) continue;
      const path = new THREE.Path();
      path.moveTo(hPts[0].x, -hPts[0].z);
      for (let j = 1; j < hPts.length; j++) path.lineTo(hPts[j].x, -hPts[j].z);
      path.closePath();
      shape.holes.push(path);
    }
  }
  return shape;
}

function createFlatPolygonMesh(pts, holes, mat, yOffset, sampleElevation) {
  const shape = buildShapeWithHoles(pts, holes);
  if (!shape) return null;
  const geo = new THREE.ShapeGeometry(shape, 1);
  geo.rotateX(-Math.PI / 2);

  if (sampleElevation) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const h = sampleElevation(pos.getX(i), pos.getZ(i));
      pos.setY(i, h + yOffset);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  } else {
    geo.translate(0, yOffset, 0);
  }

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function buildWaterwayRibbon(pts, halfW, mat, sampleElevation) {
  if (!pts || pts.length < 2) return null;
  const positions = [];
  const uvs = [];
  const indices = [];
  let accumLen = 0;

  for (let i = 0; i < pts.length; i++) {
    const curr = pts[i];
    if (i > 0) accumLen += Math.hypot(curr.x - pts[i - 1].x, curr.z - pts[i - 1].z);
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;

    const lx = curr.x - nx * halfW;
    const lz = curr.z - nz * halfW;
    const rx = curr.x + nx * halfW;
    const rz = curr.z + nz * halfW;
    const ly = (sampleElevation ? sampleElevation(lx, lz) : 0) + 0.05;
    const ry = (sampleElevation ? sampleElevation(rx, rz) : 0) + 0.05;

    positions.push(lx, ly, lz, rx, ry, rz);
    uvs.push(0, accumLen * 0.08, 1, accumLen * 0.08);

    if (i < pts.length - 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Renders genuine OSM landuse, parks, water polygons (with inner holes/islands),
 * and multi-point river/canal waterway ribbons aligned to the active DEM sampler.
 */
export function buildChunkTerrainWater(chunk, materials, sampleElevation = null) {
  const group = new THREE.Group();

  for (const item of chunk.landuse || []) {
    const type = String(item.props?.landuse || '');
    const isFarm = /^(farmland|farm|meadow|orchard|grass|greenfield)$/.test(type);
    const mesh = createFlatPolygonMesh(
      item.pts,
      item.holes,
      isFarm ? materials.farmland : materials.landuseUrban,
      0.02,
      sampleElevation
    );
    if (mesh) group.add(mesh);
  }

  for (const item of chunk.parks || []) {
    const mesh = createFlatPolygonMesh(item.pts, item.holes, materials.park, 0.03, sampleElevation);
    if (mesh) group.add(mesh);
  }

  for (const item of chunk.waterPolys || []) {
    const mesh = createFlatPolygonMesh(item.pts, item.holes, materials.water, 0.055, sampleElevation);
    if (mesh) group.add(mesh);
  }

  for (const item of chunk.waterways || []) {
    const wt = String(item.props?.waterway || '');
    const halfW = wt === 'river' ? 8.5 : wt === 'canal' ? 4.2 : 2.1;
    const ribbon = buildWaterwayRibbon(item.pts, halfW, materials.water, sampleElevation);
    if (ribbon) group.add(ribbon);
  }

  return group;
}

export function getGroundHeightAt(x = 0, z = 0, dem = null) {
  return dem ? dem.sampleElevation(x, z) : 0;
}
