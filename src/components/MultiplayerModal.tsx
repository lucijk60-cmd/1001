import React, { useEffect, useState } from 'react';
import { RefreshCw, Trophy, Users } from 'lucide-react';
import {
  fetchLeaderboard,
  fetchServerHealth,
  MULTIPLAYER_SPEC_SUMMARY,
  type LeaderboardEntryDTO,
  type MultiplayerStatus,
  type ServerHealthInfo,
} from '../game/multiplayer';
import { HorrorButton, HorrorEmptyState, HorrorModalShell, HorrorStatusBanner } from './ui/HorrorUI';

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
  const [health, setHealth] = useState<ServerHealthInfo | null>(null);
  const [entries, setEntries] = useState<LeaderboardEntryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refreshData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [h, lb] = await Promise.all([fetchServerHealth(), fetchLeaderboard()]);
      if (!h) {
        setLoadError('Unable to reach server status endpoint. Check connection and retry.');
      }
      setHealth(h);
      setEntries(lb);
    } catch {
      setLoadError('Unable to load server status and leaderboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshData();
  }, []);

  const statusLabel =
    status === 'connected'
      ? 'Connected to Live Game Server'
      : status === 'connecting'
        ? 'Connecting to Game Server…'
        : status === 'error'
          ? 'Connection Error — Offline AI Fallback'
          : status === 'disconnected'
            ? 'Disconnected (Retrying)'
            : 'Offline Mode — AI Combatants';

  return (
    <HorrorModalShell
      ariaLabel="Multiplayer Server and Leaderboard"
      title="Server & Leaderboard"
      subtitle="Live WebSocket rooms and recorded match history"
      maxWidthClass="max-w-2xl"
      onClose={onClose}
      headerRight={
        <button
          type="button"
          onClick={() => void refreshData()}
          aria-label="Refresh server status"
          className="flex h-10 w-10 items-center justify-center border border-white/14 bg-[#12161e] text-[#cbd5e1] hover:border-white/35 hover:text-white"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      }
    >
      <div className="horror-scroll flex-1 space-y-4 p-4 text-xs text-[#cbd5e1] sm:p-5">
        <div
          className={`border p-4 ${
            status === 'connected'
              ? 'border-[#94a3b8]/28 bg-[#0e1514]'
              : 'border-white/14 bg-[#121210]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-medium tracking-wider text-[#9aa3b2] uppercase">
                Connection Status
              </div>
              <div className="mt-1 font-display text-base font-semibold text-[#eceef2]">
                {statusLabel}
              </div>
            </div>
            {health && (
              <div className="flex items-center gap-2 font-mono-num text-xs tabular-nums text-[#eceef2]">
                <span className="flex items-center gap-1.5 text-[#d1e7dd]">
                  <Users className="h-3.5 w-3.5" />
                  {health.onlinePlayers} online
                </span>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span>{health.roomCount} rooms</span>
              </div>
            )}
          </div>

          {loadError && (
            <div className="mt-3">
              <HorrorStatusBanner kind="error" message={loadError} />
            </div>
          )}

          {health && (
            <div className="mt-2 font-mono-num text-[11px] tabular-nums text-[#9aa3b2]">
              Runtime: {health.runtime} · Uptime: {health.uptimeSeconds}s
            </div>
          )}
          {serverUrl && (
            <div className="mt-1 truncate font-mono-num text-[11px] text-[#7c8798]">
              WebSocket: {serverUrl}
            </div>
          )}
          <p className="mt-2 leading-relaxed text-[#9aa3b2]">
            Real players in the same room sync live over WebSocket. Solo (1), Duo (2), and Squad (4) rooms never add fake AI teammates.
          </p>
          {status !== 'connected' && onRetryConnect && (
            <div className="mt-3">
              <HorrorButton variant="steel" onClick={onRetryConnect}>
                Reconnect Now
              </HorrorButton>
            </div>
          )}
        </div>

        {health && health.rooms.length > 0 && (
          <div className="border border-white/10 bg-[#0e1218] p-4">
            <div className="mb-2 text-[11px] font-semibold tracking-wider text-[#eceef2] uppercase">
              Active Rooms
            </div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {health.rooms.map((r) => (
                <div
                  key={r.roomId}
                  className="flex items-center justify-between border border-white/10 bg-[#080a0d] px-3 py-1.5 font-mono-num text-[11px] tabular-nums"
                >
                  <span className="text-[#eceef2]">{r.roomId}</span>
                  <span className="text-[#cbd5e1]">
                    {r.players}/{r.maxPlayers}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="border border-white/10 bg-[#0e1218] p-4">
          <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#eceef2] uppercase">
            <Trophy className="h-3.5 w-3.5 text-[#9aa3b2]" />
            Match Leaderboard
          </div>
          {entries.length === 0 ? (
            <HorrorEmptyState
              title={loading ? 'Loading records…' : 'No matches recorded yet'}
              description="Complete a match to post your score to the server leaderboard."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono-num text-[11px] tabular-nums">
                <thead className="border-b border-white/10 text-[#7c8798]">
                  <tr>
                    <th className="py-1.5 pr-2">#</th>
                    <th className="py-1.5 pr-2">Survivor</th>
                    <th className="py-1.5 pr-2">Mode</th>
                    <th className="py-1.5 pr-2">Place</th>
                    <th className="py-1.5 pr-2">Kills</th>
                    <th className="py-1.5 text-right">Diamond</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.slice(0, 12).map((e, idx) => (
                    <tr key={e.matchId} className="border-b border-white/5 text-[#cbd5e1]">
                      <td className="py-1.5 pr-2 text-[#7c8798]">{idx + 1}</td>
                      <td className="py-1.5 pr-2 font-sans text-[#eceef2]">{e.playerName}</td>
                      <td className="py-1.5 pr-2 text-[#9aa3b2] uppercase">{e.mode}</td>
                      <td className={`py-1.5 pr-2 ${e.victory ? 'text-[#d1e7dd]' : ''}`}>
                        #{e.placement}
                      </td>
                      <td className="py-1.5 pr-2">{e.kills}</td>
                      <td className="py-1.5 text-right text-[#eceef2]">{e.diamondExtracted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="border border-white/10 bg-[#0e1218] p-4 space-y-1">
          <div className="text-[11px] font-semibold tracking-wider text-[#eceef2] uppercase">
            Network Architecture
          </div>
          <div className="text-[#9aa3b2]">
            <span className="text-[#eceef2]">Transport:</span> {MULTIPLAYER_SPEC_SUMMARY.transport}
          </div>
          <div className="text-[#9aa3b2]">
            <span className="text-[#eceef2]">Validation:</span> {MULTIPLAYER_SPEC_SUMMARY.authority}
          </div>
          <div className="text-[#9aa3b2]">
            <span className="text-[#eceef2]">Sync:</span> {MULTIPLAYER_SPEC_SUMMARY.tickRate}
          </div>
        </div>
      </div>
    </HorrorModalShell>
  );
};
