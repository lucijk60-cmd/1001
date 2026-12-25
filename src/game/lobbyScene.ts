import * as THREE from 'three';
import { buildDetailedWeaponMesh } from './weaponModels';

export interface BangladeshLobbyRig {
  group: THREE.Group;
  daisCenter: THREE.Vector3;
  update: (elapsed: number) => void;
  dispose: () => void;
}

/**
 * Builds an open-air 3D Bangladesh Riverside Survivor Base lobby overlooking the
 * Padma River and a distant steel-truss Padma Bridge silhouette.
 * No dark hospital corridor — clean daylight/mood-lit tactical showcase environment.
 */
export function buildBangladeshLobby(): BangladeshLobbyRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  // Dais sits at (0, 0, 0) so the live customized survivor stands cleanly on Y = 0.24
  const daisTopY = 0.24;
  const daisCenter = new THREE.Vector3(0, daisTopY, 0);

  // Shared PBR Materials
  const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0x5c6368, roughness: 0.9, metalness: 0.05 }));
  const darkConcreteMat = track(new THREE.MeshStandardMaterial({ color: 0x3b4045, roughness: 0.92, metalness: 0.05 }));
  const asphaltMat = track(new THREE.MeshStandardMaterial({ color: 0x2a2f35, roughness: 0.88, metalness: 0.06 }));
  const grassMat = track(new THREE.MeshStandardMaterial({ color: 0x365b32, roughness: 0.95, metalness: 0.02 }));
  const sandMat = track(new THREE.MeshStandardMaterial({ color: 0x9b8868, roughness: 0.95, metalness: 0.02 }));
  const rustSteelMat = track(new THREE.MeshStandardMaterial({ color: 0x5a4a3f, roughness: 0.72, metalness: 0.6 }));
  const bridgeSteelMat = track(new THREE.MeshStandardMaterial({ color: 0x8d979f, roughness: 0.55, metalness: 0.68 }));
  const tinRoofMat = track(new THREE.MeshStandardMaterial({ color: 0x45606e, roughness: 0.62, metalness: 0.55 }));
  const brickMat = track(new THREE.MeshStandardMaterial({ color: 0x7c4536, roughness: 0.92, metalness: 0.04 }));
  const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x5a402c, roughness: 0.9, metalness: 0.02 }));
  const sandbagMat = track(new THREE.MeshStandardMaterial({ color: 0x8a7d60, roughness: 0.96, metalness: 0.02 }));
  const barkMat = track(new THREE.MeshStandardMaterial({ color: 0x544333, roughness: 0.94, metalness: 0.02 }));
  const palmLeafMat = track(new THREE.MeshStandardMaterial({ color: 0x2e6431, roughness: 0.74, metalness: 0.02, side: THREE.DoubleSide }));
  const canopyMat = track(new THREE.MeshStandardMaterial({ color: 0x26542c, roughness: 0.8, metalness: 0.02 }));
  const yellowPaint = track(new THREE.MeshStandardMaterial({ color: 0xd4a437, roughness: 0.78, metalness: 0.05 }));
  const glassTint = track(new THREE.MeshPhysicalMaterial({ color: 0x1e2c36, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.78 }));
  const suvBodyMat = track(new THREE.MeshStandardMaterial({ color: 0x2f3b32, roughness: 0.58, metalness: 0.35 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x1b1d1f, roughness: 0.94, metalness: 0.05 }));
  const rimMat = track(new THREE.MeshStandardMaterial({ color: 0x889096, roughness: 0.36, metalness: 0.82 }));
  const headlightMat = track(new THREE.MeshStandardMaterial({ color: 0xfff5d6, emissive: 0xffe4a0, emissiveIntensity: 1.6 }));
  const beaconMat = track(new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2218, emissiveIntensity: 1.8 }));
  const fireMat = track(new THREE.MeshBasicMaterial({ color: 0xff922b }));

  // === 1. RIVERSIDE OUTPOST GROUND & BANK (Y = 0.0 sloping into river at -Z) ===
  const compoundGround = new THREE.Mesh(track(new THREE.CylinderGeometry(20, 26, 1.4, 32)), grassMat);
  compoundGround.position.set(0, -0.7, 3.5);
  compoundGround.receiveShadow = true;
  group.add(compoundGround);

  // Sandy riverbank strip overlooking Padma River (-Z side)
  const bankStrip = new THREE.Mesh(track(new THREE.BoxGeometry(44, 0.36, 9)), sandMat);
  bankStrip.position.set(0, -0.18, -12.5);
  bankStrip.rotation.x = 0.08;
  bankStrip.receiveShadow = true;
  group.add(bankStrip);

  // Paved courtyard pad
  const pad = new THREE.Mesh(track(new THREE.CylinderGeometry(9.2, 9.5, 0.06, 28)), asphaltMat);
  pad.position.set(0, 0.02, 0.5);
  pad.receiveShadow = true;
  group.add(pad);

  // === 2. CONCRETE CHARACTER SHOWCASE DAIS WITH 'H' MARKING ===
  const daisBase = new THREE.Mesh(track(new THREE.CylinderGeometry(2.35, 2.58, daisTopY, 32)), darkConcreteMat);
  daisBase.position.set(0, daisTopY * 0.5, 0);
  daisBase.receiveShadow = true;
  daisBase.castShadow = true;
  group.add(daisBase);

  const daisTop = new THREE.Mesh(track(new THREE.CylinderGeometry(2.12, 2.15, 0.04, 32)), concreteMat);
  daisTop.position.set(0, daisTopY - 0.01, 0);
  daisTop.receiveShadow = true;
  group.add(daisTop);

  // Subtle amber-crimson tactical rim ring around dais
  const daisRing = new THREE.Mesh(
    track(new THREE.RingGeometry(1.98, 2.08, 40)),
    track(new THREE.MeshBasicMaterial({ color: 0xe68a2e, side: THREE.DoubleSide, transparent: true, opacity: 0.72 }))
  );
  daisRing.rotation.x = -Math.PI / 2;
  daisRing.position.set(0, daisTopY + 0.015, 0);
  group.add(daisRing);

  // Helipad 'H' stripes on dais center
  const hMat = track(new THREE.MeshBasicMaterial({ color: 0xe4e8eb, transparent: true, opacity: 0.45 }));
  const hBarL = new THREE.Mesh(track(new THREE.PlaneGeometry(0.14, 1.0)), hMat);
  hBarL.rotation.x = -Math.PI / 2;
  hBarL.position.set(-0.34, daisTopY + 0.016, 0);
  const hBarR = hBarL.clone();
  hBarR.position.x = 0.34;
  const hCross = new THREE.Mesh(track(new THREE.PlaneGeometry(0.68, 0.14)), hMat);
  hCross.rotation.x = -Math.PI / 2;
  hCross.position.set(0, daisTopY + 0.016, 0);
  group.add(hBarL, hBarR, hCross);

  // Subtle rim lights embedded at dais perimeter
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const lamp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.1, 0.06, 8)), yellowPaint);
    lamp.position.set(Math.cos(a) * 2.18, daisTopY + 0.02, Math.sin(a) * 2.18);
    group.add(lamp);
  }

  // === 3. DETAILED ARMORED TACTICAL SUV (Left-rear framing!) ===
  const suv = new THREE.Group();
  suv.position.set(-5.2, 0.04, -2.6);
  suv.rotation.y = 0.62;

  const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(2.15, 0.62, 4.5)), suvBodyMat);
  chassis.position.set(0, 0.72, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  suv.add(chassis);

  const hood = new THREE.Mesh(track(new THREE.BoxGeometry(1.98, 0.24, 1.38)), suvBodyMat);
  hood.position.set(0, 1.08, -1.45);
  hood.rotation.x = 0.06;
  hood.castShadow = true;
  suv.add(hood);

  const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.96, 0.78, 2.55)), suvBodyMat);
  cabin.position.set(0, 1.4, 0.42);
  cabin.castShadow = true;
  suv.add(cabin);

  // Tinted windshield + side windows
  const windshield = new THREE.Mesh(track(new THREE.BoxGeometry(1.76, 0.56, 0.08)), glassTint);
  windshield.position.set(0, 1.42, -0.88);
  windshield.rotation.x = -0.25;
  const rearWin = new THREE.Mesh(track(new THREE.BoxGeometry(1.68, 0.5, 0.08)), glassTint);
  rearWin.position.set(0, 1.42, 1.72);
  const sideWinL = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.44, 2.1)), glassTint);
  sideWinL.position.set(-0.98, 1.46, 0.45);
  const sideWinR = sideWinL.clone();
  sideWinR.position.x = 0.98;
  suv.add(windshield, rearWin, sideWinL, sideWinR);

  // Roof rack + spare tire + front bullbar
  const rack = new THREE.Mesh(track(new THREE.BoxGeometry(1.68, 0.08, 1.9)), rustSteelMat);
  rack.position.set(0, 1.84, 0.45);
  const bullbar = new THREE.Mesh(track(new THREE.BoxGeometry(1.85, 0.42, 0.14)), darkConcreteMat);
  bullbar.position.set(0, 0.78, -2.32);
  const spare = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 16)), tireMat);
  spare.rotation.x = Math.PI / 2;
  spare.position.set(0, 1.15, 2.34);
  suv.add(rack, bullbar, spare);

  // Headlights
  [-0.72, 0.72].forEach((hx) => {
    const hl = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.16, 0.08)), headlightMat);
    hl.position.set(hx, 0.9, -2.26);
    suv.add(hl);
  });

  // 4 detailed wheels with alloy rims
  const wheelGeo = track(new THREE.CylinderGeometry(0.44, 0.44, 0.3, 18));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.32, 12));
  rimGeo.rotateZ(Math.PI / 2);
  [
    [-1.06, 0.44, -1.42],
    [1.06, 0.44, -1.42],
    [-1.06, 0.44, 1.38],
    [1.06, 0.44, 1.38],
  ].forEach(([wx, wy, wz]) => {
    const t = new THREE.Mesh(wheelGeo, tireMat);
    t.position.set(wx, wy, wz);
    t.castShadow = true;
    const r = new THREE.Mesh(rimGeo, rimMat);
    r.position.set(wx, wy, wz);
    suv.add(t, r);
  });
  group.add(suv);

  // Warm headlight pool spilling gently across courtyard
  const suvLight = new THREE.SpotLight(0xffe7b3, 18, 16, 0.55, 0.6, 1.4);
  suvLight.position.set(-4.1, 1.1, -0.8);
  suvLight.target.position.set(0.2, 0.2, 0.2);
  group.add(suvLight, suvLight.target);

  // === 4. WEAPON DISPLAY RACK & CRATES (Right side framing!) ===
  const rackGroup = new THREE.Group();
  rackGroup.position.set(4.5, 0.04, -1.6);
  rackGroup.rotation.y = -0.58;
  const rackBase = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 0.16, 0.85)), woodMat);
  rackBase.position.y = 0.08;
  const rackBack = new THREE.Mesh(track(new THREE.BoxGeometry(2.55, 1.85, 0.12)), darkConcreteMat);
  rackBack.position.set(0, 1.0, 0.28);
  rackBack.castShadow = true;
  const rackRoof = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.08, 1.1)), tinRoofMat);
  rackRoof.position.set(0, 1.98, 0.05);
  rackRoof.rotation.x = 0.08;
  rackGroup.add(rackBase, rackBack, rackRoof);

  // Mount 3 detailed composite firearms on display
  const displayGuns = [
    { id: 'ash_carbine', color: 0x3a4046, accent: 0xc2410c, len: 0.55, y: 1.42, atts: ['scope', 'grip'] as const },
    { id: 'raven_sniper', color: 0x2f3439, accent: 0x67e8f9, len: 0.78, y: 1.02, atts: ['scope', 'silencer'] as const },
    { id: 'grim_shotty', color: 0x4b423b, accent: 0xb91c1c, len: 0.52, y: 0.62, atts: ['extended_mag'] as const },
  ];
  displayGuns.forEach((dg) => {
    const gun = buildDetailedWeaponMesh(dg.id, dg.color, dg.accent, dg.len, false, [...dg.atts]);
    gun.rotation.y = Math.PI / 2;
    gun.position.set(0.22, dg.y, 0.14);
    gun.scale.setScalar(1.3);
    rackGroup.add(gun);
  });

  // Ammo crates beside rack
  const crate = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.52, 0.62)), suvBodyMat);
  crate.position.set(-1.65, 0.26, 0.05);
  crate.castShadow = true;
  rackGroup.add(crate);
  group.add(rackGroup);

  // === 5. BANGLADESH TIN-ROOF GUARD SHACK & RADIO TOWER ===
  const shack = new THREE.Group();
  shack.position.set(7.6, 0.02, 4.2);
  shack.rotation.y = -0.78;
  const sWalls = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 2.7, 3.6)), brickMat);
  sWalls.position.y = 1.35;
  sWalls.castShadow = true;
  sWalls.receiveShadow = true;
  const sWindow = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 0.85, 0.12)), glassTint);
  sWindow.position.set(-0.6, 1.55, -1.8);
  const sRoof = new THREE.Mesh(track(new THREE.BoxGeometry(5.1, 0.14, 4.3)), tinRoofMat);
  sRoof.position.y = 2.86;
  sRoof.rotation.x = 0.12;
  sRoof.castShadow = true;
  shack.add(sWalls, sWindow, sRoof);
  group.add(shack);

  // Radio mast with red aviation warning beacon
  const mastX = 8.4, mastZ = -4.2;
  const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.28, 12.5, 6)), rustSteelMat);
  mast.position.set(mastX, 6.25, mastZ);
  mast.castShadow = true;
  group.add(mast);
  const beaconMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 10, 8)), beaconMat);
  beaconMesh.position.set(mastX, 12.6, mastZ);
  group.add(beaconMesh);
  const beaconLight = new THREE.PointLight(0xff3b30, 8, 14, 2);
  beaconLight.position.set(mastX, 12.5, mastZ);
  group.add(beaconLight);

  // Sandbag barricade arc overlooking the river
  for (let i = -5; i <= 5; i++) {
    const a = (i / 6) * 0.72;
    const bag = new THREE.Mesh(track(new THREE.BoxGeometry(0.85, 0.42, 0.48)), sandbagMat);
    bag.position.set(Math.sin(a) * 10.5, 0.21, -Math.cos(a) * 9.5);
    bag.rotation.y = a;
    bag.castShadow = true;
    bag.receiveShadow = true;
    group.add(bag);
    if (i % 2 === 0) {
      const topBag = bag.clone();
      topBag.position.y = 0.58;
      group.add(topBag);
    }
  }

  // Flickering campfire barrel
  const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.34, 0.92, 14)), rustSteelMat);
  barrel.position.set(2.9, 0.46, 2.3);
  barrel.castShadow = true;
  group.add(barrel);
  const flame = new THREE.Mesh(track(new THREE.ConeGeometry(0.24, 0.65, 8)), fireMat);
  flame.position.set(2.9, 1.05, 2.3);
  group.add(flame);
  const fireLight = new THREE.PointLight(0xff8c2b, 14, 15, 1.8);
  fireLight.position.set(2.9, 1.5, 2.3);
  group.add(fireLight);

  // Fluttering Bangladesh-inspired tactical outpost flag
  const flagPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.055, 6.2, 8)), rustSteelMat);
  flagPole.position.set(-7.8, 3.1, -6.5);
  flagPole.castShadow = true;
  group.add(flagPole);
  const flagGeo = track(new THREE.PlaneGeometry(2.1, 1.25, 10, 4));
  const flagCanvas = document.createElement('canvas');
  flagCanvas.width = 128;
  flagCanvas.height = 80;
  const fctx = flagCanvas.getContext('2d');
  if (fctx) {
    fctx.fillStyle = '#0f5c43';
    fctx.fillRect(0, 0, 128, 80);
    fctx.fillStyle = '#c82d32';
    fctx.beginPath();
    fctx.arc(58, 40, 22, 0, Math.PI * 2);
    fctx.fill();
  }
  const flagTex = track(new THREE.CanvasTexture(flagCanvas));
  const flagMat = track(new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.85, side: THREE.DoubleSide }));
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(-6.75, 5.5, -6.5);
  group.add(flagMesh);

  // Wooden dock & traditional Bangladesh boat floating at riverside
  const dock = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.22, 7.5)), woodMat);
  dock.position.set(-2.5, 0.14, -17.5);
  dock.receiveShadow = true;
  group.add(dock);
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.45, 4.8)), woodMat);
  hull.position.y = 0.2;
  const canopy = new THREE.Mesh(track(new THREE.CylinderGeometry(0.75, 0.75, 2.0, 10, 1, false, 0, Math.PI)), tinRoofMat);
  canopy.rotation.z = Math.PI / 2;
  canopy.rotation.y = Math.PI / 2;
  canopy.position.set(0, 0.55, 0);
  boat.add(hull, canopy);
  boat.position.set(1.8, -0.05, -21.5);
  boat.rotation.y = 0.45;
  group.add(boat);

  // === 6. DISTANT PADMA BRIDGE STEEL-TRUSS SILHOUETTE (Iconic Bangladesh Horizon!) ===
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(0, 0, -78);
  bridgeGroup.rotation.y = 0.08;
  const bridgeDeck = new THREE.Mesh(track(new THREE.BoxGeometry(180, 1.4, 8)), darkConcreteMat);
  bridgeDeck.position.y = 8.5;
  bridgeGroup.add(bridgeDeck);
  for (let bx = -75; bx <= 75; bx += 25) {
    const pier = new THREE.Mesh(track(new THREE.CylinderGeometry(1.4, 2.2, 12, 8)), concreteMat);
    pier.position.set(bx, 3.0, 0);
    bridgeGroup.add(pier);
    if (bx < 75) {
      // Steel truss diagonal framing
      for (let t = 0; t < 3; t++) {
        const tx = bx + 4 + t * 8;
        const trussL = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, 6.2, 0.35)), bridgeSteelMat);
        trussL.position.set(tx, 11.8, -3.4);
        trussL.rotation.z = 0.42;
        const trussR = trussL.clone();
        trussR.rotation.z = -0.42;
        trussR.position.x = tx + 3.2;
        bridgeGroup.add(trussL, trussR);
      }
    }
    // Bridge deck sodium lamps
    const lampGlow = new THREE.Mesh(track(new THREE.SphereGeometry(0.45, 6, 6)), headlightMat);
    lampGlow.position.set(bx, 11.2, 4.1);
    bridgeGroup.add(lampGlow);
  }
  group.add(bridgeGroup);

  // === 7. TROPICAL BANGLADESH PALM & BANYAN TREES FRAMING THE COMPOUND ===
  const addPalm = (x: number, z: number, height: number, lean: number, rot: number) => {
    const p = new THREE.Group();
    p.position.set(x, 0, z);
    p.rotation.y = rot;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(lean * 0.4, height * 0.45, 0),
      new THREE.Vector3(lean, height, 0),
    ]);
    const trunk = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 10, 0.22, 7, false)), barkMat);
    trunk.castShadow = true;
    p.add(trunk);
    const crown = new THREE.Group();
    crown.position.set(lean, height, 0);
    for (let f = 0; f < 8; f++) {
      const a = (f / 8) * Math.PI * 2;
      const frond = new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.05, 3.6)), palmLeafMat);
      frond.position.set(Math.sin(a) * 1.65, 0.1 - (f % 2) * 0.28, Math.cos(a) * 1.65);
      frond.rotation.y = a;
      frond.rotation.x = 0.28 + (f % 2) * 0.18;
      crown.add(frond);
    }
    p.add(crown);
    group.add(p);
  };

  addPalm(-10.8, -5.5, 9.2, 1.4, 0.8);
  addPalm(-12.5, 1.8, 10.6, 1.1, -0.4);
  addPalm(11.2, -5.2, 9.8, 1.6, -2.1);
  addPalm(12.8, 0.5, 8.6, 1.2, 2.7);
  addPalm(-4.2, -10.4, 8.4, 1.3, 0.2);

  // Lush banyan canopy silhouette behind compound
  [
    { x: -13.5, z: 8.5, r: 4.2, h: 7.4 },
    { x: 13.0, z: 9.2, r: 3.8, h: 6.8 },
    { x: 0.5, z: 14.5, r: 4.8, h: 8.2 },
  ].forEach((b) => {
    const tr = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.95, b.h * 0.6, 8)), barkMat);
    tr.position.set(b.x, b.h * 0.3, b.z);
    const cr = new THREE.Mesh(track(new THREE.IcosahedronGeometry(b.r, 1)), canopyMat);
    cr.scale.set(1.25, 0.72, 1.1);
    cr.position.set(b.x, b.h * 0.78, b.z);
    cr.castShadow = true;
    group.add(tr, cr);
  });

  // Gentle warm key/fill boost dedicated to the showcase dais so survivor reads clearly at night/dusk
  const daisKey = new THREE.SpotLight(0xfff1dc, 22, 18, 0.62, 0.65, 1.2);
  daisKey.position.set(2.8, 5.2, 4.4);
  daisKey.target.position.set(0, 1.0, 0);
  group.add(daisKey, daisKey.target);

  const daisRim = new THREE.PointLight(0x6bb8d9, 7, 10, 1.6);
  daisRim.position.set(-2.2, 2.5, -2.5);
  group.add(daisRim);

  const baseFlagPos = flagGeo.attributes.position.array.slice() as Float32Array;

  const update = (elapsed: number) => {
    // Flicker campfire
    const f = 0.85 + Math.sin(elapsed * 14.5) * 0.12 + Math.cos(elapsed * 23.1) * 0.08;
    fireLight.intensity = 14 * f;
    flame.scale.set(0.9 + f * 0.18, 0.8 + f * 0.35, 0.9 + f * 0.18);

    // Pulse radio tower warning beacon
    const pulse = Math.sin(elapsed * 3.1) > 0.35 ? 1.8 : 0.25;
    beaconLight.intensity = 8 * pulse;
    beaconMat.emissiveIntensity = pulse;

    // Gentle boat bob on Padma River
    boat.position.y = -0.04 + Math.sin(elapsed * 1.45) * 0.08;
    boat.rotation.z = Math.sin(elapsed * 1.1) * 0.04;
    boat.rotation.x = Math.cos(elapsed * 0.85) * 0.025;

    // Flutter flag cloth vertices
    const pos = flagGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const bx = baseFlagPos[i * 3];
      const by = baseFlagPos[i * 3 + 1];
      const pin = (bx + 1.05) / 2.1; // 0 at flagpole -> 1 at loose edge
      pos.setZ(i, Math.sin(elapsed * 4.5 - bx * 2.8 + by * 1.2) * 0.18 * pin);
    }
    pos.needsUpdate = true;
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return { group, daisCenter, update, dispose };
}
