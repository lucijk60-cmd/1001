import * as THREE from 'three';
import { buildRainierAk3D, type RainierAkBuild } from './rainierAk3D';

export type AdamOutfitId = 'shadow' | 'blood_ops' | 'olive_recon';
export type AdamPoseId = 'idle' | 'aim' | 'walk' | 'salute';

export interface AdamOutfitPreset {
  id: AdamOutfitId;
  label: string;
  swatch: string;
  jacket: number;
  vest: number;
  pants: number;
  accent: number;
  boot: number;
}

export const ADAM_OUTFIT_PRESETS: AdamOutfitPreset[] = [
  {
    id: 'shadow',
    label: 'Shadow Ops',
    swatch: '#27313d',
    jacket: 0x26303c,
    vest: 0x161a20,
    pants: 0x1f252d,
    accent: 0x8a95a5,
    boot: 0x121417,
  },
  {
    id: 'blood_ops',
    label: 'Blood Ops',
    swatch: '#9f1d20',
    jacket: 0x212429,
    vest: 0x16171a,
    pants: 0x1b1e23,
    accent: 0xb82929,
    boot: 0x111214,
  },
  {
    id: 'olive_recon',
    label: 'Olive Recon',
    swatch: '#4c5944',
    jacket: 0x45523d,
    vest: 0x262922,
    pants: 0x32392d,
    accent: 0xb89660,
    boot: 0x1e1a16,
  },
];

export interface AdamRigBuild {
  root: THREE.Group;
  applyOutfit: (id: AdamOutfitId) => void;
  setWeaponVisible: (visible: boolean) => void;
  updatePose: (pose: AdamPoseId, time: number, dt: number) => void;
  dispose: () => void;
}

function createFabricTexture(maxAnisotropy: number): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 128;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#7c7c7c';
  bCtx.fillRect(0, 0, size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const check = ((x + y) >> 1) & 1;
      bCtx.fillStyle = check ? '#949494' : '#646464';
      bCtx.fillRect(x, y, 2, 2);
      rCtx.fillStyle = check ? '#e0e0e0' : '#c0c0c0';
      rCtx.fillRect(x, y, 2, 2);
    }
  }

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 4);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4, 4);
  roughnessMap.anisotropy = maxAnisotropy;

  return { bumpMap, roughnessMap };
}

/**
 * Builds the articulated procedural Three.js model for Adam (tactical survivor).
 * Grounded cleanly so boot soles rest flush at y = 0. Facing +Z by default.
 */
export function buildAdamCharacter3D(
  initialOutfit: AdamOutfitId = 'blood_ops',
  maxAnisotropy = 4
): AdamRigBuild {
  const root = new THREE.Group();
  root.name = 'ADAM_3D_ROOT';

  const fabricTex = createFabricTexture(maxAnisotropy);
  const preset =
    ADAM_OUTFIT_PRESETS.find((p) => p.id === initialOutfit) ?? ADAM_OUTFIT_PRESETS[0];

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc99674,
    roughness: 0.62,
    metalness: 0.04,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x181512,
    roughness: 0.85,
    metalness: 0.05,
  });

  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe6e8ec,
    roughness: 0.25,
    metalness: 0.0,
  });

  const irisMat = new THREE.MeshStandardMaterial({
    color: 0x2b3640,
    roughness: 0.18,
    metalness: 0.1,
  });

  const jacketMat = new THREE.MeshStandardMaterial({
    color: preset.jacket,
    bumpMap: fabricTex.bumpMap,
    bumpScale: 0.0022,
    roughnessMap: fabricTex.roughnessMap,
    roughness: 0.82,
    metalness: 0.06,
  });

  const vestMat = new THREE.MeshStandardMaterial({
    color: preset.vest,
    bumpMap: fabricTex.bumpMap,
    bumpScale: 0.003,
    roughness: 0.72,
    metalness: 0.16,
  });

  const pantsMat = new THREE.MeshStandardMaterial({
    color: preset.pants,
    bumpMap: fabricTex.bumpMap,
    bumpScale: 0.002,
    roughness: 0.86,
    metalness: 0.05,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: preset.accent,
    roughness: 0.34,
    metalness: 0.62,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x7a8594,
    roughness: 0.28,
    metalness: 0.88,
  });

  const bootMat = new THREE.MeshStandardMaterial({
    color: preset.boot,
    roughness: 0.68,
    metalness: 0.14,
  });

  const makeMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, name?: string) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    if (name) m.name = name;
    return m;
  };

  // === HIERARCHICAL RIG ===
  const pelvis = new THREE.Group();
  pelvis.name = 'Pelvis';
  pelvis.position.set(0, 0.96, 0);
  root.add(pelvis);

  // Pelvis / belt base
  const hipBlock = makeMesh(new THREE.BoxGeometry(0.32, 0.15, 0.21), pantsMat, 'Hips');
  hipBlock.position.set(0, 0.02, 0);
  pelvis.add(hipBlock);

  const belt = makeMesh(new THREE.BoxGeometry(0.345, 0.052, 0.228), bootMat, 'UtilityBelt');
  belt.position.set(0, 0.078, 0);
  pelvis.add(belt);

  const buckle = makeMesh(new THREE.BoxGeometry(0.068, 0.044, 0.022), metalMat, 'BeltBuckle');
  buckle.position.set(0, 0.078, 0.118);
  pelvis.add(buckle);

  // Side pouches & right thigh holster
  const medPouch = makeMesh(new THREE.BoxGeometry(0.088, 0.092, 0.065), accentMat, 'MedPouch');
  medPouch.position.set(-0.185, 0.055, 0.02);
  const magPouchL = makeMesh(new THREE.BoxGeometry(0.064, 0.085, 0.052), vestMat);
  magPouchL.position.set(-0.11, 0.062, 0.125);
  const magPouchR = magPouchL.clone();
  magPouchR.position.x = 0.11;
  pelvis.add(medPouch, magPouchL, magPouchR);

  // === TORSO & TACTICAL PLATE CARRIER ===
  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 0.1, 0);
  pelvis.add(torso);

  const abdomen = makeMesh(new THREE.CylinderGeometry(0.148, 0.14, 0.18, 16), jacketMat, 'Abdomen');
  abdomen.scale.set(1.08, 1, 0.78);
  abdomen.position.set(0, 0.09, 0);
  torso.add(abdomen);

  const chest = makeMesh(new THREE.CylinderGeometry(0.188, 0.15, 0.34, 18), jacketMat, 'Chest');
  chest.scale.set(1.16, 1, 0.74);
  chest.position.set(0, 0.32, 0);
  torso.add(chest);

  // Tactical Armor Plate Carrier
  const vestFront = makeMesh(new THREE.BoxGeometry(0.32, 0.31, 0.075), vestMat, 'VestFront');
  vestFront.position.set(0, 0.30, 0.102);
  const vestBack = makeMesh(new THREE.BoxGeometry(0.32, 0.31, 0.065), vestMat, 'VestBack');
  vestBack.position.set(0, 0.30, -0.102);
  torso.add(vestFront, vestBack);

  // Shoulder straps & crimson accent trim
  for (const s of [-1, 1]) {
    const strap = makeMesh(new THREE.BoxGeometry(0.068, 0.045, 0.255), vestMat);
    strap.position.set(s * 0.125, 0.468, 0);
    torso.add(strap);

    const chestMag = makeMesh(new THREE.BoxGeometry(0.066, 0.115, 0.046), accentMat);
    chestMag.position.set(s * 0.075, 0.23, 0.148);
    torso.add(chestMag);

    const pauldron = makeMesh(new THREE.SphereGeometry(0.088, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), vestMat);
    pauldron.scale.set(1.05, 0.85, 1.12);
    pauldron.position.set(s * 0.228, 0.425, 0);
    pauldron.rotation.z = -s * 0.32;
    torso.add(pauldron);
  }

  // Center chest badge stripe + tactical scarf/collar
  const badge = makeMesh(new THREE.BoxGeometry(0.085, 0.026, 0.016), metalMat);
  badge.position.set(0, 0.375, 0.142);
  torso.add(badge);

  const scarf = makeMesh(new THREE.TorusGeometry(0.095, 0.032, 10, 20), accentMat, 'TacticalScarf');
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0, 0.485, 0.008);
  torso.add(scarf);

  // Tactical Backpack + Radio Antenna
  const backpack = new THREE.Group();
  backpack.name = 'Backpack';
  backpack.position.set(0, 0.30, -0.2);
  const packMain = makeMesh(new THREE.BoxGeometry(0.28, 0.36, 0.14), vestMat, 'PackBody');
  const packTop = makeMesh(new THREE.CylinderGeometry(0.055, 0.055, 0.27, 12), jacketMat);
  packTop.rotation.z = Math.PI / 2;
  packTop.position.set(0, 0.185, 0.01);
  const packPocket = makeMesh(new THREE.BoxGeometry(0.22, 0.14, 0.055), jacketMat);
  packPocket.position.set(0, -0.075, -0.08);
  const packStripe = makeMesh(new THREE.BoxGeometry(0.23, 0.024, 0.018), accentMat);
  packStripe.position.set(0, 0.07, -0.074);
  const radioBody = makeMesh(new THREE.BoxGeometry(0.05, 0.11, 0.04), bootMat);
  radioBody.position.set(0.115, 0.21, 0.03);
  const antenna = makeMesh(new THREE.CylinderGeometry(0.005, 0.007, 0.28, 6), metalMat);
  antenna.position.set(0.125, 0.38, 0.03);
  backpack.add(packMain, packTop, packPocket, packStripe, radioBody, antenna);
  torso.add(backpack);

  // === HEAD, NECK, FACE & HAIR ===
  const headGroup = new THREE.Group();
  headGroup.name = 'Head';
  headGroup.position.set(0, 0.505, 0.005);
  torso.add(headGroup);

  const neck = makeMesh(new THREE.CylinderGeometry(0.058, 0.068, 0.095, 14), skinMat, 'Neck');
  neck.position.set(0, 0.02, 0);
  headGroup.add(neck);

  const cranium = makeMesh(new THREE.SphereGeometry(0.116, 22, 18), skinMat, 'Cranium');
  cranium.scale.set(0.92, 1.08, 1.02);
  cranium.position.set(0, 0.145, 0.008);
  headGroup.add(cranium);

  const jaw = makeMesh(new THREE.BoxGeometry(0.128, 0.092, 0.11), skinMat, 'Jaw');
  jaw.position.set(0, 0.082, 0.032);
  headGroup.add(jaw);

  // Nose & ears
  const nose = makeMesh(new THREE.ConeGeometry(0.019, 0.048, 4), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.132, 0.128);
  headGroup.add(nose);

  for (const s of [-1, 1]) {
    const ear = makeMesh(new THREE.SphereGeometry(0.026, 8, 8), skinMat);
    ear.scale.set(0.45, 1.15, 0.72);
    ear.position.set(s * 0.105, 0.138, 0.0);
    headGroup.add(ear);

    const brow = makeMesh(new THREE.BoxGeometry(0.042, 0.011, 0.016), hairMat);
    brow.position.set(s * 0.038, 0.168, 0.106);
    brow.rotation.z = s * -0.08;
    headGroup.add(brow);

    const eyeWhite = makeMesh(new THREE.SphereGeometry(0.016, 10, 8), eyeWhiteMat);
    eyeWhite.position.set(s * 0.038, 0.148, 0.103);
    const iris = makeMesh(new THREE.SphereGeometry(0.009, 8, 8), irisMat);
    iris.position.set(s * 0.038, 0.148, 0.116);
    headGroup.add(eyeWhite, iris);
  }

  // Sculpted swept dark hair cap & bangs
  const hairCap = makeMesh(
    new THREE.SphereGeometry(0.124, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
    'HairCap'
  );
  hairCap.scale.set(0.95, 1.06, 1.06);
  hairCap.position.set(0, 0.155, -0.005);
  hairCap.rotation.x = -0.18;
  headGroup.add(hairCap);

  const hairQuiff = makeMesh(new THREE.BoxGeometry(0.155, 0.056, 0.115), hairMat);
  hairQuiff.position.set(0, 0.242, 0.068);
  hairQuiff.rotation.x = -0.35;
  hairQuiff.rotation.z = 0.08;
  headGroup.add(hairQuiff);

  // Subtle tactical headset with crimson accent ring
  const band = makeMesh(new THREE.TorusGeometry(0.124, 0.011, 8, 22, Math.PI), bootMat);
  band.position.set(0, 0.16, 0);
  headGroup.add(band);
  for (const s of [-1, 1]) {
    const cup = makeMesh(new THREE.CylinderGeometry(0.036, 0.036, 0.028, 12), bootMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(s * 0.122, 0.14, 0);
    const cupRing = makeMesh(new THREE.TorusGeometry(0.028, 0.004, 6, 14), accentMat);
    cupRing.rotation.y = Math.PI / 2;
    cupRing.position.set(s * 0.136, 0.14, 0);
    headGroup.add(cup, cupRing);
  }
  const micBoom = makeMesh(new THREE.CylinderGeometry(0.004, 0.004, 0.11, 6), metalMat);
  micBoom.rotation.z = Math.PI / 2;
  micBoom.rotation.y = -0.4;
  micBoom.position.set(0.072, 0.098, 0.115);
  headGroup.add(micBoom);

  // === ARMS (LEFT & RIGHT) ===
  const createArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.name = side === -1 ? 'LeftArm' : 'RightArm';
    shoulder.position.set(side * 0.245, 0.405, 0);

    const upperArm = makeMesh(new THREE.CapsuleGeometry(0.056, 0.20, 6, 12), jacketMat);
    upperArm.position.set(0, -0.14, 0);
    shoulder.add(upperArm);

    const forearm = new THREE.Group();
    forearm.name = side === -1 ? 'LeftForearm' : 'RightForearm';
    forearm.position.set(0, -0.285, 0);

    const elbowPad = makeMesh(new THREE.SphereGeometry(0.052, 10, 8), vestMat);
    elbowPad.position.set(0, 0.01, -0.01);
    forearm.add(elbowPad);

    const lowerArm = makeMesh(new THREE.CapsuleGeometry(0.047, 0.18, 6, 12), jacketMat);
    lowerArm.position.set(0, -0.125, 0);
    forearm.add(lowerArm);

    const cuff = makeMesh(new THREE.CylinderGeometry(0.048, 0.045, 0.038, 12), accentMat);
    cuff.position.set(0, -0.23, 0);
    forearm.add(cuff);

    const glove = makeMesh(new THREE.BoxGeometry(0.068, 0.095, 0.058), bootMat);
    glove.position.set(0, -0.28, 0.006);
    forearm.add(glove);

    shoulder.add(forearm);
    torso.add(shoulder);
    return { shoulder, forearm };
  };

  const leftArm = createArm(-1);
  const rightArm = createArm(1);

  // Attach procedural RAINIER AK rifle to Adam's right hand (facing forward +Z relative to body)
  const weaponMount = new THREE.Group();
  weaponMount.name = 'WeaponMount';
  weaponMount.position.set(0.01, -0.275, 0.09);
  weaponMount.rotation.set(0, Math.PI, 0);
  const heldAk: RainierAkBuild = buildRainierAk3D('bloodline', maxAnisotropy);
  heldAk.group.scale.setScalar(0.68);
  heldAk.group.position.set(0, 0.02, -0.12);
  weaponMount.add(heldAk.group);
  rightArm.forearm.add(weaponMount);

  // === LEGS (LEFT & RIGHT, GROUNDED AT Y = 0) ===
  const createLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.name = side === -1 ? 'LeftLeg' : 'RightLeg';
    hip.position.set(side * 0.105, -0.02, 0);

    const thigh = makeMesh(new THREE.CapsuleGeometry(0.078, 0.30, 8, 14), pantsMat);
    thigh.position.set(0, -0.22, 0);
    hip.add(thigh);

    if (side === 1) {
      const holster = makeMesh(new THREE.BoxGeometry(0.048, 0.16, 0.092), bootMat);
      holster.position.set(0.088, -0.19, 0.01);
      hip.add(holster);
    }

    const shin = new THREE.Group();
    shin.name = side === -1 ? 'LeftShin' : 'RightShin';
    shin.position.set(0, -0.46, 0);

    const kneePad = makeMesh(new THREE.BoxGeometry(0.115, 0.108, 0.056), vestMat);
    kneePad.position.set(0, 0.01, 0.068);
    const kneeAccent = makeMesh(new THREE.BoxGeometry(0.088, 0.018, 0.012), accentMat);
    kneeAccent.position.set(0, 0.03, 0.098);
    shin.add(kneePad, kneeAccent);

    const calf = makeMesh(new THREE.CapsuleGeometry(0.062, 0.25, 8, 12), pantsMat);
    calf.position.set(0, -0.18, 0);
    shin.add(calf);

    // Combat boot grounded at local y = -0.48 (world y = 0.96 - 0.02 - 0.46 - 0.48 = 0)
    const bootShaft = makeMesh(new THREE.CylinderGeometry(0.064, 0.06, 0.16, 12), bootMat);
    bootShaft.position.set(0, -0.365, 0);
    const bootFoot = makeMesh(new THREE.BoxGeometry(0.116, 0.082, 0.245), bootMat);
    bootFoot.position.set(0, -0.439, 0.052);
    const bootSole = makeMesh(new THREE.BoxGeometry(0.124, 0.024, 0.255), vestMat);
    bootSole.position.set(0, -0.468, 0.052);
    shin.add(bootShaft, bootFoot, bootSole);

    hip.add(shin);
    pelvis.add(hip);
    return { hip, shin };
  };

  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);

  const applyOutfit = (id: AdamOutfitId) => {
    const p = ADAM_OUTFIT_PRESETS.find((item) => item.id === id) ?? ADAM_OUTFIT_PRESETS[0];
    jacketMat.color.setHex(p.jacket);
    vestMat.color.setHex(p.vest);
    pantsMat.color.setHex(p.pants);
    accentMat.color.setHex(p.accent);
    bootMat.color.setHex(p.boot);
  };

  const setWeaponVisible = (visible: boolean) => {
    weaponMount.visible = visible;
  };

  const updatePose = (pose: AdamPoseId, time: number, dt: number) => {
    const k = Math.min(1, dt * 8);
    const breath = Math.sin(time * 2.2) * 0.012;
    const sway = Math.sin(time * 1.1) * 0.025;

    let pelvisY = 0.96 + breath * 0.4;
    let torsoRx = 0.02 + breath;
    let headRy = sway * 1.8;
    let headRx = -0.02;

    let lArmRx = 0.14;
    let lArmRz = -0.14;
    let lForeRx = -0.35;

    let rArmRx = -0.42;
    let rArmRz = 0.14;
    let rForeRx = -0.78;
    let wRotX = -0.38;

    let lLegRx = -0.04;
    let lShinRx = 0.08;
    let rLegRx = 0.05;
    let rShinRx = 0.08;

    if (!weaponMount.visible && pose === 'idle') {
      rArmRx = 0.14;
      rForeRx = -0.32;
    }

    if (pose === 'aim') {
      torsoRx = 0.08;
      headRy = -0.12;
      headRx = 0.04;
      rArmRx = -1.32;
      rArmRz = 0.04;
      rForeRx = -0.22;
      wRotX = -0.04;
      lArmRx = -1.18;
      lArmRz = 0.36;
      lForeRx = -0.58;
      lLegRx = -0.14;
      rLegRx = 0.16;
      pelvisY = 0.94 + breath * 0.3;
    } else if (pose === 'walk') {
      const w = time * 4.8;
      pelvisY = 0.955 + Math.abs(Math.sin(w)) * 0.032;
      torsoRx = 0.08;
      lLegRx = Math.sin(w) * 0.48;
      lShinRx = Math.max(0.06, -Math.cos(w) * 0.52);
      rLegRx = -Math.sin(w) * 0.48;
      rShinRx = Math.max(0.06, Math.cos(w) * 0.52);
      lArmRx = -Math.sin(w) * 0.36;
      lForeRx = -0.45;
      rArmRx = weaponMount.visible ? -0.48 : Math.sin(w) * 0.36;
      rForeRx = weaponMount.visible ? -0.78 : -0.45;
      wRotX = -0.35;
    } else if (pose === 'salute') {
      headRy = 0;
      headRx = -0.04;
      rArmRx = -1.85;
      rArmRz = 0.58;
      rForeRx = -1.42;
      lArmRx = 0.08;
      lArmRz = -0.08;
      lForeRx = -0.15;
      wRotX = -0.9;
    }

    pelvis.position.y = THREE.MathUtils.lerp(pelvis.position.y, pelvisY, k);
    torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, torsoRx, k);
    headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, headRy, k);
    headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, headRx, k);

    leftArm.shoulder.rotation.x = THREE.MathUtils.lerp(leftArm.shoulder.rotation.x, lArmRx, k);
    leftArm.shoulder.rotation.z = THREE.MathUtils.lerp(leftArm.shoulder.rotation.z, lArmRz, k);
    leftArm.forearm.rotation.x = THREE.MathUtils.lerp(leftArm.forearm.rotation.x, lForeRx, k);

    rightArm.shoulder.rotation.x = THREE.MathUtils.lerp(rightArm.shoulder.rotation.x, rArmRx, k);
    rightArm.shoulder.rotation.z = THREE.MathUtils.lerp(rightArm.shoulder.rotation.z, rArmRz, k);
    rightArm.forearm.rotation.x = THREE.MathUtils.lerp(rightArm.forearm.rotation.x, rForeRx, k);
    weaponMount.rotation.x = THREE.MathUtils.lerp(weaponMount.rotation.x, wRotX, k);

    leftLeg.hip.rotation.x = THREE.MathUtils.lerp(leftLeg.hip.rotation.x, lLegRx, k);
    leftLeg.shin.rotation.x = THREE.MathUtils.lerp(leftLeg.shin.rotation.x, lShinRx, k);
    rightLeg.hip.rotation.x = THREE.MathUtils.lerp(rightLeg.hip.rotation.x, rLegRx, k);
    rightLeg.shin.rotation.x = THREE.MathUtils.lerp(rightLeg.shin.rotation.x, rShinRx, k);
  };

  const dispose = () => {
    heldAk.dispose();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    root.traverse((obj) => {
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
    fabricTex.bumpMap.dispose();
    fabricTex.roughnessMap.dispose();
  };

  return {
    root,
    applyOutfit,
    setWeaponVisible,
    updatePose,
    dispose,
  };
}
