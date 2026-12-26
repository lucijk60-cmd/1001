import * as THREE from 'three';

function createFlatPolygonMesh(pts, mat, yOffset) {
  if (pts.length < 3) return null;
  const shape = new THREE.Shape();
  shape.moveTo(pts[0].x, -pts[0].z);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i].x, -pts[i].z);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape, 1);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = yOffset;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Renders genuine OSM water/canals, parks, and landuse polygons inside a chunk.
 * Empty chunks simply reveal the base ground plane without inventing fake features.
 */
export function buildChunkTerrainWater(chunk, materials) {
  const group = new THREE.Group();

  for (const item of chunk.landuse || []) {
    const type = String(item.props?.landuse || '');
    const isFarm = /^(farmland|farm|meadow|orchard|grass)$/.test(type);
    const mesh = createFlatPolygonMesh(
      item.pts,
      isFarm ? materials.farmland : materials.landuseUrban,
      0.02
    );
    if (mesh) group.add(mesh);
  }

  for (const item of chunk.parks || []) {
    const mesh = createFlatPolygonMesh(item.pts, materials.park, 0.03);
    if (mesh) group.add(mesh);
  }

  for (const item of chunk.water || []) {
    if (item.pts.length >= 3) {
      const mesh = createFlatPolygonMesh(item.pts, materials.water, 0.05);
      if (mesh) group.add(mesh);
    } else if (item.pts.length === 2) {
      // Narrow canal/stream represented as a thin ribbon
      const [a, b] = item.pts;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      const halfW = item.props?.waterway === 'river' ? 6 : 2.2;
      const positions = [
        a.x - nx * halfW, 0.05, a.z - nz * halfW,
        a.x + nx * halfW, 0.05, a.z + nz * halfW,
        b.x - nx * halfW, 0.05, b.z - nz * halfW,
        b.x + nx * halfW, 0.05, b.z + nz * halfW,
      ];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex([0, 1, 2, 1, 3, 2]);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, materials.water);
      group.add(mesh);
    }
  }

  return group;
}

export function getGroundHeightAt() {
  // Flat OSM base + hook for future DEM heightmap / raycast query
  return 0;
}
