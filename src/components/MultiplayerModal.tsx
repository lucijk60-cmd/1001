import React from 'react';
import { Server, X } from 'lucide-react';
import { MULTIPLAYER_SPEC_SUMMARY, type MultiplayerStatus } from '../game/multiplayer';

interface MultiplayerModalProps {
  status: MultiplayerStatus;
  serverUrl: string;
  onClose: () => void;
  onRetryConnect?: () => void;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  status,
  serverUrl,
  onClose,
  onRetryConnect,
}) => {
  const statusLabel =
    status === 'connected'
      ? 'Connected to Authoritative Server'
      : status === 'connecting'
        ? 'Connecting...'
        : status === 'error'
          ? 'Connection Error — Fallback to Offline AI'
          : status === 'disconnected'
            ? 'Server Configured (Disconnected)'
            : 'Not Configured — Running Offline AI (Bots)';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/84 p-3 sm:p-6">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col border border-white/15 bg-[#0b0e13]">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Server className="h-4 w-4 text-[#cbd5e1]" />
            <h2 className="font-display text-lg font-semibold tracking-wide text-white">
              Online Multiplayer Status
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close multiplayer panel"
            className="flex h-9 w-9 items-center justify-center border border-white/15 text-[#cbd5e1] hover:border-white/40 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="horror-scroll flex-1 space-y-4 p-5 text-xs text-[#cbd5e1]">
          <div className="border border-amber-400/35 bg-[#171209] p-4">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
              Current Matchmaking Mode
            </div>
            <div className="mt-1 font-display text-base font-semibold text-white">
              {statusLabel}
            </div>
            <p className="mt-1.5 leading-relaxed text-[#d6c9ae]">
              Offline bots are clearly labeled as AI combatants in every match and result screen.
              Real 50-player human matchmaking requires deploying a dedicated WebSocket game server
              and setting <code className="bg-black/40 px-1 text-amber-200">{MULTIPLAYER_SPEC_SUMMARY.envVar}</code>.
            </p>
            {serverUrl && (
              <div className="mt-2 font-mono-num text-[11px] text-[#e2e8f0]">
                Endpoint: {serverUrl}
              </div>
            )}
            {status !== 'not_configured' && onRetryConnect && (
              <button
                type="button"
                onClick={onRetryConnect}
                className="mt-3 border border-amber-300/60 bg-amber-950/60 px-3 py-1.5 font-semibold text-amber-200 hover:bg-amber-900/60"
              >
                Retry Connection
              </button>
            )}
          </div>

          <div className="border border-white/10 bg-[#0e1218] p-4 space-y-2">
            <div className="font-semibold text-white">Prepared Protocol Architecture</div>
            <div className="grid gap-2 text-[#94a3b8]">
              <div>
                <span className="text-[#e2e8f0]">Transport:</span> {MULTIPLAYER_SPEC_SUMMARY.transport}
              </div>
              <div>
                <span className="text-[#e2e8f0]">Authority:</span> {MULTIPLAYER_SPEC_SUMMARY.authority}
              </div>
              <div>
                <span className="text-[#e2e8f0]">Tick Rate:</span> {MULTIPLAYER_SPEC_SUMMARY.tickRate}
              </div>
              <div>
                <span className="text-[#e2e8f0]">Squad Sync:</span> {MULTIPLAYER_SPEC_SUMMARY.squadSupport}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#7c8798]">
            You can play Solo, Duo, Squad, Ranked Survival, Ghost Hunting, Boss Survival, Training
            Ground, and Chapter 1 Hospital Extraction right now using offline AI teammates and rivals.
          </p>
        </div>
      </div>
    </div>
  );
};
