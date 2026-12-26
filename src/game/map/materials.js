import * as THREE from 'three';

function makeNoiseTexture(baseHex, accentHex, repeat = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = `#${baseHex.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 450; i++) {
    const x = (i * 37) % 128;
    const y = (i * 73) % 128;
    ctx.fillStyle = i % 2 === 0 ? `#${accentHex.toString(16).padStart(6, '0')}33` : '#00000022';
    ctx.fillRect(x, y, 4, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMapMaterials() {
  const groundTex = makeNoiseTexture(0x3b4d36, 0x5c4b38, 60);
  const roadTex = makeNoiseTexture(0x2c3036, 0x4b5058, 12);
  const brickTex = makeNoiseTexture(0x8c4a3c, 0xa86452, 2);
  const concreteTex = makeNoiseTexture(0x7c8085, 0x9aa0a6, 2);

  const materials = {
    ground: new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95, metalness: 0.02 }),
    roadMain: new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    roadAlley: new THREE.MeshStandardMaterial({
      color: 0x3b3835,
      roughness: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    water: new THREE.MeshStandardMaterial({
      color: 0x183a4a,
      roughness: 0.25,
      metalness: 0.35,
      transparent: true,
      opacity: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    park: new THREE.MeshStandardMaterial({
      color: 0x2f5e36,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    farmland: new THREE.MeshStandardMaterial({
      color: 0x5b6334,
      roughness: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    landuseUrban: new THREE.MeshStandardMaterial({
      color: 0x3e3b38,
      roughness: 0.96,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    residentialWall: new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88 }),
    commercialWall: new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.78 }),
    abandonedWall: new THREE.MeshStandardMaterial({ color: 0x4a433f, roughness: 0.96 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x3a2a28, roughness: 0.85 }),
    foliage: new THREE.MeshStandardMaterial({ color: 0x284d2b, roughness: 0.85 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x473326, roughness: 0.95 }),
    lampPole: new THREE.MeshStandardMaterial({ color: 0x25282c, metalness: 0.6, roughness: 0.5 }),
    lampBulb: new THREE.MeshBasicMaterial({ color: 0xffcf7d }),
  };

  return materials;
}

export function disposeMapMaterials(materials) {
  if (!materials) return;
  const seen = new Set();
  for (const mat of Object.values(materials)) {
    if (!mat || seen.has(mat)) continue;
    seen.add(mat);
    if (mat.map) mat.map.dispose();
    mat.dispose();
  }
}
