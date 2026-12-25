import * as THREE from 'three';
import type { AttachmentType } from './types';

/**
 * Detailed composite 3D weapon builders (8–14 distinct PBR parts per weapon).
 * Pivot sits at the pistol grip (-Z points down the barrel).
 */
export function buildDetailedWeaponMesh(
  weaponId: string,
  color: number,
  accentColor: number,
  barrelLength: number,
  isMelee = false,
  attachments: AttachmentType[] = []
): THREE.Group {
  const g = new THREE.Group();

  const gunmetalMat = new THREE.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.82 });
  const polymerMat = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.78, metalness: 0.14 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x6c757d, roughness: 0.28, metalness: 0.92 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: weaponId === 'exorcist_coil' ? accentColor : 0x000000,
    emissiveIntensity: weaponId === 'exorcist_coil' ? 1.4 : 0.0,
    roughness: 0.32,
    metalness: 0.7,
  });
  const opticGlass = new THREE.MeshPhysicalMaterial({
    color: 0x67e8f9,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.65,
  });

  if (isMelee) {
    // Detailed Ritual Cleaver (wrapped hilt, brass guard, chamfered steel blade, crimson edge)
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.22, 8), polymerMat);
    hilt.rotation.x = Math.PI / 2;
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), steelMat);
    pommel.position.set(0, 0, 0.12);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.032, 0.025), steelMat);
    guard.position.set(0, 0, -0.1);
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, -0.04);
    bladeShape.lineTo(0.56, -0.065);
    bladeShape.lineTo(0.62, 0.01);
    bladeShape.lineTo(0.52, 0.085);
    bladeShape.lineTo(0, 0.05);
    bladeShape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 });
    bladeGeo.rotateY(Math.PI / 2);
    bladeGeo.translate(-0.007, 0.01, -0.11);
    const blade = new THREE.Mesh(bladeGeo, steelMat);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.018, 0.56), accentMat);
    edge.position.set(0, -0.048, -0.39);
    g.add(hilt, pommel, guard, blade, edge);
    return g;
  }

  if (weaponId === 'frag_grenade') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), gunmetalMat);
    body.scale.set(1, 1.2, 1);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.01, 6, 14), accentMat);
    band.rotation.x = Math.PI / 2;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.04, 10), steelMat);
    cap.position.y = 0.085;
    const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.095, 0.025), steelMat);
    spoon.position.set(0.045, 0.04, 0);
    g.add(body, band, cap, spoon);
    return g;
  }

  // Receiver (upper + lower sculpted housing)
  const isPistol = weaponId === 'ward_pistol';
  const isHeavy = weaponId === 'spectral_minigun';
  const isSniper = weaponId === 'raven_sniper';
  const isShotgun = weaponId === 'grim_shotty';

  const recLen = isPistol ? 0.22 : isHeavy ? 0.42 : 0.34;
  const recH = isPistol ? 0.075 : 0.1;
  const upperRec = new THREE.Mesh(new THREE.BoxGeometry(0.062, recH * 0.62, recLen), gunmetalMat);
  upperRec.position.set(0, 0.035, -recLen * 0.32);
  const lowerRec = new THREE.Mesh(new THREE.BoxGeometry(0.056, recH * 0.5, recLen * 0.85), polymerMat);
  lowerRec.position.set(0, -0.01, -recLen * 0.25);
  g.add(upperRec, lowerRec);

  // Pistol grip + trigger guard + trigger
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.12, 0.058), polymerMat);
  grip.position.set(0, -0.075, 0.045);
  grip.rotation.x = 0.26;
  const trigGuard = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 6, 12, Math.PI), gunmetalMat);
  trigGuard.rotation.z = Math.PI;
  trigGuard.rotation.y = Math.PI / 2;
  trigGuard.position.set(0, -0.036, -0.028);
  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.026, 0.01), steelMat);
  trigger.position.set(0, -0.04, -0.025);
  trigger.rotation.x = -0.3;
  g.add(grip, trigGuard, trigger);

  // Buttstock (absent on pistols)
  if (!isPistol) {
    const bufferTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8), steelMat);
    bufferTube.rotation.x = Math.PI / 2;
    bufferTube.position.set(0, 0.03, 0.13);
    const stockBody = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.115, 0.14), polymerMat);
    stockBody.position.set(0, 0.0, 0.22);
    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.125, 0.022), gunmetalMat);
    buttPad.position.set(0, 0.0, 0.295);
    g.add(bufferTube, stockBody, buttPad);
    if (isSniper) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.11), accentMat);
      cheek.position.set(0, 0.068, 0.21);
      g.add(cheek);
    }
  }

  // Handguard / Shroud
  if (!isPistol) {
    const hgLen = isSniper ? 0.34 : isHeavy ? 0.36 : 0.24;
    const hg = new THREE.Mesh(
      new THREE.CylinderGeometry(isHeavy ? 0.048 : 0.034, isHeavy ? 0.052 : 0.036, hgLen, 8),
      weaponId === 'exorcist_coil' ? accentMat : gunmetalMat
    );
    hg.rotation.x = Math.PI / 2;
    hg.position.set(0, 0.032, -recLen * 0.72 - hgLen * 0.36);
    g.add(hg);
  }

  // Barrel + Muzzle brake (or Silencer attachment)
  const barrelZ = -recLen * 0.65 - barrelLength * 0.5;
  if (isHeavy) {
    // Triple rotary salt-shredder barrels
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, barrelLength, 8), steelMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(Math.cos(a) * 0.024, 0.032 + Math.sin(a) * 0.024, barrelZ);
      g.add(b);
    }
  } else {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, barrelLength, 10), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.035, barrelZ);
    g.add(barrel);
  }

  const tipZ = barrelZ - barrelLength * 0.5;
  if (attachments.includes('silencer')) {
    const sil = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.19, 10), polymerMat);
    sil.rotation.x = Math.PI / 2;
    sil.position.set(0, 0.035, tipZ - 0.07);
    g.add(sil);
  } else {
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.055, 8), gunmetalMat);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.035, tipZ - 0.015);
    g.add(muzzle);
  }

  // Magazine (drum, curved box, or pistol grip mag)
  if (isHeavy) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.085, 14), accentMat);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0, -0.095, -0.14);
    g.add(drum);
  } else if (isShotgun) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 8), steelMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.0, -0.34);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.052, 0.14), polymerMat);
    pump.position.set(0, -0.008, -0.32);
    g.add(tube, pump);
  } else if (!isPistol) {
    const magH = attachments.includes('extended_mag') ? 0.21 : 0.15;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.034, magH, 0.068), accentMat);
    mag.position.set(0, -0.075 - (magH - 0.15) * 0.4, -0.13);
    mag.rotation.x = 0.18;
    g.add(mag);
  }

  // Top Picatinny Rail + Iron Sights OR Scope Optic
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.016, recLen * 0.78), steelMat);
  rail.position.set(0, 0.072, -recLen * 0.34);
  g.add(rail);

  if (isSniper || attachments.includes('scope')) {
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.24, 12), polymerMat);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.108, -0.11);
    const scopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.024, 0.065, 12), polymerMat);
    scopeBell.rotation.x = Math.PI / 2;
    scopeBell.position.set(0, 0.108, -0.24);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.027, 12), opticGlass);
    lens.position.set(0, 0.108, -0.273);
    lens.rotation.y = Math.PI;
    g.add(scopeTube, scopeBell, lens);
  } else {
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.036, 0.016), steelMat);
    frontSight.position.set(0, 0.088, tipZ + 0.04);
    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, 0.02), steelMat);
    rearSight.position.set(0, 0.088, -0.02);
    g.add(frontSight, rearSight);
  }

  // Tactical Foregrip Attachment
  if (attachments.includes('grip') && !isPistol) {
    const fgrip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.1, 8), polymerMat);
    fgrip.position.set(0, -0.035, -0.31);
    g.add(fgrip);
  }

  // Supernatural Exorcist Coil glowing rings
  if (weaponId === 'exorcist_coil') {
    for (let i = 0; i < 3; i++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.008, 6, 14), accentMat);
      coil.position.set(0, 0.034, -0.28 - i * 0.12);
      g.add(coil);
    }
  }

  return g;
}
