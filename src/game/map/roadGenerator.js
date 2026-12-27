import * as THREE from 'three';

const ROAD_WIDTHS = {
  motorway: 14,
  trunk: 12,
  primary: 10.5,
  secondary: 8.8,
  tertiary: 7.2,
  unclassified: 5.8,
  residential: 5.4,
  service: 4.0,
  footway: 1.9,
  path: 1.5,
};

function buildRibbon(pts, width, yOffset, mat, sampleElevation, tileLength = 12, isBridge = false) {
  const positions = [];
  const uvs = [];
  const indices = [];
  let accumLen = 0;
  const halfW = width * 0.5;
  const bridgeLift = isBridge ? 1.85 : 0;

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
    const ly = (sampleElevation ? sampleElevation(lx, lz) : 0) + yOffset + bridgeLift;
    const ry = (sampleElevation ? sampleElevation(rx, rz) : 0) + yOffset + bridgeLift;

    positions.push(lx, ly, lz, rx, ry, rz);
    uvs.push(0, accumLen / tileLength, 1, accumLen / tileLength);

    if (i < pts.length - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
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
 * Generates UV-mapped asphalt roads, concrete shoulder/drainage curbs on major highways,
 * and elevated bridge decks on OSM-tagged bridges (props.bridge === 'yes').
 */
export function buildChunkRoads(roads, materials, sampleElevation = null) {
  const group = new THREE.Group();
  for (const { pts, props } of roads) {
    if (!pts || pts.length < 2) continue;
    const hw = props?.highway || 'residential';
    const width = ROAD_WIDTHS[hw] || 4.8;
    const isMajor = /^(motorway|trunk|primary|secondary|tertiary)$/.test(hw);
    const isBridge = props?.bridge === 'yes';

    // Concrete curb / drainage apron under major roads
    if (isMajor) {
      const curbMesh = buildRibbon(pts, width + 1.6, 0.065, materials.concreteCurb, sampleElevation, 8, isBridge);
      group.add(curbMesh);
    }

    const roadMesh = buildRibbon(
      pts,
      width,
      isMajor ? 0.095 : 0.08,
      isMajor ? materials.roadMain : materials.roadAlley,
      sampleElevation,
      isMajor ? 11 : 7,
      isBridge
    );
    group.add(roadMesh);
  }
  return group;
}
