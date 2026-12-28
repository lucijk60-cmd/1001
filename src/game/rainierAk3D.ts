import * as THREE from 'three';

export type RainierAkFinishId = 'obsidian' | 'bloodline' | 'desert_fde';

export interface RainierAkFinish {
  id: RainierAkFinishId;
  label: string;
  swatch: string;
  receiverColor: number;
  handguardColor: number;
  accentColor: number;
  polymerColor: number;
}

export const RAINIER_AK_FINISHES: RainierAkFinish[] = [
  {
    id: 'obsidian',
    label: 'Obsidian',
    swatch: '#272c34',
    receiverColor: 0x262c34,
    handguardColor: 0x1d2229,
    accentColor: 0x9fa8b4,
    polymerColor: 0x16191e,
  },
  {
    id: 'bloodline',
    label: 'Bloodline',
    swatch: '#9f1d20',
    receiverColor: 0x1e2228,
    handguardColor: 0x2a181a,
    accentColor: 0xb82929,
    polymerColor: 0x14171b,
  },
  {
    id: 'desert_fde',
    label: 'Desert FDE',
    swatch: '#8f7556',
    receiverColor: 0x8d7252,
    handguardColor: 0x735c43,
    accentColor: 0x2a2f36,
    polymerColor: 0x24211e,
  },
];

export interface RainierAkParts {
  boltGroup: THREE.Group;
  magGroup: THREE.Group;
  trigger: THREE.Mesh;
  selector: THREE.Mesh;
  suppressorGroup: THREE.Group;
  muzzleBrakeGroup: THREE.Group;
  opticGroup: THREE.Group;
  muzzleFlash: THREE.Mesh;
}

export interface RainierAkBuild {
  group: THREE.Group;
  parts: RainierAkParts;
  applyFinish: (finishId: RainierAkFinishId) => void;
  setSuppressor: (enabled: boolean) => void;
  setOptic: (enabled: boolean) => void;
  dispose: () => void;
}

function createBrushedMetalTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  cCtx.fillStyle = '#cfcfcf';
  cCtx.fillRect(0, 0, size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#686868';
  rCtx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y++) {
    const shade = Math.floor(188 + (rand() - 0.5) * 42);
    cCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    cCtx.fillRect(0, y, size, 1);

    const rShade = Math.floor(82 + (rand() - 0.5) * 60);
    rCtx.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
    rCtx.fillRect(0, y, size, 1);
  }

  for (let i = 0; i < 120; i++) {
    const sx = rand() * size;
    const sy = rand() * size;
    const len = 10 + rand() * 55;
    cCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(25,25,25,0.18)';
    cCtx.fillRect(sx, sy, len, 1);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

function createStippleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  let seed = 4099;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(65 + rand() * 145);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Builds a high-detail composite procedural 3D model of the RAINIER AK tactical rifle.
 * Forward barrel points along -Z, centered visually around origin for orbit inspection.
 */
export function buildRainierAk3D(
  initialFinish: RainierAkFinishId = 'bloodline',
  maxAnisotropy = 4
): RainierAkBuild {
  const group = new THREE.Group();
  group.name = 'RAINIER_AK_3D';

  const metalTex = createBrushedMetalTexture(maxAnisotropy);
  const stippleTex = createStippleTexture(maxAnisotropy);

  const finish =
    RAINIER_AK_FINISHES.find((f) => f.id === initialFinish) ?? RAINIER_AK_FINISHES[0];

  const receiverMat = new THREE.MeshPhysicalMaterial({
    color: finish.receiverColor,
    map: metalTex.map,
    roughnessMap: metalTex.roughnessMap,
    metalness: 0.88,
    roughness: 0.32,
    clearcoat: 0.12,
    clearcoatRoughness: 0.45,
  });

  const handguardMat = new THREE.MeshStandardMaterial({
    color: finish.handguardColor,
    map: metalTex.map,
    metalness: 0.82,
    roughness: 0.36,
  });

  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0x8e99a6,
    map: metalTex.map,
    metalness: 0.96,
    roughness: 0.22,
    anisotropy: 0.65,
  });

  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x3b424c,
    metalness: 0.9,
    roughness: 0.34,
  });

  const polymerMat = new THREE.MeshStandardMaterial({
    color: finish.polymerColor,
    bumpMap: stippleTex,
    bumpScale: 0.0028,
    metalness: 0.08,
    roughness: 0.78,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x111316,
    metalness: 0.02,
    roughness: 0.94,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: finish.accentColor,
    metalness: 0.72,
    roughness: 0.28,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a94f,
    metalness: 0.92,
    roughness: 0.24,
  });

  const opticGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x67e8f9,
    metalness: 0.08,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  const reticleMat = new THREE.MeshBasicMaterial({
    color: 0xff3b30,
    side: THREE.DoubleSide,
  });

  const laserLensMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 1.4,
    roughness: 0.15,
    metalness: 0.3,
  });

  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffb347,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const makeMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, name?: string) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    if (name) m.name = name;
    return m;
  };

  // === 1. RECEIVER (beveled stamped AK lower + ribbed dust cover) ===
  const recShape = new THREE.Shape();
  recShape.moveTo(-0.22, -0.04);
  recShape.lineTo(0.22, -0.04);
  recShape.lineTo(0.22, 0.045);
  recShape.lineTo(0.18, 0.068);
  recShape.lineTo(-0.20, 0.068);
  recShape.lineTo(-0.22, 0.048);
  recShape.closePath();

  const recGeo = new THREE.ExtrudeGeometry(recShape, {
    depth: 0.058,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  recGeo.rotateY(Math.PI / 2);
  recGeo.translate(-0.029, 0.0, 0.02);
  group.add(makeMesh(recGeo, receiverMat, 'ReceiverBody'));

  // Dust cover arched top + reinforcement ribs
  const coverGeo = new THREE.CylinderGeometry(0.032, 0.034, 0.37, 14, 1, false, 0, Math.PI);
  coverGeo.rotateZ(Math.PI / 2);
  coverGeo.rotateY(Math.PI / 2);
  const dustCover = makeMesh(coverGeo, darkSteelMat, 'DustCover');
  dustCover.scale.set(1.0, 0.85, 1.0);
  dustCover.position.set(0, 0.062, 0.032);
  group.add(dustCover);

  for (let i = 0; i < 4; i++) {
    const rib = makeMesh(new THREE.BoxGeometry(0.062, 0.006, 0.012), receiverMat);
    rib.position.set(0, 0.082, 0.14 - i * 0.065);
    group.add(rib);
  }

  // Receiver side rivets & trunnion dimples
  for (const side of [-1, 1]) {
    const rivetXs = [0.16, 0.11, -0.02, -0.14, -0.17];
    for (const rz of rivetXs) {
      const rivet = makeMesh(new THREE.SphereGeometry(0.0052, 8, 6), steelMat);
      rivet.scale.set(0.55, 1, 1);
      rivet.position.set(side * 0.036, 0.006 + (rz < 0 ? 0.014 : 0), rz);
      group.add(rivet);
    }
    const dimple = makeMesh(new THREE.BoxGeometry(0.004, 0.014, 0.038), polymerMat);
    dimple.position.set(side * 0.0355, -0.012, -0.085);
    group.add(dimple);
  }

  // Side AK optics dovetail mount bar
  const dovetail = makeMesh(new THREE.BoxGeometry(0.01, 0.024, 0.14), darkSteelMat, 'SideMount');
  dovetail.position.set(-0.04, 0.015, 0.06);
  group.add(dovetail);

  // Selector switch lever (right side)
  const selector = makeMesh(new THREE.BoxGeometry(0.006, 0.022, 0.145), steelMat, 'SelectorLever');
  selector.position.set(0.039, 0.022, 0.085);
  selector.rotation.x = -0.16;
  group.add(selector);

  // Reciprocating bolt carrier & charging handle (animated during fire preview)
  const boltGroup = new THREE.Group();
  boltGroup.name = 'BoltCarrierGroup';
  const boltBody = makeMesh(new THREE.BoxGeometry(0.016, 0.026, 0.125), steelMat, 'BoltCarrier');
  boltBody.position.set(0.03, 0.048, -0.06);
  const chargeStem = makeMesh(
    new THREE.CylinderGeometry(0.007, 0.008, 0.042, 10),
    steelMat,
    'ChargingHandleStem'
  );
  chargeStem.rotation.z = Math.PI / 2;
  chargeStem.position.set(0.056, 0.048, -0.048);
  const chargeKnob = makeMesh(new THREE.CylinderGeometry(0.011, 0.009, 0.016, 10), accentMat);
  chargeKnob.rotation.z = Math.PI / 2;
  chargeKnob.position.set(0.075, 0.048, -0.048);
  boltGroup.add(boltBody, chargeStem, chargeKnob);
  group.add(boltGroup);

  // === 2. TOP PICATINNY RAIL ===
  const topRail = makeMesh(new THREE.BoxGeometry(0.028, 0.012, 0.34), darkSteelMat, 'TopRail');
  topRail.position.set(0, 0.094, 0.02);
  group.add(topRail);
  for (let i = 0; i < 12; i++) {
    const slot = makeMesh(new THREE.BoxGeometry(0.032, 0.006, 0.012), steelMat);
    slot.position.set(0, 0.102, 0.165 - i * 0.026);
    group.add(slot);
  }

  // === 3. TACTICAL M-LOK HANDGUARD & GAS TUBE ===
  const hgGroup = new THREE.Group();
  hgGroup.name = 'HandguardAssembly';

  const hgShape = new THREE.Shape();
  hgShape.moveTo(-0.028, -0.036);
  hgShape.lineTo(0.028, -0.036);
  hgShape.lineTo(0.036, 0.0);
  hgShape.lineTo(0.028, 0.052);
  hgShape.lineTo(-0.028, 0.052);
  hgShape.lineTo(-0.036, 0.0);
  hgShape.closePath();

  const hgGeo = new THREE.ExtrudeGeometry(hgShape, {
    depth: 0.31,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  hgGeo.translate(0, 0.015, -0.52);
  hgGroup.add(makeMesh(hgGeo, handguardMat, 'MLOKHandguard'));

  // Recessed M-LOK cooling vents along both sides
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const vent = makeMesh(new THREE.BoxGeometry(0.008, 0.014, 0.048), rubberMat);
      vent.position.set(side * 0.038, 0.02, -0.27 - i * 0.068);
      hgGroup.add(vent);
    }
    const accentStripe = makeMesh(new THREE.BoxGeometry(0.005, 0.006, 0.25), accentMat);
    accentStripe.position.set(side * 0.039, 0.045, -0.365);
    hgGroup.add(accentStripe);
  }

  // Front handguard rail + gas tube above barrel
  const hgRail = makeMesh(new THREE.BoxGeometry(0.028, 0.01, 0.26), darkSteelMat);
  hgRail.position.set(0, 0.074, -0.36);
  hgGroup.add(hgRail);

  const gasTube = makeMesh(new THREE.CylinderGeometry(0.014, 0.014, 0.28, 12), darkSteelMat, 'GasTube');
  gasTube.rotation.x = Math.PI / 2;
  gasTube.position.set(0, 0.064, -0.44);
  hgGroup.add(gasTube);

  const gasBlockShape = new THREE.Shape();
  gasBlockShape.moveTo(0, -0.025);
  gasBlockShape.lineTo(0.045, -0.025);
  gasBlockShape.lineTo(0.028, 0.055);
  gasBlockShape.lineTo(0, 0.055);
  gasBlockShape.closePath();
  const gbGeo = new THREE.ExtrudeGeometry(gasBlockShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 1,
  });
  gbGeo.rotateY(Math.PI / 2);
  gbGeo.translate(-0.015, 0.036, -0.56);
  hgGroup.add(makeMesh(gbGeo, steelMat, 'GasBlock'));

  // Angled foregrip under handguard
  const afgShape = new THREE.Shape();
  afgShape.moveTo(0, 0);
  afgShape.lineTo(0.11, 0);
  afgShape.lineTo(0.095, -0.044);
  afgShape.lineTo(0.03, -0.044);
  afgShape.closePath();
  const afgGeo = new THREE.ExtrudeGeometry(afgShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  afgGeo.rotateY(Math.PI / 2);
  afgGeo.translate(-0.016, -0.026, -0.31);
  hgGroup.add(makeMesh(afgGeo, polymerMat, 'AngledForegrip'));

  // Side-mounted PEQ-15 tactical laser unit
  const peqBody = makeMesh(new THREE.BoxGeometry(0.03, 0.028, 0.095), polymerMat, 'LaserModule');
  peqBody.position.set(0.054, 0.04, -0.45);
  const peqAccent = makeMesh(new THREE.BoxGeometry(0.032, 0.006, 0.045), accentMat);
  peqAccent.position.set(0.054, 0.052, -0.45);
  const peqLens = makeMesh(new THREE.CircleGeometry(0.008, 12), laserLensMat);
  peqLens.position.set(0.054, 0.04, -0.498);
  peqLens.rotation.y = Math.PI;
  hgGroup.add(peqBody, peqAccent, peqLens);

  group.add(hgGroup);

  // === 4. FLUTED BARREL, FRONT SIGHT & MUZZLE BRAKE / SUPPRESSOR ===
  const barrelPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(0.019, 0.14),
    new THREE.Vector2(0.016, 0.15),
    new THREE.Vector2(0.016, 0.44),
    new THREE.Vector2(0.014, 0.45),
    new THREE.Vector2(0.014, 0.62),
    new THREE.Vector2(0.0, 0.62),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelPoints, 16);
  barrelGeo.rotateX(-Math.PI / 2);
  barrelGeo.translate(0, 0.028, -0.2);
  group.add(makeMesh(barrelGeo, steelMat, 'Barrel'));

  // Cleaning rod under barrel
  const cleanRod = makeMesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.34, 8), darkSteelMat);
  cleanRod.rotation.x = Math.PI / 2;
  cleanRod.position.set(0, 0.004, -0.62);
  group.add(cleanRod);

  // Front iron sight tower
  const fsBase = makeMesh(new THREE.BoxGeometry(0.024, 0.088, 0.036), darkSteelMat, 'FrontSight');
  fsBase.position.set(0, 0.058, -0.74);
  const fsHoodL = makeMesh(new THREE.BoxGeometry(0.005, 0.032, 0.022), darkSteelMat);
  fsHoodL.position.set(-0.011, 0.105, -0.74);
  const fsHoodR = fsHoodL.clone();
  fsHoodR.position.x = 0.011;
  const fsPost = makeMesh(new THREE.CylinderGeometry(0.0022, 0.0028, 0.026, 6), accentMat);
  fsPost.position.set(0, 0.103, -0.74);
  group.add(fsBase, fsHoodL, fsHoodR, fsPost);

  // Ported AK-74 style muzzle brake
  const muzzleBrakeGroup = new THREE.Group();
  muzzleBrakeGroup.name = 'MuzzleBrake';
  const mbCore = makeMesh(new THREE.CylinderGeometry(0.02, 0.018, 0.095, 14), darkSteelMat);
  mbCore.rotation.x = Math.PI / 2;
  mbCore.position.set(0, 0.028, -0.865);
  const mbRing1 = makeMesh(new THREE.TorusGeometry(0.021, 0.0035, 8, 16), steelMat);
  mbRing1.position.set(0, 0.028, -0.835);
  const mbRing2 = mbRing1.clone();
  mbRing2.position.z = -0.892;
  const mbPort = makeMesh(new THREE.BoxGeometry(0.044, 0.012, 0.032), rubberMat);
  mbPort.position.set(0, 0.028, -0.868);
  muzzleBrakeGroup.add(mbCore, mbRing1, mbRing2, mbPort);
  group.add(muzzleBrakeGroup);

  // Optional ribbed tactical suppressor
  const suppressorGroup = new THREE.Group();
  suppressorGroup.name = 'TacticalSuppressor';
  const supTube = makeMesh(new THREE.CylinderGeometry(0.026, 0.026, 0.24, 18), rubberMat);
  supTube.rotation.x = Math.PI / 2;
  supTube.position.set(0, 0.028, -0.94);
  suppressorGroup.add(supTube);
  for (let i = 0; i < 4; i++) {
    const baffle = makeMesh(new THREE.TorusGeometry(0.0268, 0.0032, 6, 18), darkSteelMat);
    baffle.position.set(0, 0.028, -0.855 - i * 0.056);
    suppressorGroup.add(baffle);
  }
  const supCap = makeMesh(new THREE.CylinderGeometry(0.014, 0.026, 0.022, 16), accentMat);
  supCap.rotation.x = Math.PI / 2;
  supCap.position.set(0, 0.028, -1.07);
  suppressorGroup.add(supCap);
  suppressorGroup.visible = false;
  group.add(suppressorGroup);

  // Muzzle flash cone (briefly toggled on Fire preview)
  const flashGeo = new THREE.ConeGeometry(0.095, 0.32, 8);
  flashGeo.rotateX(-Math.PI / 2);
  const muzzleFlash = new THREE.Mesh(flashGeo, flashMat);
  muzzleFlash.position.set(0, 0.028, -1.08);
  muzzleFlash.visible = false;
  group.add(muzzleFlash);

  // === 5. CURVED 30-ROUND WAFFLE MAGAZINE (with visible brass top cartridge) ===
  const magGroup = new THREE.Group();
  magGroup.name = 'MagazineGroup';
  const magCurve = new THREE.Shape();
  magCurve.moveTo(-0.04, 0.0);
  magCurve.lineTo(0.04, 0.0);
  magCurve.quadraticCurveTo(0.052, -0.14, 0.092, -0.26);
  magCurve.lineTo(0.015, -0.285);
  magCurve.quadraticCurveTo(-0.018, -0.14, -0.04, 0.0);
  magCurve.closePath();

  const magGeo = new THREE.ExtrudeGeometry(magCurve, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  magGeo.rotateY(Math.PI / 2);
  magGeo.translate(-0.016, -0.032, -0.105);
  magGroup.add(makeMesh(magGeo, polymerMat, 'CurvedMagazine'));

  // Waffle accent ribs
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const rib = makeMesh(new THREE.BoxGeometry(0.04, 0.009, 0.068), i === 2 ? accentMat : darkSteelMat);
    rib.position.set(0, -0.085 - t * 0.145, -0.105 - t * 0.048);
    rib.rotation.x = 0.28 + t * 0.18;
    magGroup.add(rib);
  }
  const basePlate = makeMesh(new THREE.BoxGeometry(0.044, 0.016, 0.088), accentMat);
  basePlate.position.set(0, -0.308, -0.158);
  basePlate.rotation.x = 0.34;
  magGroup.add(basePlate);

  // Brass round hint visible inside mag well lip
  const bullet = makeMesh(new THREE.CylinderGeometry(0.006, 0.006, 0.055, 8), brassMat);
  bullet.rotation.x = Math.PI / 2;
  bullet.position.set(0, -0.025, -0.108);
  magGroup.add(bullet);
  group.add(magGroup);

  // === 6. PISTOL GRIP, TRIGGER GUARD & TRIGGER ===
  const gripShape = new THREE.Shape();
  gripShape.moveTo(-0.024, 0);
  gripShape.lineTo(0.028, 0);
  gripShape.lineTo(0.058, -0.145);
  gripShape.lineTo(0.006, -0.158);
  gripShape.quadraticCurveTo(-0.016, -0.08, -0.024, 0);
  gripShape.closePath();

  const gripGeo = new THREE.ExtrudeGeometry(gripShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  gripGeo.rotateY(Math.PI / 2);
  gripGeo.translate(-0.018, -0.034, 0.12);
  group.add(makeMesh(gripGeo, polymerMat, 'PistolGrip'));

  const gripBackAccent = makeMesh(new THREE.BoxGeometry(0.04, 0.088, 0.012), accentMat);
  gripBackAccent.position.set(0, -0.11, 0.158);
  gripBackAccent.rotation.x = 0.25;
  group.add(gripBackAccent);

  const trigGuard = makeMesh(
    new THREE.TorusGeometry(0.036, 0.0055, 8, 16, Math.PI),
    darkSteelMat,
    'TriggerGuard'
  );
  trigGuard.rotation.z = Math.PI;
  trigGuard.rotation.y = Math.PI / 2;
  trigGuard.position.set(0, -0.042, 0.042);
  group.add(trigGuard);

  const trigger = makeMesh(new THREE.BoxGeometry(0.009, 0.034, 0.011), steelMat, 'Trigger');
  trigger.position.set(0, -0.052, 0.05);
  trigger.rotation.x = -0.32;
  group.add(trigger);

  // === 7. SKELETONIZED TACTICAL STOCK + ADJUSTABLE CHEEK RISER ===
  const stockGroup = new THREE.Group();
  stockGroup.name = 'TacticalStock';

  const bufferTube = makeMesh(new THREE.CylinderGeometry(0.019, 0.019, 0.24, 14), darkSteelMat);
  bufferTube.rotation.x = Math.PI / 2;
  bufferTube.position.set(0, 0.028, 0.34);
  stockGroup.add(bufferTube);

  const stockShape = new THREE.Shape();
  stockShape.moveTo(0, 0.05);
  stockShape.lineTo(0.24, 0.056);
  stockShape.lineTo(0.24, -0.095);
  stockShape.lineTo(0.18, -0.095);
  stockShape.lineTo(0.05, -0.012);
  stockShape.lineTo(0, 0.005);
  stockShape.closePath();

  const stockHole = new THREE.Path();
  stockHole.moveTo(0.08, 0.022);
  stockHole.lineTo(0.195, 0.022);
  stockHole.lineTo(0.195, -0.038);
  stockHole.lineTo(0.135, -0.018);
  stockHole.closePath();
  stockShape.holes.push(stockHole);

  const stockGeo = new THREE.ExtrudeGeometry(stockShape, {
    depth: 0.038,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  stockGeo.rotateY(-Math.PI / 2);
  stockGeo.translate(0.019, 0.0, 0.26);
  stockGroup.add(makeMesh(stockGeo, polymerMat, 'StockFrame'));

  const cheekRiser = makeMesh(new THREE.BoxGeometry(0.048, 0.026, 0.145), accentMat, 'CheekRiser');
  cheekRiser.position.set(0, 0.068, 0.41);
  stockGroup.add(cheekRiser);

  const buttPad = makeMesh(new THREE.BoxGeometry(0.05, 0.165, 0.028), rubberMat, 'ButtPad');
  buttPad.position.set(0, -0.018, 0.512);
  stockGroup.add(buttPad);

  const slingLoop = makeMesh(new THREE.TorusGeometry(0.014, 0.0032, 6, 12), steelMat);
  slingLoop.position.set(-0.026, 0.02, 0.255);
  stockGroup.add(slingLoop);

  group.add(stockGroup);

  // === 8. HOLOGRAPHIC RED-DOT OPTIC ===
  const opticGroup = new THREE.Group();
  opticGroup.name = 'RedDotOptic';
  const opticBase = makeMesh(new THREE.BoxGeometry(0.042, 0.022, 0.095), darkSteelMat);
  opticBase.position.set(0, 0.112, 0.03);
  const opticHoodTop = makeMesh(new THREE.BoxGeometry(0.046, 0.008, 0.088), receiverMat);
  opticHoodTop.position.set(0, 0.166, 0.03);
  const opticSideL = makeMesh(new THREE.BoxGeometry(0.007, 0.048, 0.088), receiverMat);
  opticSideL.position.set(-0.02, 0.142, 0.03);
  const opticSideR = opticSideL.clone();
  opticSideR.position.x = 0.02;
  const opticLens = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.038), opticGlassMat);
  opticLens.position.set(0, 0.143, -0.006);
  const opticLensBack = opticLens.clone();
  opticLensBack.position.z = 0.066;
  const reticleDot = new THREE.Mesh(new THREE.CircleGeometry(0.0042, 12), reticleMat);
  reticleDot.position.set(0, 0.143, 0.03);
  const opticAccent = makeMesh(new THREE.BoxGeometry(0.048, 0.007, 0.022), accentMat);
  opticAccent.position.set(0, 0.17, 0.048);
  opticGroup.add(
    opticBase,
    opticHoodTop,
    opticSideL,
    opticSideR,
    opticLens,
    opticLensBack,
    reticleDot,
    opticAccent
  );
  group.add(opticGroup);

  // Center visually around origin along Z so OrbitControls feels balanced
  group.position.set(0, 0.04, 0.24);

  const wrapper = new THREE.Group();
  wrapper.name = 'RAINIER_AK_ROOT';
  wrapper.add(group);

  const applyFinish = (finishId: RainierAkFinishId) => {
    const f = RAINIER_AK_FINISHES.find((item) => item.id === finishId) ?? RAINIER_AK_FINISHES[0];
    receiverMat.color.setHex(f.receiverColor);
    handguardMat.color.setHex(f.handguardColor);
    accentMat.color.setHex(f.accentColor);
    polymerMat.color.setHex(f.polymerColor);
  };

  const setSuppressor = (enabled: boolean) => {
    suppressorGroup.visible = enabled;
    muzzleBrakeGroup.visible = !enabled;
    muzzleFlash.position.z = enabled ? -1.24 : -1.08;
    muzzleFlash.scale.setScalar(enabled ? 0.45 : 1.0);
  };

  const setOptic = (enabled: boolean) => {
    opticGroup.visible = enabled;
  };

  const dispose = () => {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    wrapper.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        geometries.add(mesh.geometry);
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => materials.add(m));
        } else {
          materials.add(mesh.material);
        }
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    metalTex.map.dispose();
    metalTex.roughnessMap.dispose();
    stippleTex.dispose();
  };

  return {
    group: wrapper,
    parts: {
      boltGroup,
      magGroup,
      trigger,
      selector,
      suppressorGroup,
      muzzleBrakeGroup,
      opticGroup,
      muzzleFlash,
    },
    applyFinish,
    setSuppressor,
    setOptic,
    dispose,
  };
}
