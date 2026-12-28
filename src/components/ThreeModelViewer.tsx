import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { ChevronDown, ChevronUp, Download, RotateCcw } from 'lucide-react';
import {
  buildRainierAk3D,
  RAINIER_AK_FINISHES,
  type RainierAkBuild,
  type RainierAkFinishId,
} from '../game/rainierAk3D';
import {
  ADAM_OUTFIT_PRESETS,
  buildAdamCharacter3D,
  type AdamOutfitId,
  type AdamPoseId,
  type AdamRigBuild,
} from '../game/adamCharacter3D';

export type ThreeModelViewerMode = 'rainier_ak' | 'adam';

interface ThreeModelViewerProps {
  mode: ThreeModelViewerMode;
}

interface CameraPreset {
  id: string;
  label: string;
  pos: [number, number, number];
  target: [number, number, number];
}

const AK_PRESETS: CameraPreset[] = [
  { id: 'hero', label: '3/4', pos: [1.35, 0.36, 1.05], target: [0, 0.02, -0.02] },
  { id: 'side', label: 'Side', pos: [1.85, 0.08, 0.0], target: [0, 0.0, -0.02] },
  { id: 'ads', label: 'ADS', pos: [0.0, 0.24, 1.15], target: [0, 0.14, -0.35] },
  { id: 'top', label: 'Top', pos: [0.0, 1.9, 0.25], target: [0, 0.0, -0.02] },
];

const ADAM_PRESETS: CameraPreset[] = [
  { id: 'hero', label: 'Full', pos: [1.5, 1.38, 2.55], target: [0, 0.96, 0] },
  { id: 'face', label: 'Head', pos: [0.42, 1.62, 0.98], target: [0, 1.54, 0] },
  { id: 'back', label: 'Back', pos: [-1.15, 1.45, -2.25], target: [0, 1.02, 0] },
  { id: 'low', label: 'Low', pos: [1.1, 0.65, 2.15], target: [0, 0.95, 0] },
];

// Pre-allocated math helpers (zero GC inside render loop)
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.3)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const ThreeModelViewer: React.FC<ThreeModelViewerProps> = ({ mode }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Shared UI states
  const [dockOpen, setDockOpen] = useState(true);
  const [autoSpin, setAutoSpin] = useState(true);
  const [exportStatus, setExportStatus] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');

  // AK states
  const [akFinish, setAkFinish] = useState<RainierAkFinishId>('bloodline');
  const [suppressor, setSuppressor] = useState(false);
  const [optic, setOptic] = useState(true);

  // Adam states
  const [adamOutfit, setAdamOutfit] = useState<AdamOutfitId>('blood_ops');
  const [adamPose, setAdamPose] = useState<AdamPoseId>('idle');
  const [adamWeapon, setAdamWeapon] = useState(true);

  // Imperative handles stored in refs so UI state updates never tear down WebGL canvas
  const akRef = useRef<RainierAkBuild | null>(null);
  const adamRef = useRef<AdamRigBuild | null>(null);
  const exportRootRef = useRef<THREE.Object3D | null>(null);
  const cameraPresetRef = useRef<CameraPreset | null>(null);
  const autoSpinRef = useRef(autoSpin);
  const adamPoseRef = useRef(adamPose);
  const firePulseRef = useRef(0);

  autoSpinRef.current = autoSpin;
  adamPoseRef.current = adamPose;

  useEffect(() => {
    akRef.current?.applyFinish(akFinish);
  }, [akFinish]);

  useEffect(() => {
    akRef.current?.setSuppressor(suppressor);
  }, [suppressor]);

  useEffect(() => {
    akRef.current?.setOptic(optic);
  }, [optic]);

  useEffect(() => {
    adamRef.current?.applyOutfit(adamOutfit);
  }, [adamOutfit]);

  useEffect(() => {
    adamRef.current?.setWeaponVisible(adamWeapon);
  }, [adamWeapon]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c0f14);
    scene.fog = new THREE.FogExp2(0x0c0f14, mode === 'rainier_ak' ? 0.12 : 0.085);

    const defaultPreset = mode === 'rainier_ak' ? AK_PRESETS[0] : ADAM_PRESETS[0];
    const camera = new THREE.PerspectiveCamera(mode === 'rainier_ak' ? 38 : 40, width / height, 0.05, 40);
    camera.position.set(...defaultPreset.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

    // Procedural Studio Environment Reflection (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Balanced 3-point warm/cool studio lighting rig (max 1 shadow caster)
    const hemi = new THREE.HemisphereLight(0x9fb8d8, 0x1a1516, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dd, 2.3);
    keyLight.position.set(3.2, 4.8, 3.6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 14;
    const d = 2.4;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const coolRim = new THREE.DirectionalLight(0x7fa9d9, 1.05);
    coolRim.position.set(-3.2, 2.5, -2.6);
    scene.add(coolRim);

    const redAccent = new THREE.DirectionalLight(0xc93131, 0.65);
    redAccent.position.set(2.2, 1.4, -3.0);
    scene.add(redAccent);

    // Studio floor pedestal & contact shadow
    const pedestalGroup = new THREE.Group();
    const baseGeo = new THREE.CylinderGeometry(
      mode === 'rainier_ak' ? 1.15 : 0.95,
      mode === 'rainier_ak' ? 1.24 : 1.04,
      0.06,
      48
    );
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x141820,
      metalness: 0.45,
      roughness: 0.58,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = mode === 'rainier_ak' ? -0.45 : -0.03;
    baseMesh.receiveShadow = true;
    pedestalGroup.add(baseMesh);

    const ringGeo = new THREE.TorusGeometry(
      mode === 'rainier_ak' ? 1.15 : 0.95,
      0.008,
      8,
      64
    );
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xb82929,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.65,
      roughness: 0.3,
      metalness: 0.6,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = mode === 'rainier_ak' ? -0.42 : 0.002;
    pedestalGroup.add(ringMesh);

    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(mode === 'rainier_ak' ? 1.9 : 1.45, mode === 'rainier_ak' ? 1.2 : 1.45),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.58,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = mode === 'rainier_ak' ? -0.415 : 0.004;
    pedestalGroup.add(shadowPlane);

    scene.add(pedestalGroup);

    // Mount requested Three.js procedural hero asset
    let turntable = new THREE.Group();
    scene.add(turntable);

    if (mode === 'rainier_ak') {
      const ak = buildRainierAk3D(akFinish, maxAnisotropy);
      ak.setSuppressor(suppressor);
      ak.setOptic(optic);
      turntable.add(ak.group);
      akRef.current = ak;
      exportRootRef.current = ak.group;
    } else {
      const adam = buildAdamCharacter3D(adamOutfit, maxAnisotropy);
      adam.setWeaponVisible(adamWeapon);
      turntable.add(adam.root);
      adamRef.current = adam;
      exportRootRef.current = adam.root;
    }

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...defaultPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = mode === 'rainier_ak' ? 0.65 : 0.72;
    controls.maxDistance = mode === 'rainier_ak' ? 3.8 : 4.8;
    controls.maxPolarAngle = Math.PI * 0.54;
    controls.update();

    const onControlStart = () => {
      cameraPresetRef.current = null;
    };
    controls.addEventListener('start', onControlStart);

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Responsive resizing via ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 1);
        const h = Math.max(Math.floor(entry.contentRect.height), 1);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // Render loop with proper software-WebGL pacing
    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      // Smooth damped camera preset transitions
      const activePreset = cameraPresetRef.current;
      if (activePreset) {
        _targetPos.set(...activePreset.pos);
        _targetLook.set(...activePreset.target);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 6.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 6.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 6.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 6.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 6.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 6.5, dt);

        if (
          camera.position.distanceToSquared(_targetPos) < 0.0004 &&
          controls.target.distanceToSquared(_targetLook) < 0.0004
        ) {
          cameraPresetRef.current = null;
        }
      }

      if (autoSpinRef.current && !activePreset) {
        turntable.rotation.y += dt * (mode === 'rainier_ak' ? 0.36 : 0.28);
      }

      // Subject animation
      if (mode === 'rainier_ak' && akRef.current) {
        const ak = akRef.current;
        ak.group.position.y = Math.sin(elapsed * 1.8) * 0.018;

        if (firePulseRef.current > 0) {
          firePulseRef.current = Math.max(0, firePulseRef.current - dt * 5.2);
          const p = firePulseRef.current;
          ak.parts.boltGroup.position.z = p * 0.095;
          ak.parts.trigger.rotation.x = -0.32 - p * 0.38;
          ak.group.rotation.x = p * 0.055;
          ak.group.position.z = p * 0.04;
          ak.parts.muzzleFlash.visible = p > 0.62;
          ak.parts.muzzleFlash.rotation.z = elapsed * 24;
        } else {
          ak.parts.boltGroup.position.z = 0;
          ak.parts.trigger.rotation.x = -0.32;
          ak.group.rotation.x = 0;
          ak.group.position.z = 0;
          ak.parts.muzzleFlash.visible = false;
        }
      } else if (mode === 'adam' && adamRef.current) {
        adamRef.current.updatePose(adamPoseRef.current, elapsed, dt);
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      akRef.current?.dispose();
      akRef.current = null;
      adamRef.current?.dispose();
      adamRef.current = null;
      exportRootRef.current = null;
      baseGeo.dispose();
      baseMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      shadowPlane.geometry.dispose();
      (shadowPlane.material as THREE.Material).dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Mount once per viewer mode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const handlePreset = (preset: CameraPreset) => {
    setAutoSpin(false);
    cameraPresetRef.current = preset;
  };

  const handleReset = () => {
    const preset = mode === 'rainier_ak' ? AK_PRESETS[0] : ADAM_PRESETS[0];
    cameraPresetRef.current = preset;
    setAutoSpin(true);
  };

  const handleExportGlb = () => {
    const rootObj = exportRootRef.current;
    if (!rootObj || exportStatus === 'busy') return;
    setExportStatus('busy');
    const exporter = new GLTFExporter();
    exporter.parse(
      rootObj,
      (result) => {
        if (!(result instanceof ArrayBuffer)) {
          setExportStatus('error');
          return;
        }
        const blob = new Blob([result], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = mode === 'rainier_ak' ? 'rainier_ak_threejs.glb' : 'adam_survivor_threejs.glb';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        setExportStatus('done');
        window.setTimeout(() => setExportStatus('idle'), 2200);
      },
      () => {
        setExportStatus('error');
        window.setTimeout(() => setExportStatus('idle'), 2500);
      },
      { binary: true }
    );
  };

  const presets = mode === 'rainier_ak' ? AK_PRESETS : ADAM_PRESETS;

  return (
    <div className="relative h-[56dvh] min-h-[240px] w-full overflow-hidden border border-[#b82929]/45 bg-[#0c0f14] select-none sm:h-[58dvh]">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Minimal top-left title badge */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-2 border border-white/15 bg-[#0b0e13]/88 px-2.5 py-1 text-[10px] font-medium tracking-wider text-[#eceef2] uppercase">
        <span className="h-2 w-2 bg-[#b82929]" />
        {mode === 'rainier_ak' ? 'RAINIER AK · Three.js PBR' : 'Adam · Three.js Rig'}
      </div>

      {/* Collapsible bottom control dock */}
      <div className="absolute bottom-2.5 left-1/2 flex w-[calc(100%-20px)] max-w-[780px] -translate-x-1/2 flex-col items-center">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="mb-1 flex items-center gap-1 border border-white/15 bg-[#0b0e13]/92 px-2.5 py-0.5 text-[10px] font-medium tracking-wide text-[#cbd5e1] hover:border-white/35 hover:text-white"
        >
          {dockOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          {dockOpen ? 'Hide Controls' : 'Show Controls'}
        </button>

        {dockOpen && (
          <div className="no-scrollbar flex w-full items-center justify-between gap-2 overflow-x-auto border border-white/15 bg-[#0b0e13]/92 px-2.5 py-1.5 text-[10px]">
            {/* Camera presets */}
            <div className="flex shrink-0 items-center gap-1">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePreset(p)}
                  className="border border-white/12 bg-[#141922] px-2 py-1 text-[#d1d5db] hover:border-[#b82929] hover:text-white"
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleReset}
                title="Reset View"
                className="flex h-6 w-6 items-center justify-center border border-white/12 bg-[#141922] text-[#cbd5e1] hover:border-white/40 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>

            <div className="h-4 w-px shrink-0 bg-white/15" />

            {/* Mode-specific finishes & toggles */}
            {mode === 'rainier_ak' ? (
              <div className="flex shrink-0 items-center gap-1.5">
                {RAINIER_AK_FINISHES.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAkFinish(f.id)}
                    title={f.label}
                    aria-label={f.label}
                    className={`h-5 w-5 border transition-colors ${
                      akFinish === f.id ? 'border-white scale-105' : 'border-white/25'
                    }`}
                    style={{ backgroundColor: f.swatch }}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => setSuppressor((v) => !v)}
                  className={`border px-2 py-1 ${
                    suppressor
                      ? 'border-[#b82929] bg-[#b82929]/25 text-white'
                      : 'border-white/12 bg-[#141922] text-[#9aa3b2]'
                  }`}
                >
                  Suppressor
                </button>
                <button
                  type="button"
                  onClick={() => setOptic((v) => !v)}
                  className={`border px-2 py-1 ${
                    optic
                      ? 'border-[#b82929] bg-[#b82929]/25 text-white'
                      : 'border-white/12 bg-[#141922] text-[#9aa3b2]'
                  }`}
                >
                  Optic
                </button>
                <button
                  type="button"
                  onClick={() => {
                    firePulseRef.current = 1;
                  }}
                  className="border border-[#b82929] bg-[#8f1d1d] px-2.5 py-1 font-semibold text-white hover:bg-[#b82929]"
                >
                  Cycle Bolt
                </button>
              </div>
            ) : (
              <div className="flex shrink-0 items-center gap-1.5">
                {ADAM_OUTFIT_PRESETS.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setAdamOutfit(o.id)}
                    title={o.label}
                    aria-label={o.label}
                    className={`h-5 w-5 border transition-colors ${
                      adamOutfit === o.id ? 'border-white scale-105' : 'border-white/25'
                    }`}
                    style={{ backgroundColor: o.swatch }}
                  />
                ))}
                {(['idle', 'aim', 'walk', 'salute'] as const).map((pose) => (
                  <button
                    key={pose}
                    type="button"
                    onClick={() => setAdamPose(pose)}
                    className={`border px-2 py-1 capitalize ${
                      adamPose === pose
                        ? 'border-[#b82929] bg-[#b82929]/25 text-white'
                        : 'border-white/12 bg-[#141922] text-[#9aa3b2]'
                    }`}
                  >
                    {pose}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setAdamWeapon((v) => !v)}
                  className={`border px-2 py-1 ${
                    adamWeapon
                      ? 'border-[#b82929] bg-[#b82929]/25 text-white'
                      : 'border-white/12 bg-[#141922] text-[#9aa3b2]'
                  }`}
                >
                  AK
                </button>
              </div>
            )}

            <div className="h-4 w-px shrink-0 bg-white/15" />

            {/* Spin + GLB Export */}
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAutoSpin((v) => !v)}
                className={`border px-2 py-1 ${
                  autoSpin
                    ? 'border-white/35 bg-white/12 text-white'
                    : 'border-white/12 bg-[#141922] text-[#9aa3b2]'
                }`}
              >
                Spin
              </button>
              <button
                type="button"
                onClick={handleExportGlb}
                className="flex items-center gap-1 border border-white/20 bg-[#18202c] px-2 py-1 text-[#eceef2] hover:border-white/45 hover:text-white"
              >
                <Download className="h-3 w-3" />
                {exportStatus === 'busy'
                  ? '...'
                  : exportStatus === 'done'
                    ? 'Saved'
                    : exportStatus === 'error'
                      ? 'Err'
                      : 'GLB'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
