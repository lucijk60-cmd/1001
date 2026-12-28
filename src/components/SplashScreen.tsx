import React, { useEffect } from 'react';
import { Play, Wifi, WifiOff } from 'lucide-react';
import type { MultiplayerStatus } from '../game/multiplayer';
import { HorrorButton } from './ui/HorrorUI';

interface SplashScreenProps {
  mpStatus: MultiplayerStatus;
  onlineCount: number;
  onEnter: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  mpStatus,
  onlineCount,
  onEnter,
}) => {
  useEffect(() => {
    const t = window.setTimeout(() => onEnter(), 2600);
    return () => window.clearTimeout(t);
  }, [onEnter]);

  const connected = mpStatus === 'connected';
  const connecting = mpStatus === 'connecting';

  return (
    <div
      role="region"
      aria-label="Splash Screen"
      className="fixed inset-0 flex flex-col items-center justify-center bg-[#06080b] p-6 text-center"
      style={{ zIndex: 'var(--z-splash)' }}
    >
      <div className="pointer-events-none fixed inset-0 cinema-vignette" />
      <div className="relative z-10 flex w-full max-w-md flex-col items-center">
        <div className="mb-3 h-0.5 w-20 bg-[#b82929]" />
        <h1 className="font-display text-3xl font-bold tracking-[0.18em] text-[#eceef2] uppercase sm:text-5xl">
          DON&apos;T LOOK
          <span className="block text-[#c83333]">BEHIND</span>
        </h1>
        <p className="mt-2 text-[11px] font-medium tracking-[0.26em] text-[#94a3b8] uppercase">
          Feni · Bangladesh · Survival Horror
        </p>

        <div className="mt-8 w-full border border-[#94a3b8]/18 bg-[#0c1016] px-4 py-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-[#cbd5e1]">
              {connected ? (
                <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 text-[#d69e2e]" />
              )}
              <span>
                {connected
                  ? `Server Live · ${onlineCount} Online`
                  : connecting
                    ? 'Connecting to game server…'
                    : 'Offline AI Ready (Retrying)'}
              </span>
            </span>
            <span className="font-mono-num text-[10px] uppercase text-[#687385]">
              {connected ? 'Live' : connecting ? 'Sync' : 'Local'}
            </span>
          </div>
          <div className="mt-2.5 h-1 w-full overflow-hidden bg-white/10">
            <div
              className={`h-full transition-all duration-700 ${
                connected ? 'w-full bg-emerald-500' : connecting ? 'w-2/3 bg-[#b82929]' : 'w-full bg-[#d69e2e]'
              }`}
            />
          </div>
        </div>

        <HorrorButton
          variant="primary"
          onClick={onEnter}
          className="mt-6 h-12 w-full text-sm tracking-[0.18em]"
        >
          <Play className="h-4 w-4 fill-current" />
          Enter Lobby
        </HorrorButton>
      </div>
    </div>
  );
};
