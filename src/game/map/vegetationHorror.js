import * as THREE from 'three';

/**
 * Generates instanced trees from genuine OSM vegetation/park polygons and streetlamp anchors
 * from road vertices. Never allocates per-house PointLights — lamp positions feed a small pool in FeniMap.
 */
export function buildChunkVegetationAndHorror(chunk, materials, lampPositions = []) {
  const group = new THREE.Group();
  const sources = [...(chunk.vegetation || []), ...(chunk.parks || [])];
  const treeCount = Math.min(sources.length, 180);

  if (treeCount > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 2.2, 5);
    const crownGeo = new THREE.ConeGeometry(1.4, 3.6, 6);
    const trunks = new THREE.InstancedMesh(trunkGeo, materials.trunk, treeCount);
    const crowns = new THREE.InstancedMesh(crownGeo, materials.foliage, treeCount);
    trunks.castShadow = false;
    crowns.castShadow = false;

    const dummy = new THREE.Object3D();
    let idx = 0;
    for (const item of sources) {
      if (idx >= treeCount) break;
      const p = item.pts[0];
      if (!p) continue;
      const scale = 0.75 + ((idx * 17) % 10) * 0.12;
      dummy.position.set(p.x, 1.1 * scale, p.z);
      dummy.scale.set(scale, scale, scale);
      dummy.rotation.y = idx * 0.9;
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x, 3.2 * scale, p.z);
      dummy.updateMatrix();
      crowns.setMatrixAt(idx, dummy.matrix);
      idx++;
    }
    trunks.count = idx;
    crowns.count = idx;
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    group.add(trunks, crowns);
  }

  // Sparse roadside horror lamps (positions only — pooled PointLights live in FeniMap.jsx)
  const lamps = (chunk.roads || []).filter((_, i) => i % 14 === 0).slice(0, 8);
  if (lamps.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 4.5, 5);
    const bulbGeo = new THREE.SphereGeometry(0.22, 6, 6);
    const poles = new THREE.InstancedMesh(poleGeo, materials.lampPole, lamps.length);
    const bulbs = new THREE.InstancedMesh(bulbGeo, materials.lampBulb, lamps.length);
    const dummy = new THREE.Object3D();

    lamps.forEach((r, idx) => {
      const p = r.pts[0];
      if (!p) return;
      dummy.position.set(p.x + 2.5, 2.25, p.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x + 2.5, 4.55, p.z);
      dummy.updateMatrix();
      bulbs.setMatrixAt(idx, dummy.matrix);

      lampPositions.push({ x: p.x + 2.5, y: 4.55, z: p.z });
    });
    poles.instanceMatrix.needsUpdate = true;
    bulbs.instanceMatrix.needsUpdate = true;
    group.add(poles, bulbs);
  }

  return group;
}
