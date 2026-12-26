import React from 'react';
import { Award, RotateCcw, Shield, TrendingUp } from 'lucide-react';
import { GAME_MODES } from '../game/constants';
import type { BrMatchSummary } from '../game/types';

interface MatchSummaryModalProps {
  summary: BrMatchSummary;
  seasonTier: string;
  onPlayAgain: () => void;
  onLobby: () => void;
  onOpenUpgrades: () => void;
}

export const MatchSummaryModal: React.FC<MatchSummaryModalProps> = ({
  summary,
  seasonTier,
  onPlayAgain,
  onLobby,
  onOpenUpgrades,
}) => {
  const modeDef = GAME_MODES.find((m) => m.id === summary.mode);
  const rankUp = summary.rankAfter > summary.rankBefore;
  const rpDelta = summary.rpDelta ?? 0;
  const rpAfter = summary.rpAfter ?? 0;
  const tierLabel = summary.rankTierLabel ?? seasonTier;
  const tierColor = summary.rankTierColor ?? '#f5b841';
  const medals = summary.medals ?? [];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/88 p-3 sm:p-4">
      <div className="w-full max-w-lg border border-[#f5b841]/35 bg-[#090c11] p-5 sm:p-6 shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
        {/* Header: BOOYAH! / ELIMINATED */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#94a3b8]">
              {modeDef?.name ?? summary.mode}
              {summary.isOfflineBots ? ' · Offline AI' : ''}
            </div>
            <h2
              className={`mt-1 font-display text-4xl font-black italic tracking-wider uppercase leading-none ${
                summary.victory
                  ? 'bg-gradient-to-r from-[#ffe18a] via-[#f5b841] to-[#ef4444] bg-clip-text text-transparent'
                  : 'text-[#ef4444]'
              }`}
            >
              {summary.victory ? 'BOOYAH!' : 'ELIMINATED'}
            </h2>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#cbd5e1]">
              {summary.victory
                ? 'SURVIVED · 1ST PLACE'
                : summary.causeOfDeath || 'Fallen in the cursed zone'}
            </p>
          </div>
          <div className="-skew-x-[10deg] border-l-4 border-[#f5b841] bg-[#141009] px-3.5 py-2 text-center font-mono-num">
            <div className="skew-x-[10deg]">
              <div className="text-[9px] font-bold uppercase tracking-widest text-[#f5c85c]">Rank</div>
              <div className="text-2xl font-black leading-tight text-white">
                #{summary.placement}
                <span className="text-xs font-medium text-[#7e8b9d]">/{summary.totalPlayers}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Free Fire Rank Tier & RP Delta Strip */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border border-white/12 bg-[#0e1218] px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 -skew-x-[10deg] items-center justify-center border bg-[#121722]"
              style={{ borderColor: tierColor }}
            >
              <Shield className="h-4 w-4 skew-x-[10deg]" style={{ color: tierColor }} />
            </span>
            <div>
              <div className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#94a3b8]">
                Ranked Tier
              </div>
              <div
                className="font-display text-sm font-bold tracking-wide uppercase"
                style={{ color: tierColor }}
              >
                {tierLabel}
              </div>
            </div>
          </div>
          <div className="text-right font-mono-num">
            <div className="text-[10px] text-[#94a3b8]">{rpAfter} RP</div>
            <div
              className={`text-sm font-black ${
                rpDelta > 0
                  ? 'text-emerald-300'
                  : rpDelta < 0
                    ? 'text-[#ef4444]'
                    : 'text-[#cbd5e1]'
              }`}
            >
              {rpDelta > 0 ? `+${rpDelta} RP` : rpDelta < 0 ? `${rpDelta} RP` : '0 RP'}
            </div>
          </div>
        </div>

        {/* Combat Medals */}
        {medals.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {medals.map((medal) => (
              <span
                key={medal}
                className="-skew-x-[10deg] border border-[#f5b841]/55 bg-[#201607] px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-[#ffd873] uppercase"
              >
                <span className="inline-block skew-x-[10deg]">{medal}</span>
              </span>
            ))}
          </div>
        )}

        {/* Combat Stat Grid */}
        <div className="mt-3.5 grid grid-cols-3 gap-2 font-mono-num">
          <div className="border border-white/10 bg-[#0e1218] p-2 text-center">
            <div className="text-[9px] font-bold text-[#94a3b8]">KILLS</div>
            <div className="mt-0.5 text-lg font-bold text-white">{summary.playerKills}</div>
          </div>
          <div className="border border-white/10 bg-[#0e1218] p-2 text-center">
            <div className="text-[9px] font-bold text-[#c084fc]">GHOSTS</div>
            <div className="mt-0.5 text-lg font-bold text-purple-200">{summary.monsterKills}</div>
          </div>
          <div className="border border-white/10 bg-[#0e1218] p-2 text-center">
            <div className="text-[9px] font-bold text-[#94a3b8]">DAMAGE</div>
            <div className="mt-0.5 text-lg font-bold text-white">{summary.damageDealt}</div>
          </div>
          <div className="border border-white/10 bg-[#0e1218] p-2 text-center">
            <div className="text-[9px] font-bold text-[#94a3b8]">HEADSHOTS</div>
            <div className="mt-0.5 text-base font-bold text-amber-200">{summary.headshots}</div>
          </div>
          <div className="border border-white/10 bg-[#0e1218] p-2 text-center">
            <div className="text-[9px] font-bold text-[#94a3b8]">REVIVES</div>
            <div className="mt-0.5 text-base font-bold text-emerald-300">{summary.revives}</div>
          </div>
          <div className="border border-white/10 bg-[#0e1218] p-2 text-center">
            <div className="text-[9px] font-bold text-[#94a3b8]">TIME</div>
            <div className="mt-0.5 text-base font-bold text-white">{summary.survivalSeconds}s</div>
          </div>
        </div>

        {/* Rewards Breakdown */}
        <div className="mt-3 space-y-1.5 border border-white/10 bg-[#0e1218] p-3 text-xs font-mono-num">
          <div className="flex justify-between">
            <span className="text-[#94a3b8]">XP &amp; Account Level</span>
            <span className="text-white">
              +{summary.xpEarned} XP{' '}
              {rankUp ? `· Lv.${summary.rankAfter}!` : `· Lv.${summary.rankAfter} (${summary.rankName})`}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#94a3b8]">Ghost Cores Earned</span>
            <span className="text-[#ffd873]">+{summary.ghostCoresEarned} Cores</span>
          </div>
          {(summary.diamondRetained > 0 || summary.diamondLost > 0) && (
            <>
              <div className="flex justify-between">
                <span className="text-[#94a3b8]">
                  Cursed Diamond Kept ({summary.victory ? '100%' : '50%'})
                </span>
                <span className="text-cyan-200">+{summary.diamondRetained} Diamonds</span>
              </div>
              {summary.diamondLost > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#94a3b8]">Cursed Diamond Lost</span>
                  <span className="text-[#ef4444]">-{summary.diamondLost} Diamonds</span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex -skew-x-[8deg] items-center justify-center gap-1.5 border border-[#ffe18a]/70 bg-gradient-to-r from-[#f5b841] to-[#c9332b] py-2.5 text-xs font-black tracking-wider text-[#090b0f] uppercase hover:brightness-110"
          >
            <span className="flex skew-x-[8deg] items-center gap-1.5">
              <RotateCcw className="h-3.5 w-3.5" /> Play Again
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenUpgrades}
            className="flex -skew-x-[8deg] items-center justify-center gap-1.5 border border-[#47c1d6]/50 bg-[#0d2228] py-2.5 text-xs font-bold tracking-wider text-[#7fe4f2] uppercase hover:bg-[#13323b]"
          >
            <span className="flex skew-x-[8deg] items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5" /> Upgrades
            </span>
          </button>
          <button
            type="button"
            onClick={onLobby}
            className="flex -skew-x-[8deg] items-center justify-center gap-1.5 border border-white/20 bg-[#121720] py-2.5 text-xs font-bold tracking-wider text-white uppercase hover:border-[#f5b841]/60"
          >
            <span className="flex skew-x-[8deg] items-center gap-1.5">
              <Award className="h-3.5 w-3.5" /> Lobby
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
