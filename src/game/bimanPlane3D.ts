import * as THREE from 'three';

export interface BimanPlaneRig {
  root: THREE.Group;
  leftFan: THREE.Group;
  rightFan: THREE.Group;
  strobeLight: THREE.Mesh;
  jumpLightMat: THREE.MeshBasicMaterial;
  contrailLeft: THREE.Mesh;
  contrailRight: THREE.Mesh;
  update: (dt: number, elapsed: number, canJump: boolean) => void;
  dispose: () => void;
}

export interface ParachuteRig {
  root: THREE.Group;
  canopy: THREE.Group;
  lines: THREE.LineSegments;
  openProgress: number;
  setOpenAmount: (t: number) => void;
  dispose: () => void;
}

function createFuselageLiveryTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Classic crisp Biman Bangladesh white fuselage
  ctx.fillStyle = '#f2f4f7';
  ctx.fillRect(0, 0, w, h);

  // Subtle metallic lower belly gray
  ctx.fillStyle = '#d3d9e2';
  ctx.fillRect(0, 178, w, 78);

  // Iconic Biman red & deep green cheatline stripes
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 118, w, 18);
  ctx.fillStyle = '#0f6b3e';
  ctx.fillRect(0, 136, w, 10);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 146, w, 3);

  // Passenger window row
  ctx.fillStyle = '#141920';
  for (let x = 155; x < 840; x += 22) {
    if (x > 465 && x < 515) continue; // wing root gap / door
    ctx.beginPath();
    ctx.roundRect(x, 96, 10, 14, 3);
    ctx.fill();
  }

  // Forward & aft doors
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.strokeRect(118, 86, 28, 66);
  ctx.strokeRect(862, 92, 28, 62);

  // Bold BIMAN BANGLADESH titles on both sides
  ctx.fillStyle = '#0f6b3e';
  ctx.font = 'bold 28px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('Biman', 180, 68);
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('BANGLADESH AIRLINES', 274, 70);

  // Registration code near tail
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('S2-AFT · A310-300', 745, 72);

  // Subtle red Balaka circle near nose
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.arc(92, 128, 12, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createTailFinTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Biman deep forest green tail
  ctx.fillStyle = '#0d5e37';
  ctx.fillRect(0, 0, w, h);

  // Swept crimson lower wedge
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(w, h * 0.42);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Rising red sun disk
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(w * 0.56, h * 0.44, 52, 0, Math.PI * 2);
  ctx.fill();

  // Stylized white Balaka bird silhouette
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(w * 0.24, h * 0.52);
  ctx.quadraticCurveTo(w * 0.48, h * 0.3, w * 0.78, h * 0.28);
  ctx.quadraticCurveTo(w * 0.56, h * 0.44, w * 0.64, h * 0.58);
  ctx.quadraticCurveTo(w * 0.42, h * 0.48, w * 0.24, h * 0.52);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Builds a procedural Three.js Biman Bangladesh Airlines Airbus A310-300 wide-body twinjet.
 * Local forward axis is -Z (nose points toward -Z). Wingspan ~28m for grand sky presence.
 */
export function buildBimanA310Plane(maxAnisotropy = 4): BimanPlaneRig {
  const root = new THREE.Group();
  root.name = 'BIMAN_A310_300';

  const fuselageTex = createFuselageLiveryTexture(maxAnisotropy);
  const tailTex = createTailFinTexture(maxAnisotropy);

  const fuselageMat = new THREE.MeshPhysicalMaterial({
    map: fuselageTex,
    roughness: 0.28,
    metalness: 0.22,
    clearcoat: 0.48,
    clearcoatRoughness: 0.22,
  });

  const whiteGlossMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f3f6,
    roughness: 0.26,
    metalness: 0.24,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
  });

  const wingGrayMat = new THREE.MeshStandardMaterial({
    color: 0xcbd2dc,
    roughness: 0.36,
    metalness: 0.42,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x262d36,
    roughness: 0.3,
    metalness: 0.88,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0x9aa6b5,
    roughness: 0.16,
    metalness: 0.96,
  });

  const greenMat = new THREE.MeshStandardMaterial({
    color: 0x0f6b3e,
    roughness: 0.34,
    metalness: 0.28,
  });

  const redMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.34,
    metalness: 0.28,
  });

  const tailFinMat = new THREE.MeshStandardMaterial({
    map: tailTex,
    roughness: 0.32,
    metalness: 0.22,
  });

  const cockpitGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e1a24,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const strobeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const navRedMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
  const navGreenMat = new THREE.MeshBasicMaterial({ color: 0x22e564 });
  const jumpLightMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const contrailMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // === 1. FUSELAGE (Lathe wide-body profile oriented along -Z forward) ===
  const hullPts = [
    new THREE.Vector2(0.0, 12.8), // tail apex
    new THREE.Vector2(0.45, 11.4),
    new THREE.Vector2(1.45, 8.6),
    new THREE.Vector2(1.92, 6.2),
    new THREE.Vector2(1.98, 0.0),
    new THREE.Vector2(1.96, -7.2),
    new THREE.Vector2(1.76, -9.2),
    new THREE.Vector2(1.32, -10.8),
    new THREE.Vector2(0.76, -11.9),
    new THREE.Vector2(0.24, -12.4),
    new THREE.Vector2(0.0, -12.55), // nose tip
  ];
  const hullGeo = new THREE.LatheGeometry(hullPts, 28);
  hullGeo.rotateX(Math.PI / 2);
  // Flip mapping so fuselage stripes read properly along side length
  const hull = new THREE.Mesh(hullGeo, fuselageMat);
  hull.scale.set(1.0, 1.05, 1.0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  root.add(hull);

  // Dark nose radome cap
  const radome = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 12), darkMetalMat);
  radome.scale.set(0.95, 0.92, 1.35);
  radome.position.set(0, -0.05, -11.88);
  root.add(radome);

  // Cockpit wrap-around windscreen band
  const cockpitVisor = new THREE.Mesh(
    new THREE.CylinderGeometry(1.36, 1.56, 1.15, 20, 1, true, Math.PI * 0.24, Math.PI * 0.52),
    cockpitGlassMat
  );
  cockpitVisor.rotation.x = Math.PI / 2;
  cockpitVisor.rotation.z = Math.PI / 2;
  cockpitVisor.position.set(0, 0.55, -9.8);
  root.add(cockpitVisor);

  // Belly wing-root fairing bulge
  const bellyFairing = new THREE.Mesh(new THREE.SphereGeometry(2.1, 18, 12), whiteGlossMat);
  bellyFairing.scale.set(1.12, 0.42, 3.1);
  bellyFairing.position.set(0, -1.55, -0.8);
  root.add(bellyFairing);

  // Side fuselage decal plates so "Biman" lettering is clearly readable on both sides
  const sideLabelGeo = new THREE.PlaneGeometry(14.6, 2.25);
  const sideLabelMat = new THREE.MeshBasicMaterial({
    map: fuselageTex,
    transparent: true,
    opacity: 0.92,
  });
  const sideL = new THREE.Mesh(sideLabelGeo, sideLabelMat);
  sideL.position.set(-2.0, 0.2, -1.2);
  sideL.rotation.y = -Math.PI / 2;
  const sideR = new THREE.Mesh(sideLabelGeo, sideLabelMat);
  sideR.position.set(2.0, 0.2, -1.2);
  sideR.rotation.y = Math.PI / 2;
  root.add(sideL, sideR);

  // Aft paratroop jump door indicator light (visible when orbiting plane)
  const jumpLight = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), jumpLightMat);
  jumpLight.position.set(0, -2.02, 7.6);
  root.add(jumpLight);

  // === 2. SWEPT WIDE-BODY WINGS + WINGTIP FENCES ===
  const createWing = (side: -1 | 1) => {
    const wg = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, -3.2);
    shape.lineTo(13.8 * side, 2.8);
    shape.lineTo(14.0 * side, 4.4);
    shape.lineTo(0, 2.4);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.36,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    geo.rotateX(Math.PI / 2);
    const wingMesh = new THREE.Mesh(geo, wingGrayMat);
    wingMesh.castShadow = true;
    wingMesh.position.set(side * 1.45, -0.75, -0.5);
    wingMesh.rotation.z = side * 0.065; // authentic Airbus dihedral angle
    wg.add(wingMesh);

    // Classic A310 arrow-head wingtip fence (green/red accent)
    const fence = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 1.45, 1.85),
      side === -1 ? redMat : greenMat
    );
    fence.position.set(side * 15.32, 0.16, 3.15);
    fence.rotation.z = side * 0.18;
    wg.add(fence);

    // Flap track fairings under wing
    for (const frac of [0.28, 0.48, 0.68]) {
      const fairing = new THREE.Mesh(new THREE.ConeGeometry(0.22, 2.2, 8), whiteGlossMat);
      fairing.rotation.x = Math.PI / 2;
      fairing.position.set(side * (1.8 + frac * 12.2), -0.92 + frac * 0.6, 1.0 + frac * 3.8);
      wg.add(fairing);
    }

    // Wingtip navigation light
    const navLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 8, 8),
      side === -1 ? navRedMat : navGreenMat
    );
    navLight.position.set(side * 15.42, 0.25, 2.45);
    wg.add(navLight);

    return wg;
  };
  root.add(createWing(-1), createWing(1));

  // === 3. TWIN UNDER-WING TURBOFAN ENGINES (spinning fan blades!) ===
  const createEngine = (side: -1 | 1): { group: THREE.Group; fan: THREE.Group; contrail: THREE.Mesh } => {
    const eg = new THREE.Group();
    eg.position.set(side * 5.65, -1.72, -1.55);

    // Pylon connecting engine to wing
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.05, 3.2), wingGrayMat);
    pylon.position.set(0, 0.72, 0.45);
    eg.add(pylon);

    // Outer nacelle cowling
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.88, 3.9, 20), whiteGlossMat);
    nacelle.rotation.x = Math.PI / 2;
    eg.add(nacelle);

    // Biman green band around engine
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.975, 0.965, 0.48, 20), greenMat);
    stripe.rotation.x = Math.PI / 2;
    stripe.position.z = 0.2;
    eg.add(stripe);

    // Chrome intake lip
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.085, 8, 22), chromeMat);
    lip.position.z = -1.94;
    eg.add(lip);

    // Dark recessed interior
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.74, 0.65, 16), darkMetalMat);
    inner.rotation.x = Math.PI / 2;
    inner.position.z = -1.65;
    eg.add(inner);

    // Exhaust nozzle cone
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 1.15, 16), darkMetalMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.z = 2.18;
    eg.add(nozzle);

    // Spinning turbofan blades
    const fan = new THREE.Group();
    fan.position.z = -1.78;
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 12), chromeMat);
    spinner.rotation.x = -Math.PI / 2;
    fan.add(spinner);
    const bladeGeo = new THREE.BoxGeometry(0.16, 0.74, 0.05);
    for (let i = 0; i < 10; i++) {
      const b = new THREE.Mesh(bladeGeo, darkMetalMat);
      const a = (i / 10) * Math.PI * 2;
      b.position.set(Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0);
      b.rotation.z = a;
      b.rotation.y = 0.35;
      fan.add(b);
    }
    eg.add(fan);

    // Subtle atmospheric jet contrail streaming behind nacelle
    const ctGeo = new THREE.ConeGeometry(0.55, 22, 8, 1, true);
    ctGeo.rotateX(Math.PI / 2);
    const contrail = new THREE.Mesh(ctGeo, contrailMat);
    contrail.position.set(0, 0, 13.6);
    eg.add(contrail);

    return { group: eg, fan, contrail };
  };

  const engL = createEngine(-1);
  const engR = createEngine(1);
  root.add(engL.group, engR.group);

  // === 4. EMPENNAGE: TAIL FIN (Biman Balaka livery) + HORIZONTAL STABILIZERS ===
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(4.6, 0);
  tailShape.lineTo(6.2, 5.4);
  tailShape.lineTo(3.9, 5.4);
  tailShape.closePath();

  const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  tailGeo.rotateY(-Math.PI / 2);
  tailGeo.translate(0.14, 1.35, 7.6);
  const tailMesh = new THREE.Mesh(tailGeo, tailFinMat);
  tailMesh.castShadow = true;
  root.add(tailMesh);

  // Horizontal stabilizers
  for (const side of [-1, 1]) {
    const stabShape = new THREE.Shape();
    stabShape.moveTo(0, -1.6);
    stabShape.lineTo(5.6 * side, 1.2);
    stabShape.lineTo(5.7 * side, 2.2);
    stabShape.lineTo(0, 1.3);
    stabShape.closePath();
    const stabGeo = new THREE.ExtrudeGeometry(stabShape, {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 1,
    });
    stabGeo.rotateX(Math.PI / 2);
    const stab = new THREE.Mesh(stabGeo, wingGrayMat);
    stab.position.set(side * 0.45, 0.72, 10.6);
    stab.rotation.z = side * 0.08;
    root.add(stab);
  }

  // Flashing anti-collision white strobe beacon on top fuselage
  const strobeLight = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), strobeMat);
  strobeLight.position.set(0, 2.28, 1.2);
  root.add(strobeLight);

  const update = (dt: number, elapsed: number, canJump: boolean) => {
    engL.fan.rotation.z += dt * 36;
    engR.fan.rotation.z -= dt * 36;

    // Anti-collision strobe pulse every ~1.1s
    const flash = Math.sin(elapsed * 5.8) > 0.92;
    strobeLight.visible = flash;

    // Jump door light flips bright green when inside playable drop zone
    jumpLightMat.color.setHex(canJump ? 0x22c55e : 0xef4444);

    // Subtle contrail shimmer
    const cScale = 0.92 + Math.sin(elapsed * 14) * 0.08;
    engL.contrail.scale.set(cScale, cScale, 1);
    engR.contrail.scale.set(cScale, cScale, 1);
  };

  const dispose = () => {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        geos.add(mesh.geometry);
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => mats.add(m));
        else mats.add(mesh.material);
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    fuselageTex.dispose();
    tailTex.dispose();
  };

  return {
    root,
    leftFan: engL.fan,
    rightFan: engR.fan,
    strobeLight,
    jumpLightMat,
    contrailLeft: engL.contrail,
    contrailRight: engR.contrail,
    update,
    dispose,
  };
}

/**
 * Builds a Free Fire-style multi-cell Biman-themed ram-air parafoil parachute.
 * Attached above the player's shoulders at local y = 0 (harness origin).
 */
export function buildParachuteMesh(): ParachuteRig {
  const root = new THREE.Group();
  root.name = 'BIMAN_PARACHUTE';

  const canopy = new THREE.Group();
  canopy.position.set(0, 3.65, 0);
  root.add(canopy);

  const cellMats = [
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72, metalness: 0.05, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.75, metalness: 0.04, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: 0x0f6b3e, roughness: 0.72, metalness: 0.05, side: THREE.DoubleSide }),
  ];

  // 7 arched ram-air canopy cells fanning across X
  const cellCount = 7;
  const totalSpan = 4.55;
  const cellW = totalSpan / cellCount;

  for (let i = 0; i < cellCount; i++) {
    const t = i / (cellCount - 1) - 0.5; // -0.5 .. +0.5
    const archY = -Math.pow(t * 1.9, 2) * 0.42;
    const archTilt = -t * 0.52;
    const mat = i === 0 || i === cellCount - 1 ? cellMats[0] : i % 2 === 1 ? cellMats[1] : cellMats[2];

    const cellGeo = new THREE.CylinderGeometry(cellW * 0.56, cellW * 0.56, 2.05, 10, 1, false, 0, Math.PI);
    cellGeo.rotateX(Math.PI / 2);
    cellGeo.scale(1.0, 0.58, 1.0);
    const cell = new THREE.Mesh(cellGeo, mat);
    cell.position.set(t * (totalSpan - cellW), archY, 0);
    cell.rotation.z = archTilt;
    cell.castShadow = true;
    canopy.add(cell);
  }

  // Suspension lines from canopy arch down to player's harness (0, 1.4, 0)
  const linePts: number[] = [];
  const anchorPoints: Array<[number, number, number]> = [
    [-2.0, 3.25, -0.75],
    [-2.0, 3.25, 0.75],
    [-1.0, 3.55, -0.8],
    [-1.0, 3.55, 0.8],
    [1.0, 3.55, -0.8],
    [1.0, 3.55, 0.8],
    [2.0, 3.25, -0.75],
    [2.0, 3.25, 0.75],
  ];
  for (const [ax, ay, az] of anchorPoints) {
    const hx = ax < 0 ? -0.22 : 0.22;
    linePts.push(hx, 1.48, 0, ax, ay, az);
  }
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePts, 3));
  const lineMat = new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.78 });
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  root.add(lines);

  let openProgress = 0;
  const setOpenAmount = (t: number) => {
    openProgress = THREE.MathUtils.clamp(t, 0, 1.15);
    const s = Math.max(0.01, openProgress);
    canopy.scale.set(s, Math.min(1.08, 0.35 + s * 0.72), s);
    lines.visible = openProgress > 0.08;
    lines.scale.set(Math.min(1, s), Math.min(1, 0.4 + s * 0.6), Math.min(1, s));
  };

  setOpenAmount(0);

  const dispose = () => {
    const geos = new Set<THREE.BufferGeometry>();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.LineSegments).isLineSegments) {
        geos.add((obj as THREE.Mesh).geometry);
      }
    });
    geos.forEach((g) => g.dispose());
    cellMats.forEach((m) => m.dispose());
    lineMat.dispose();
  };

  return {
    root,
    canopy,
    lines,
    openProgress,
    setOpenAmount,
    dispose,
  };
}
