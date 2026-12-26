import * as THREE from 'three';

const ROAD_WIDTHS = {
  motorway: 14,
  trunk: 12,
  primary: 10,
  secondary: 8.5,
  tertiary: 7,
  residential: 5.5,
  service: 4,
  footway: 1.8,
  path: 1.4,
};

export function buildChunkRoads(roads, materials) {
  const group = new THREE.Group();
  for (const { pts, props } of roads) {
    if (pts.length < 2) continue;
    const hw = props.highway;
    const width = ROAD_WIDTHS[hw] || 4.5;
    const isMajor = /^(motorway|trunk|primary|secondary|tertiary)$/.test(hw);
    const mat = isMajor ? materials.roadMain : materials.roadAlley;
    const positions = [];
    const indices = [];

    for (let i = 0; i < pts.length; i++) {
      const curr = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len;
      const nz = tx / len;
      const halfW = width * 0.5;
      positions.push(curr.x - nx * halfW, 0.08, curr.z - nz * halfW);
      positions.push(curr.x + nx * halfW, 0.08, curr.z + nz * halfW);
      if (i < pts.length - 1) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
