import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FENI_BOUNDS, GAME_HOOKS, QUALITY_PRESETS, TIME_PRESETS } from './feniConfig';
import { createFlatDem, loadFeniDem } from './demLoader';
import { loadFeniGeoJSON, parseFeniGeoJSON } from './geojsonLoader';
import { createMapMaterials, disposeMapMaterials } from './materials';
import { buildChunkTerrainWater } from './terrainWater';
import { buildChunkBuildings, disposeChunkGroup } from './buildingGenerator';
import { buildChunkRoads } from './roadGenerator';
import { buildChunkVegetationAndHorror } from './vegetationHorror';
import { SpatialMapIndex } from './mapCollision';
import { worldToChunkKey } from './geoCoord';

const LAMP_POOL_SIZE = 6;

function detectSoftwareGl() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export default function FeniMap({
  timeOfDay = 'night',
  quality = 'medium',
  viewMode = 'aerial',
  customGeoJson = null,
  customDem = null,
  playerPositionRef,
  onMapReady,
  onCollisionIndexReady,
}) {
  const mountRef = useRef(null);
  const [status, setStatus] = useState('Checking Feni 5km OSM & DEM datasets...');

  const timeRef = useRef(timeOfDay);
  const qualityRef = useRef(quality);
  const viewModeRef = useRef(viewMode);
  const applyMoodFnRef = useRef(null);
  const rebuildWorldRef = useRef(null);
  const onMapReadyRef = useRef(onMapReady);
  const onCollisionRef = useRef(onCollisionIndexReady);
  const playerPosRef = useRef(playerPositionRef);

  useEffect(() => {
    onMapReadyRef.current = onMapReady;
  }, [onMapReady]);
  useEffect(() => {
    onCollisionRef.current = onCollisionIndexReady;
  }, [onCollisionIndexReady]);
  useEffect(() => {
    playerPosRef.current = playerPositionRef;
  }, [playerPositionRef]);
  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  useEffect(() => {
    timeRef.current = timeOfDay;
    applyMoodFnRef.current?.(timeOfDay);
  }, [timeOfDay]);

  useEffect(() => {
    qualityRef.current = quality;
    rebuildWorldRef.current?.('quality');
  }, [quality]);

  useEffect(() => {
    if (customGeoJson) {
      rebuildWorldRef.current?.('customGeoJson', customGeoJson);
    }
  }, [customGeoJson]);

  useEffect(() => {
    if (customDem) {
      rebuildWorldRef.current?.('customDem', customDem);
    }
  }, [customDem]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const qPresetInit = QUALITY_PRESETS[qualityRef.current] || QUALITY_PRESETS.medium;
    const tPresetInit = TIME_PRESETS[timeRef.current] || TIME_PRESETS.night;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(tPresetInit.sky);
    scene.fog = new THREE.FogExp2(tPresetInit.fog, tPresetInit.fogDensity);

    const camera = new THREE.PerspectiveCamera(
      62,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.25,
      1900
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = tPresetInit.exposure;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, qPresetInit.pixelRatioCap)
    );
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl && qPresetInit.shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Gradient sky dome matching time/weather mood seamlessly
    const skyGeo = new THREE.SphereGeometry(1650, 24, 14);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uZenith: { value: new THREE.Color(tPresetInit.sky) },
        uHorizon: { value: new THREE.Color(tPresetInit.horizon) },
        uFlash: { value: 0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform float uFlash;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.55));
          col += vec3(0.75, 0.85, 1.0) * uFlash;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // Balanced warm/cool outdoor rig
    const hemi = new THREE.HemisphereLight(tPresetInit.hemiSky, tPresetInit.hemiGround, tPresetInit.hemiIntensity);
    const sun = new THREE.DirectionalLight(tPresetInit.sunColor, tPresetInit.sunIntensity);
    sun.position.set(160, 240, 110);
    sun.castShadow = !isSoftwareGl && qPresetInit.shadows;
    sun.shadow.mapSize.set(qPresetInit.shadowSize, qPresetInit.shadowSize);
    sun.shadow.camera.left = -160;
    sun.shadow.camera.right = 160;
    sun.shadow.camera.top = 160;
    sun.shadow.camera.bottom = -160;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 650;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    scene.add(hemi, sun, sun.target);

    // Pooled streetlamp PointLights (zero per-building light spam)
    const lampPool = [];
    for (let i = 0; i < LAMP_POOL_SIZE; i++) {
      const light = new THREE.PointLight(0xffcf7d, 0, 32, 2);
      light.visible = false;
      scene.add(light);
      lampPool.push(light);
    }

    // Streaked rain curtains for monsoon storm preset
    const maxRain = isSoftwareGl ? 220 : 900;
    const rainPositions = new Float32Array(maxRain * 6);
    const streakLen = 1.8;
    for (let i = 0; i < maxRain; i++) {
      const x = (Math.random() - 0.5) * 140;
      const y = Math.random() * 48;
      const z = (Math.random() - 0.5) * 140;
      const b = i * 6;
      rainPositions[b] = x;
      rainPositions[b + 1] = y;
      rainPositions[b + 2] = z;
      rainPositions[b + 3] = x + 0.3;
      rainPositions[b + 4] = y - streakLen;
      rainPositions[b + 5] = z + 0.1;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xb2cde2,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.visible = Boolean(tPresetInit.rain);
    rainLines.frustumCulled = false;
    scene.add(rainLines);

    const maxAniso = isSoftwareGl ? 1 : Math.min(renderer.capabilities.getMaxAnisotropy(), qPresetInit.anisotropy);
    const materials = createMapMaterials(maxAniso, qualityRef.current === 'low');

    // Exact 5000m x 5000m Feni terrain mesh (flat 0m when no DEM file is loaded)
    const groundSegs = isSoftwareGl ? 40 : 96;
    const groundGeo = new THREE.PlaneGeometry(FENI_BOUNDS.sizeMeters, FENI_BOUNDS.sizeMeters, groundSegs, groundSegs);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMesh = new THREE.Mesh(groundGeo, materials.ground);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    const spatialIndex = new SpatialMapIndex(25);
    onCollisionRef.current?.(spatialIndex);

    const builtChunks = new Map();
    let chunkDataMap = new Map();
    let activeOsmStats = null;
    let activeLandmarks = [];
    let activeDem = createFlatDem();
    let disposed = false;
    let lightningCd = 6;
    let lightningFlash = 0;

    // Interactive orbit/zoom camera controls (zero external dependency)
    let orbitYaw = 0.65;
    let orbitPitch = 0.62;
    let orbitDist = 72;
    let dragging = false;
    let lastPtrX = 0;
    let lastPtrY = 0;

    const applyDemToGround = () => {
      const pos = groundGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setY(i, activeDem.sampleElevation(pos.getX(i), pos.getZ(i)));
      }
      pos.needsUpdate = true;
      groundGeo.computeVertexNormals();
    };

    const emitReady = () => {
      const lamps = [];
      const anchors = [];
      for (const entry of builtChunks.values()) {
        for (const l of entry.lamps) lamps.push(l);
        for (const a of entry.anchors) anchors.push(a);
      }
      onMapReadyRef.current?.({
        stats: activeOsmStats,
        dem: {
          hasDemData: activeDem.hasDemData,
          sourceLabel: activeDem.sourceLabel,
          minElevationM: activeDem.minElevationM,
          maxElevationM: activeDem.maxElevationM,
        },
        landmarks: activeLandmarks,
        lampPositions: lamps,
        abandonedAnchors: anchors,
        hooks: GAME_HOOKS,
      });
    };

    const applyMood = (modeKey) => {
      const preset = TIME_PRESETS[modeKey] || TIME_PRESETS.night;
      scene.background = new THREE.Color(preset.sky);
      scene.fog.color.setHex(preset.fog);
      scene.fog.density = preset.fogDensity;
      skyMat.uniforms.uZenith.value.setHex(preset.sky);
      skyMat.uniforms.uHorizon.value.setHex(preset.horizon);
      hemi.color.setHex(preset.hemiSky);
      hemi.groundColor.setHex(preset.hemiGround);
      hemi.intensity = preset.hemiIntensity;
      sun.color.setHex(preset.sunColor);
      sun.intensity = preset.sunIntensity;
      renderer.toneMappingExposure = preset.exposure;
      materials.setWetness(Boolean(preset.wet));
      rainLines.visible = Boolean(preset.rain);
    };
    applyMoodFnRef.current = applyMood;
    applyMood(timeRef.current);

    const unloadChunk = (key) => {
      const entry = builtChunks.get(key);
      if (!entry) return;
      scene.remove(entry.group);
      disposeChunkGroup(entry.group);
      spatialIndex.removeChunk(key);
      builtChunks.delete(key);
    };

    const updatePooledLamps = (px, pz) => {
      const preset = TIME_PRESETS[timeRef.current] || TIME_PRESETS.night;
      if (preset.lampIntensity <= 0.2) {
        for (const l of lampPool) l.visible = false;
        return;
      }
      const lamps = [];
      for (const entry of builtChunks.values()) {
        for (const l of entry.lamps) lamps.push(l);
      }
      const nearest = lamps
        .map((pos) => ({ pos, dSq: (pos.x - px) ** 2 + (pos.z - pz) ** 2 }))
        .sort((a, b) => a.dSq - b.dSq)
        .slice(0, LAMP_POOL_SIZE);

      for (let i = 0; i < LAMP_POOL_SIZE; i++) {
        const light = lampPool[i];
        const item = nearest[i];
        if (!item) {
          light.visible = false;
          continue;
        }
        light.position.set(item.pos.x, item.pos.y, item.pos.z);
        light.intensity = preset.lampIntensity;
        light.visible = true;
      }
    };

    const syncChunksAround = (px, pz, forceRebuild = false) => {
      if (forceRebuild) {
        for (const key of Array.from(builtChunks.keys())) unloadChunk(key);
      }
      const q = QUALITY_PRESETS[qualityRef.current] || QUALITY_PRESETS.medium;
      const centerKey = worldToChunkKey(px, pz);
      const [cx, cz] = centerKey.split(',').map(Number);
      const activeKeys = new Set();
      const sampleEl = activeDem.hasDemData ? activeDem.sampleElevation : null;

      for (let dx = -q.chunkRadius; dx <= q.chunkRadius; dx++) {
        for (let dz = -q.chunkRadius; dz <= q.chunkRadius; dz++) {
          const key = `${cx + dx},${cz + dz}`;
          activeKeys.add(key);
          const dist = Math.hypot(dx, dz);
          const lodLevel = dist <= 1.5 ? 0 : 1;
          const existing = builtChunks.get(key);
          if (existing && existing.lodLevel === lodLevel) continue;
          if (existing) unloadChunk(key);

          const data = chunkDataMap.get(key);
          if (!data) continue;

          const group = new THREE.Group();
          group.add(buildChunkTerrainWater(data, materials, sampleEl));
          group.add(buildChunkRoads(data.roads, materials, sampleEl));

          const colliders = [];
          const anchors = [];
          group.add(
            buildChunkBuildings(data.buildings, materials, colliders, {
              lodLevel,
              horrorHooks: anchors,
              sampleElevation: sampleEl,
            })
          );
          for (const box of colliders) spatialIndex.addBox(box, key);

          const lamps = [];
          if (lodLevel === 0) {
            group.add(
              buildChunkVegetationAndHorror(data, materials, lamps, {
                maxTrees: q.maxTreesPerChunk,
                streetProps: q.streetProps,
                sampleElevation: sampleEl,
              })
            );
          }

          scene.add(group);
          builtChunks.set(key, { group, lodLevel, lamps, anchors });
        }
      }

      for (const key of Array.from(builtChunks.keys())) {
        if (!activeKeys.has(key)) unloadChunk(key);
      }
      updatePooledLamps(px, pz);
    };

    const refreshStatus = () => {
      const osmLabel = activeOsmStats?.hasOsmData
        ? `OSM Loaded (${activeOsmStats.buildings} bldg: ${activeOsmStats.measuredHeights} measured / ${activeOsmStats.estimatedHeights} est, ${activeOsmStats.roads} roads, ${activeOsmStats.water + activeOsmStats.waterways} water)`
        : 'Base 5×5 km ground (no OSM GeoJSON loaded — import Feni_5km.geojson)';
      const demLabel = activeDem.hasDemData ? `DEM: ${activeDem.minElevationM}–${activeDem.maxElevationM}m` : 'DEM: Flat 0m';
      setStatus(`${osmLabel} · ${demLabel}`);
    };

    rebuildWorldRef.current = (reason, payload) => {
      if (disposed) return;
      if (reason === 'customGeoJson' && payload) {
        try {
          const parsed = parseFeniGeoJSON(payload.raw, payload.label || 'Uploaded GeoJSON');
          chunkDataMap = parsed.chunks;
          activeLandmarks = parsed.landmarks;
          activeOsmStats = parsed.stats;
        } catch (err) {
          setStatus(`GeoJSON error: ${err instanceof Error ? err.message : 'Invalid file'}`);
          return;
        }
      } else if (reason === 'customDem' && payload) {
        activeDem = payload;
        applyDemToGround();
      } else if (reason === 'quality') {
        const qp = QUALITY_PRESETS[qualityRef.current] || QUALITY_PRESETS.medium;
        renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, qp.pixelRatioCap));
        renderer.shadowMap.enabled = !isSoftwareGl && qp.shadows;
        sun.castShadow = !isSoftwareGl && qp.shadows;
      }
      const p = playerPosRef.current?.current || GAME_HOOKS.playerSpawn;
      syncChunksAround(p.x, p.z, true);
      refreshStatus();
      emitReady();
    };

    // Initial parallel fetch of optional hosted real-world GeoJSON & DEM (honest fallback if missing)
    Promise.all([
      loadFeniGeoJSON('/maps/Feni_5km.geojson').catch(() => null),
      loadFeniDem('/maps/Feni_DEM.json'),
    ]).then(([osmRes, demRes]) => {
      if (disposed) return;
      if (demRes) {
        activeDem = demRes;
        applyDemToGround();
      }
      if (osmRes) {
        chunkDataMap = osmRes.chunks;
        activeLandmarks = osmRes.landmarks;
        activeOsmStats = osmRes.stats;
      }
      const p = playerPosRef.current?.current || GAME_HOOKS.playerSpawn;
      syncChunksAround(p.x, p.z, true);
      refreshStatus();
      emitReady();
    });

    // Pointer / wheel orbit & zoom controls
    const onPointerDown = (e) => {
      dragging = true;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
    };
    const onPointerMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      orbitYaw -= dx * 0.0065;
      orbitPitch = Math.max(0.18, Math.min(1.25, orbitPitch + dy * 0.0055));
    };
    const onPointerUp = () => {
      dragging = false;
    };
    const onWheel = (e) => {
      e.preventDefault();
      orbitDist = Math.max(14, Math.min(260, orbitDist + e.deltaY * 0.12));
    };
    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const clock = new THREE.Clock();
    let frameId = 0;
    let lastChunkTick = 0;

    function afterDraw(cb) {
      const gl = renderer.getContext();
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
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

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;

      const p = playerPosRef.current?.current || GAME_HOOKS.playerSpawn;
      const groundY = activeDem.sampleElevation(p.x, p.z);
      p.y = groundY;

      if (performance.now() - lastChunkTick > 450) {
        lastChunkTick = performance.now();
        syncChunksAround(p.x, p.z, false);
      }

      // Water animation & storm rain/lightning cycle
      materials.updateWater(elapsed);
      const mood = TIME_PRESETS[timeRef.current] || TIME_PRESETS.night;
      if (mood.rain) {
        rainLines.position.set(p.x, groundY, p.z);
        const pos = rainGeo.attributes.position;
        const fall = dt * 36;
        for (let i = 0; i < maxRain; i++) {
          const i0 = i * 2;
          let y = pos.getY(i0) - fall;
          if (y < 0) y = 48;
          pos.setY(i0, y);
          pos.setY(i0 + 1, y - streakLen);
        }
        pos.needsUpdate = true;
        lightningCd -= dt;
        if (lightningCd <= 0) {
          lightningFlash = 0.85;
          lightningCd = 5.5 + Math.random() * 8;
        }
        lightningFlash = Math.max(0, lightningFlash - dt * 3.5);
      } else {
        lightningFlash = 0;
      }
      skyMat.uniforms.uFlash.value = lightningFlash;
      skyDome.position.set(p.x, groundY, p.z);

      // Dynamic tight shadow camera following player
      sun.position.set(p.x + 140, groundY + 210, p.z + 95);
      sun.target.position.set(p.x, groundY, p.z);
      sun.target.updateMatrixWorld();

      if (viewModeRef.current === 'walk') {
        const lx = -Math.sin(orbitYaw);
        const lz = -Math.cos(orbitYaw);
        camera.position.set(p.x, groundY + 1.72, p.z);
        camera.lookAt(p.x + lx * 16, groundY + 1.65 - (orbitPitch - 0.6) * 10, p.z + lz * 16);
      } else {
        const dist = orbitDist;
        const cx = p.x + Math.sin(orbitYaw) * Math.cos(orbitPitch) * dist;
        const cy = groundY + Math.max(4, Math.sin(orbitPitch) * dist);
        const cz = p.z + Math.cos(orbitYaw) * Math.cos(orbitPitch) * dist;
        camera.position.set(cx, cy, cz);
        camera.lookAt(p.x, groundY + 2.0, p.z);
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      for (const key of Array.from(builtChunks.keys())) unloadChunk(key);
      spatialIndex.clear();
      groundGeo.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      if (scene.environment) {
        scene.environment.dispose();
        scene.environment = null;
      }
      disposeMapMaterials(materials);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative h-full w-full select-none">
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      <div className="pointer-events-none absolute top-2 left-2 max-w-[82vw] border border-white/15 bg-[#070b14]/90 px-2.5 py-1 text-[11px] text-[#e2e8f0]">
        {status}
      </div>
      <div className="pointer-events-none absolute bottom-2 right-2 border border-white/10 bg-[#070b14]/85 px-2 py-0.5 text-[10px] text-[#94a3b8]">
        {FENI_BOUNDS.attribution}
      </div>
    </div>
  );
}
