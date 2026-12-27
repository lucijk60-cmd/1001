import * as THREE from 'three';

export interface ExteriorWorldMaterials {
  terrainBump: THREE.CanvasTexture;
  terrainRoughness: THREE.CanvasTexture;
  concreteMat: THREE.MeshStandardMaterial;
  concreteDarkMat: THREE.MeshStandardMaterial;
  steelTrussMat: THREE.MeshStandardMaterial;
  roadDeckMat: THREE.MeshStandardMaterial;
  brickWallMat: THREE.MeshStandardMaterial;
  plasterLightMat: THREE.MeshStandardMaterial;
  plasterTealMat: THREE.MeshStandardMaterial;
  plasterOchreMat: THREE.MeshStandardMaterial;
  tinBlueMat: THREE.MeshStandardMaterial;
  tinRustMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  bambooWallMat: THREE.MeshStandardMaterial;
  containerRed: THREE.MeshStandardMaterial;
  containerTeal: THREE.MeshStandardMaterial;
  sandbagMat: THREE.MeshStandardMaterial;
  windowGlowMat: THREE.MeshStandardMaterial;
  warmLampMat: THREE.MeshStandardMaterial;
  setWetness: (wet: boolean) => void;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function configureTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  aniso: number,
  trackTex: (t: THREE.CanvasTexture) => THREE.CanvasTexture
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = aniso;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return trackTex(tex);
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function buildGrainMaps(
  size: number,
  seed: number,
  baseR: number,
  baseG: number,
  baseB: number,
  variance: number,
  streaks: number
): { albedo: HTMLCanvasElement; bump: HTMLCanvasElement; rough: HTMLCanvasElement } {
  const rng = mulberry32(seed);
  const [albedo, actx] = makeCanvas(size);
  const [bump, bctx] = makeCanvas(size);
  const [rough, rctx] = makeCanvas(size);

  const aImg = actx.createImageData(size, size);
  const bImg = bctx.createImageData(size, size);
  const rImg = rctx.createImageData(size, size);

  for (let i = 0; i < size * size; i++) {
    const n = (rng() - 0.5) * 2;
    const coarse = Math.sin((i % size) * 0.08 + Math.floor(i / size) * 0.06) * 0.25;
    const delta = (n * 0.75 + coarse * 0.25) * variance;
    const idx = i * 4;
    aImg.data[idx] = Math.max(0, Math.min(255, Math.round(baseR + delta)));
    aImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(baseG + delta)));
    aImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(baseB + delta)));
    aImg.data[idx + 3] = 255;

    const bv = Math.max(0, Math.min(255, Math.round(128 + delta * 1.9)));
    bImg.data[idx] = bv;
    bImg.data[idx + 1] = bv;
    bImg.data[idx + 2] = bv;
    bImg.data[idx + 3] = 255;

    const rv = Math.max(85, Math.min(248, Math.round(205 - delta * 0.85)));
    rImg.data[idx] = rv;
    rImg.data[idx + 1] = rv;
    rImg.data[idx + 2] = rv;
    rImg.data[idx + 3] = 255;
  }

  actx.putImageData(aImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  // Subtle vertical monsoon water streaks & stains
  for (let s = 0; s < streaks; s++) {
    const sx = rng() * size;
    const sw = 2 + rng() * (size * 0.045);
    const sh = size * (0.25 + rng() * 0.7);
    const sy = rng() * (size * 0.3);
    const grad = actx.createLinearGradient(0, sy, 0, sy + sh);
    grad.addColorStop(0, `rgba(22,26,20,${(0.14 + rng() * 0.16).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(22,26,20,0)');
    actx.fillStyle = grad;
    actx.fillRect(sx, sy, sw, sh);

    const rGrad = rctx.createLinearGradient(0, sy, 0, sy + sh);
    rGrad.addColorStop(0, 'rgba(110,110,110,0.35)');
    rGrad.addColorStop(1, 'rgba(110,110,110,0)');
    rctx.fillStyle = rGrad;
    rctx.fillRect(sx, sy, sw, sh);
  }

  return { albedo, bump, rough };
}

function buildBrickMaps(size: number): { albedo: HTMLCanvasElement; bump: HTMLCanvasElement } {
  const rng = mulberry32(4117);
  const [albedo, actx] = makeCanvas(size);
  const [bump, bctx] = makeCanvas(size);

  // Mortar base
  actx.fillStyle = '#5c554c';
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;
  const gap = Math.max(2, Math.round(size * 0.016));

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const bx = c * cw + offset + gap * 0.5;
      const by = r * rh + gap * 0.5;
      const bw = cw - gap;
      const bh = rh - gap;
      const shade = Math.round((rng() - 0.5) * 34);
      const red = Math.max(70, Math.min(185, 138 + shade));
      const grn = Math.max(38, Math.min(105, 72 + Math.round(shade * 0.55)));
      const blu = Math.max(28, Math.min(82, 54 + Math.round(shade * 0.45)));
      actx.fillStyle = `rgb(${red},${grn},${blu})`;
      actx.fillRect(bx, by, bw, bh);

      const bv = Math.round(180 + (rng() - 0.5) * 44);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(bx, by, bw, bh);

      // Occasional damp moss patch on lower/older bricks
      if (rng() > 0.72) {
        actx.fillStyle = `rgba(38,56,34,${(0.18 + rng() * 0.22).toFixed(2)})`;
        actx.fillRect(bx + rng() * bw * 0.4, by + bh * 0.55, bw * 0.55, bh * 0.42);
      }
    }
  }
  return { albedo, bump };
}

function buildCorrugatedMaps(
  size: number,
  seed: number,
  baseR: number,
  baseG: number,
  baseB: number,
  rustAmount: number
): { albedo: HTMLCanvasElement; bump: HTMLCanvasElement } {
  const rng = mulberry32(seed);
  const [albedo, actx] = makeCanvas(size);
  const [bump, bctx] = makeCanvas(size);

  const ribs = 14;
  for (let x = 0; x < size; x++) {
    const u = (x / size) * Math.PI * 2 * ribs;
    const ridge = Math.sin(u);
    const bright = Math.round(ridge * 22);
    actx.fillStyle = `rgb(${Math.max(0, Math.min(255, baseR + bright))},${Math.max(
      0,
      Math.min(255, baseG + bright)
    )},${Math.max(0, Math.min(255, baseB + bright))})`;
    actx.fillRect(x, 0, 1, size);

    const bv = Math.round(128 + ridge * 92);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, 0, 1, size);
  }

  // Horizontal lap seam
  actx.fillStyle = 'rgba(18,16,14,0.34)';
  actx.fillRect(0, Math.round(size * 0.5), size, 3);
  bctx.fillStyle = '#282828';
  bctx.fillRect(0, Math.round(size * 0.5), size, 3);

  // Rust/weathering patches
  const patchCount = Math.round(rustAmount * 28);
  for (let i = 0; i < patchCount; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const rad = 6 + rng() * (size * 0.13);
    const grad = actx.createRadialGradient(px, py, 1, px, py, rad);
    grad.addColorStop(0, `rgba(112,56,30,${(0.32 + rng() * 0.35).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(112,56,30,0)');
    actx.fillStyle = grad;
    actx.beginPath();
    actx.arc(px, py, rad, 0, Math.PI * 2);
    actx.fill();
  }

  return { albedo, bump };
}

function buildWoodOrBambooMaps(size: number, isBamboo: boolean): { albedo: HTMLCanvasElement; bump: HTMLCanvasElement } {
  const rng = mulberry32(isBamboo ? 8219 : 5511);
  const [albedo, actx] = makeCanvas(size);
  const [bump, bctx] = makeCanvas(size);

  if (isBamboo) {
    actx.fillStyle = '#736243';
    actx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#606060';
    bctx.fillRect(0, 0, size, size);
    const step = size / 8;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const horiz = (x + y) % 2 === 0;
        const tone = Math.round((rng() - 0.5) * 24);
        actx.fillStyle = `rgb(${136 + tone},${118 + tone},${82 + tone})`;
        actx.fillRect(x * step + (horiz ? 0 : 2), y * step + (horiz ? 2 : 0), step - (horiz ? 0 : 4), step - (horiz ? 4 : 0));
        bctx.fillStyle = horiz ? '#c8c8c8' : '#a0a0a0';
        bctx.fillRect(x * step + 1, y * step + 1, step - 2, step - 2);
      }
    }
  } else {
    const planks = 6;
    const ph = size / planks;
    for (let p = 0; p < planks; p++) {
      const shade = Math.round((rng() - 0.5) * 26);
      actx.fillStyle = `rgb(${94 + shade},${68 + shade},${46 + shade})`;
      actx.fillRect(0, p * ph, size, ph - 2);
      bctx.fillStyle = `rgb(${155 + shade},${155 + shade},${155 + shade})`;
      bctx.fillRect(0, p * ph, size, ph - 2);

      // Wood grain lines
      actx.strokeStyle = 'rgba(42,28,16,0.28)';
      actx.lineWidth = 1.5;
      for (let g = 0; g < 6; g++) {
        const gy = p * ph + rng() * (ph - 4);
        actx.beginPath();
        actx.moveTo(0, gy);
        actx.bezierCurveTo(size * 0.3, gy + (rng() - 0.5) * 5, size * 0.7, gy + (rng() - 0.5) * 5, size, gy);
        actx.stroke();
      }
      actx.fillStyle = 'rgba(20,14,10,0.6)';
      actx.fillRect(0, p * ph + ph - 2, size, 2);
      bctx.fillStyle = '#252525';
      bctx.fillRect(0, p * ph + ph - 2, size, 2);
    }
  }
  return { albedo, bump };
}

function buildAsphaltMaps(size: number): { albedo: HTMLCanvasElement; bump: HTMLCanvasElement; rough: HTMLCanvasElement } {
  const maps = buildGrainMaps(size, 9913, 46, 50, 54, 24, 6);
  const actx = maps.albedo.getContext('2d')!;
  const rng = mulberry32(9914);
  // Subtle aggregate cracks
  actx.strokeStyle = 'rgba(20,22,25,0.45)';
  actx.lineWidth = 1.4;
  for (let c = 0; c < 4; c++) {
    let cx = rng() * size;
    let cy = rng() * size;
    actx.beginPath();
    actx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rng() - 0.5) * 42;
      cy += (rng() - 0.5) * 42;
      actx.lineTo(cx, cy);
    }
    actx.stroke();
  }
  return maps;
}

/**
 * Generates procedural PBR CanvasTextures (sRGB albedo + linear bump/roughness) for the
 * Bangladesh open-world architecture and terrain. Zero external images or 404 risk.
 */
export function createExteriorWorldMaterials(lowCost: boolean): ExteriorWorldMaterials {
  const texSize = lowCost ? 128 : 256;
  const aniso = lowCost ? 1 : 4;
  const disposables: Array<{ dispose: () => void }> = [];
  const trackTex = (t: THREE.CanvasTexture) => {
    disposables.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // Terrain micro-grain bump/roughness (vertex colors provide biome hue)
  const terrainMaps = buildGrainMaps(texSize, 1021, 128, 128, 128, 42, 0);
  const terrainBump = configureTex(terrainMaps.bump, 38, 44, false, aniso, trackTex);
  const terrainRoughness = configureTex(terrainMaps.rough, 38, 44, false, aniso, trackTex);

  // Concrete & dark concrete
  const concMaps = buildGrainMaps(texSize, 2033, 108, 114, 118, 22, 10);
  const concAlb = configureTex(concMaps.albedo, 1.5, 1.5, true, aniso, trackTex);
  const concBmp = configureTex(concMaps.bump, 1.5, 1.5, false, aniso, trackTex);
  const concRgh = configureTex(concMaps.rough, 1.5, 1.5, false, aniso, trackTex);
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: concAlb,
      bumpMap: concBmp,
      bumpScale: 0.08,
      roughnessMap: concRgh,
      roughness: 0.88,
      metalness: 0.05,
    })
  );

  const concDarkMaps = buildGrainMaps(texSize, 2049, 64, 68, 74, 20, 12);
  const concreteDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(concDarkMaps.albedo, 2, 2, true, aniso, trackTex),
      bumpMap: configureTex(concDarkMaps.bump, 2, 2, false, aniso, trackTex),
      bumpScale: 0.1,
      roughness: 0.9,
      metalness: 0.08,
    })
  );

  // Bridge steel truss
  const steelMaps = buildGrainMaps(texSize, 3077, 134, 146, 156, 18, 6);
  const steelTrussMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(steelMaps.albedo, 2, 1, true, aniso, trackTex),
      bumpMap: configureTex(steelMaps.bump, 2, 1, false, aniso, trackTex),
      bumpScale: 0.04,
      roughness: 0.44,
      metalness: 0.74,
    })
  );

  // Weathered asphalt roadway
  const roadMaps = buildAsphaltMaps(texSize);
  const roadDeckMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(roadMaps.albedo, 5, 2, true, aniso, trackTex),
      bumpMap: configureTex(roadMaps.bump, 5, 2, false, aniso, trackTex),
      bumpScale: 0.09,
      roughnessMap: configureTex(roadMaps.rough, 5, 2, false, aniso, trackTex),
      roughness: 0.86,
      metalness: 0.08,
    })
  );

  // Red Bangladesh brick masonry
  const brickMaps = buildBrickMaps(texSize);
  const brickWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(brickMaps.albedo, 2.2, 1.8, true, aniso, trackTex),
      bumpMap: configureTex(brickMaps.bump, 2.2, 1.8, false, aniso, trackTex),
      bumpScale: 0.14,
      roughness: 0.92,
      metalness: 0.03,
    })
  );

  // Peeling plaster variants
  const pLight = buildGrainMaps(texSize, 4121, 186, 174, 154, 24, 14);
  const plasterLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(pLight.albedo, 1.5, 1.5, true, aniso, trackTex),
      bumpMap: configureTex(pLight.bump, 1.5, 1.5, false, aniso, trackTex),
      bumpScale: 0.07,
      roughness: 0.9,
      metalness: 0.02,
    })
  );

  const pTeal = buildGrainMaps(texSize, 4221, 96, 128, 126, 22, 14);
  const plasterTealMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(pTeal.albedo, 1.5, 1.5, true, aniso, trackTex),
      bumpMap: configureTex(pTeal.bump, 1.5, 1.5, false, aniso, trackTex),
      bumpScale: 0.07,
      roughness: 0.88,
      metalness: 0.02,
    })
  );

  const pOchre = buildGrainMaps(texSize, 4321, 166, 138, 92, 24, 14);
  const plasterOchreMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(pOchre.albedo, 1.5, 1.5, true, aniso, trackTex),
      bumpMap: configureTex(pOchre.bump, 1.5, 1.5, false, aniso, trackTex),
      bumpScale: 0.07,
      roughness: 0.9,
      metalness: 0.02,
    })
  );

  // Corrugated tin roofing
  const tinBlueMaps = buildCorrugatedMaps(texSize, 5011, 58, 96, 118, 0.45);
  const tinBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(tinBlueMaps.albedo, 2, 1.5, true, aniso, trackTex),
      bumpMap: configureTex(tinBlueMaps.bump, 2, 1.5, false, aniso, trackTex),
      bumpScale: 0.16,
      roughness: 0.56,
      metalness: 0.54,
    })
  );

  const tinRustMaps = buildCorrugatedMaps(texSize, 5022, 108, 70, 52, 0.95);
  const tinRustMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(tinRustMaps.albedo, 2, 1.5, true, aniso, trackTex),
      bumpMap: configureTex(tinRustMaps.bump, 2, 1.5, false, aniso, trackTex),
      bumpScale: 0.18,
      roughness: 0.76,
      metalness: 0.42,
    })
  );

  // Timber & woven bamboo
  const woodMaps = buildWoodOrBambooMaps(texSize, false);
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(woodMaps.albedo, 2, 2, true, aniso, trackTex),
      bumpMap: configureTex(woodMaps.bump, 2, 2, false, aniso, trackTex),
      bumpScale: 0.12,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const bambooMaps = buildWoodOrBambooMaps(texSize, true);
  const bambooWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(bambooMaps.albedo, 3, 2, true, aniso, trackTex),
      bumpMap: configureTex(bambooMaps.bump, 3, 2, false, aniso, trackTex),
      bumpScale: 0.14,
      roughness: 0.94,
      metalness: 0.02,
    })
  );

  // Shipping containers (ribbed steel + rust)
  const contRedMaps = buildCorrugatedMaps(texSize, 6111, 126, 48, 44, 0.55);
  const containerRed = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(contRedMaps.albedo, 2.5, 1, true, aniso, trackTex),
      bumpMap: configureTex(contRedMaps.bump, 2.5, 1, false, aniso, trackTex),
      bumpScale: 0.16,
      roughness: 0.68,
      metalness: 0.48,
    })
  );

  const contTealMaps = buildCorrugatedMaps(texSize, 6122, 34, 88, 94, 0.5);
  const containerTeal = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(contTealMaps.albedo, 2.5, 1, true, aniso, trackTex),
      bumpMap: configureTex(contTealMaps.bump, 2.5, 1, false, aniso, trackTex),
      bumpScale: 0.16,
      roughness: 0.68,
      metalness: 0.48,
    })
  );

  // Burlap sandbags
  const sandMaps = buildGrainMaps(texSize, 7011, 142, 128, 98, 28, 0);
  const sandbagMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: configureTex(sandMaps.albedo, 2, 1, true, aniso, trackTex),
      bumpMap: configureTex(sandMaps.bump, 2, 1, false, aniso, trackTex),
      bumpScale: 0.12,
      roughness: 0.96,
      metalness: 0.02,
    })
  );

  const windowGlowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x223342, roughness: 0.16, metalness: 0.62 })
  );
  const warmLampMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffe8b5, emissive: 0xffc864, emissiveIntensity: 1.45 })
  );

  // Monsoon wetness toggle — dampens asphalt, concrete, tin & containers for realistic storm sheen
  const setWetness = (wet: boolean) => {
    roadDeckMat.roughness = wet ? 0.32 : 0.86;
    roadDeckMat.metalness = wet ? 0.28 : 0.08;
    concreteMat.roughness = wet ? 0.46 : 0.88;
    concreteDarkMat.roughness = wet ? 0.48 : 0.9;
    tinBlueMat.roughness = wet ? 0.28 : 0.56;
    tinRustMat.roughness = wet ? 0.42 : 0.76;
    containerRed.roughness = wet ? 0.34 : 0.68;
    containerTeal.roughness = wet ? 0.34 : 0.68;
    brickWallMat.roughness = wet ? 0.58 : 0.92;
  };

  return {
    terrainBump,
    terrainRoughness,
    concreteMat,
    concreteDarkMat,
    steelTrussMat,
    roadDeckMat,
    brickWallMat,
    plasterLightMat,
    plasterTealMat,
    plasterOchreMat,
    tinBlueMat,
    tinRustMat,
    woodMat,
    bambooWallMat,
    containerRed,
    containerTeal,
    sandbagMat,
    windowGlowMat,
    warmLampMat,
    setWetness,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
