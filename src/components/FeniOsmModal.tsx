import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Check, Compass, Mountain, Upload, X, Eye, Footprints } from 'lucide-react';
import FeniMap, { type FeniLandmark, type FeniMapReadyPayload } from '../game/map/FeniMap.jsx';
import { FENI_BOUNDS, buildFeniOverpassQuery } from '../game/map/feniConfig';
import { worldToLonLat } from '../game/map/geoCoord';
import { createDemFromGrid, loadDemFromImageFile } from '../game/map/demLoader';

type TimeOfDay = 'day' | 'foggy_dawn' | 'evening' | 'night' | 'storm';
type QualityTier = 'low' | 'medium' | 'high' | 'ultra';

interface SpatialResolver {
  resolveCircle: (x: number, z: number, radius?: number) => { x: number; z: number };
}

interface FeniOsmModalProps {
  onClose: () => void;
}

export const FeniOsmModal: React.FC<FeniOsmModalProps> = ({ onClose }) => {
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('night');
  const [quality, setQuality] = useState<QualityTier>('medium');
  const [viewMode, setViewMode] = useState<'aerial' | 'walk'>('aerial');
  const [customGeoJson, setCustomGeoJson] = useState<{ raw: unknown; label: string } | null>(null);
  const [customDem, setCustomDem] = useState<{
    hasDemData: boolean;
    sourceLabel: string;
    width: number;
    height: number;
    minElevationM: number;
    maxElevationM: number;
    sampleElevation: (x: number, z: number) => number;
  } | null>(null);
  const [landmarks, setLandmarks] = useState<FeniLandmark[]>([]);
  const [importMsg, setImportMsg] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const playerPositionRef = useRef<{ x: number; y: number; z: number }>({ x: 0, y: 0, z: 0 });
  const spatialIndexRef = useRef<SpatialResolver | null>(null);
  const geoInputRef = useRef<HTMLInputElement>(null);
  const demInputRef = useRef<HTMLInputElement>(null);

  const [coords, setCoords] = useState({
    x: 0,
    z: 0,
    y: 0,
    lat: FENI_BOUNDS.center.lat,
    lon: FENI_BOUNDS.center.lon,
  });

  const handleCollisionReady = useCallback((idx: SpatialResolver) => {
    spatialIndexRef.current = idx;
  }, []);

  const handleMapReady = useCallback((payload: FeniMapReadyPayload) => {
    setLandmarks(payload.landmarks || []);
  }, []);

  const handleGeoUpload = async (file: File) => {
    try {
      const text = await file.text();
      const raw = JSON.parse(text);
      if (!raw || raw.type !== 'FeatureCollection' || !Array.isArray(raw.features)) {
        setImportMsg('Invalid file: expected GeoJSON FeatureCollection.');
        return;
      }
      setCustomGeoJson({ raw, label: file.name });
      setImportMsg(`Imported ${raw.features.length} real OSM features from ${file.name}`);
    } catch {
      setImportMsg('Failed to parse GeoJSON file.');
    }
  };

  const handleDemUpload = async (file: File) => {
    try {
      if (file.name.toLowerCase().endsWith('.json')) {
        const raw = JSON.parse(await file.text());
        const dem = createDemFromGrid(raw, file.name);
        setCustomDem(dem);
        setImportMsg(`Loaded DEM grid (${dem.minElevationM}m–${dem.maxElevationM}m) from ${file.name}`);
      } else {
        const dem = await loadDemFromImageFile(file, 0, 35);
        setCustomDem(dem);
        setImportMsg(`Loaded grayscale heightmap from ${file.name} (0–35m range)`);
      }
    } catch (err) {
      setImportMsg(`DEM import failed: ${err instanceof Error ? err.message : 'invalid format'}`);
    }
  };

  const copyOverpassQuery = async () => {
    try {
      await navigator.clipboard.writeText(buildFeniOverpassQuery(FENI_BOUNDS));
      setCopied(true);
      setImportMsg('Copied Overpass QL query — paste at overpass-turbo.eu & export GeoJSON.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setImportMsg('Clipboard unavailable. BBox: 22.98432, 91.37205, 23.02928, 91.42095');
    }
  };

  const jumpToLandmark = (lm: FeniLandmark) => {
    playerPositionRef.current.x = lm.x;
    playerPositionRef.current.z = lm.z;
  };

  useEffect(() => {
    const keys = new Set<string>();
    const onDown = (e: KeyboardEvent) => keys.add(e.key.toLowerCase());
    const onUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    let raf = 0;
    let last = performance.now();
    let lastHud = 0;
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      let vx = 0;
      let vz = 0;
      if (keys.has('w') || keys.has('arrowup')) vz -= 1;
      if (keys.has('s') || keys.has('arrowdown')) vz += 1;
      if (keys.has('a') || keys.has('arrowleft')) vx -= 1;
      if (keys.has('d') || keys.has('arrowright')) vx += 1;

      if (vx !== 0 || vz !== 0) {
        const len = Math.hypot(vx, vz) || 1;
        const speed = viewMode === 'walk' ? 11 : 28;
        const nextX = playerPositionRef.current.x + (vx / len) * speed * dt;
        const nextZ = playerPositionRef.current.z + (vz / len) * speed * dt;
        const resolved = spatialIndexRef.current
          ? spatialIndexRef.current.resolveCircle(nextX, nextZ, 0.45)
          : { x: nextX, z: nextZ };
        playerPositionRef.current.x = Math.max(-2480, Math.min(2480, resolved.x));
        playerPositionRef.current.z = Math.max(-2480, Math.min(2480, resolved.z));
      }

      if (now - lastHud > 160) {
        lastHud = now;
        const ll = worldToLonLat(playerPositionRef.current.x, playerPositionRef.current.z);
        setCoords({
          x: Math.round(playerPositionRef.current.x),
          z: Math.round(playerPositionRef.current.z),
          y: Math.round(playerPositionRef.current.y * 10) / 10,
          lat: Number(ll.lat.toFixed(5)),
          lon: Number(ll.lon.toFixed(5)),
        });
      }
    };
    raf = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [viewMode]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Feni 5km Real-World OSM 3D Map"
      className="fixed inset-0 z-50 flex flex-col bg-[#070b14]"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#07090d] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <Compass className="h-4 w-4 text-[#d4a437]" />
          <h2 className="font-display text-xs sm:text-sm font-bold tracking-wider text-white uppercase">
            Feni 5×5 km GIS World
          </h2>
          <span className="font-mono-num text-[10px] sm:text-[11px] text-[#94a3b8]">
            {coords.lat}°N {coords.lon}°E · X:{coords.x}m Z:{coords.z}m Y:{coords.y}m
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode((v) => (v === 'aerial' ? 'walk' : 'aerial'))}
            className="flex h-7 items-center gap-1 border border-white/15 bg-[#0f131a] px-2 text-[10px] font-semibold text-[#e2e8f0] hover:border-[#d4a437]"
          >
            {viewMode === 'aerial' ? <Eye className="h-3 w-3" /> : <Footprints className="h-3 w-3" />}
            {viewMode === 'aerial' ? 'Aerial Orbit' : 'Ground Walk'}
          </button>

          <select
            aria-label="Weather and time preset"
            value={timeOfDay}
            onChange={(e) => setTimeOfDay(e.target.value as TimeOfDay)}
            className="h-7 border border-white/15 bg-[#0f131a] px-2 text-[10px] font-semibold text-[#e2e8f0] outline-none"
          >
            <option value="day">Day</option>
            <option value="foggy_dawn">Foggy Dawn</option>
            <option value="evening">Dusk</option>
            <option value="night">Night</option>
            <option value="storm">Monsoon Storm</option>
          </select>

          <select
            aria-label="Graphics quality preset"
            value={quality}
            onChange={(e) => setQuality(e.target.value as QualityTier)}
            className="h-7 border border-white/15 bg-[#0f131a] px-2 text-[10px] font-semibold text-[#e2e8f0] outline-none"
          >
            <option value="low">Low (Mobile)</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="ultra">Ultra</option>
          </select>

          <button
            type="button"
            onClick={() => geoInputRef.current?.click()}
            className="flex h-7 items-center gap-1 border border-[#d4a437]/60 bg-[#1a150b] px-2 text-[10px] font-semibold text-[#f3cf70] hover:bg-[#2a2110]"
          >
            <Upload className="h-3 w-3" />
            Import OSM GeoJSON
          </button>
          <button
            type="button"
            onClick={() => demInputRef.current?.click()}
            className="flex h-7 items-center gap-1 border border-white/15 bg-[#0f131a] px-2 text-[10px] font-semibold text-[#cbd5e1] hover:border-[#d4a437]"
          >
            <Mountain className="h-3 w-3" />
            Import DEM
          </button>
          <button
            type="button"
            onClick={copyOverpassQuery}
            className="flex h-7 items-center gap-1 border border-white/15 bg-[#0f131a] px-2 text-[10px] font-semibold text-[#cbd5e1] hover:border-[#d4a437]"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            Overpass Query
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Feni GIS map"
            className="ml-1 flex h-7 w-7 items-center justify-center border border-white/15 bg-[#0f131a] text-[#cbd5e1] hover:border-[#d4a437] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>

          <input
            ref={geoInputRef}
            type="file"
            accept=".geojson,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleGeoUpload(f);
              e.target.value = '';
            }}
          />
          <input
            ref={demInputRef}
            type="file"
            accept=".json,.png,.jpg,.jpeg"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleDemUpload(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* 3D Canvas */}
      <div className="relative flex-1">
        <FeniMap
          timeOfDay={timeOfDay}
          quality={quality}
          viewMode={viewMode}
          customGeoJson={customGeoJson}
          customDem={customDem}
          playerPositionRef={playerPositionRef}
          onMapReady={handleMapReady}
          onCollisionIndexReady={handleCollisionReady}
        />

        {/* Real imported OSM landmarks bar (shown ONLY when real named features exist) */}
        {landmarks.length > 0 && (
          <div className="absolute bottom-8 left-2 flex max-w-[90vw] gap-1 overflow-x-auto border border-white/15 bg-[#070b14]/90 p-1">
            {landmarks.slice(0, 12).map((lm) => (
              <button
                key={lm.id}
                type="button"
                onClick={() => jumpToLandmark(lm)}
                className="shrink-0 border border-white/10 bg-[#101622] px-2 py-0.5 text-[10px] text-[#e2e8f0] hover:border-[#d4a437] hover:text-[#f3cf70]"
              >
                {lm.name}
              </button>
            ))}
          </div>
        )}

        {importMsg && (
          <div className="pointer-events-none absolute top-11 left-2 max-w-[82vw] border border-[#d4a437]/40 bg-[#161209]/92 px-2.5 py-1 text-[11px] text-[#f3cf70]">
            {importMsg}
          </div>
        )}
      </div>
    </div>
  );
};
