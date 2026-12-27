import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { registerExternalCharacterGLB, type HumanoidRig } from './humanoidRig';

export const HERO_GLB_URL = '/models/feni_hero_survivor.glb';

export const HERO_ANIMATION_NAMES = [
  'Idle',
  'Walk',
  'Run',
  'Sprint',
  'Jump',
  'Land',
  'Crouch',
  'Aim',
  'Shoot',
  'Reload',
  'Death',
] as const;

export type HeroAnimationName = (typeof HERO_ANIMATION_NAMES)[number];

export interface LoadedHeroGLBInfo {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  animationNames: string[];
  jointCount: number;
  meshCount: number;
}

let cachedPromise: Promise<LoadedHeroGLBInfo | null> | null = null;
let cachedInfo: LoadedHeroGLBInfo | null = null;

export function getLoadedHeroGLBInfo(): LoadedHeroGLBInfo | null {
  return cachedInfo;
}

/**
 * Non-blocking preload of the production rigged/animated GLB character asset.
 * Registers the loaded scene into humanoidRig's external character registry cleanly.
 */
export function preloadHeroCharacterGLB(): Promise<LoadedHeroGLBInfo | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (cachedPromise) return cachedPromise;

  cachedPromise = new Promise((resolve) => {
    const loader = new GLTFLoader();
    loader.load(
      HERO_GLB_URL,
      (gltf) => {
        let meshCount = 0;
        let jointCount = 0;
        gltf.scene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            meshCount++;
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
          if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
            const sk = obj as THREE.SkinnedMesh;
            if (sk.skeleton && sk.skeleton.bones.length > jointCount) {
              jointCount = sk.skeleton.bones.length;
            }
          }
        });
        registerExternalCharacterGLB('vex', gltf.scene);
        const info: LoadedHeroGLBInfo = {
          scene: gltf.scene,
          animations: gltf.animations,
          animationNames: gltf.animations.map((c) => c.name),
          jointCount,
          meshCount,
        };
        cachedInfo = info;
        resolve(info);
      },
      undefined,
      () => {
        // Non-fatal: procedural sculpted HumanoidRig remains active with full animations
        resolve(null);
      }
    );
  });

  return cachedPromise;
}

/**
 * Downloads the prebuilt rigged & animated glTF 2.0 binary directly from /models/.
 */
export function downloadStaticHeroGLB(filename = 'feni_hero_survivor.glb'): void {
  if (typeof document === 'undefined') return;
  const a = document.createElement('a');
  a.href = HERO_GLB_URL;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Exports any live customized HumanoidRig instance to a downloadable .glb file using GLTFExporter.
 */
export function exportLiveRigToGLB(
  rig: HumanoidRig,
  filename = 'dlb_custom_survivor.glb'
): Promise<boolean> {
  if (typeof document === 'undefined') return Promise.resolve(false);
  return new Promise((resolve) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      rig.root,
      (result) => {
        if (!(result instanceof ArrayBuffer)) {
          resolve(false);
          return;
        }
        const blob = new Blob([result], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        resolve(true);
      },
      () => resolve(false),
      { binary: true }
    );
  });
}
