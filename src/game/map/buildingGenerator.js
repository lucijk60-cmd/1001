import * as THREE from 'three';

function estimateHeight(props, area) {
  if (props.height) {
    const parsed = parseFloat(String(props.height).replace(/[^\d.]/g, ''));
    if (!Number.isNaN(parsed) && parsed > 1.5 && parsed < 180) return parsed;
  }
  if (props['building:levels']) {
    const levels = parseFloat(props['building:levels']);
    if (!Number.isNaN(levels) && levels > 0) return Math.min(levels * 3.2, 120);
  }
  const type = props.building;
  if (type === 'commercial' || type === 'retail') return area > 250 ? 12 : 6.5;
  if (type === 'industrial' || type === 'warehouse') return 8.5;
  if (type === 'hut' || type === 'shed') return 3.2;
  // Village homes vs typical urban footprints
  return area < 70 ? 4.2 : 7.5 + (Math.abs(area * 13) % 9);
}

function polygonArea(pts) {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.z - b.x * a.z;
  }
  return Math.abs(sum) * 0.5;
}

export function buildChunkBuildings(buildings, materials, colliders, options = {}) {
  const { lodLevel = 0, horrorHooks = null } = options;
  const group = new THREE.Group();

  for (let i = 0; i < buildings.length; i++) {
    const { pts, props } = buildings[i];
    if (pts.length < 3) continue;
    const area = polygonArea(pts);
    if (area < 4) continue;

    const height = estimateHeight(props, area);
    const shape = new THREE.Shape();
    shape.moveTo(pts[0].x, -pts[0].z);
    for (let k = 1; k < pts.length; k++) shape.lineTo(pts[k].x, -pts[k].z);
    shape.closePath();

    const isCommercial = /^(commercial|retail|supermarket)$/.test(props.building);
    const isAbandoned = props.abandoned === 'yes' || (i % 19 === 0 && area < 140);
    const wallMat = isAbandoned
      ? materials.abandonedWall
      : isCommercial
        ? materials.commercialWall
        : materials.residentialWall;

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: false,
      curveSegments: 1,
    });
    geo.rotateX(-Math.PI / 2);

    const mesh = new THREE.Mesh(geo, wallMat);
    mesh.castShadow = lodLevel === 0;
    mesh.receiveShadow = true;
    group.add(mesh);

    // LOD 0 roof cap
    if (lodLevel === 0 && area > 20) {
      const capGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false });
      capGeo.rotateX(-Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, materials.roof);
      cap.position.y = height;
      group.add(cap);
    }

    // Bounding box collision registered into SpatialMapIndex
    const box = new THREE.Box3().setFromObject(mesh);
    colliders.push({
      minX: box.min.x,
      maxX: box.max.x,
      minZ: box.min.z,
      maxZ: box.max.z,
      height,
    });

    if (isAbandoned && horrorHooks) {
      horrorHooks.push({
        x: (box.min.x + box.max.x) * 0.5,
        z: (box.min.z + box.max.z) * 0.5,
      });
    }
  }

  return group;
}

/** Disposes chunk geometries cleanly on unload/LOD swap so Android RAM does not leak. */
export function disposeChunkGroup(group) {
  if (!group) return;
  group.traverse((obj) => {
    if (obj.geometry && typeof obj.geometry.dispose === 'function') {
      obj.geometry.dispose();
    }
  });
}
