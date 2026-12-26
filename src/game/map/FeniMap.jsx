import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { FENI_BOUNDS, TIME_PRESETS, GAME_HOOKS } from './feniConfig';
import { loadFeniGeoJSON } from './geojsonLoader';
import { createMapMaterials, disposeMapMaterials } from './materials';
import { buildChunkTerrainWater } from './terrainWater';
import { buildChunkBuildings, disposeChunkGroup } from './buildingGenerator';
import { buildChunkRoads } from './roadGenerator';
import { buildChunkVegetationAndHorror } from './vegetationHorror';
import { SpatialMapIndex } from './mapCollision';
import { worldToChunkKey } from './geoCoord';

const LAMP_POOL_SIZE = 6; // Android-safe reusable PointLight pool (never 1 light per building/lamp)

export default function FeniMap({
  timeOfDay = 'night',
  playerPositionRef,
  onMapReady,
  onCollisionIndexReady,
}) {
  const mountRef = useRef(null);
  const [status, setStatus] = useState('Loading Feni 5km OSM...');

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const preset = TIME_PRESETS[timeOfDay] || TIME_PRESETS.night;
    scene.background = new THREE.Color(preset.sky);
    scene.fog = new THREE.FogExp2(preset.fog, preset.fogDensity);

    const camera = new THREE.PerspectiveCamera(
      65,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.3,
      1400
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: false, // Android GPU optimization
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0x9bb0c9, preset.ambientIntensity);
    const sun = new THREE.DirectionalLight(preset.sunColor, preset.sunIntensity);
    sun.position.set(180, 260, 120);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(ambient, sun);

    // Reusable pooled streetlamp PointLights
    const lampPool = [];
    for (let i = 0; i < LAMP_POOL_SIZE; i++) {
      const light = new THREE.PointLight(0xffcf7d, 0, 26, 2);
      light.visible = false;
      scene.add(light);
      lampPool.push(light);
    }

    const materials = createMapMaterials();

    // Base ground (strictly neutral base ground when OSM data is absent — no fake city invented)
    const groundGeo = new THREE.PlaneGeometry(FENI_BOUNDS.sizeMeters, FENI_BOUNDS.sizeMeters);
    const groundMesh = new THREE.Mesh(groundGeo, materials.ground);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    const spatialIndex = new SpatialMapIndex(25);
    const builtChunks = new Map(); // key -> { group, lodLevel, lamps, anchors }
    let chunkDataMap = new Map();
    let disposed = false;

    const getAllActiveLamps = () => {
      const list = [];
      for (const entry of builtChunks.values()) {
        for (const l of entry.lamps) list.push(l);
      }
      return list;
    };

    const getAllActiveAnchors = () => {
      const list = [];
      for (const entry of builtChunks.values()) {
        for (const a of entry.anchors) list.push(a);
      }
      return list;
    };

    const updatePooledLamps = (px, pz) => {
      if (preset.lampIntensity <= 0.25) {
        for (const l of lampPool) l.visible = false;
        return;
      }
      const lamps = getAllActiveLamps();
      if (lamps.length === 0) {
        for (const l of lampPool) l.visible = false;
        return;
      }
      const nearest = lamps
        .map((pos) => ({ pos, dSq: (pos.x - px) ** 2 + (pos.z - pz) ** 2 }))
        .sort((a, b) => a.dSq - b.dSq)
        .slice(0, LAMP_POOL_SIZE);

      for (let i = 0; i < LAMP_POOL_SIZE; i++) {
        const light = lampPool[i];
        const entry = nearest[i];
        if (!entry) {
          light.visible = false;
          continue;
        }
        light.position.set(entry.pos.x, entry.pos.y, entry.pos.z);
        light.intensity = preset.lampIntensity;
        light.visible = true;
      }
    };

    loadFeniGeoJSON('/maps/Feni_5km.geojson')
      .then(({ chunks, stats }) => {
        if (disposed) return;
        chunkDataMap = chunks;
        setStatus(
          stats.hasOsmData
            ? `Feni OSM Ready (${stats.buildings} buildings, ${stats.roads} roads, ${stats.water} water)`
            : 'Base ground active (GeoJSON contains 0 OSM features)'
        );
        onMapReady?.({
          stats,
          lampPositions: getAllActiveLamps(),
          abandonedAnchors: getAllActiveAnchors(),
          hooks: GAME_HOOKS,
        });
      })
      .catch((err) => {
        if (disposed) return;
        console.warn(err);
        setStatus('Base ground active (place real OSM export at public/maps/Feni_5km.geojson)');
        onMapReady?.({
          stats: null,
          lampPositions: [],
          abandonedAnchors: [],
          hooks: GAME_HOOKS,
        });
      });

    onCollisionIndexReady?.(spatialIndex);

    const unloadChunk = (key) => {
      const entry = builtChunks.get(key);
      if (!entry) return;
      scene.remove(entry.group);
      disposeChunkGroup(entry.group);
      spatialIndex.removeChunk(key);
      builtChunks.delete(key);
    };

    const syncChunksAround = (px, pz) => {
      const centerKey = worldToChunkKey(px, pz);
      const [cx, cz] = centerKey.split(',').map(Number);
      const activeKeys = new Set();

      // Load only nearby ~1.5km radius chunks with LOD (never all 5km at once on mobile)
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 3; dz++) {
          const key = `${cx + dx},${cz + dz}`;
          activeKeys.add(key);
          const dist = Math.hypot(dx, dz);
          const lodLevel = dist <= 1 ? 0 : 1;
          const existing = builtChunks.get(key);
          if (existing && existing.lodLevel === lodLevel) continue;
          if (existing) unloadChunk(key);

          const data = chunkDataMap.get(key);
          if (!data) continue;

          const group = new THREE.Group();
          group.add(buildChunkTerrainWater(data, materials));
          group.add(buildChunkRoads(data.roads, materials));

          const colliders = [];
          const anchors = [];
          group.add(
            buildChunkBuildings(data.buildings, materials, colliders, {
              lodLevel,
              horrorHooks: anchors,
            })
          );
          for (const box of colliders) spatialIndex.addBox(box, key);

          const lamps = [];
          if (lodLevel === 0) {
            group.add(buildChunkVegetationAndHorror(data, materials, lamps));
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

    let rafId = 0;
    let lastChunkTick = 0;
    const animate = (now) => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);

      const p = playerPositionRef?.current || GAME_HOOKS.playerSpawn;
      if (now - lastChunkTick > 400) {
        lastChunkTick = now;
        syncChunksAround(p.x, p.z);
      }

      // Preview orbit camera when no external player controller drives the camera
      if (!playerPositionRef?.current) {
        const t = now * 0.00012;
        camera.position.set(p.x + Math.cos(t) * 42, 26, p.z + Math.sin(t) * 42);
        camera.lookAt(p.x, 1.8, p.z);
      } else {
        camera.position.set(p.x + 28, 22, p.z + 28);
        camera.lookAt(p.x, 1.8, p.z);
      }

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      for (const key of Array.from(builtChunks.keys())) unloadChunk(key);
      spatialIndex.clear();
      groundGeo.dispose();
      disposeMapMaterials(materials);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [timeOfDay, playerPositionRef, onMapReady, onCollisionIndexReady]);

  return (
    <div className="relative h-full w-full">
      <div ref={mountRef} className="h-full w-full" />
      <div className="pointer-events-none absolute top-2 left-2 rounded bg-black/70 px-2.5 py-1 text-xs text-white">
        {status}
      </div>
    </div>
  );
}
