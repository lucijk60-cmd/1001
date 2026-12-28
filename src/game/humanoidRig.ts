import * as THREE from 'three';
import type { CharacterDef, CharacterOutfit } from './types';

/**
 * Drop-in External GLB/GLTF Character Asset Registry.
 * No external .glb files are bundled or falsely claimed as downloaded.
 * Future licensed rigged human GLB assets can be registered here seamlessly.
 */
const externalCharacterRegistry = new Map<string, THREE.Object3D>();

export function registerExternalCharacterGLB(characterId: string, sceneRoot: THREE.Object3D): void {
  externalCharacterRegistry.set(characterId, sceneRoot);
}

export interface HumanoidRig {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  eyelidL: THREE.Mesh;
  eyelidR: THREE.Mesh;
  shoulderL: THREE.Group;
  elbowL: THREE.Group;
  handL: THREE.Group;
  shoulderR: THREE.Group;
  elbowR: THREE.Group;
  handR: THREE.Group;
  weaponSocket: THREE.Group;
  hipL: THREE.Group;
  kneeL: THREE.Group;
  ankleL: THREE.Group;
  hipR: THREE.Group;
  kneeR: THREE.Group;
  ankleR: THREE.Group;
  jacketMat: THREE.MeshPhysicalMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshPhysicalMaterial;
  upperArmMat: THREE.MeshPhysicalMaterial;
  forearmMat: THREE.MeshPhysicalMaterial;
  handMat: THREE.MeshPhysicalMaterial;
  shoeUpperMat: THREE.MeshStandardMaterial;
  shoeSoleMat: THREE.MeshStandardMaterial;
  outfitMeshes: {
    helmet: THREE.Object3D;
    boonie: THREE.Object3D;
    gasMask: THREE.Object3D;
    bandana: THREE.Object3D;
    backpackField: THREE.Object3D;
    backpackHero: THREE.Object3D;
    backpackAssault: THREE.Object3D;
    backpackMedic: THREE.Object3D;
    vestOverlay: THREE.Object3D;
    hoodOverlay: THREE.Object3D;
    tacticalTrim: THREE.Object3D[];
    teeTrim: THREE.Object3D[];
    heroPackStraps: THREE.Object3D[];
    cargoFlaps: THREE.Object3D[];
    watchGroup: THREE.Object3D;
  };
  evolutionParts: {
    tier1: THREE.Object3D[];
    tier2: THREE.Object3D[];
    tier3: THREE.Object3D[];
  };
  animState: HumanoidAnimState;
}

export interface HumanoidAnimState {
  phase: number;
  blendMove: number;
  blendSprint: number;
  blendCrouch: number;
  blendAim: number;
  blendSwim: number;
  blendHeal: number;
  blendDead: number;
  blendLobby: number;
  moveForward: number;
  moveRight: number;
  turnLean: number;
  recoilImpulse: number;
  reloadTimer: number;
  switchTimer: number;
  hitFlash: number;
  landSquash: number;
  blinkTimer: number;
  blinkAmount: number;
  glanceTarget: number;
  glanceCurrent: number;
  glanceTimer: number;
  lastStepSign: number;
}

export const DEFAULT_OUTFIT: CharacterOutfit = {
  jacket: 'casual_tee',
  headgear: 'none',
  backpack: 'field_pack',
  dyeColor: '#b39f8d',
};

// ===== Procedural Canvas PBR Texture Cache (zero external 404 assets) =====
let cachedSkinBump: THREE.CanvasTexture | null = null;
let cachedFabricBump: THREE.CanvasTexture | null = null;
let cachedLeatherBump: THREE.CanvasTexture | null = null;
let cachedHairBump: THREE.CanvasTexture | null = null;
let cachedFaceShadeMap: THREE.CanvasTexture | null = null;
let cachedHeroFaceProj: THREE.Texture | null = null;

function getHeroFaceProjectionTexture(): THREE.Texture | null {
  if (typeof window === 'undefined') return null;
  if (cachedHeroFaceProj) return cachedHeroFaceProj;
  const loader = new THREE.TextureLoader();
  const tex = loader.load('/assets/characters/hero_face_projection.png');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = true;
  tex.needsUpdate = true;
  cachedHeroFaceProj = tex;
  return tex;
}

function createCanvas(size = 128): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function getSkinBump(): THREE.CanvasTexture {
  if (cachedSkinBump) return cachedSkinBump;
  const [c, ctx] = createCanvas(128);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  // Subtle organic skin pores & micro-variation (deterministic pseudo-random)
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 128;
    const y = rand() * 128;
    const v = 112 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  cachedSkinBump = tex;
  return tex;
}

function getFabricBump(): THREE.CanvasTexture {
  if (cachedFabricBump) return cachedFabricBump;
  const [c, ctx] = createCanvas(128);
  ctx.fillStyle = '#7c7c7c';
  ctx.fillRect(0, 0, 128, 128);
  // Realistic cross-twill cotton/ripstop weave
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const alt = ((x + y) >> 2) & 1;
      ctx.fillStyle = alt ? '#989898' : '#646464';
      ctx.fillRect(x, y, 3, 2);
      ctx.fillStyle = alt ? '#6c6c6c' : '#909090';
      ctx.fillRect(x, y + 2, 2, 2);
    }
  }
  // Faint ripstop grid reinforcement threads
  ctx.strokeStyle = '#a8a8a8';
  ctx.lineWidth = 1;
  for (let i = 0; i < 128; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i + 0.5, 0);
    ctx.lineTo(i + 0.5, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i + 0.5);
    ctx.lineTo(128, i + 0.5);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  cachedFabricBump = tex;
  return tex;
}

function getLeatherBump(): THREE.CanvasTexture {
  if (cachedLeatherBump) return cachedLeatherBump;
  const [c, ctx] = createCanvas(128);
  ctx.fillStyle = '#7a7a7a';
  ctx.fillRect(0, 0, 128, 128);
  let seed = 4201;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 420; i++) {
    const x = rand() * 128;
    const y = rand() * 128;
    const r = 1.5 + rand() * 3.0;
    const v = 100 + Math.floor(rand() * 58);
    ctx.strokeStyle = `rgb(${v},${v},${v})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  cachedLeatherBump = tex;
  return tex;
}

function getHairBump(): THREE.CanvasTexture {
  if (cachedHairBump) return cachedHairBump;
  const [c, ctx] = createCanvas(128);
  ctx.fillStyle = '#606060';
  ctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 2) {
    const shade = 75 + ((x * 29) % 75);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(x, 0, 1.5, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  cachedHairBump = tex;
  return tex;
}

/**
 * Neutral soft-AO facial shading map (multiplied with skinMat.color so every character
 * skin tone automatically gets subtle eye-socket shadows, warm cheek blush & jaw shading).
 */
function getFaceShadeMap(): THREE.CanvasTexture {
  if (cachedFaceShadeMap) return cachedFaceShadeMap;
  const [c, ctx] = createCanvas(256);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle forehead-to-chin vertical warmth gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#f2e8e2');
  grad.addColorStop(0.38, '#fff7f2');
  grad.addColorStop(0.68, '#f7e6dc');
  grad.addColorStop(1.0, '#d8c2b8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  // Subtle side-temple ambient darkening
  const sideGrad = ctx.createLinearGradient(0, 0, 256, 0);
  sideGrad.addColorStop(0.0, 'rgba(90, 62, 52, 0.22)');
  sideGrad.addColorStop(0.25, 'rgba(90, 62, 52, 0.0)');
  sideGrad.addColorStop(0.5, 'rgba(255, 220, 210, 0.08)');
  sideGrad.addColorStop(0.75, 'rgba(90, 62, 52, 0.0)');
  sideGrad.addColorStop(1.0, 'rgba(90, 62, 52, 0.22)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedFaceShadeMap = tex;
  return tex;
}

/** Helper: sculpted organic tapered limb via LatheGeometry */
function makeLimbLathe(profile: Array<[number, number]>, segs = 16): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.004, r), y));
  const geo = new THREE.LatheGeometry(pts, segs);
  geo.computeVertexNormals();
  return geo;
}

/** Smoothly rounded box substitute via capsule/scaled ellipsoid or beveled ExtrudeGeometry */
function makeRoundedBox(w: number, h: number, d: number, r = 0.008): THREE.ExtrudeGeometry {
  const hw = Math.max(0.002, w * 0.5 - r);
  const hh = Math.max(0.002, h * 0.5 - r);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh - r);
  shape.lineTo(hw, -hh - r);
  shape.quadraticCurveTo(hw + r, -hh - r, hw + r, -hh);
  shape.lineTo(hw + r, hh);
  shape.quadraticCurveTo(hw + r, hh + r, hw, hh + r);
  shape.lineTo(-hw, hh + r);
  shape.quadraticCurveTo(-hw - r, hh + r, -hw - r, hh);
  shape.lineTo(-hw - r, -hh);
  shape.quadraticCurveTo(-hw - r, -hh - r, -hw, -hh - r);

  const depth = Math.max(0.002, d - r * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r * 0.55,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an anatomically proportioned, lifelike human survivor rig.
 * Ground pivot at bottom-center (y = 0). Forward direction is -Z. Total height ~1.78m.
 */
export function buildHumanoidRig(
  charDef: CharacterDef,
  shadowMat: THREE.MeshBasicMaterial,
  outfit: CharacterOutfit = DEFAULT_OUTFIT
): HumanoidRig {
  const root = new THREE.Group();

  // Soft radial contact shadow under boots
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.06), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.022;
  shadow.renderOrder = 1;
  root.add(shadow);

  // Physically shaded human skin (soft specular sheen, subtle pores, zero plastic look)
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: charDef.skinColor,
    map: getFaceShadeMap(),
    bumpMap: getSkinBump(),
    bumpScale: 0.0028,
    roughness: 0.58,
    metalness: 0.0,
    sheen: 0.35,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xd98a76),
    clearcoat: 0.06,
    clearcoatRoughness: 0.55,
  });
  const jacketMat = new THREE.MeshPhysicalMaterial({
    color: outfit.dyeColor ? new THREE.Color(outfit.dyeColor) : charDef.coatColor,
    bumpMap: getFabricBump(),
    bumpScale: 0.0065,
    roughness: 0.88,
    metalness: 0.02,
    sheen: 0.28,
    sheenRoughness: 0.85,
    sheenColor: new THREE.Color(0x9fb0bd),
  });
  const innerShirtMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f34,
    bumpMap: getFabricBump(),
    bumpScale: 0.005,
    roughness: 0.92,
    metalness: 0.0,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: outfit.jacket === 'casual_tee' ? 0x3b3835 : 0x1e2328,
    bumpMap: getFabricBump(),
    bumpScale: 0.0065,
    roughness: 0.9,
    metalness: 0.02,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: charDef.accentColor,
    roughness: 0.46,
    metalness: 0.32,
  });
  const gearMat = new THREE.MeshStandardMaterial({
    color: 0x2c3238,
    roughness: 0.4,
    metalness: 0.72,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x221a15,
    bumpMap: getLeatherBump(),
    bumpScale: 0.005,
    roughness: 0.52,
    metalness: 0.12,
  });
  const matteBlackPackMat = new THREE.MeshStandardMaterial({
    color: 0x18181d,
    bumpMap: getFabricBump(),
    bumpScale: 0.007,
    roughness: 0.88,
    metalness: 0.06,
  });
  const shoeUpperMat = new THREE.MeshStandardMaterial({
    color: outfit.jacket === 'casual_tee' ? 0x141519 : 0x221a15,
    bumpMap: getLeatherBump(),
    bumpScale: 0.004,
    roughness: 0.55,
    metalness: 0.08,
  });
  const shoeSoleMat = new THREE.MeshStandardMaterial({
    color: outfit.jacket === 'casual_tee' ? 0x24262c : 0x2c3238,
    roughness: 0.86,
    metalness: 0.04,
  });
  const upperArmMat = jacketMat.clone();
  const forearmMat = skinMat.clone();
  const handMat = skinMat.clone();
  const tacticalTrim: THREE.Object3D[] = [];
  const teeTrim: THREE.Object3D[] = [];
  const heroPackStraps: THREE.Object3D[] = [];
  const cargoFlaps: THREE.Object3D[] = [];
  const hairColorHex =
    charDef.id === 'mara' ? 0x1a1210 : charDef.id === 'kael' ? 0x101216 : charDef.id === 'dante' ? 0x251a14 : 0x141319;
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColorHex,
    bumpMap: getHairBump(),
    bumpScale: 0.008,
    roughness: 0.74,
    metalness: 0.08,
  });
  const eyelidMat = skinMat.clone();
  eyelidMat.roughness = 0.62;
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xedf1f4,
    roughness: 0.18,
    metalness: 0.0,
  });
  const irisColor = charDef.id === 'dante' ? 0x4b3321 : charDef.id === 'mara' ? 0x2a1d15 : 0x1c1510;
  const irisMat = new THREE.MeshStandardMaterial({
    color: irisColor,
    roughness: 0.12,
    metalness: 0.05,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x070708 });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lipUpperMat = new THREE.MeshStandardMaterial({ color: 0x6f433c, roughness: 0.55 });
  const lipLowerMat = new THREE.MeshStandardMaterial({ color: 0x84524a, roughness: 0.48 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb18c4a, roughness: 0.25, metalness: 0.88 });
  const wardGlowMat = new THREE.MeshStandardMaterial({
    color: 0x2c8c99,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.5,
    roughness: 0.22,
  });

  // === PELVIS / HIPS (y = 0.94m for authentic 7.5-head athletic human ratio) ===
  const hips = new THREE.Group();
  hips.position.y = 0.94;
  root.add(hips);

  const pelvisGeo = makeLimbLathe(
    [
      [0.085, -0.105],
      [0.148, -0.06],
      [0.168, 0.0],
      [0.162, 0.065],
      [0.144, 0.105],
    ],
    18
  );
  pelvisGeo.scale(1.1, 1.0, 0.78);
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Subtle glute contour so back view looks naturally human
  [-0.072, 0.072].forEach((gx) => {
    const glute = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), pantsMat);
    glute.scale.set(0.95, 0.92, 0.82);
    glute.position.set(gx, -0.032, 0.068);
    hips.add(glute);
  });

  // Stitched leather belt + metal buckle + belt loops
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.176, 0.046, 20), leatherMat);
  belt.scale.set(1.08, 1, 0.81);
  belt.position.y = 0.072;
  hips.add(belt);
  const buckle = new THREE.Mesh(makeRoundedBox(0.056, 0.044, 0.024, 0.006), brassMat);
  buckle.position.set(0, 0.072, -0.144);
  hips.add(buckle);
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const loop = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.054, 0.016), pantsMat);
    loop.position.set(Math.sin(ang) * 0.178, 0.072, Math.cos(ang) * 0.138);
    loop.rotation.y = ang;
    hips.add(loop);
  }

  // Side hip tactical drop-holster strap (hidden in clean casual T-shirt hero outfit)
  const thighStrap = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.14, 0.026), leatherMat);
  thighStrap.position.set(0.172, -0.04, 0.0);
  thighStrap.rotation.z = 0.12;
  hips.add(thighStrap);
  tacticalTrim.push(thighStrap);

  // === SPINE / ABDOMEN (natural athletic waist taper) ===
  const spine = new THREE.Group();
  spine.position.y = 0.1;
  hips.add(spine);

  const abdomenGeo = makeLimbLathe(
    [
      [0.142, -0.01],
      [0.136, 0.07],
      [0.142, 0.14],
      [0.158, 0.215],
    ],
    18
  );
  abdomenGeo.scale(1.09, 1.0, 0.76);
  const abdomen = new THREE.Mesh(abdomenGeo, jacketMat);
  abdomen.castShadow = true;
  spine.add(abdomen);

  // Subtle jacket hem overhang resting realistically above the belt
  const jacketHem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.168, 0.07, 18), jacketMat);
  jacketHem.scale.set(1.09, 1, 0.8);
  jacketHem.position.y = -0.008;
  spine.add(jacketHem);

  // === CHEST / RIBCAGE / CLAVICLES / SHOULDERS ===
  const chest = new THREE.Group();
  chest.position.y = 0.21;
  spine.add(chest);

  const torsoGeo = makeLimbLathe(
    [
      [0.158, -0.02],
      [0.186, 0.08],
      [0.208, 0.175], // pectoral / lat flare
      [0.202, 0.24],  // shoulder line
      [0.148, 0.285], // trapezius slope
      [0.068, 0.305], // base of neck
    ],
    20
  );
  torsoGeo.scale(1.14, 1.0, 0.74);
  const torso = new THREE.Mesh(torsoGeo, jacketMat);
  torso.castShadow = true;
  chest.add(torso);

  // Subtle pectoral planes so chest catches light naturally instead of looking like a barrel
  [-0.082, 0.082].forEach((px) => {
    const pec = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), jacketMat);
    pec.scale.set(1.12, 0.84, 0.56);
    pec.position.set(px, 0.168, -0.118);
    chest.add(pec);
  });

  // Inner crew-neck shirt peeking out inside open jacket collar
  const innerNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.095, 0.08, 16), innerShirtMat);
  innerNeck.position.set(0, 0.278, -0.008);
  chest.add(innerNeck);
  tacticalTrim.push(innerNeck);

  // Clean unbranded beige crew-neck T-shirt collar rib
  const teeCrewRib = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.011, 10, 22), jacketMat);
  teeCrewRib.rotation.x = Math.PI / 2 - 0.12;
  teeCrewRib.scale.set(1.06, 1.0, 1.1);
  teeCrewRib.position.set(0, 0.292, -0.006);
  chest.add(teeCrewRib);
  teeTrim.push(teeCrewRib);

  // Folded structured jacket collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.025, 10, 20), jacketMat);
  collar.rotation.x = Math.PI / 2 - 0.14;
  collar.scale.set(1.06, 1.0, 1.15);
  collar.position.set(0, 0.292, 0.012);
  chest.add(collar);
  tacticalTrim.push(collar);

  // Center zipper & subtle jacket lapels (hidden in clean casual T-shirt hero outfit)
  const zipLine = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.44, 0.014), gearMat);
  zipLine.position.set(0, 0.04, -0.158);
  chest.add(zipLine);
  tacticalTrim.push(zipLine);
  [-0.046, 0.046].forEach((lx) => {
    const lapel = new THREE.Mesh(makeRoundedBox(0.042, 0.18, 0.016, 0.004), jacketMat);
    lapel.position.set(lx, 0.21, -0.146);
    lapel.rotation.z = lx < 0 ? 0.32 : -0.32;
    lapel.rotation.x = -0.12;
    chest.add(lapel);
    tacticalTrim.push(lapel);
  });

  // Chest harness straps (tactical outfits only)
  [-0.105, 0.105].forEach((x) => {
    const strap = new THREE.Mesh(makeRoundedBox(0.036, 0.28, 0.022, 0.005), leatherMat);
    strap.position.set(x, 0.14, -0.15);
    strap.rotation.z = x * 0.42;
    chest.add(strap);
    tacticalTrim.push(strap);
  });

  // Contoured padded ribbed MOLLE backpack shoulder straps (matches FRONT/HERO reference)
  [-0.118, 0.118].forEach((x) => {
    const bStrapF = new THREE.Mesh(makeRoundedBox(0.038, 0.29, 0.018, 0.006), matteBlackPackMat);
    bStrapF.position.set(x, 0.155, -0.144);
    bStrapF.rotation.z = x * 0.36;
    bStrapF.rotation.x = -0.06;
    const bStrapTop = new THREE.Mesh(makeRoundedBox(0.044, 0.026, 0.215, 0.006), matteBlackPackMat);
    bStrapTop.position.set(x * 0.98, 0.278, -0.01);
    bStrapTop.rotation.z = x < 0 ? 0.16 : -0.16;
    const bStrapPad = new THREE.Mesh(makeRoundedBox(0.046, 0.165, 0.024, 0.007), matteBlackPackMat);
    bStrapPad.position.set(x * 1.03, 0.192, -0.152);
    bStrapPad.rotation.z = x * 0.34;
    chest.add(bStrapF, bStrapTop, bStrapPad);
    heroPackStraps.push(bStrapF, bStrapTop, bStrapPad);
    // Horizontal webbing loops & sternum buckle ring along padded shoulder strap
    for (let w = 0; w < 3; w++) {
      const loop = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.009, 0.008), gearMat);
      loop.position.set(x * (1.03 - w * 0.02), 0.23 - w * 0.048, -0.165);
      loop.rotation.z = x * 0.34;
      chest.add(loop);
      heroPackStraps.push(loop);
    }
    const dRing = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0024, 6, 10), gearMat);
    dRing.position.set(x * 0.96, 0.118, -0.162);
    chest.add(dRing);
    heroPackStraps.push(dRing);
  });

  // Tactical Vest Overlay (beveled realistic plate carrier instead of boxy slab)
  const vestOverlay = new THREE.Group();
  const vestPlateF = new THREE.Mesh(makeRoundedBox(0.255, 0.23, 0.038, 0.01), gearMat);
  vestPlateF.position.set(0, 0.128, -0.156);
  const vestPlateB = new THREE.Mesh(makeRoundedBox(0.255, 0.23, 0.036, 0.01), gearMat);
  vestPlateB.position.set(0, 0.128, 0.145);
  for (let row = 0; row < 3; row++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.014), leatherMat);
    bar.position.set(0, 0.088 + row * 0.046, -0.178);
    vestOverlay.add(bar);
  }
  const radioBox = new THREE.Mesh(makeRoundedBox(0.046, 0.086, 0.028, 0.005), gearMat);
  radioBox.position.set(-0.112, 0.168, -0.166);
  const radioAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0045, 0.13, 6), gearMat);
  radioAnt.position.set(-0.112, 0.268, -0.166);
  const pouchL = new THREE.Mesh(makeRoundedBox(0.068, 0.084, 0.036, 0.006), leatherMat);
  pouchL.position.set(-0.075, 0.042, -0.184);
  const pouchR = new THREE.Mesh(makeRoundedBox(0.068, 0.084, 0.036, 0.006), leatherMat);
  pouchR.position.set(0.075, 0.042, -0.184);
  const patch = new THREE.Mesh(makeRoundedBox(0.064, 0.036, 0.012, 0.003), accentMat);
  patch.position.set(0.078, 0.195, -0.18);
  const buckleL = new THREE.Mesh(makeRoundedBox(0.03, 0.02, 0.018, 0.003), brassMat);
  buckleL.position.set(-0.1, 0.258, -0.118);
  const buckleR = buckleL.clone();
  buckleR.position.x = 0.1;
  vestOverlay.add(vestPlateF, vestPlateB, radioBox, radioAnt, pouchL, pouchR, patch, buckleL, buckleR);
  chest.add(vestOverlay);

  // Hood Overlay (urban hoodie)
  const hoodOverlay = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    jacketMat
  );
  hoodOverlay.position.set(0, 0.355, 0.042);
  hoodOverlay.rotation.x = 0.45;
  chest.add(hoodOverlay);

  // Backpacks (3 contoured styles)
  const backpackField = new THREE.Group();
  const packShell = new THREE.Mesh(
    makeLimbLathe(
      [
        [0.115, 0],
        [0.155, 0.05],
        [0.148, 0.31],
        [0.095, 0.37],
      ],
      14
    ),
    new THREE.MeshStandardMaterial({ color: 0x3b4236, bumpMap: getFabricBump(), bumpScale: 0.006, roughness: 0.92 })
  );
  packShell.scale.set(0.98, 1.0, 0.54);
  packShell.position.set(0, -0.02, 0.195);
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.28, 12), leatherMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.355, 0.198);
  backpackField.add(packShell, bedroll);
  chest.add(backpackField);

  // Detailed matte black tactical MOLLE backpack (matches BACK VIEW & DETAILS panel)
  const backpackHero = new THREE.Group();
  const hPackMain = new THREE.Mesh(makeRoundedBox(0.278, 0.365, 0.128, 0.028), matteBlackPackMat);
  hPackMain.position.set(0, 0.125, 0.196);
  hPackMain.castShadow = true;
  const hPackTopPocket = new THREE.Mesh(makeRoundedBox(0.225, 0.115, 0.046, 0.014), matteBlackPackMat);
  hPackTopPocket.position.set(0, 0.222, 0.258);
  const hPackOuter = new THREE.Mesh(makeRoundedBox(0.232, 0.17, 0.056, 0.016), matteBlackPackMat);
  hPackOuter.position.set(0, 0.062, 0.262);
  const hPackHandle = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.0085, 8, 14, Math.PI), matteBlackPackMat);
  hPackHandle.position.set(0, 0.312, 0.188);
  const hPackZip = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.008, 0.008), gearMat);
  hPackZip.position.set(0, 0.258, 0.283);
  backpackHero.add(hPackMain, hPackTopPocket, hPackOuter, hPackHandle, hPackZip);

  // 4 rows of horizontal MOLLE webbing across back pockets
  for (let row = 0; row < 4; row++) {
    const ry = 0.012 + row * 0.042;
    const webbing = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.014, 0.01), gearMat);
    webbing.position.set(0, ry, 0.292);
    backpackHero.add(webbing);
  }
  // Dual vertical compression straps + side-release buckles
  [-0.085, 0.085].forEach((sx) => {
    const vStrap = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.34, 0.012), matteBlackPackMat);
    vStrap.position.set(sx, 0.128, 0.288);
    const vBuckle = new THREE.Mesh(makeRoundedBox(0.026, 0.028, 0.018, 0.003), gearMat);
    vBuckle.position.set(sx, 0.165, 0.295);
    backpackHero.add(vStrap, vBuckle);
  });
  // Side cinch pockets + horizontal straps
  [-0.145, 0.145].forEach((px) => {
    const sidePocket = new THREE.Mesh(makeRoundedBox(0.036, 0.14, 0.094, 0.01), matteBlackPackMat);
    sidePocket.position.set(px, 0.06, 0.198);
    const sideStrap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.014, 0.105), gearMat);
    sideStrap.position.set(px, 0.19, 0.2);
    backpackHero.add(sidePocket, sideStrap);
  });
  chest.add(backpackHero);

  const backpackAssault = new THREE.Group();
  const apack = new THREE.Mesh(makeRoundedBox(0.25, 0.33, 0.13, 0.014), gearMat);
  apack.position.set(0, 0.13, 0.2);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.4, 6), gearMat);
  antenna.position.set(0.095, 0.43, 0.21);
  const aTrim = new THREE.Mesh(makeRoundedBox(0.258, 0.036, 0.138, 0.006), accentMat);
  aTrim.position.set(0, 0.22, 0.2);
  backpackAssault.add(apack, antenna, aTrim);
  chest.add(backpackAssault);

  const backpackMedic = new THREE.Group();
  const mpack = new THREE.Mesh(
    makeRoundedBox(0.26, 0.29, 0.125, 0.014),
    new THREE.MeshStandardMaterial({ color: 0xc8cdc9, bumpMap: getFabricBump(), bumpScale: 0.005, roughness: 0.68 })
  );
  mpack.position.set(0, 0.13, 0.195);
  const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.03, 0.014), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42 }));
  cross1.position.set(0, 0.14, 0.262);
  const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.105, 0.014), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42 }));
  cross2.position.set(0, 0.14, 0.262);
  backpackMedic.add(mpack, cross1, cross2);
  chest.add(backpackMedic);

  // === NECK (with subtle trapezius base & Adam's apple contour) ===
  const neck = new THREE.Group();
  neck.position.set(0, 0.292, 0);
  chest.add(neck);

  const neckGeo = makeLimbLathe(
    [
      [0.068, -0.01],
      [0.056, 0.04],
      [0.052, 0.088],
      [0.056, 0.11],
    ],
    16
  );
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.castShadow = true;
  neck.add(neckMesh);

  // === SCULPTED ANATOMICAL HUMAN HEAD & REALISTIC FACE ===
  const head = new THREE.Group();
  head.position.set(0, 0.095, -0.004);
  neck.add(head);

  // Organic cranium + cheekbones + tapered natural jawline
  const headGeo = makeLimbLathe(
    [
      [0.018, 0.0],    // soft chin point
      [0.056, 0.018],  // chin curve
      [0.074, 0.048],  // lower jaw angle
      [0.088, 0.09],   // cheekbone fullness
      [0.098, 0.135],  // temples
      [0.102, 0.18],   // forehead
      [0.092, 0.222],  // upper cranium
      [0.058, 0.248],  // crown
      [0.012, 0.256],  // apex
    ],
    24
  );
  headGeo.scale(0.93, 1.0, 1.08);
  const skull = new THREE.Mesh(headGeo, skinMat);
  skull.castShadow = true;
  head.add(skull);

  // Subtle cheekbone & jawline definition
  const chinSculpt = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), skinMat);
  chinSculpt.scale.set(1.05, 0.72, 0.85);
  chinSculpt.position.set(0, 0.025, -0.068);
  head.add(chinSculpt);

  // Sculpted Ears (helix outer ridge + soft inner hollow)
  [-0.09, 0.09].forEach((x) => {
    const earOuter = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), skinMat);
    earOuter.scale.set(0.36, 1.18, 0.72);
    earOuter.position.set(x, 0.118, 0.01);
    earOuter.rotation.y = x < 0 ? 0.22 : -0.22;
    earOuter.rotation.z = x < 0 ? -0.08 : 0.08;
    head.add(earOuter);
    const earLobe = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), skinMat);
    earLobe.position.set(x * 0.96, 0.092, 0.008);
    head.add(earLobe);
  });

  // Realistic Sculpted Human Nose (sloped nasal bridge + rounded tip + nostrils, NO cone!)
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.036, 5, 8), skinMat);
  noseBridge.position.set(0, 0.114, -0.098);
  noseBridge.rotation.x = 0.26;
  head.add(noseBridge);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), skinMat);
  noseTip.scale.set(1.06, 0.8, 1.0);
  noseTip.position.set(0, 0.094, -0.111);
  head.add(noseTip);
  [-0.011, 0.011].forEach((nx) => {
    const ala = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 8, 6), skinMat);
    ala.scale.set(1.0, 0.78, 0.9);
    ala.position.set(nx, 0.09, -0.102);
    head.add(ala);
  });

  // Brow ridge contour
  [-0.032, 0.032].forEach((bx) => {
    const browBone = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.022, 4, 8), skinMat);
    browBone.rotation.z = Math.PI / 2 + (bx < 0 ? 0.08 : -0.08);
    browBone.position.set(bx, 0.15, -0.095);
    head.add(browBone);
  });

  // Expressive Eyes (sclera + iris + pupil + specular catchlight + articulated eyelids for blinking!)
  const eyelids: THREE.Mesh[] = [];
  [-0.033, 0.033].forEach((x) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 12, 10), eyeWhiteMat);
    sclera.scale.set(1.12, 0.74, 0.68);
    sclera.position.set(x, 0.132, -0.091);
    head.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 8), irisMat);
    iris.scale.set(1.0, 1.0, 0.45);
    iris.position.set(x, 0.132, -0.0995);
    head.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 8, 6), pupilMat);
    pupil.scale.set(1.0, 1.0, 0.4);
    pupil.position.set(x, 0.132, -0.1025);
    head.add(pupil);

    const gleam = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 6, 6), catchlightMat);
    gleam.position.set(x + 0.003, 0.1355, -0.1045);
    head.add(gleam);

    // Articulated upper eyelid (scales downward cleanly on blink)
    const upperLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.016, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
      eyelidMat
    );
    upperLid.scale.set(1.15, 0.72, 0.85);
    upperLid.position.set(x, 0.134, -0.0905);
    upperLid.rotation.x = -0.78; // open resting position
    head.add(upperLid);
    eyelids.push(upperLid);

    // Natural curved eyebrow hair arc
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0048, 0.028, 4, 8), hairMat);
    brow.rotation.z = Math.PI / 2 + (bxSign(x) * -0.11);
    brow.rotation.y = bxSign(x) * -0.22;
    brow.position.set(x, 0.156, -0.097);
    head.add(brow);
  });

  // Soft contoured natural human lips (upper cupid's bow + fuller lower lip)
  const upperLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0052, 0.028, 4, 8), lipUpperMat);
  upperLip.rotation.z = Math.PI / 2;
  upperLip.scale.set(0.75, 1.0, 0.9);
  upperLip.position.set(0, 0.06, -0.088);
  const lowerLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0062, 0.024, 4, 8), lipLowerMat);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.scale.set(0.88, 1.0, 0.95);
  lowerLip.position.set(0, 0.052, -0.087);
  head.add(upperLip, lowerLip);

  // Feathered portrait UV projection on curved front face relief for default hero likeness
  if (charDef.id === 'vex') {
    const faceProjTex = getHeroFaceProjectionTexture();
    if (faceProjTex) {
      const faceProjGeo = new THREE.PlaneGeometry(0.142, 0.152, 16, 16);
      const posAttr = faceProjGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vy = posAttr.getY(i);
        const nx = vx / 0.071;
        const ny = vy / 0.076;
        // Positive local Z curves outward toward -Z after the 180° Y rotation below
        const curveZ = Math.max(0, 1.0 - nx * nx * 0.58 - ny * ny * 0.4) * 0.036;
        posAttr.setZ(i, curveZ);
      }
      faceProjGeo.computeVertexNormals();
      const faceProjMat = new THREE.MeshPhysicalMaterial({
        map: faceProjTex,
        transparent: true,
        depthWrite: false,
        roughness: 0.6,
        metalness: 0.0,
        sheen: 0.25,
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color(0xd98a76),
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const faceProjMesh = new THREE.Mesh(faceProjGeo, faceProjMat);
      faceProjMesh.position.set(0, 0.108, -0.07);
      // Plane faces +Z by default; flip to face forward (-Z)
      faceProjMesh.rotation.y = Math.PI;
      head.add(faceProjMesh);
    }

    // Subtle sculpted dark jawline beard, chin beard & trimmed mustache (visible from side/3/4 angles)
    const beardMat = new THREE.MeshStandardMaterial({
      color: 0x161314,
      bumpMap: getHairBump(),
      bumpScale: 0.006,
      roughness: 0.92,
      metalness: 0.02,
    });
    const chinBeard = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), beardMat);
    chinBeard.scale.set(1.22, 0.56, 0.92);
    chinBeard.position.set(0, 0.022, -0.056);
    head.add(chinBeard);
    [-1, 1].forEach((side) => {
      for (let i = 0; i < 4; i++) {
        const t = i / 3;
        const jawTuft = new THREE.Mesh(new THREE.SphereGeometry(0.017 - t * 0.002, 8, 6), beardMat);
        jawTuft.scale.set(0.85, 0.72, 1.15);
        jawTuft.position.set(
          side * (0.042 + t * 0.036),
          0.028 + t * 0.066,
          -0.06 + t * 0.052
        );
        head.add(jawTuft);
      }
      // Subtle trimmed mustache contour
      const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.018, 4, 6), beardMat);
      stache.rotation.z = Math.PI / 2 + side * -0.18;
      stache.position.set(side * 0.016, 0.069, -0.09);
      head.add(stache);
    });
  }

  // Layered Natural Hair Volume (crown, textured back/nape, sideburns & styled front sweep)
  const hairGroup = new THREE.Group();
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.109, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCap.scale.set(0.95, 1.02, 1.11);
  hairCap.position.set(0, 0.148, 0.014);
  hairCap.rotation.x = 0.24;
  hairGroup.add(hairCap);

  // Rear hair nape coverage so back view looks seamlessly groomed
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.094, 14, 12), hairMat);
  hairBack.scale.set(0.94, 1.04, 0.8);
  hairBack.position.set(0, 0.125, 0.048);
  hairGroup.add(hairBack);

  if (charDef.id === 'vex') {
    // Rich curly dark messy fringe matching reference headshot & turnaround views
    let hSeed = 918273;
    const hRand = () => {
      hSeed = (hSeed * 16807) % 2147483647;
      return (hSeed - 1) / 2147483646;
    };
    // Crown & side curly volume clusters
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2;
      const ring = i % 3;
      const rad = 0.072 + ring * 0.016;
      const cx = Math.sin(ang) * rad * 0.96;
      const cz = Math.cos(ang) * rad * 1.05 + 0.012;
      const cy = 0.238 - ring * 0.024 + (hRand() - 0.5) * 0.016;
      const curl = new THREE.Mesh(new THREE.SphereGeometry(0.028 + hRand() * 0.012, 9, 8), hairMat);
      curl.scale.set(1.0 + hRand() * 0.25, 0.78 + hRand() * 0.22, 1.0 + hRand() * 0.2);
      curl.position.set(cx, cy, cz);
      curl.rotation.set(hRand() * 0.6, hRand() * 0.9, hRand() * 0.6);
      hairGroup.add(curl);
    }
    // Signature messy forward curly fringe sweeping onto forehead
    const fringeOffsets: Array<[number, number, number, number]> = [
      [-0.068, 0.184, -0.068, 0.026],
      [-0.044, 0.194, -0.086, 0.028],
      [-0.016, 0.19, -0.095, 0.03],
      [0.014, 0.196, -0.094, 0.029],
      [0.042, 0.192, -0.086, 0.027],
      [0.068, 0.182, -0.068, 0.025],
      [-0.032, 0.214, -0.082, 0.027],
      [0.004, 0.222, -0.086, 0.031],
      [0.036, 0.212, -0.08, 0.028],
      [-0.056, 0.168, -0.072, 0.018],
      [0.054, 0.168, -0.072, 0.018],
    ];
    fringeOffsets.forEach(([fx, fy, fz, fr]) => {
      const fCurl = new THREE.Mesh(new THREE.SphereGeometry(fr, 9, 8), hairMat);
      fCurl.scale.set(1.12, 0.76, 0.95);
      fCurl.position.set(fx, fy, fz);
      fCurl.rotation.set(0.3 + hRand() * 0.3, hRand() * 0.6, (hRand() - 0.5) * 0.5);
      hairGroup.add(fCurl);
    });
  } else {
    // Subtle styled front quiff / parted strands framing forehead
    const frontSweepL = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.058, 5, 8), hairMat);
    frontSweepL.position.set(-0.028, 0.214, -0.062);
    frontSweepL.rotation.set(0.42, 0.22, 1.25);
    const frontSweepR = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.048, 5, 8), hairMat);
    frontSweepR.position.set(0.042, 0.205, -0.058);
    frontSweepR.rotation.set(0.35, -0.2, -1.05);
    hairGroup.add(frontSweepL, frontSweepR);
  }

  // Subtle sideburns tucked in front of ears
  [-0.084, 0.084].forEach((sx) => {
    const burn = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.042, 4, 6), hairMat);
    burn.position.set(sx, 0.128, -0.022);
    burn.rotation.z = sx < 0 ? 0.08 : -0.08;
    hairGroup.add(burn);
  });

  // Character-specific silhouette nuance (Mara gets a natural ponytail tied back)
  if (charDef.id === 'mara') {
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.007, 6, 12), accentMat);
    tie.position.set(0, 0.12, 0.128);
    const tail = new THREE.Mesh(makeLimbLathe([[0.012, -0.18], [0.028, -0.08], [0.022, 0]], 10), hairMat);
    tail.position.set(0, 0.12, 0.138);
    tail.rotation.x = 0.24;
    hairGroup.add(tie, tail);
  }
  head.add(hairGroup);

  // Headgear / Mask variants (kept clean & fitted to sculpted head)
  const helmet = new THREE.Group();
  const hShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.124, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    new THREE.MeshStandardMaterial({ color: 0x2e362f, roughness: 0.48, metalness: 0.35 })
  );
  hShell.scale.set(0.98, 0.96, 1.12);
  hShell.position.set(0, 0.155, 0.01);
  const hBand = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.011, 6, 20), gearMat);
  hBand.rotation.x = Math.PI / 2;
  hBand.position.set(0, 0.155, 0.01);
  const nvgMount = new THREE.Mesh(makeRoundedBox(0.038, 0.036, 0.028, 0.004), gearMat);
  nvgMount.position.set(0, 0.195, -0.114);
  const nvgArm = new THREE.Mesh(makeRoundedBox(0.064, 0.02, 0.044, 0.004), gearMat);
  nvgArm.position.set(0, 0.214, -0.14);
  [-0.021, 0.021].forEach((nx) => {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.026, 10), wardGlowMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(nx, 0.214, -0.158);
    helmet.add(lens);
  });
  [-0.112, 0.112].forEach((ex) => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), gearMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(ex, 0.122, 0.008);
    helmet.add(cup);
  });
  const micBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.1, 6), gearMat);
  micBoom.rotation.x = Math.PI / 2;
  micBoom.rotation.z = 0.25;
  micBoom.position.set(-0.092, 0.086, -0.052);
  helmet.add(hShell, hBand, nvgMount, nvgArm, micBoom);
  head.add(helmet);

  const boonie = new THREE.Group();
  const bCrown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.096, 0.108, 0.08, 16),
    new THREE.MeshStandardMaterial({ color: 0x454a36, bumpMap: getFabricBump(), bumpScale: 0.005, roughness: 0.92 })
  );
  bCrown.position.set(0, 0.22, 0.006);
  const bBrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.175, 0.186, 0.015, 22),
    new THREE.MeshStandardMaterial({ color: 0x3b402f, bumpMap: getFabricBump(), bumpScale: 0.005, roughness: 0.95 })
  );
  bBrim.position.set(0, 0.186, 0.006);
  boonie.add(bCrown, bBrim);
  head.add(boonie);

  const gasMask = new THREE.Group();
  const gmFace = new THREE.Mesh(makeRoundedBox(0.138, 0.096, 0.06, 0.01), gearMat);
  gmFace.position.set(0, 0.072, -0.09);
  [-0.038, 0.038].forEach((x) => {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.018, 12), wardGlowMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(x, 0.132, -0.108);
    gasMask.add(lens);
  });
  const filter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.028, 0.062, 12),
    new THREE.MeshStandardMaterial({ color: 0x1b2024, roughness: 0.4, metalness: 0.7 })
  );
  filter.rotation.x = Math.PI / 2;
  filter.position.set(0, 0.055, -0.134);
  gasMask.add(gmFace, filter);
  head.add(gasMask);

  const bandana = new THREE.Mesh(makeRoundedBox(0.152, 0.068, 0.102, 0.012), accentMat);
  bandana.position.set(0, 0.058, -0.064);
  head.add(bandana);

  // === ANATOMICAL ARMS (Rounded deltoid -> Bicep/Tricep -> Elbow -> Forearm -> Sculpted Hand) ===
  let watchGroup: THREE.Object3D = new THREE.Group();
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.228, 0.228, 0);
    chest.add(shoulder);

    // Smooth anatomical deltoid cap (blends smoothly into T-shirt/jacket shoulder)
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), jacketMat);
    deltoid.scale.set(0.95, 1.12, 0.96);
    deltoid.position.set(-side * 0.006, -0.006, 0);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    // Short T-shirt sleeve extending mid-bicep with soft rolled hem
    const shortSleeveGeo = makeLimbLathe(
      [
        [0.062, -0.145],
        [0.066, -0.115],
        [0.065, -0.05],
        [0.063, 0.0],
      ],
      14
    );
    shortSleeveGeo.scale(0.96, 1.0, 1.05);
    const shortSleeve = new THREE.Mesh(shortSleeveGeo, jacketMat);
    shortSleeve.castShadow = true;
    shoulder.add(shortSleeve);
    teeTrim.push(shortSleeve);

    const upperArmGeo = makeLimbLathe(
      [
        [0.044, -0.285], // elbow taper
        [0.056, -0.18],  // lower bicep
        [0.062, -0.08],  // bicep peak
        [0.061, 0.0],    // shoulder seam
      ],
      14
    );
    upperArmGeo.scale(0.94, 1.0, 1.05);
    const upperArm = new THREE.Mesh(upperArmGeo, upperArmMat);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.285, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), forearmMat);
    elbow.add(elbowJoint);

    // Low-profile soft elbow fabric pad (tactical outfits only)
    const elbowPad = new THREE.Mesh(makeRoundedBox(0.048, 0.056, 0.022, 0.008), leatherMat);
    elbowPad.position.set(0, 0, 0.036);
    elbow.add(elbowPad);
    tacticalTrim.push(elbowPad);

    const foreGeo = makeLimbLathe(
      [
        [0.031, -0.245], // narrow wrist
        [0.04, -0.16],   // mid forearm
        [0.05, -0.05],   // extensor muscle fullness
        [0.045, 0.0],    // elbow crease
      ],
      14
    );
    foreGeo.scale(0.94, 1.0, 1.04);
    const forearm = new THREE.Mesh(foreGeo, forearmMat);
    forearm.castShadow = true;
    elbow.add(forearm);

    // Tactical jacket cuff (hidden in short-sleeve casual T-shirt mode)
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.032, 12), leatherMat);
    cuff.position.y = -0.232;
    elbow.add(cuff);
    tacticalTrim.push(cuff);

    // Rugged octagonal G-Shock-style matte black wristwatch on LEFT wrist + slim band on RIGHT wrist
    if (side === -1) {
      const wg = new THREE.Group();
      const strap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.037, 0.026, 16),
        matteBlackPackMat
      );
      strap.position.y = -0.228;
      const caseBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.025, 0.017, 8),
        new THREE.MeshStandardMaterial({ color: 0x15161b, roughness: 0.36, metalness: 0.58 })
      );
      caseBody.rotation.z = Math.PI / 2;
      caseBody.position.set(-0.035, -0.228, -0.008);
      const bezel = new THREE.Mesh(
        new THREE.TorusGeometry(0.0195, 0.0036, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0x3b4049, roughness: 0.28, metalness: 0.82 })
      );
      bezel.rotation.y = Math.PI / 2;
      bezel.position.set(-0.043, -0.228, -0.008);
      const dial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0155, 0.0155, 0.003, 16),
        new THREE.MeshStandardMaterial({ color: 0x090a0d, roughness: 0.12, metalness: 0.45 })
      );
      dial.rotation.z = Math.PI / 2;
      dial.position.set(-0.0422, -0.228, -0.008);
      const handTick = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.01, 0.0022), brassMat);
      handTick.position.set(-0.044, -0.225, -0.008);
      const handTick2 = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.0022, 0.0085), brassMat);
      handTick2.position.set(-0.044, -0.228, -0.012);
      // Side pusher buttons
      [-0.018, 0.002].forEach((bz) => {
        const pusher = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.006), gearMat);
        pusher.position.set(-0.037, -0.211, bz);
        wg.add(pusher);
      });
      wg.add(strap, caseBody, bezel, dial, handTick, handTick2);
      elbow.add(wg);
      watchGroup = wg;
    } else {
      // Subtle matte dark wristband on right wrist matching hero portrait
      const rBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.034, 0.035, 0.018, 14),
        matteBlackPackMat
      );
      rBand.position.y = -0.228;
      elbow.add(rBand);
      teeTrim.push(rBand);
    }

    // Exposed realistic human wrist skin
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.03, 0.028, 12), skinMat);
    wrist.position.y = -0.252;
    elbow.add(wrist);

    const hand = new THREE.Group();
    hand.position.set(0, -0.264, 0);
    elbow.add(hand);

    // Sculpted palm + 4 subtly separated curved fingers + natural opposable thumb
    const palm = new THREE.Mesh(makeRoundedBox(0.058, 0.068, 0.026, 0.008), handMat);
    palm.position.y = -0.032;
    hand.add(palm);

    // Tactical glove knuckle armor (tactical outfits only)
    const knuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.04, 4, 8), gearMat);
    knuckle.rotation.z = Math.PI / 2;
    knuckle.position.set(0, -0.06, 0.009);
    hand.add(knuckle);
    tacticalTrim.push(knuckle);

    // Four natural slightly curled fingers
    for (let f = 0; f < 4; f++) {
      const fx = -0.021 + f * 0.014;
      const flen = f === 1 || f === 2 ? 0.036 : f === 0 ? 0.032 : 0.026;
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0062, flen, 4, 6), handMat);
      finger.position.set(fx, -0.082 - flen * 0.14, -0.006);
      finger.rotation.x = 0.34;
      hand.add(finger);
    }

    // Natural opposable thumb
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, 0.032, 4, 6), handMat);
    thumb.position.set(-side * 0.034, -0.042, -0.012);
    thumb.rotation.z = side * 0.42;
    thumb.rotation.x = 0.25;
    hand.add(thumb);

    return { shoulder, elbow, hand };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0, -0.055, -0.038);
  rightArm.hand.add(weaponSocket);

  // === ANATOMICAL LEGS (Glute/Thigh -> Patella -> Calf Muscle Curve -> Achilles -> Fitted Boot) ===
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.104, -0.055, 0);
    hips.add(hip);

    const thighGeo = makeLimbLathe(
      [
        [0.058, -0.415], // knee taper
        [0.072, -0.28],  // lower quad
        [0.089, -0.13],  // athletic thigh peak
        [0.094, 0.0],    // hip socket
      ],
      16
    );
    thighGeo.scale(0.96, 1.0, 1.05);
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.castShadow = true;
    hip.add(thigh);

    // Pleated cargo pocket + top flap + snap button on outer thigh
    const pocket = new THREE.Mesh(makeRoundedBox(0.028, 0.155, 0.108, 0.006), pantsMat);
    pocket.position.set(side * 0.089, -0.222, 0.0);
    const pocketPleat = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.125, 0.014), pantsMat);
    pocketPleat.position.set(side * 0.092, -0.23, 0.0);
    const pocketFlap = new THREE.Mesh(makeRoundedBox(0.032, 0.036, 0.112, 0.004), pantsMat);
    pocketFlap.position.set(side * 0.092, -0.152, 0.0);
    const pocketBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 8), gearMat);
    pocketBtn.rotation.z = Math.PI / 2;
    pocketBtn.position.set(side * 0.109, -0.158, 0.0);
    hip.add(pocket, pocketPleat, pocketFlap, pocketBtn);
    cargoFlaps.push(pocketPleat, pocketFlap, pocketBtn);

    const knee = new THREE.Group();
    knee.position.set(0, -0.415, 0);
    hip.add(knee);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), pantsMat);
    knee.add(kneeJoint);

    // Rounded contoured low-profile knee pad (tactical outfits only)
    const kneePad = new THREE.Mesh(makeRoundedBox(0.074, 0.08, 0.026, 0.01), gearMat);
    kneePad.position.set(0, 0.002, -0.056);
    knee.add(kneePad);
    tacticalTrim.push(kneePad);

    const calfGeo = makeLimbLathe(
      [
        [0.042, -0.4],  // narrow Achilles/ankle
        [0.052, -0.28], // lower shin
        [0.068, -0.15], // gastrocnemius calf peak
        [0.06, -0.03],  // under knee
        [0.057, 0.0],
      ],
      16
    );
    calfGeo.scale(0.94, 1.0, 1.08);
    const calf = new THREE.Mesh(calfGeo, pantsMat);
    calf.castShadow = true;
    knee.add(calf);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.4, 0);
    knee.add(ankle);

    // Stacked cargo pant cuff fold resting naturally above the shoe collar
    const cuffStack = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 8, 16), pantsMat);
    cuffStack.rotation.x = Math.PI / 2;
    cuffStack.position.set(0, 0.056, 0.002);
    ankle.add(cuffStack);
    cargoFlaps.push(cuffStack);

    // Sleek matte black sneakers/shoes (explicit requirement) or leather tactical boots
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.048, 0.082, 14), shoeUpperMat);
    bootShaft.position.set(0, 0.018, 0.004);
    bootShaft.castShadow = true;
    const bootBody = new THREE.Mesh(makeRoundedBox(0.094, 0.06, 0.195, 0.015), shoeUpperMat);
    bootBody.position.set(0, -0.028, -0.048);
    bootBody.castShadow = true;
    const bootToe = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), shoeUpperMat);
    bootToe.scale.set(0.98, 0.62, 1.18);
    bootToe.position.set(0, -0.036, -0.128);
    const laceTongue = new THREE.Mesh(makeRoundedBox(0.044, 0.016, 0.068, 0.005), shoeSoleMat);
    laceTongue.position.set(0, 0.004, -0.072);
    laceTongue.rotation.x = 0.28;
    const bootSole = new THREE.Mesh(makeRoundedBox(0.102, 0.026, 0.232, 0.007), shoeSoleMat);
    bootSole.position.set(0, -0.062, -0.054);
    // Subtle heel lug
    const bootHeel = new THREE.Mesh(makeRoundedBox(0.1, 0.018, 0.066, 0.005), shoeSoleMat);
    bootHeel.position.set(0, -0.066, 0.026);
    ankle.add(bootShaft, bootBody, bootToe, laceTongue, bootSole, bootHeel);

    return { hip, knee, ankle };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Evolution Upgrade Attachments (preserved for Ghost Core progression)
  const tier1: THREE.Object3D[] = [];
  const tier2: THREE.Object3D[] = [];
  const tier3: THREE.Object3D[] = [];

  const beltPouch = new THREE.Mesh(makeRoundedBox(0.068, 0.072, 0.048, 0.008), brassMat);
  beltPouch.position.set(-0.178, 0.06, -0.036);
  hips.add(beltPouch);
  tier1.push(beltPouch);

  [-0.228, 0.228].forEach((x) => {
    const pad = new THREE.Mesh(makeRoundedBox(0.115, 0.052, 0.13, 0.012), brassMat);
    pad.position.set(x, 0.258, 0);
    chest.add(pad);
    tier2.push(pad);
  });

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.01, 8, 28), wardGlowMat);
  halo.rotation.x = Math.PI / 2 - 0.32;
  halo.position.set(0, 0.315, 0.085);
  head.add(halo);
  tier3.push(halo);

  const rig: HumanoidRig = {
    root,
    hips,
    spine,
    chest,
    neck,
    head,
    eyelidL: eyelids[0],
    eyelidR: eyelids[1],
    shoulderL: leftArm.shoulder,
    elbowL: leftArm.elbow,
    handL: leftArm.hand,
    shoulderR: rightArm.shoulder,
    elbowR: rightArm.elbow,
    handR: rightArm.hand,
    weaponSocket,
    hipL: leftLeg.hip,
    kneeL: leftLeg.knee,
    ankleL: leftLeg.ankle,
    hipR: rightLeg.hip,
    kneeR: rightLeg.knee,
    ankleR: rightLeg.ankle,
    jacketMat,
    pantsMat,
    accentMat,
    skinMat,
    upperArmMat,
    forearmMat,
    handMat,
    shoeUpperMat,
    shoeSoleMat,
    outfitMeshes: {
      helmet,
      boonie,
      gasMask,
      bandana,
      backpackField,
      backpackHero,
      backpackAssault,
      backpackMedic,
      vestOverlay,
      hoodOverlay,
      tacticalTrim,
      teeTrim,
      heroPackStraps,
      cargoFlaps,
      watchGroup,
    },
    evolutionParts: { tier1, tier2, tier3 },
    animState: {
      phase: Math.random() * Math.PI * 2,
      blendMove: 0,
      blendSprint: 0,
      blendCrouch: 0,
      blendAim: 0,
      blendSwim: 0,
      blendHeal: 0,
      blendDead: 0,
      blendLobby: 0,
      moveForward: 1,
      moveRight: 0,
      turnLean: 0,
      recoilImpulse: 0,
      reloadTimer: 0,
      switchTimer: 0,
      hitFlash: 0,
      landSquash: 0,
      blinkTimer: 1.8 + Math.random() * 2.8,
      blinkAmount: 0,
      glanceTarget: 0,
      glanceCurrent: 0,
      glanceTimer: 2.2 + Math.random() * 2.5,
      lastStepSign: 1,
    },
  };

  applyCharacterOutfit(rig, charDef, outfit);
  return rig;
}

function bxSign(v: number): number {
  return v < 0 ? -1 : 1;
}

export function applyCharacterOutfit(
  rig: HumanoidRig,
  charDef: CharacterDef,
  outfit: CharacterOutfit
): void {
  const isCasualHero = outfit.jacket === 'casual_tee';

  rig.skinMat.color.setHex(charDef.skinColor);
  rig.accentMat.color.setHex(charDef.accentColor);
  const jacketHex =
    isCasualHero && (!outfit.dyeColor || outfit.dyeColor === '#2d3b46')
      ? '#b39f8d'
      : outfit.dyeColor || `#${charDef.coatColor.toString(16).padStart(6, '0')}`;
  rig.jacketMat.color.set(jacketHex);

  // Swap arms & hands cleanly between bare tanned skin (casual beige T-shirt) and sleeves/gloves (tactical)
  if (isCasualHero) {
    rig.upperArmMat.color.setHex(charDef.skinColor);
    rig.upperArmMat.roughness = 0.58;
    rig.forearmMat.color.setHex(charDef.skinColor);
    rig.forearmMat.roughness = 0.58;
    rig.handMat.color.setHex(charDef.skinColor);
    rig.handMat.roughness = 0.58;
    rig.pantsMat.color.setHex(0x3b3835); // Washed charcoal-brown cargo pants
    rig.shoeUpperMat.color.setHex(0x141519); // Explicit black shoes
    rig.shoeSoleMat.color.setHex(0x26282e);
  } else {
    rig.upperArmMat.color.copy(rig.jacketMat.color);
    rig.upperArmMat.roughness = 0.88;
    rig.forearmMat.color.copy(rig.jacketMat.color);
    rig.forearmMat.roughness = 0.88;
    rig.handMat.color.setHex(0x221a15); // Tactical leather gloves
    rig.handMat.roughness = 0.52;
    rig.pantsMat.color.setHex(0x1e2328);
    rig.shoeUpperMat.color.setHex(0x221a15);
    rig.shoeSoleMat.color.setHex(0x2c3238);
  }

  const om = rig.outfitMeshes;
  om.vestOverlay.visible = outfit.jacket === 'ranger_vest' || outfit.jacket === 'tactical_coat';
  om.hoodOverlay.visible = outfit.jacket === 'urban_hoodie';
  om.tacticalTrim.forEach((o) => (o.visible = !isCasualHero));
  om.teeTrim.forEach((o) => (o.visible = isCasualHero));
  om.cargoFlaps.forEach((o) => (o.visible = isCasualHero));
  om.watchGroup.visible = true;

  om.helmet.visible = outfit.headgear === 'combat_helmet';
  om.boonie.visible = outfit.headgear === 'boonie_hat';
  om.gasMask.visible = outfit.headgear === 'gas_mask';
  om.bandana.visible = outfit.headgear === 'bandana_mask';

  const hasPack = outfit.backpack !== 'none';
  om.backpackField.visible = outfit.backpack === 'field_pack' && !isCasualHero;
  om.backpackHero.visible = outfit.backpack === 'field_pack' && isCasualHero;
  om.backpackAssault.visible = outfit.backpack === 'assault_rig';
  om.backpackMedic.visible = outfit.backpack === 'medic_bag';
  om.heroPackStraps.forEach((o) => (o.visible = isCasualHero && hasPack));
}

export function applyHumanoidEvolution(rig: HumanoidRig, tier: number): void {
  rig.evolutionParts.tier1.forEach((o) => (o.visible = tier >= 1));
  rig.evolutionParts.tier2.forEach((o) => (o.visible = tier >= 2));
  rig.evolutionParts.tier3.forEach((o) => (o.visible = tier >= 3));
}

export interface AnimateHumanoidInput {
  dt: number;
  elapsed: number;
  speed: number;
  sprinting: boolean;
  crouching: boolean;
  grounded: boolean;
  aiming: boolean;
  swimming: boolean;
  reloading: boolean;
  healing: boolean;
  dead: boolean;
  pitch: number;
  /** Optional local normalized movement direction relative to character facing (-1..1). */
  moveForward?: number;
  moveRight?: number;
  /** Optional angular turn velocity (rad/s) for banking lean into turns. */
  turnRate?: number;
  /** Natural hero contrapposto idle stance for the 3D lobby showcase. */
  lobbyIdle?: boolean;
  /** Whether a weapon is currently equipped (affects relaxed carry vs bare-hand swing). */
  hasWeapon?: boolean;
}

/**
 * Biomechanically grounded procedural human animation system:
 * - True double-peak vertical walk/run bob (highest at mid-stance, lowest at contact)
 * - Lateral pelvis sway & Trendelenburg hip tilt with counter-rotating shoulders
 * - Heel-strike -> flat -> toe-off ankle roll & knee flexion during swing phase
 * - Forward / backward / strafe gait blending + dynamic turn banking lean
 * - Living contrapposto idle stance with breathing clavicle lift, micro-glances & eyelid blinking
 * - Proper weapon barrel counter-rotation so weapons point level downrange (-Z)
 */
export function updateHumanoidAnimation(rig: HumanoidRig, input: AnimateHumanoidInput): void {
  const s = rig.animState;
  const dt = Math.min(0.05, Math.max(0.001, input.dt));
  const hasWeapon = input.hasWeapon ?? rig.weaponSocket.children.length > 0;

  // Exponential frame-rate independent damping for silky transitions
  const damp = (cur: number, tgt: number, lambda: number) => THREE.MathUtils.damp(cur, tgt, lambda, dt);

  const moveTarget = input.swimming ? 0 : Math.min(1.25, input.speed / 5.2);
  s.blendMove = damp(s.blendMove, Math.min(1, moveTarget), 10);
  s.blendSprint = damp(s.blendSprint, input.sprinting && input.speed > 2.2 ? 1 : 0, 9);
  s.blendCrouch = damp(s.blendCrouch, input.crouching ? 1 : 0, 10);
  s.blendAim = damp(s.blendAim, input.aiming ? 1 : 0, 14);
  s.blendSwim = damp(s.blendSwim, input.swimming ? 1 : 0, 8);
  s.blendHeal = damp(s.blendHeal, input.healing ? 1 : 0, 9);
  s.blendDead = damp(s.blendDead, input.dead ? 1 : 0, 6);
  s.blendLobby = damp(s.blendLobby, input.lobbyIdle ? 1 : 0, 8);

  const tgtFwd = input.moveForward !== undefined ? input.moveForward : input.speed > 0.1 ? 1 : 0;
  const tgtRight = input.moveRight !== undefined ? input.moveRight : 0;
  s.moveForward = damp(s.moveForward, tgtFwd, 10);
  s.moveRight = damp(s.moveRight, tgtRight, 10);
  s.turnLean = damp(s.turnLean, THREE.MathUtils.clamp((input.turnRate ?? 0) * 0.085, -0.22, 0.22), 9);

  if (s.recoilImpulse > 0) s.recoilImpulse = Math.max(0, s.recoilImpulse - dt * 7.2);
  if (s.landSquash > 0) s.landSquash = Math.max(0, s.landSquash - dt * 4.8);
  if (s.switchTimer > 0) s.switchTimer = Math.max(0, s.switchTimer - dt);

  // Natural procedural eyelid blinking (every 2.4 - 5.2 seconds, fast close / smooth open)
  s.blinkTimer -= dt;
  if (s.blinkTimer <= 0) {
    s.blinkTimer = 2.4 + Math.random() * 2.8;
    s.blinkAmount = 1.0;
  } else if (s.blinkAmount > 0) {
    s.blinkAmount = Math.max(0, s.blinkAmount - dt * 7.5);
  }
  const lidCurve = Math.sin(s.blinkAmount * Math.PI * 0.5);
  const lidRotX = THREE.MathUtils.lerp(-0.78, 0.06, lidCurve);
  rig.eyelidL.rotation.x = lidRotX;
  rig.eyelidR.rotation.x = lidRotX;

  // Natural subtle eye/head micro-glances when idle
  s.glanceTimer -= dt;
  if (s.glanceTimer <= 0) {
    s.glanceTimer = 2.4 + Math.random() * 3.2;
    s.glanceTarget = (Math.random() - 0.5) * 0.28;
  }
  s.glanceCurrent = damp(s.glanceCurrent, s.glanceTarget, 2.2);

  // Collapse pose on death
  if (s.blendDead > 0.02) {
    rig.hips.position.set(0, THREE.MathUtils.lerp(0.94, 0.14, s.blendDead), 0);
    rig.hips.rotation.set(THREE.MathUtils.lerp(0, -Math.PI * 0.48, s.blendDead), 0, 0);
    rig.spine.rotation.set(0.1 * s.blendDead, 0, 0);
    rig.shoulderL.rotation.set(0.35, 0, -0.78 * s.blendDead);
    rig.shoulderR.rotation.set(0.25, 0, 0.85 * s.blendDead);
    rig.elbowL.rotation.set(0.35, 0, 0);
    rig.elbowR.rotation.set(0.25, 0, 0);
    rig.kneeL.rotation.set(-0.2 * s.blendDead, 0, 0);
    rig.kneeR.rotation.set(-0.32 * s.blendDead, 0, 0);
    rig.weaponSocket.rotation.set(0, 0, 0);
    return;
  }

  // Ground-speed synchronized gait frequency (natural human cadence ~1.8Hz walk, ~2.9Hz sprint)
  const strideHz = input.swimming ? 5.0 : input.sprinting ? 10.6 : 6.4;
  const phaseRate = input.swimming
    ? strideHz
    : 0.25 + s.blendMove * strideHz * THREE.MathUtils.clamp(input.speed / 5.4, 0.55, 1.35);
  s.phase += dt * phaseRate;

  const p = s.phase;
  const strideSin = Math.sin(p);
  const strideCos = Math.cos(p);
  const doubleStepCos = Math.cos(p * 2); // +1 at mid-stance (legs together), -1 at max stride split!

  // Organic breathing cycle (faster & deeper when sprinting)
  const breathFreq = 1.65 + s.blendSprint * 1.45;
  const breathe = Math.sin(input.elapsed * breathFreq);
  const breathAmp = 0.011 + s.blendSprint * 0.012;

  const mv = s.blendMove;
  const sp = s.blendSprint;
  const cr = s.blendCrouch;
  const am = s.blendAim;
  const lb = s.blendLobby;
  const fwdSign = s.moveForward < -0.25 ? -1 : 1;
  const strafeAmt = Math.abs(s.moveRight) * (1 - Math.abs(s.moveForward) * 0.65);

  // Subtle living contrapposto weight shift when standing idle
  const idleFactor = (1 - mv) * (1 - s.blendSwim) * (1 - cr) * (1 - am);
  const weightShift = Math.sin(input.elapsed * 0.52) * 0.022 * idleFactor * (0.55 + lb * 0.45);

  // === 1. PELVIS (True human biomechanics: HIGHEST at passing/mid-stance, LOWEST at foot contact!) ===
  const crouchDrop = cr * 0.29 + s.blendHeal * 0.2;
  const walkBob = (doubleStepCos * 0.026 * (1 + sp * 0.85)) * mv; // fixed polarity!
  const lateralSway = strideSin * 0.026 * mv * (1 - sp * 0.3) + weightShift;
  const airOffset = !input.grounded && !input.swimming ? 0.045 : 0;
  rig.hips.position.set(
    lateralSway,
    0.94 - crouchDrop - s.landSquash * 0.145 + walkBob + breathe * breathAmp * 0.35 + airOffset,
    0
  );

  // Hip rotation: pelvic yaw twist + Trendelenburg side drop + subtle contrapposto tilt
  const pelvisYaw = strideSin * 0.085 * mv * fwdSign * (1 - strafeAmt * 0.55) + lb * 0.14 * idleFactor;
  const pelvisDropZ =
    -strideSin * 0.042 * mv * (1 - sp * 0.2) +
    weightShift * 1.45 +
    s.turnLean * mv;
  rig.hips.rotation.set(
    s.blendSwim * 0.88 + s.landSquash * 0.08,
    pelvisYaw,
    pelvisDropZ
  );

  // === 2. SPINE & CHEST (Counter-rotation against pelvis + natural athletic forward lean) ===
  const leanForward =
    0.025 * (1 - lb) +
    mv * 0.065 +
    sp * 0.2 +
    cr * 0.26 +
    s.blendHeal * 0.32 +
    s.recoilImpulse * 0.16 +
    s.landSquash * 0.18;
  rig.spine.rotation.set(
    leanForward,
    -pelvisYaw * 0.65,
    -pelvisDropZ * 0.48
  );

  // Upper ribcage counter-rotates more when walking/sprinting, steadies when aiming down sights
  const chestCounterY = -strideSin * 0.11 * mv * fwdSign * (1 - am * 0.78) - lb * 0.1 * idleFactor;
  rig.chest.rotation.set(
    breathe * (0.012 + sp * 0.015),
    chestCounterY,
    -pelvisDropZ * 0.35
  );
  // Subtle ribcage expansion on inhale
  rig.chest.scale.set(1 + breathe * breathAmp * 0.9, 1 + breathe * breathAmp * 0.35, 1 + breathe * breathAmp * 1.35);

  // === 3. NECK & HEAD (Stabilized horizon gaze + micro-glances + pitch tracking) ===
  const targetHeadPitch = THREE.MathUtils.clamp(-input.pitch * 0.48, -0.46, 0.46);
  const headCounterY = (1 - mv) * s.glanceCurrent * (1 - am * 0.85) - chestCounterY * 0.55;
  rig.neck.rotation.set(
    -leanForward * 0.38 - s.blendSwim * 0.35,
    headCounterY * 0.35,
    -pelvisDropZ * 0.2
  );
  rig.head.rotation.set(
    targetHeadPitch - s.blendSwim * 0.42 + breathe * 0.012,
    headCounterY * 0.75,
    s.glanceCurrent * 0.12 * idleFactor
  );

  // === 4. LEGS (Human swing/stance knee bend + heel-strike/toe-off ankle roll + contrapposto stand) ===
  if (s.blendSwim > 0.3) {
    const kick = Math.sin(p * 1.8) * 0.48;
    rig.hipL.rotation.set(kick, 0, -0.05);
    rig.hipR.rotation.set(-kick, 0, 0.05);
    rig.kneeL.rotation.set(-Math.max(0.08, -kick * 0.72), 0, 0);
    rig.kneeR.rotation.set(-Math.max(0.08, kick * 0.72), 0, 0);
    rig.ankleL.rotation.set(-0.28, 0, 0);
    rig.ankleR.rotation.set(-0.28, 0, 0);
  } else if (!input.grounded) {
    // Athletic mid-air jump tuck (lead leg bent forward, trail leg extended back)
    rig.hipL.rotation.set(0.42, 0, -0.04);
    rig.hipR.rotation.set(-0.28, 0, 0.04);
    rig.kneeL.rotation.set(-0.62, 0, 0);
    rig.kneeR.rotation.set(-0.36, 0, 0);
    rig.ankleL.rotation.set(0.14, 0, 0);
    rig.ankleR.rotation.set(-0.26, 0, 0);
  } else {
    const legAmp = (0.52 + sp * 0.34) * mv * (1 - strafeAmt * 0.25);
    const hipSwingL = strideSin * legAmp * fwdSign;
    const hipSwingR = -strideSin * legAmp * fwdSign;

    // Asymmetric natural standing stance (one foot slightly relaxed forward & angled out)
    const stanceSpread = 0.032 + idleFactor * 0.035;
    const lobbyRelaxL = idleFactor * (0.04 + lb * 0.06);
    const lobbyRelaxR = idleFactor * (-0.06 - lb * 0.08);
    const lobbyKneeL = idleFactor * (-0.06 - lb * 0.1);
    const lobbyKneeR = idleFactor * (-0.02 - lb * 0.02);

    // Knee bends strongly during swing phase (when foot lifts off behind -> passes forward)
    const kneeFlexL = Math.max(0, -strideCos * fwdSign) * (0.72 + sp * 0.36) * mv + Math.max(0, strideSin * fwdSign) * 0.16 * mv;
    const kneeFlexR = Math.max(0, strideCos * fwdSign) * (0.72 + sp * 0.36) * mv + Math.max(0, -strideSin * fwdSign) * 0.16 * mv;

    // Side-step abduction during strafing
    const strafeAbduct = strideSin * 0.24 * strafeAmt * mv * Math.sign(s.moveRight || 1);

    rig.hipL.rotation.set(
      hipSwingL + cr * 0.56 + s.blendHeal * 0.44 + lobbyRelaxL + s.landSquash * 0.24,
      idleFactor * 0.08,
      -stanceSpread + strafeAbduct
    );
    rig.hipR.rotation.set(
      hipSwingR + cr * 0.44 + s.blendHeal * 0.68 + lobbyRelaxR + s.landSquash * 0.24,
      -idleFactor * 0.11,
      stanceSpread - strafeAbduct
    );

    rig.kneeL.rotation.set(-(kneeFlexL + cr * 0.92 + s.blendHeal * 0.62 + s.landSquash * 0.46) + lobbyKneeL, 0, 0);
    rig.kneeR.rotation.set(-(kneeFlexR + cr * 0.8 + s.blendHeal * 0.9 + s.landSquash * 0.46) + lobbyKneeR, 0, 0);

    // Heel-strike -> flat foot -> toe-off natural ankle roll
    const heelToeL = (strideSin * 0.22 - strideCos * 0.16) * mv * fwdSign;
    const heelToeR = (-strideSin * 0.22 + strideCos * 0.16) * mv * fwdSign;
    rig.ankleL.rotation.set(THREE.MathUtils.clamp(-(rig.hipL.rotation.x + rig.kneeL.rotation.x) * 0.55 + heelToeL, -0.45, 0.45), 0, 0);
    rig.ankleR.rotation.set(THREE.MathUtils.clamp(-(rig.hipR.rotation.x + rig.kneeR.rotation.x) * 0.55 + heelToeR, -0.45, 0.45), 0, 0);
  }

  // === 5. ARMS & WEAPON CARRY (Natural relaxed human carry / swing + level downrange barrel!) ===
  const reloadDip = input.reloading ? 0.36 : 0;
  const switchDip = s.switchTimer > 0 ? 0.48 : 0;

  if (s.blendSwim > 0.3) {
    const stroke = Math.sin(p) * 0.88;
    rig.shoulderL.rotation.set(0.65 + stroke, 0, -0.35);
    rig.shoulderR.rotation.set(0.65 - stroke, 0, 0.35);
    rig.elbowL.rotation.set(0.5, 0, 0);
    rig.elbowR.rotation.set(0.5, 0, 0);
    rig.weaponSocket.rotation.set(0, 0, 0);
  } else if (lb > 0.45 && am < 0.1) {
    // Authentic Free Fire hero showcase stance: natural relaxed shoulders, breathing arm hang,
    // right hand holding weapon naturally at low-ready across thigh OR relaxed at side.
    const shBreath = breathe * 0.018;
    if (hasWeapon) {
      rig.shoulderR.rotation.set(0.32 + shBreath, -0.18, 0.16);
      rig.elbowR.rotation.set(0.62, -0.12, 0);
      rig.handR.rotation.set(0.08, 0, 0);
      // Left arm rests calmly near belt/chest strap or lightly supports barrel
      rig.shoulderL.rotation.set(0.18 - shBreath, 0.14, -0.18);
      rig.elbowL.rotation.set(0.46, 0.18, 0);
      rig.handL.rotation.set(0, 0, 0);
      // Low-ready diagonal rifle carry pointing naturally forward and slightly downward (~-14 deg)
      rig.weaponSocket.rotation.set(-1.18, -0.34, 0.14);
    } else {
      rig.shoulderR.rotation.set(0.08 + shBreath, -0.06, 0.13);
      rig.elbowR.rotation.set(0.28 + Math.sin(input.elapsed * 0.8) * 0.03, 0, 0);
      rig.shoulderL.rotation.set(-0.04 - shBreath, 0.08, -0.14);
      rig.elbowL.rotation.set(0.34 - Math.sin(input.elapsed * 0.8) * 0.03, 0, 0);
      rig.weaponSocket.rotation.set(0, 0, 0);
    }
  } else if (!hasWeapon) {
    // Natural opposite human arm swing while walking/sprinting unarmed
    const armSwing = (0.48 + sp * 0.32) * mv * fwdSign;
    rig.shoulderR.rotation.set(-strideSin * armSwing + 0.06, -0.06, 0.12);
    rig.elbowR.rotation.set(0.28 + Math.max(0, -strideSin) * 0.38 * mv + sp * 0.62, 0, 0);
    rig.shoulderL.rotation.set(strideSin * armSwing + 0.06, 0.06, -0.12);
    rig.elbowL.rotation.set(0.28 + Math.max(0, strideSin) * 0.38 * mv + sp * 0.62, 0, 0);
    rig.weaponSocket.rotation.set(0, 0, 0);
  } else {
    // Active tactical shooter two-handed weapon hold with level barrel counter-compensation!
    const bobArmY = doubleStepCos * 0.032 * mv;
    const sprintTuck = sp * (1 - am);
    const shR =
      THREE.MathUtils.lerp(0.82, 1.18, am) -
      sprintTuck * 0.24 -
      s.recoilImpulse * 0.26 -
      reloadDip -
      switchDip +
      bobArmY -
      input.pitch * 0.38;
    const elR = THREE.MathUtils.lerp(0.62, 0.34, am) + sprintTuck * 0.22;

    rig.shoulderR.rotation.set(shR, -0.08 * am - sprintTuck * 0.38, 0.12);
    rig.elbowR.rotation.set(elR, 0, 0);
    rig.handR.rotation.set(0, 0, 0);

    // Counter-rotate weaponSocket so barrel (-Z) stays LEVEL down the sightline (camPitch > 0 looks down)
    const totalArmPitch = shR + elR + leanForward * 0.65;
    rig.weaponSocket.rotation.set(
      -totalArmPitch - input.pitch * 0.45 - sprintTuck * 0.26,
      sprintTuck * 0.32,
      0
    );

    // Left support hand grasps handguard or drops smoothly to magazine during reload
    const reloadWave = input.reloading ? Math.sin(input.elapsed * 9.5) * 0.1 : 0;
    rig.shoulderL.rotation.set(
      input.reloading
        ? 0.78 + reloadWave
        : THREE.MathUtils.lerp(0.86, 1.14, am) - sprintTuck * 0.18 + mv * strideSin * 0.05 - switchDip + bobArmY - input.pitch * 0.34,
      0.44 + am * 0.12,
      -0.14
    );
    rig.elbowL.rotation.set(input.reloading ? 1.05 : 0.68 - am * 0.14, 0, 0);
    rig.handL.rotation.set(0, 0, 0);
  }
}
