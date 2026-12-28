import React, { useEffect, useRef, useState } from 'react';
import { Compass, Eye, RotateCcw, Trees, X } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

type CameraPreset = 'aerial' | 'pond' | 'village' | 'low';

const CAMERA_PRESETS: Record<
  CameraPreset,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  aerial: { label: 'Aerial', pos: [600, 450, 700], target: [0, 0, 0] },
  pond: { label: 'Pond', pos: [190, 95, 220], target: [0, 8, 0] },
  village: { label: 'Village', pos: [-310, 125, 270], target: [-60, 12, 20] },
  low: { label: 'Road', pos: [260, 42, 230], target: [-40, 14, 120] },
};

interface HauntedVillage3DProps {
  onClose?: () => void;
}

export const HauntedVillage3D: React.FC<HauntedVillage3DProps> = ({ onClose }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const [preset, setPreset] = useState<CameraPreset>('aerial');

  const applyPreset = (key: CameraPreset) => {
    setPreset(key);
    const p = CAMERA_PRESETS[key];
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(p.pos[0], p.pos[1], p.pos[2]);
      controlsRef.current.target.set(p.target[0], p.target[1], p.target[2]);
      controlsRef.current.update();
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111820);
    scene.fog = new THREE.FogExp2(0x182329, 0.0018);

    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 3000);
    camera.position.set(600, 450, 700);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.8;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.05;
    controls.maxDistance = 1300;
    controls.minDistance = 60;
    controls.target.set(0, 0, 0);
    controlsRef.current = controls;

    // LIGHTING
    scene.add(new THREE.AmbientLight(0x71818b, 1.1));
    const moon = new THREE.DirectionalLight(0xa8c4e0, 1.5);
    moon.position.set(-300, 500, -200);
    scene.add(moon);

    const redLight = new THREE.PointLight(0x8c2525, 80, 500);
    redLight.position.set(0, 100, 0);
    scene.add(redLight);

    const fogLight = new THREE.PointLight(0x7895a0, 35, 350);
    fogLight.position.set(0, 35, 0);
    scene.add(fogLight);

    // MATERIALS
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x49463c,
      roughness: 1,
    });
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x142d35,
      roughness: 0.18,
      metalness: 0.25,
      transparent: true,
      opacity: 0.92,
    });
    const shoreMat = new THREE.MeshStandardMaterial({
      color: 0x333b2d,
      roughness: 1,
    });
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x51483e,
      roughness: 1,
    });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x151311 });
    const windowMat = new THREE.MeshBasicMaterial({ color: 0x080e13 });

    // TERRAIN
    const groundGeo = new THREE.PlaneGeometry(1000, 750, 40, 40);
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2;
    const positions = groundGeo.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getY(i);
      const noise = Math.sin(x * 0.025) * 2 + Math.cos(z * 0.03) * 2;
      positions.setZ(i, noise);
    }
    groundGeo.computeVertexNormals();
    scene.add(ground);

    // CENTRAL POND
    const pondGeo = new THREE.CircleGeometry(105, 64);
    const pond = new THREE.Mesh(pondGeo, waterMat);
    pond.rotation.x = -Math.PI / 2;
    pond.scale.set(1.35, 0.85, 1);
    pond.position.set(0, 1, 0);
    scene.add(pond);

    // POND SHORE
    const shoreGeo = new THREE.RingGeometry(110, 135, 64);
    const shore = new THREE.Mesh(shoreGeo, shoreMat);
    shore.rotation.x = -Math.PI / 2;
    shore.scale.set(1.35, 0.85, 1);
    shore.position.y = 0.5;
    scene.add(shore);

    // ROADS
    const extraGeometries: THREE.BufferGeometry[] = [groundGeo, pondGeo, shoreGeo];
    const extraMaterials: THREE.Material[] = [
      groundMat,
      waterMat,
      shoreMat,
      roadMat,
      doorMat,
      windowMat,
    ];

    const createRoad = (points: Array<[number, number]>, roadWidth = 14) => {
      const curve = new THREE.CatmullRomCurve3(
        points.map((p) => new THREE.Vector3(p[0], 1, p[1]))
      );
      const geometry = new THREE.TubeGeometry(curve, 100, roadWidth / 2, 5, false);
      extraGeometries.push(geometry);
      const road = new THREE.Mesh(geometry, roadMat);
      scene.add(road);
    };

    createRoad(
      [
        [-480, 250],
        [-300, 180],
        [-150, 80],
        [0, 150],
        [200, 210],
        [480, 180],
      ],
      18
    );
    createRoad(
      [
        [-450, -200],
        [-250, -150],
        [-100, -220],
        [150, -180],
        [400, -240],
      ],
      14
    );

    // HAUNTED HOUSES
    const wallMaterials = [
      0x61574c,
      0x494743,
      0x665449,
      0x373c3c,
      0x51413e,
      0x756658,
    ].map((c) => {
      const m = new THREE.MeshStandardMaterial({ color: c, roughness: 1 });
      extraMaterials.push(m);
      return m;
    });
    const roofMaterials = [0x292626, 0x3b2928, 0x393b3b, 0x211f22].map((c) => {
      const m = new THREE.MeshStandardMaterial({ color: c, roughness: 1 });
      extraMaterials.push(m);
      return m;
    });

    const createHouse = (x: number, z: number, scale = 1, seed = 0) => {
      const group = new THREE.Group();
      const wallMat = wallMaterials[seed % wallMaterials.length];
      const roofMat = roofMaterials[seed % roofMaterials.length];

      const w = 22 * scale;
      const h = 15 * scale;
      const d = 19 * scale;

      const wallsGeo = new THREE.BoxGeometry(w, h, d);
      const walls = new THREE.Mesh(wallsGeo, wallMat);
      walls.position.y = h / 2;
      group.add(walls);

      const roofGeo = new THREE.ConeGeometry(w * 0.85, 11 * scale, 4);
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.y = h + 5 * scale;
      roof.rotation.y = Math.PI / 4;
      group.add(roof);

      const doorGeo = new THREE.BoxGeometry(4 * scale, 9 * scale, 0.5 * scale);
      const door = new THREE.Mesh(doorGeo, doorMat);
      door.position.set(0, 4.5 * scale, d / 2 + 0.3);
      group.add(door);

      const winGeo = new THREE.BoxGeometry(4 * scale, 4 * scale, 0.5 * scale);
      for (const side of [-1, 1]) {
        const win = new THREE.Mesh(winGeo, windowMat);
        win.position.set(side * 7 * scale, h * 0.65, d / 2 + 0.3);
        group.add(win);
      }

      extraGeometries.push(wallsGeo, roofGeo, doorGeo, winGeo);

      if (seed % 4 === 0) {
        const lamp = new THREE.PointLight(0x9b3020, 8, 45);
        lamp.position.set(0, h, d / 2 + 3);
        group.add(lamp);
      }

      group.position.set(x, 0, z);
      group.rotation.y = (seed % 8) * 0.35;
      scene.add(group);
    };

    let houseSeed = 0;
    for (let x = -430; x <= 430; x += 95) {
      for (let z = -300; z <= 300; z += 100) {
        const distance = Math.sqrt(x * x + z * z);
        if (distance < 175) continue;
        const offsetX = Math.sin(x * 0.1 + z) * 22;
        const offsetZ = Math.cos(z * 0.1 + x) * 22;
        createHouse(x + offsetX, z + offsetZ, 0.75 + (houseSeed % 4) * 0.12, houseSeed);
        houseSeed++;
      }
    }

    // TREES: INSTANCED FOR MOBILE PERFORMANCE
    const trunkGeometry = new THREE.CylinderGeometry(1.5, 2.5, 18, 5);
    const leafGeometry = new THREE.ConeGeometry(10, 27, 6);
    const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x34291f });
    const leafMaterial = new THREE.MeshStandardMaterial({ color: 0x263e29, roughness: 1 });
    extraGeometries.push(trunkGeometry, leafGeometry);
    extraMaterials.push(trunkMaterial, leafMaterial);

    const treeCount = 650;
    const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, treeCount);
    const leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, treeCount);
    const dummy = new THREE.Object3D();

    let placed = 0;
    for (let i = 0; i < treeCount * 3 && placed < treeCount; i++) {
      const angle = i * 2.39996;
      const radius = 155 + Math.sqrt(i) * 12;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius * 0.75;
      if (Math.abs(x) > 490 || Math.abs(z) > 360) continue;

      const s = 0.8 + (i % 5) * 0.1;
      dummy.position.set(x, 9, z);
      dummy.rotation.y = angle;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      trunks.setMatrixAt(placed, dummy.matrix);

      dummy.position.y = 28;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      leaves.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    trunks.count = placed;
    leaves.count = placed;
    scene.add(trunks, leaves);

    // SMALL BUSHES AROUND POND
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x34462b });
    extraMaterials.push(bushMat);
    for (let i = 0; i < 65; i++) {
      const a = i * 0.618 * Math.PI;
      const r = 120 + (i % 8) * 5;
      const bushGeo = new THREE.DodecahedronGeometry(4 + (i % 3), 0);
      extraGeometries.push(bushGeo);
      const bush = new THREE.Mesh(bushGeo, bushMat);
      bush.position.set(Math.cos(a) * r * 1.3, 3, Math.sin(a) * r * 0.85);
      scene.add(bush);
    }

    // ANIMATION
    let animationId = 0;
    const animate = () => {
      animationId = requestAnimationFrame(animate);
      const t = performance.now() * 0.001;
      waterMat.opacity = 0.88 + Math.sin(t * 0.8) * 0.04;
      redLight.intensity = 65 + Math.sin(t * 2.2) * 18;
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const resize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(container);
    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(animationId);
      ro.disconnect();
      window.removeEventListener('resize', resize);
      controls.dispose();
      extraGeometries.forEach((g) => g.dispose());
      extraMaterials.forEach((m) => m.dispose());
      renderer.dispose();
      cameraRef.current = null;
      controlsRef.current = null;
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="নাইঘর গ্রাম 3D Map"
      className="fixed inset-0 z-50 flex flex-col bg-[#111820] select-none"
    >
      {/* Top Safe-Area Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 bg-[#080b10]/95 px-3 py-1.5 sm:py-2"
        style={{
          paddingTop: 'max(0.375rem, env(safe-area-inset-top))',
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <Trees className="h-4 w-4 shrink-0 text-[#d63c3c]" />
          <div className="min-w-0">
            <h2 className="truncate font-display text-sm font-bold tracking-wide text-[#eceef2]">
              নাইঘর গ্রাম
            </h2>
            <p className="hidden text-[10px] text-[#9aa3b2] sm:block">
              Haunted Village · 3D Map Preview
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className={`h-7 border px-2 text-[10px] font-semibold tracking-wider uppercase transition-colors sm:h-8 sm:px-2.5 ${
                preset === key
                  ? 'border-[#b82929]/80 bg-[#1e1011] text-white'
                  : 'border-white/14 bg-[#0f141c] text-[#cbd5e1] hover:border-white/35'
              }`}
            >
              {key === 'aerial' ? (
                <span className="inline-flex items-center gap-1">
                  <Compass className="h-3 w-3" /> {CAMERA_PRESETS[key].label}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <Eye className="h-3 w-3" /> {CAMERA_PRESETS[key].label}
                </span>
              )}
            </button>
          ))}
          <button
            type="button"
            onClick={() => applyPreset('aerial')}
            aria-label="Reset camera"
            title="Reset camera"
            className="flex h-7 w-7 items-center justify-center border border-white/14 bg-[#0f141c] text-[#cbd5e1] hover:border-white/35 sm:h-8 sm:w-8"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close নাইঘর গ্রাম"
              className="flex h-7 items-center gap-1 border border-[#b82929]/65 bg-[#9b2121] px-2.5 text-[10px] font-bold tracking-wider text-white uppercase hover:bg-[#b82929] sm:h-8 sm:px-3"
            >
              <X className="h-3.5 w-3.5" />
              <span>Close</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive 3D Viewport */}
      <div ref={mountRef} className="relative min-h-0 w-full flex-1 overflow-hidden bg-[#111820]" />

      {/* Subtle Bottom Hint */}
      <div
        className="pointer-events-none fixed bottom-2 left-1/2 -translate-x-1/2 border border-white/12 bg-[#080b10]/82 px-3 py-1 text-[10px] tracking-wider text-[#cbd5e1]"
        style={{ bottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        Drag to rotate · Pinch / Scroll to zoom · নাইঘর গ্রাম
      </div>
    </div>
  );
};

export default HauntedVillage3D;
