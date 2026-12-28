import React from 'react';
import { Award, RotateCcw, Shield, TrendingUp } from 'lucide-react';
import { GAME_MODES } from '../game/constants';
import type { BrMatchSummary } from '../game/types';
import { HorrorButton, HorrorStatTile } from './ui/HorrorUI';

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
  const medals = summary.medals ?? [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Match Summary"
      className="fixed inset-0 flex items-center justify-center bg-black/88 p-2.5 sm:p-4"
      style={{ zIndex: 'var(--z-modal)' }}
    >
      <div className="horror-scroll max-h-[92dvh] w-full max-w-lg border border-[#94a3b8]/22 bg-[#0b0e13] p-4 sm:p-6 [@media(max-height:620px)]:p-3.5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-2.5 sm:pb-3.5">
          <div>
            <div className="text-[10px] font-medium tracking-[0.18em] text-[#9aa3b2] uppercase">
              {modeDef?.name ?? summary.mode}
              {summary.isOfflineBots ? ' · Offline AI' : ''}
            </div>
            <h2
              className={`mt-1 font-display text-3xl font-bold tracking-[0.12em] uppercase leading-none sm:text-4xl ${
                summary.victory ? 'text-[#eceef2]' : 'text-[#d63c3c]'
              }`}
            >
              {summary.victory ? 'Survived' : 'Eliminated'}
            </h2>
            <p className="mt-1.5 text-[11px] font-medium tracking-[0.12em] text-[#9aa3b2] uppercase">
              {summary.victory
                ? 'Last Survivor Standing'
                : summary.causeOfDeath || 'Fallen in the cursed zone'}
            </p>
          </div>
          <div className="border border-white/14 bg-[#0e1218] px-3.5 py-2 text-center font-mono-num">
            <div className="text-[9px] font-medium tracking-widest text-[#7c8798] uppercase">Place</div>
            <div className="text-2xl font-bold leading-tight tabular-nums text-[#eceef2]">
              #{summary.placement}
              <span className="text-xs font-normal text-[#687385]">/{summary.totalPlayers}</span>
            </div>
          </div>
        </div>

        {/* Rank Tier & RP Delta */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border border-white/10 bg-[#0e1218] px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center border border-white/16 bg-[#141922] text-[#cbd5e1]">
              <Shield className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[9px] font-medium tracking-[0.16em] text-[#7c8798] uppercase">
                Ranked Tier
              </div>
              <div className="font-display text-sm font-semibold tracking-wide text-[#eceef2] uppercase">
                {tierLabel}
              </div>
            </div>
          </div>
          <div className="text-right font-mono-num tabular-nums">
            <div className="text-[10px] text-[#9aa3b2]">{rpAfter} RP</div>
            <div
              className={`text-sm font-semibold ${
                rpDelta > 0
                  ? 'text-[#d1e7dd]'
                  : rpDelta < 0
                    ? 'text-[#e05858]'
                    : 'text-[#cbd5e1]'
              }`}
            >
              {rpDelta > 0 ? `+${rpDelta} RP` : rpDelta < 0 ? `${rpDelta} RP` : '0 RP'}
            </div>
          </div>
        </div>

        {/* Medals as quiet inline text */}
        {medals.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-[#cbd5e1]">
            {medals.map((medal, idx) => (
              <React.Fragment key={medal}>
                {idx > 0 && <span aria-hidden="true" className="text-white/25">·</span>}
                <span>{medal}</span>
              </React.Fragment>
            ))}
          </div>
        )}

        {/* Combat Stats */}
        <div className="mt-3.5 grid grid-cols-3 gap-2">
          <HorrorStatTile label="Kills" value={summary.playerKills} />
          <HorrorStatTile label="Ghosts" value={summary.monsterKills} tone="steel" />
          <HorrorStatTile label="Damage" value={summary.damageDealt} />
          <HorrorStatTile label="Headshots" value={summary.headshots} />
          <HorrorStatTile label="Revives" value={summary.revives} />
          <HorrorStatTile label="Time" value={`${summary.survivalSeconds}s`} tone="muted" />
        </div>

        {/* Rewards Breakdown */}
        <div className="mt-3 space-y-1.5 border border-white/10 bg-[#0e1218] p-3 text-xs font-mono-num tabular-nums">
          <div className="flex justify-between">
            <span className="text-[#9aa3b2]">XP &amp; Account Level</span>
            <span className="text-[#eceef2]">
              +{summary.xpEarned} XP{' '}
              {rankUp ? `· Lv.${summary.rankAfter}` : `· Lv.${summary.rankAfter} (${summary.rankName})`}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa3b2]">Ghost Cores Earned</span>
            <span className="text-[#9ee8f3]">+{summary.ghostCoresEarned} Cores</span>
          </div>
          {(summary.diamondRetained > 0 || summary.diamondLost > 0) && (
            <>
              <div className="flex justify-between">
                <span className="text-[#9aa3b2]">
                  Cursed Diamond Kept ({summary.victory ? '100%' : '50%'})
                </span>
                <span className="text-[#eceef2]">+{summary.diamondRetained} Diamonds</span>
              </div>
              {summary.diamondLost > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#9aa3b2]">Cursed Diamond Lost</span>
                  <span className="text-[#e05858]">-{summary.diamondLost} Diamonds</span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <HorrorButton variant="primary" onClick={onPlayAgain}>
            <RotateCcw className="h-3.5 w-3.5" /> Play Again
          </HorrorButton>
          <HorrorButton variant="steel" onClick={onOpenUpgrades}>
            <TrendingUp className="h-3.5 w-3.5" /> Upgrades
          </HorrorButton>
          <HorrorButton variant="ghost" onClick={onLobby}>
            <Award className="h-3.5 w-3.5" /> Lobby
          </HorrorButton>
        </div>
      </div>
    </div>
  );
};
