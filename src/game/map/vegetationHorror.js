import * as THREE from 'three';

function pointInPolygon(x, z, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x;
    const zi = pts[i].z;
    const xj = pts[j].x;
    const zj = pts[j].z;
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function buildPalmCrownGeo() {
  const positions = [];
  const uvs = [];
  const indices = [];
  const frondCount = 6;
  const frondLen = 2.6;
  for (let f = 0; f < frondCount; f++) {
    const a = (f / frondCount) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const sideX = -sin;
    const sideZ = cos;
    const base = f * 4;
    const w = 0.42;
    positions.push(
      sideX * w * 0.35, 0.0, sideZ * w * 0.35,
      -sideX * w * 0.35, 0.0, -sideZ * w * 0.35,
      cos * frondLen * 0.65 + sideX * w, 0.25, sin * frondLen * 0.65 + sideZ * w,
      cos * frondLen * 0.65 - sideX * w, 0.25, sin * frondLen * 0.65 - sideZ * w
    );
    uvs.push(0, 0, 1, 0, 0, 1, 1, 1);
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates composite InstancedMesh Bangladesh tropical flora (curved coconut palms + rounded mango/banyan trees)
 * sampled deterministically inside genuine OSM vegetation/park polygons, plus roadside electric poles,
 * overhead power wires, and concrete streetlights along real mapped road polylines.
 */
export function buildChunkVegetationAndHorror(chunk, materials, lampPositions = [], options = {}) {
  const { maxTrees = 120, streetProps = true, sampleElevation = null } = options;
  const group = new THREE.Group();
  const sources = [...(chunk.vegetation || []), ...(chunk.parks || [])];

  // Collect deterministic tree coordinates inside real OSM vegetation/park polygons
  const treeCoords = [];
  for (let s = 0; s < sources.length && treeCoords.length < maxTrees; s++) {
    const pts = sources[s].pts;
    if (!pts || pts.length < 3) continue;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const spanX = Math.max(4, maxX - minX);
    const spanZ = Math.max(4, maxZ - minZ);
    const target = Math.min(18, Math.max(2, Math.floor((spanX * spanZ) / 260)));
    let added = 0;
    for (let attempt = 0; attempt < target * 3 && added < target && treeCoords.length < maxTrees; attempt++) {
      const rx = ((Math.sin((s + 1) * 12.9898 + attempt * 78.233) * 43758.5453) % 1 + 1) % 1;
      const rz = ((Math.sin((s + 1) * 41.1213 + attempt * 23.719) * 19583.2312) % 1 + 1) % 1;
      const x = minX + rx * spanX;
      const z = minZ + rz * spanZ;
      if (pointInPolygon(x, z, pts)) {
        treeCoords.push({ x, z, isPalm: (s + attempt) % 3 === 0, seed: s * 31 + attempt });
        added++;
      }
    }
  }

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // 1. Curved coconut palms (TubeGeometry trunk + arched frond crown)
  const palms = treeCoords.filter((t) => t.isPalm);
  if (palms.length > 0) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.24, 2.4, 0.08),
      new THREE.Vector3(0.55, 5.0, 0.16),
      new THREE.Vector3(0.85, 7.2, 0.22),
    ]);
    const trunkGeo = new THREE.TubeGeometry(curve, 7, 0.18, 6, false);
    const crownGeo = buildPalmCrownGeo();
    crownGeo.translate(0.85, 7.15, 0.22);

    const pTrunks = new THREE.InstancedMesh(trunkGeo, materials.trunk, palms.length);
    const pCrowns = new THREE.InstancedMesh(crownGeo, materials.palmFrond, palms.length);
    palms.forEach((p, idx) => {
      const y = sampleElevation ? sampleElevation(p.x, p.z) : 0;
      const sc = 0.8 + ((p.seed * 17) % 10) * 0.045;
      dummy.position.set(p.x, y, p.z);
      dummy.rotation.set(0, p.seed * 1.15, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      pTrunks.setMatrixAt(idx, dummy.matrix);
      pCrowns.setMatrixAt(idx, dummy.matrix);
      color.setHSL(0.29 + ((p.seed % 5) - 2) * 0.015, 0.42, 0.34);
      pCrowns.setColorAt(idx, color);
    });
    pTrunks.instanceMatrix.needsUpdate = true;
    pCrowns.instanceMatrix.needsUpdate = true;
    if (pCrowns.instanceColor) pCrowns.instanceColor.needsUpdate = true;
    pTrunks.computeBoundingSphere();
    pCrowns.computeBoundingSphere();
    group.add(pTrunks, pCrowns);
  }

  // 2. Rounded mango / banyan shade trees (distinct silhouette + tint variation)
  const broads = treeCoords.filter((t) => !t.isPalm);
  if (broads.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 2.8, 6);
    trunkGeo.translate(0, 1.4, 0);
    const crownGeo = new THREE.IcosahedronGeometry(2.15, 1);
    crownGeo.scale(1.18, 0.78, 1.12);
    crownGeo.translate(0, 3.65, 0);

    const bTrunks = new THREE.InstancedMesh(trunkGeo, materials.trunk, broads.length);
    const bCrowns = new THREE.InstancedMesh(crownGeo, materials.foliage, broads.length);
    broads.forEach((b, idx) => {
      const y = sampleElevation ? sampleElevation(b.x, b.z) : 0;
      const sc = 0.78 + ((b.seed * 13) % 10) * 0.055;
      dummy.position.set(b.x, y, b.z);
      dummy.rotation.set(0, b.seed * 0.85, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      bTrunks.setMatrixAt(idx, dummy.matrix);
      bCrowns.setMatrixAt(idx, dummy.matrix);
      color.setHSL(0.31 + ((b.seed % 7) - 3) * 0.012, 0.38, 0.28 + (b.seed % 3) * 0.03);
      bCrowns.setColorAt(idx, color);
    });
    bTrunks.instanceMatrix.needsUpdate = true;
    bCrowns.instanceMatrix.needsUpdate = true;
    if (bCrowns.instanceColor) bCrowns.instanceColor.needsUpdate = true;
    bTrunks.computeBoundingSphere();
    bCrowns.computeBoundingSphere();
    group.add(bTrunks, bCrowns);
  }

  // 3. Roadside concrete electric poles, cross-arms, overhead wires & streetlamps along real OSM roads
  if (streetProps) {
    const roadAnchors = [];
    for (const r of chunk.roads || []) {
      const pts = r.pts;
      if (!pts || pts.length < 2) continue;
      for (let i = 0; i < pts.length; i += 3) {
        if (roadAnchors.length >= 16) break;
        const a = pts[i];
        const b = pts[Math.min(pts.length - 1, i + 1)];
        const tx = b.x - a.x;
        const tz = b.z - a.z;
        const len = Math.hypot(tx, tz) || 1;
        const nx = -tz / len;
        const nz = tx / len;
        const isMajor = /^(motorway|trunk|primary|secondary|tertiary)$/.test(r.props?.highway || '');
        const off = isMajor ? 5.8 : 3.2;
        const px = a.x + nx * off;
        const pz = a.z + nz * off;
        const py = sampleElevation ? sampleElevation(px, pz) : 0;
        roadAnchors.push({ x: px, y: py, z: pz, yaw: Math.atan2(tx, tz), isMajor });
      }
    }

    if (roadAnchors.length > 0) {
      const poleGeo = new THREE.CylinderGeometry(0.08, 0.14, 6.2, 6);
      poleGeo.translate(0, 3.1, 0);
      const armGeo = new THREE.BoxGeometry(1.4, 0.12, 0.12);
      armGeo.translate(0, 5.7, 0);
      const bulbGeo = new THREE.SphereGeometry(0.2, 6, 6);

      const poles = new THREE.InstancedMesh(poleGeo, materials.lampPole, roadAnchors.length);
      const arms = new THREE.InstancedMesh(armGeo, materials.lampPole, roadAnchors.length);
      const bulbs = new THREE.InstancedMesh(bulbGeo, materials.lampBulb, roadAnchors.length);

      roadAnchors.forEach((a, idx) => {
        dummy.position.set(a.x, a.y, a.z);
        dummy.rotation.set(0, a.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poles.setMatrixAt(idx, dummy.matrix);
        arms.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(a.x, a.y + 4.9, a.z);
        dummy.updateMatrix();
        bulbs.setMatrixAt(idx, dummy.matrix);

        if (lampPositions.length < 24 && a.isMajor) {
          lampPositions.push({ x: a.x, y: a.y + 4.9, z: a.z });
        }
      });

      poles.instanceMatrix.needsUpdate = true;
      arms.instanceMatrix.needsUpdate = true;
      bulbs.instanceMatrix.needsUpdate = true;
      poles.computeBoundingSphere();
      arms.computeBoundingSphere();
      bulbs.computeBoundingSphere();
      group.add(poles, arms, bulbs);

      // Subtle catenary overhead wires linking nearby roadside poles
      const wireVerts = [];
      for (let i = 0; i < roadAnchors.length - 1; i++) {
        const p0 = roadAnchors[i];
        const p1 = roadAnchors[i + 1];
        const d = Math.hypot(p1.x - p0.x, p1.z - p0.z);
        if (d < 4 || d > 52) continue;
        const midX = (p0.x + p1.x) * 0.5;
        const midZ = (p0.z + p1.z) * 0.5;
        const midY = (p0.y + p1.y) * 0.5 + 5.7 - Math.min(1.2, d * 0.025);
        wireVerts.push(p0.x, p0.y + 5.7, p0.z, midX, midY, midZ, midX, midY, midZ, p1.x, p1.y + 5.7, p1.z);
      }
      if (wireVerts.length > 0) {
        const wireGeo = new THREE.BufferGeometry();
        wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wireVerts, 3));
        group.add(new THREE.LineSegments(wireGeo, materials.wireMat));
      }
    }
  }

  return group;
}
