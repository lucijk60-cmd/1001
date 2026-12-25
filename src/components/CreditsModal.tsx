import React from 'react';
import { X } from 'lucide-react';

interface CreditsModalProps {
  onClose: () => void;
}

export const CreditsModal: React.FC<CreditsModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-4">
      <div className="w-full max-w-xl border border-white/15 bg-[#0b0e13] p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="font-display text-lg font-semibold tracking-wide text-[#eceef2]">
            Credits & Architecture
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close credits"
            className="flex h-9 w-9 items-center justify-center border border-white/15 text-[#cbd5e1] hover:border-white/40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs leading-relaxed text-[#9aa3b2]">
          <div>
            <div className="text-white font-semibold">DON'T LOOK BEHIND</div>
            <p className="mt-1">
              Original 3D psychological survival horror extraction experience built with Three.js, React, TypeScript, and Web Audio synthesis. All textures, 3D geometries, lighting rigs, and soundscapes are procedurally generated at runtime.
            </p>
          </div>
          <div className="border-t border-white/10 pt-3">
            <div className="text-white font-semibold">Platform Status</div>
            <p className="mt-1">
              This build is a mobile-responsive Progressive Web App (PWA) ready to run in Android/desktop browsers. It is not yet a compiled native Android APK. The modular architecture under <span className="font-mono-num text-[#cbd5e1]">src/game/</span> can be wrapped with Capacitor for future Android Studio packaging.
            </p>
          </div>
          <div className="border-t border-white/10 pt-3">
            <div className="text-white font-semibold">Current Playable Scope</div>
            <p className="mt-1">
              Chapter 1: The Abandoned Hospital (corridors, operating rooms, broken elevators, locked Ward 304, secret tunnel, morgue vault, and underground research lab) with 5 active supernatural entities, single-Diamond extraction rules, Ghost Core upgrades, XP/Rank decay, inventory, and persistent local saves.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
