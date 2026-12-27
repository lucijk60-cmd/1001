import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function configureTex(canvas, rx, ry, isColor, anisotropy, disposables) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = anisotropy;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  disposables.push(tex);
  return tex;
}

function buildGrainSet(size, seed, r, g, b, variance, streaks = 10) {
  const rng = mulberry32(seed);
  const [alb, actx] = makeCanvas(size);
  const [bmp, bctx] = makeCanvas(size);
  const [rgh, rctx] = makeCanvas(size);
  const aImg = actx.createImageData(size, size);
  const bImg = bctx.createImageData(size, size);
  const rImg = rctx.createImageData(size, size);

  for (let i = 0; i < size * size; i++) {
    const n = (rng() - 0.5) * 2;
    const x = i % size;
    const y = Math.floor(i / size);
    const wave = Math.sin(x * 0.09 + y * 0.07) * 0.25;
    const d = (n * 0.72 + wave * 0.28) * variance;
    const idx = i * 4;
    aImg.data[idx] = Math.max(0, Math.min(255, Math.round(r + d)));
    aImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g + d)));
    aImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b + d)));
    aImg.data[idx + 3] = 255;

    const bv = Math.max(0, Math.min(255, Math.round(128 + d * 1.9)));
    bImg.data[idx] = bv;
    bImg.data[idx + 1] = bv;
    bImg.data[idx + 2] = bv;
    bImg.data[idx + 3] = 255;

    const rv = Math.max(85, Math.min(248, Math.round(208 - d * 0.85)));
    rImg.data[idx] = rv;
    rImg.data[idx + 1] = rv;
    rImg.data[idx + 2] = rv;
    rImg.data[idx + 3] = 255;
  }
  actx.putImageData(aImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  for (let s = 0; s < streaks; s++) {
    const sx = rng() * size;
    const sw = 2 + rng() * (size * 0.05);
    const sh = size * (0.3 + rng() * 0.65);
    const sy = rng() * (size * 0.2);
    const grad = actx.createLinearGradient(0, sy, 0, sy + sh);
    grad.addColorStop(0, `rgba(22,26,20,${(0.14 + rng() * 0.14).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(22,26,20,0)');
    actx.fillStyle = grad;
    actx.fillRect(sx, sy, sw, sh);
  }
  return { alb, bmp, rgh };
}

function buildAsphaltRoad(size, withCenterLine) {
  const set = buildGrainSet(size, 3311, 46, 49, 54, 24, 6);
  const actx = set.alb.getContext('2d');
  // Edge wear lines
  actx.fillStyle = 'rgba(180,185,175,0.22)';
  actx.fillRect(Math.round(size * 0.05), 0, Math.max(2, Math.round(size * 0.025)), size);
  actx.fillRect(Math.round(size * 0.925), 0, Math.max(2, Math.round(size * 0.025)), size);
  if (withCenterLine) {
    actx.fillStyle = 'rgba(224,205,136,0.72)';
    const cw = Math.max(3, Math.round(size * 0.032));
    actx.fillRect(Math.round((size - cw) * 0.5), Math.round(size * 0.1), cw, Math.round(size * 0.42));
  }
  return set;
}

function buildBrickFacade(size) {
  const rng = mulberry32(4117);
  const [alb, actx] = makeCanvas(size);
  const [bmp, bctx] = makeCanvas(size);
  actx.fillStyle = '#5c554c';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#3c3c3c';
  bctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;
  const gap = Math.max(2, Math.round(size * 0.016));
  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const bx = c * cw + off + gap * 0.5;
      const by = r * rh + gap * 0.5;
      const shade = Math.round((rng() - 0.5) * 32);
      actx.fillStyle = `rgb(${Math.max(68, Math.min(182, 136 + shade))},${Math.max(38, Math.min(104, 70 + Math.round(shade * 0.55)))},${Math.max(28, Math.min(82, 52 + Math.round(shade * 0.45)))})`;
      actx.fillRect(bx, by, cw - gap, rh - gap);
      const bv = Math.round(178 + (rng() - 0.5) * 40);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(bx, by, cw - gap, rh - gap);
      if (rng() > 0.72) {
        actx.fillStyle = `rgba(38,56,34,${(0.16 + rng() * 0.22).toFixed(2)})`;
        actx.fillRect(bx + rng() * cw * 0.3, by + rh * 0.52, cw * 0.55, rh * 0.4);
      }
    }
  }
  return { alb, bmp };
}

function buildWindowedFacade(size, seed, wallHex, windowTint, rows = 4, cols = 4) {
  const rng = mulberry32(seed);
  const [alb, actx] = makeCanvas(size);
  const [bmp, bctx] = makeCanvas(size);
  actx.fillStyle = wallHex;
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#c8c8c8';
  bctx.fillRect(0, 0, size, size);

  // Subtle grime & plaster horizontal slab lines
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r++) {
    actx.fillStyle = 'rgba(28,28,26,0.18)';
    actx.fillRect(0, r * rh, size, Math.max(2, Math.round(rh * 0.08)));
    for (let c = 0; c < cols; c++) {
      const wx = c * cw + cw * 0.2;
      const wy = r * rh + rh * 0.24;
      const ww = cw * 0.6;
      const wh = rh * 0.52;
      // Window frame & glass
      actx.fillStyle = 'rgba(20,24,28,0.55)';
      actx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
      actx.fillStyle = rng() > 0.86 ? 'rgba(232,190,110,0.45)' : windowTint;
      actx.fillRect(wx, wy, ww, wh);
      // Recessed bump
      bctx.fillStyle = '#545454';
      bctx.fillRect(wx, wy, ww, wh);
    }
  }
  return { alb, bmp };
}

function buildCorrugatedRoof(size, seed, r, g, b, rust) {
  const rng = mulberry32(seed);
  const [alb, actx] = makeCanvas(size);
  const [bmp, bctx] = makeCanvas(size);
  const ribs = 14;
  for (let x = 0; x < size; x++) {
    const ridge = Math.sin((x / size) * Math.PI * 2 * ribs);
    const d = Math.round(ridge * 22);
    actx.fillStyle = `rgb(${Math.max(0, Math.min(255, r + d))},${Math.max(0, Math.min(255, g + d))},${Math.max(0, Math.min(255, b + d))})`;
    actx.fillRect(x, 0, 1, size);
    const bv = Math.round(128 + ridge * 92);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, 0, 1, size);
  }
  const patches = Math.round(rust * 26);
  for (let i = 0; i < patches; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const rad = 5 + rng() * (size * 0.14);
    const grad = actx.createRadialGradient(px, py, 1, px, py, rad);
    grad.addColorStop(0, `rgba(110,56,30,${(0.3 + rng() * 0.35).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(110,56,30,0)');
    actx.fillStyle = grad;
    actx.beginPath();
    actx.arc(px, py, rad, 0, Math.PI * 2);
    actx.fill();
  }
  return { alb, bmp };
}

/**
 * Photorealistic procedural PBR material library for the Feni 5km x 5km map.
 * Uses sRGB albedo, linear bump/roughness maps, animated water ripples,
 * monsoon wetness control, and full GPU disposal.
 */
export function createMapMaterials(anisotropy = 4, lowCost = false) {
  const size = lowCost ? 128 : 256;
  const disposables = [];
  const trackMat = (m) => {
    disposables.push(m);
    return m;
  };

  const groundSet = buildGrainSet(size, 1001, 66, 86, 56, 26, 0);
  const ground = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(groundSet.alb, 110, 110, true, anisotropy, disposables),
      bumpMap: configureTex(groundSet.bmp, 110, 110, false, anisotropy, disposables),
      bumpScale: 0.18,
      roughnessMap: configureTex(groundSet.rgh, 110, 110, false, anisotropy, disposables),
      roughness: 0.95,
      metalness: 0.02,
    })
  );

  const majorRoadSet = buildAsphaltRoad(size, true);
  const roadMain = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(majorRoadSet.alb, 1, 1, true, anisotropy, disposables),
      bumpMap: configureTex(majorRoadSet.bmp, 1, 1, false, anisotropy, disposables),
      bumpScale: 0.08,
      roughnessMap: configureTex(majorRoadSet.rgh, 1, 1, false, anisotropy, disposables),
      roughness: 0.84,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );

  const alleySet = buildAsphaltRoad(size, false);
  const roadAlley = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb7a690,
      map: configureTex(alleySet.alb, 1, 1, true, anisotropy, disposables),
      bumpMap: configureTex(alleySet.bmp, 1, 1, false, anisotropy, disposables),
      bumpScale: 0.1,
      roughness: 0.92,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );

  const curbSet = buildGrainSet(size, 1201, 124, 126, 122, 20, 8);
  const concreteCurb = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(curbSet.alb, 1, 1, true, anisotropy, disposables),
      bumpMap: configureTex(curbSet.bmp, 1, 1, false, anisotropy, disposables),
      bumpScale: 0.06,
      roughness: 0.88,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );

  // Animated monsoon water shader extending MeshPhysicalMaterial
  const uWaterTime = { value: 0 };
  const water = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x164a5b,
      roughness: 0.16,
      metalness: 0.12,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  water.onBeforeCompile = (shader) => {
    shader.uniforms.uWaterTime = uWaterTime;
    shader.vertexShader = 'varying vec3 vFeniWaterPos;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>\nvFeniWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
    );
    shader.fragmentShader = 'uniform float uWaterTime;\nvarying vec3 vFeniWaterPos;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float wr = sin(vFeniWaterPos.x * 0.28 + uWaterTime * 1.9) * cos(vFeniWaterPos.z * 0.24 - uWaterTime * 1.4);
      diffuseColor.rgb += vec3(0.035, 0.075, 0.085) * wr;`
    );
  };

  const parkSet = buildGrainSet(size, 1401, 52, 96, 52, 24, 0);
  const park = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(parkSet.alb, 16, 16, true, anisotropy, disposables),
      bumpMap: configureTex(parkSet.bmp, 16, 16, false, anisotropy, disposables),
      bumpScale: 0.14,
      roughness: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );

  const farmSet = buildGrainSet(size, 1501, 98, 108, 52, 26, 0);
  const farmland = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(farmSet.alb, 18, 18, true, anisotropy, disposables),
      bumpMap: configureTex(farmSet.bmp, 18, 18, false, anisotropy, disposables),
      bumpScale: 0.14,
      roughness: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );

  const urbanSet = buildGrainSet(size, 1601, 76, 74, 72, 18, 6);
  const landuseUrban = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(urbanSet.alb, 14, 14, true, anisotropy, disposables),
      roughness: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );

  // 7 distinct Bangladesh building wall & roof materials
  const brickSet = buildBrickFacade(size);
  const residentialWall = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(brickSet.alb, 0.18, 0.18, true, anisotropy, disposables),
      bumpMap: configureTex(brickSet.bmp, 0.18, 0.18, false, anisotropy, disposables),
      bumpScale: 0.14,
      roughness: 0.9,
      metalness: 0.03,
    })
  );

  const aptSet = buildWindowedFacade(size, 2101, '#bfb3a0', '#20313f', 3, 3);
  const apartmentWall = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(aptSet.alb, 0.1, 0.12, true, anisotropy, disposables),
      bumpMap: configureTex(aptSet.bmp, 0.1, 0.12, false, anisotropy, disposables),
      bumpScale: 0.12,
      roughness: 0.84,
      metalness: 0.06,
    })
  );

  const commSet = buildWindowedFacade(size, 2202, '#7d8a93', '#1c3e52', 3, 4);
  const commercialWall = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(commSet.alb, 0.11, 0.12, true, anisotropy, disposables),
      bumpMap: configureTex(commSet.bmp, 0.11, 0.12, false, anisotropy, disposables),
      bumpScale: 0.1,
      roughness: 0.62,
      metalness: 0.24,
    })
  );

  const hospSet = buildWindowedFacade(size, 2303, '#c8c4bc', '#264050', 3, 4);
  const institutionalWall = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(hospSet.alb, 0.1, 0.12, true, anisotropy, disposables),
      bumpMap: configureTex(hospSet.bmp, 0.1, 0.12, false, anisotropy, disposables),
      bumpScale: 0.1,
      roughness: 0.82,
      metalness: 0.06,
    })
  );

  const mosqueSet = buildGrainSet(size, 2404, 212, 214, 206, 14, 6);
  const mosqueWall = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(mosqueSet.alb, 0.16, 0.16, true, anisotropy, disposables),
      bumpMap: configureTex(mosqueSet.bmp, 0.16, 0.16, false, anisotropy, disposables),
      bumpScale: 0.06,
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const whSet = buildCorrugatedRoof(size, 2505, 86, 102, 112, 0.55);
  const warehouseWall = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(whSet.alb, 0.14, 0.14, true, anisotropy, disposables),
      bumpMap: configureTex(whSet.bmp, 0.14, 0.14, false, anisotropy, disposables),
      bumpScale: 0.14,
      roughness: 0.68,
      metalness: 0.45,
    })
  );

  const abanSet = buildGrainSet(size, 2606, 74, 68, 62, 28, 16);
  const abandonedWall = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(abanSet.alb, 0.16, 0.16, true, anisotropy, disposables),
      bumpMap: configureTex(abanSet.bmp, 0.16, 0.16, false, anisotropy, disposables),
      bumpScale: 0.16,
      roughness: 0.96,
      metalness: 0.02,
    })
  );

  const roofConcreteSet = buildGrainSet(size, 2707, 82, 78, 74, 22, 8);
  const roof = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(roofConcreteSet.alb, 0.14, 0.14, true, anisotropy, disposables),
      bumpMap: configureTex(roofConcreteSet.bmp, 0.14, 0.14, false, anisotropy, disposables),
      bumpScale: 0.12,
      roughness: 0.88,
      metalness: 0.04,
    })
  );

  const tinBlueSet = buildCorrugatedRoof(size, 2808, 56, 98, 122, 0.4);
  const tinRoofBlue = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(tinBlueSet.alb, 0.25, 0.25, true, anisotropy, disposables),
      bumpMap: configureTex(tinBlueSet.bmp, 0.25, 0.25, false, anisotropy, disposables),
      bumpScale: 0.16,
      roughness: 0.56,
      metalness: 0.52,
    })
  );

  const tinRustSet = buildCorrugatedRoof(size, 2909, 108, 68, 50, 0.9);
  const tinRoofRust = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(tinRustSet.alb, 0.25, 0.25, true, anisotropy, disposables),
      bumpMap: configureTex(tinRustSet.bmp, 0.25, 0.25, false, anisotropy, disposables),
      bumpScale: 0.16,
      roughness: 0.74,
      metalness: 0.42,
    })
  );

  const domeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6ece8, roughness: 0.36, metalness: 0.12 })
  );
  const awningMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2a6c7a, roughness: 0.72, metalness: 0.15 })
  );
  const foliage = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2b5c30, roughness: 0.76, metalness: 0.02, side: THREE.DoubleSide })
  );
  const palmFrond = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x387035, roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide })
  );
  const trunk = trackMat(new THREE.MeshStandardMaterial({ color: 0x523c2c, roughness: 0.94, metalness: 0.02 }));
  const lampPole = trackMat(new THREE.MeshStandardMaterial({ color: 0x2b3036, metalness: 0.62, roughness: 0.46 }));
  const lampBulb = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffdf99, emissive: 0xffc864, emissiveIntensity: 1.8 })
  );
  const wireMat = trackMat(new THREE.LineBasicMaterial({ color: 0x16191e, transparent: true, opacity: 0.65 }));

  const setWetness = (wet) => {
    roadMain.roughness = wet ? 0.28 : 0.84;
    roadMain.metalness = wet ? 0.28 : 0.08;
    roadAlley.roughness = wet ? 0.44 : 0.92;
    concreteCurb.roughness = wet ? 0.46 : 0.88;
    tinRoofBlue.roughness = wet ? 0.26 : 0.56;
    tinRoofRust.roughness = wet ? 0.4 : 0.74;
    roof.roughness = wet ? 0.48 : 0.88;
    ground.roughness = wet ? 0.58 : 0.95;
  };

  const updateWater = (elapsed) => {
    uWaterTime.value = elapsed;
  };

  return {
    ground,
    roadMain,
    roadAlley,
    concreteCurb,
    water,
    park,
    farmland,
    landuseUrban,
    residentialWall,
    apartmentWall,
    commercialWall,
    institutionalWall,
    mosqueWall,
    warehouseWall,
    abandonedWall,
    roof,
    tinRoofBlue,
    tinRoofRust,
    domeMat,
    awningMat,
    foliage,
    palmFrond,
    trunk,
    lampPole,
    lampBulb,
    wireMat,
    setWetness,
    updateWater,
    _disposables: disposables,
  };
}

export function disposeMapMaterials(materials) {
  if (!materials) return;
  const list = materials._disposables || [];
  const seen = new Set();
  for (const d of list) {
    if (!d || seen.has(d)) continue;
    seen.add(d);
    if (typeof d.dispose === 'function') d.dispose();
  }
}
