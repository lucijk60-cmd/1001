import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import FeniMap from '../game/map/FeniMap.jsx';

type TimeOfDay = 'day' | 'evening' | 'night';

interface SpatialResolver {
  resolveCircle: (x: number, z: number, radius?: number) => { x: number; z: number };
}

interface FeniOsmModalProps {
  onClose: () => void;
}

export const FeniOsmModal: React.FC<FeniOsmModalProps> = ({ onClose }) => {
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('night');
  const playerPositionRef = useRef<{ x: number; y: number; z: number }>({ x: 0, y: 0, z: 0 });
  const spatialIndexRef = useRef<SpatialResolver | null>(null);
  const [coords, setCoords] = useState({ x: 0, z: 0 });

  const handleCollisionReady = useCallback((idx: SpatialResolver) => {
    spatialIndexRef.current = idx;
  }, []);

  const handleMapReady = useCallback(() => {
    // Hook ready for future multiplayer/loot/extraction sync
  }, []);

  // Optional keyboard preview movement using spatialIndex.resolveCircle(nextX, nextZ, 0.45)
  useEffect(() => {
    const keys = new Set<string>();
    const onDown = (e: KeyboardEvent) => {
      keys.add(e.key.toLowerCase());
    };
    const onUp = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    };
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
        const speed = 22;
        const nextX = playerPositionRef.current.x + (vx / len) * speed * dt;
        const nextZ = playerPositionRef.current.z + (vz / len) * speed * dt;
        const resolved = spatialIndexRef.current
          ? spatialIndexRef.current.resolveCircle(nextX, nextZ, 0.45)
          : { x: nextX, z: nextZ };
        playerPositionRef.current.x = Math.max(-2480, Math.min(2480, resolved.x));
        playerPositionRef.current.z = Math.max(-2480, Math.min(2480, resolved.z));
      }

      if (now - lastHud > 150) {
        lastHud = now;
        setCoords({
          x: Math.round(playerPositionRef.current.x),
          z: Math.round(playerPositionRef.current.z),
        });
      }
    };
    raf = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Feni 5km OSM 3D Map"
      className="fixed inset-0 z-50 flex flex-col bg-[#070b14]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#07090d] px-4 py-2">
        <div className="flex items-center gap-3">
          <h2 className="font-display text-sm font-bold tracking-wider text-white uppercase">
            Feni 5km×5km OSM Map
          </h2>
          <span className="font-mono-num text-[11px] text-[#94a3b8]">
            X:{coords.x}m Z:{coords.z}m · WASD/Arrows
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {(['day', 'evening', 'night'] as TimeOfDay[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTimeOfDay(t)}
              className={`h-8 border px-2.5 text-[11px] font-semibold capitalize ${
                timeOfDay === t
                  ? 'border-[#d4a437] bg-[#1a150b] text-[#f3cf70]'
                  : 'border-white/15 bg-[#0f131a] text-[#cbd5e1] hover:text-white'
              }`}
            >
              {t}
            </button>
          ))}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Feni OSM map"
            className="ml-2 flex h-8 w-8 items-center justify-center border border-white/15 bg-[#0f131a] text-[#cbd5e1] hover:border-[#d4a437] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="relative flex-1">
        <FeniMap
          timeOfDay={timeOfDay}
          playerPositionRef={playerPositionRef}
          onMapReady={handleMapReady}
          onCollisionIndexReady={handleCollisionReady}
        />
      </div>
    </div>
  );
};
