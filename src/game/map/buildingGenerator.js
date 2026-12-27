import * as THREE from 'three';

function resolveHeightInfo(props, area) {
  if (props.height) {
    const parsed = parseFloat(String(props.height).replace(/[^\d.]/g, ''));
    if (!Number.isNaN(parsed) && parsed > 1.5 && parsed < 180) {
      return { height: parsed, source: 'osm_height' };
    }
  }
  if (props['building:levels']) {
    const levels = parseFloat(String(props['building:levels']));
    if (!Number.isNaN(levels) && levels > 0) {
      return { height: Math.min(levels * 3.2, 120), source: 'osm_levels' };
    }
  }
  const type = String(props.building || '');
  const amenity = String(props.amenity || '');
  if (type === 'mosque' || (amenity === 'place_of_worship' && props.religion === 'muslim')) {
    return { height: area > 220 ? 11.0 : 8.5, source: 'estimated_class' };
  }
  if (/^(hospital|clinic)$/.test(amenity) || type === 'hospital') {
    return { height: area > 350 ? 16.0 : 10.5, source: 'estimated_class' };
  }
  if (/^(school|college|university)$/.test(amenity) || /^(school|college|university)$/.test(type)) {
    return { height: 10.2, source: 'estimated_class' };
  }
  if (/^(commercial|retail|supermarket|shop)$/.test(type)) {
    return { height: area > 260 ? 12.8 : 7.0, source: 'estimated_class' };
  }
  if (/^(apartments)$/.test(type)) {
    return { height: 14.5 + (Math.abs(Math.round(area)) % 8), source: 'estimated_class' };
  }
  if (/^(industrial|warehouse)$/.test(type)) {
    return { height: 8.5, source: 'estimated_class' };
  }
  if (/^(hut|shed|garage|kiosk)$/.test(type)) {
    return { height: 3.3, source: 'estimated_class' };
  }
  // Typical Bangladesh residential tin-shed vs brick/concrete urban building
  return { height: area < 72 ? 4.4 : 7.4 + (Math.abs(Math.round(area * 13)) % 9), source: 'estimated_class' };
}

function classifyBuilding(props, area, idx) {
  const type = String(props.building || '');
  const amenity = String(props.amenity || '');
  if (props.abandoned === 'yes' || props.ruins === 'yes') return 'abandoned';
  if (type === 'mosque' || (amenity === 'place_of_worship' && props.religion === 'muslim')) return 'mosque';
  if (/^(hospital|clinic|school|college|university)$/.test(amenity) || /^(hospital|school|college|university|public)$/.test(type)) {
    return 'institutional';
  }
  if (/^(industrial|warehouse)$/.test(type)) return 'warehouse';
  if (/^(commercial|retail|supermarket|shop|office)$/.test(type)) return 'commercial';
  if (type === 'apartments' || area > 210) return 'apartment';
  if (idx % 27 === 0 && area < 120) return 'abandoned';
  return 'residential';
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

function buildFootprintShape(pts, holes) {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0].x, -pts[0].z);
  for (let k = 1; k < pts.length; k++) shape.lineTo(pts[k].x, -pts[k].z);
  shape.closePath();

  if (Array.isArray(holes)) {
    for (const hPts of holes) {
      if (!hPts || hPts.length < 3) continue;
      const hole = new THREE.Path();
      hole.moveTo(hPts[0].x, -hPts[0].z);
      for (let j = 1; j < hPts.length; j++) hole.lineTo(hPts[j].x, -hPts[j].z);
      hole.closePath();
      shape.holes.push(hole);
    }
  }
  return shape;
}

/**
 * Extrudes real OSM building footprints across 7 Bangladesh architectural categories:
 * residential, apartment, commercial, institutional (hospital/school), mosque, warehouse, abandoned.
 * Respects inner courtyard holes, places buildings flush on DEM terrain height,
 * adds realistic parapets, water tanks, tin roofs, and mosque domes/minarets at LOD 0.
 */
export function buildChunkBuildings(buildings, materials, colliders, options = {}) {
  const { lodLevel = 0, horrorHooks = null, sampleElevation = null } = options;
  const group = new THREE.Group();

  const wallMatMap = {
    residential: materials.residentialWall,
    apartment: materials.apartmentWall,
    commercial: materials.commercialWall,
    institutional: materials.institutionalWall,
    mosque: materials.mosqueWall,
    warehouse: materials.warehouseWall,
    abandoned: materials.abandonedWall,
  };

  // Shared accent geometries inside chunk (disposed by disposeChunkGroup safely via flag)
  const tankGeo = lodLevel === 0 ? new THREE.CylinderGeometry(0.68, 0.68, 1.15, 8) : null;
  const domeGeo = lodLevel === 0 ? new THREE.SphereGeometry(2.3, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52) : null;
  const minaretGeo = lodLevel === 0 ? new THREE.CylinderGeometry(0.32, 0.45, 7.5, 8) : null;

  for (let i = 0; i < buildings.length; i++) {
    const { pts, holes, props } = buildings[i];
    if (!pts || pts.length < 3) continue;
    const area = polygonArea(pts);
    if (area < 5) continue;

    const category = classifyBuilding(props || {}, area, i);
    const { height, source } = resolveHeightInfo(props || {}, area);
    const shape = buildFootprintShape(pts, holes);

    // Sample DEM ground elevation at building center
    let cx = 0;
    let cz = 0;
    for (const p of pts) {
      cx += p.x;
      cz += p.z;
    }
    cx /= pts.length;
    cz /= pts.length;
    const baseY = sampleElevation ? sampleElevation(cx, cz) : 0;

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: false,
      curveSegments: 1,
    });
    geo.rotateX(-Math.PI / 2);

    const mesh = new THREE.Mesh(geo, wallMatMap[category] || materials.residentialWall);
    mesh.position.y = baseY;
    mesh.castShadow = lodLevel === 0;
    mesh.receiveShadow = true;
    mesh.userData.heightSource = source;
    mesh.userData.buildingCategory = category;
    group.add(mesh);

    // LOD 0 architectural roof & silhouette details
    if (lodLevel === 0 && area > 18) {
      const roofMat =
        category === 'warehouse'
          ? materials.tinRoofRust
          : category === 'residential' && area < 78
            ? i % 2 === 0
              ? materials.tinRoofBlue
              : materials.tinRoofRust
            : materials.roof;

      const capGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.42, bevelEnabled: false });
      capGeo.rotateX(-Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, roofMat);
      cap.position.y = baseY + height;
      cap.receiveShadow = true;
      group.add(cap);

      // Rooftop water tank (signature Bangladesh concrete apartment/house detail)
      if ((category === 'apartment' || category === 'institutional' || (category === 'residential' && area >= 78)) && tankGeo && i % 2 === 0) {
        const tank = new THREE.Mesh(tankGeo, materials.concreteCurb);
        tank.position.set(cx + 0.8, baseY + height + 0.95, cz - 0.6);
        tank.userData.sharedGeo = true;
        group.add(tank);
      }

      // Mosque dome & slender minaret silhouette on mapped Muslim places of worship
      if (category === 'mosque' && domeGeo && minaretGeo) {
        const dome = new THREE.Mesh(domeGeo, materials.domeMat);
        dome.position.set(cx, baseY + height + 0.35, cz);
        dome.userData.sharedGeo = true;
        const minaret = new THREE.Mesh(minaretGeo, materials.mosqueWall);
        minaret.position.set(cx + 2.8, baseY + height + 3.7, cz + 2.2);
        minaret.userData.sharedGeo = true;
        group.add(dome, minaret);
      }
    }

    // Bounding box collision registered into SpatialMapIndex
    const box = new THREE.Box3().setFromObject(mesh);
    colliders.push({
      minX: box.min.x,
      maxX: box.max.x,
      minZ: box.min.z,
      maxZ: box.max.z,
      height: baseY + height,
    });

    if (category === 'abandoned' && horrorHooks) {
      horrorHooks.push({ x: cx, z: cz, y: baseY });
    }
  }

  return group;
}

/** Disposes chunk geometries cleanly (deduplicated so shared chunk geometries never double-dispose). */
export function disposeChunkGroup(group) {
  if (!group) return;
  const seen = new Set();
  group.traverse((obj) => {
    if (obj.geometry && typeof obj.geometry.dispose === 'function' && !seen.has(obj.geometry)) {
      seen.add(obj.geometry);
      obj.geometry.dispose();
    }
  });
}
