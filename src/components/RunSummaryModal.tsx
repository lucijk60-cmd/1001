import React from 'react';
import type { RunSummary } from '../game/types';
import { HorrorButton } from './ui/HorrorUI';

interface RunSummaryModalProps {
  summary: RunSummary;
  onRetry: () => void;
  onMenu: () => void;
  onOpenUpgrades: () => void;
}

export const RunSummaryModal: React.FC<RunSummaryModalProps> = ({
  summary,
  onRetry,
  onMenu,
  onOpenUpgrades,
}) => {
  const extracted = summary.outcome === 'extracted';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Extraction Run Summary"
      className="fixed inset-0 flex items-center justify-center bg-black/88 p-2.5 sm:p-4"
      style={{ zIndex: 'var(--z-dialog)' }}
    >
      <div className="horror-scroll max-h-[92dvh] w-full max-w-lg border border-[#94a3b8]/22 bg-[#0b0e13] p-4 sm:p-6 [@media(max-height:620px)]:p-3.5">
        <div className="text-[11px] text-[#9aa3b2]">
          {summary.regionName} · {summary.survivalSeconds}s survived
        </div>
        <h2
          className={`mt-1 font-display text-2xl font-semibold tracking-[0.08em] uppercase ${
            extracted ? 'text-[#eceef2]' : 'text-[#d63c3c]'
          }`}
        >
          {extracted ? 'Extraction Complete' : 'Signal Lost'}
        </h2>
        {!extracted && summary.causeOfDeath && (
          <p className="mt-1 text-xs text-[#9aa3b2]">{summary.causeOfDeath}</p>
        )}

        {/* Diamond Extraction Ledger */}
        <div className="mt-5 space-y-2 border-y border-white/10 py-4 font-mono-num text-xs tabular-nums">
          <div className="flex justify-between">
            <span className="text-[#9aa3b2]">Run Diamond</span>
            <span className="text-[#eceef2]">
              {summary.diamondCollected ? `${summary.diamondRunValue} Value Secured` : 'Not Collected'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa3b2]">
              {extracted ? 'Credited (100%)' : 'Retained After Death (50%)'}
            </span>
            <span className="font-semibold text-[#d1e7dd]">+{summary.diamondRetained}</span>
          </div>
          {summary.diamondLost > 0 && (
            <div className="flex justify-between">
              <span className="text-[#9aa3b2]">Permanently Lost (50% Penalty)</span>
              <span className="font-semibold text-[#e05858]">-{summary.diamondLost}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-white/10 pt-2">
            <span className="text-[#cbd5e1]">Permanent Wallet</span>
            <span className="font-semibold text-white">
              {summary.walletBefore} → {summary.walletAfter}
            </span>
          </div>
        </div>

        {/* Ghost Cores, XP & Rank */}
        <div className="mt-4 space-y-2 font-mono-num text-xs tabular-nums">
          <div className="flex justify-between">
            <span className="text-[#9aa3b2]">Ghost Cores Earned</span>
            <span className="font-semibold text-[#9ee8f3]">+{summary.ghostCoresEarned}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa3b2]">Experience Gained</span>
            <span className="text-[#eceef2]">+{summary.xpEarned} XP</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa3b2]">Rank</span>
            <span className="text-[#eceef2]">
              R{summary.rankAfter} · {summary.rankName}
              {summary.rankAfter > summary.rankBefore ? ' (Promoted)' : ''}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa3b2]">Secrets Found</span>
            <span className="text-[#eceef2]">{summary.secretsFound}</span>
          </div>
        </div>

        {summary.duplicateBlocked && (
          <p className="mt-3 text-[11px] text-[#e0a858]">
            Duplicate run settlement detected and blocked automatically.
          </p>
        )}

        <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <HorrorButton variant="primary" onClick={onRetry}>
            New Run
          </HorrorButton>
          <HorrorButton variant="steel" onClick={onOpenUpgrades}>
            Upgrades
          </HorrorButton>
          <HorrorButton variant="ghost" onClick={onMenu}>
            Main Menu
          </HorrorButton>
        </div>
      </div>
    </div>
  );
};
