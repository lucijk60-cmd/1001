import React from 'react';
import { HorrorModalShell } from './ui/HorrorUI';

interface CreditsModalProps {
  onClose: () => void;
}

export const CreditsModal: React.FC<CreditsModalProps> = ({ onClose }) => {
  return (
    <HorrorModalShell
      ariaLabel="Credits and Architecture"
      title="Credits & Architecture"
      subtitle="DON'T LOOK BEHIND"
      maxWidthClass="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-4 p-5 text-xs leading-relaxed text-[#9aa3b2]">
        <div>
          <div className="font-semibold text-[#eceef2]">DON&apos;T LOOK BEHIND</div>
          <p className="mt-1">
            Original 3D survival horror Battle Royale and extraction game built with Three.js, React, TypeScript, Express, WebSocket, and Web Audio synthesis. Terrain, structures, PBR textures, lighting rigs, and soundscapes are generated procedurally alongside the Feni hero character GLB.
          </p>
        </div>
        <div className="border-t border-white/10 pt-3">
          <div className="font-semibold text-[#eceef2]">Platform Status</div>
          <p className="mt-1">
            Runs as a mobile-responsive Progressive Web App (PWA) with a dedicated touch route (<span className="font-mono-num text-[#cbd5e1]">/mobile</span>) installable on Android and iOS browsers. It is not yet a compiled native APK or IPA.
          </p>
        </div>
        <div className="border-t border-white/10 pt-3">
          <div className="font-semibold text-[#eceef2]">Current Scope</div>
          <p className="mt-1">
            Open-world Bangladesh map (13 sectors, 10 rivers, 5 bridges, Padma Riverside lobby) synced over WebSocket with Solo (1), Duo (2), and Squad (4) real-player rooms, St. Jude Hospital extraction mode, Ghost Core upgrades, and local profile persistence alongside optional account login.
          </p>
        </div>
      </div>
    </HorrorModalShell>
  );
};
