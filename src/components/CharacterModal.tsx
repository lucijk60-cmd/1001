import React, { useState } from 'react';
import { Shield, X } from 'lucide-react';
import {
  ENEMY_CODEX,
  getEvolutionTier,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
  RANK_TABLE,
  UPGRADE_DEFS,
} from '../game/constants';
import { getNextRank, getRankForXp } from '../game/saveSystem';
import type { SaveData, UpgradeKey } from '../game/types';

interface CharacterModalProps {
  save: SaveData;
  initialTab?: 'upgrades' | 'rank' | 'codex';
  onClose: () => void;
  onBuyUpgrade: (key: UpgradeKey) => void;
}

export const CharacterModal: React.FC<CharacterModalProps> = ({
  save,
  initialTab = 'upgrades',
  onClose,
  onBuyUpgrade,
}) => {
  const [tab, setTab] = useState<'upgrades' | 'rank' | 'codex'>(initialTab);
  const rankDef = getRankForXp(save.xp);
  const nextRank = getNextRank(rankDef.rank);
  const evolution = getEvolutionTier(save.upgrades);

  const xpProgress = nextRank
    ? Math.max(0, Math.min(1, (save.xp - rankDef.minXp) / (nextRank.minXp - rankDef.minXp)))
    : 1;

  const daysSinceActive = Math.floor((Date.now() - save.lastPlayedAt) / (24 * 60 * 60 * 1000));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col border border-white/15 bg-[#0b0e13]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide text-[#eceef2]">
              Character & Ghost Core Upgrades
            </h2>
            <p className="mt-0.5 text-xs text-[#8e99aa] font-mono-num">
              {evolution.label} · {save.ghostCores} Ghost Cores · {save.diamondWallet} Diamonds
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close character panel"
            className="flex h-9 w-9 items-center justify-center border border-white/15 text-[#cbd5e1] hover:border-white/40 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 border-b border-white/10 bg-[#080a0d] px-5 py-2">
          {([
            ['upgrades', 'Upgrades & Evolution'],
            ['rank', 'Rank & Decay Rules'],
            ['codex', 'Entity Codex'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === key
                  ? 'bg-[#19202a] text-white border border-white/20'
                  : 'text-[#8e99aa] hover:text-white border border-transparent'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="horror-scroll flex-1 p-5">
          {tab === 'upgrades' && (
            <div className="space-y-5">
              {/* Evolution Summary Strip */}
              <div className="flex flex-col gap-3 border border-white/10 bg-[#0f141b] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-[11px] text-[#47c1d6]">Visible Character Evolution</div>
                  <div className="mt-0.5 font-display text-base font-semibold text-white">
                    {evolution.label}
                  </div>
                  <p className="mt-1 text-xs text-[#9aa3b2]">{evolution.visualNote}</p>
                </div>
                <div className="shrink-0 text-left sm:text-right font-mono-num">
                  <div className="text-[11px] text-[#8e99aa]">Available Ghost Cores</div>
                  <div className="text-2xl font-semibold text-[#7fe4f2]">{save.ghostCores}</div>
                  <div className="text-[10px] text-[#687385]">Separate from Diamond wallet</div>
                </div>
              </div>

              {/* 6 Upgrade Attributes */}
              <div className="grid gap-3 md:grid-cols-2">
                {UPGRADE_DEFS.map((u) => {
                  const lvl = save.upgrades[u.key] ?? 0;
                  const maxed = lvl >= MAX_UPGRADE_LEVEL;
                  const cost = getUpgradeCost(u.key, lvl);
                  const canAfford = !maxed && save.ghostCores >= cost;
                  return (
                    <div
                      key={u.key}
                      className="flex flex-col justify-between border border-white/10 bg-[#0e1218] p-4"
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-sm font-semibold text-white">{u.label}</h3>
                          <span className="font-mono-num text-xs text-[#7fe4f2]">
                            Lv {lvl} / {MAX_UPGRADE_LEVEL}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#8e99aa] font-mono-num">
                          {u.effectLabel} · Current: {u.perLevelStat(lvl)}
                        </div>
                        <p className="mt-2 text-xs text-[#9aa3b2]">{u.description}</p>
                        {/* Level bars */}
                        <div className="mt-3 flex gap-1">
                          {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, idx) => (
                            <div
                              key={idx}
                              className={`h-1.5 flex-1 ${
                                idx < lvl ? 'bg-[#47c1d6]' : 'bg-white/10'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                        <span className="font-mono-num text-xs text-[#cbd5e1]">
                          {maxed ? 'Maxed' : `${cost} Ghost Cores`}
                        </span>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyUpgrade(u.key)}
                          className={`px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                            maxed
                              ? 'bg-white/5 text-[#687385] cursor-default'
                              : canAfford
                                ? 'bg-[#47c1d6] text-[#051216] hover:bg-[#6cd4e6]'
                                : 'bg-white/10 text-[#687385] cursor-not-allowed'
                          }`}
                        >
                          {maxed ? 'Complete' : 'Upgrade'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'rank' && (
            <div className="space-y-5">
              {/* Current Rank Overview */}
              <div className="border border-white/10 bg-[#0f141b] p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <div className="text-xs text-[#8e99aa]">Current Rank</div>
                    <div className="font-display text-2xl font-semibold text-white">
                      Rank {rankDef.rank} · {rankDef.name}
                    </div>
                  </div>
                  <div className="text-right font-mono-num text-xs text-[#cbd5e1]">
                    <div>{save.xp} Total XP</div>
                    <div className="text-[#47c1d6]">+{rankDef.diamondBonusPct}% Diamond Value</div>
                  </div>
                </div>
                <div className="mt-3 h-2 w-full bg-white/10">
                  <div
                    className="h-full bg-[#c23030] origin-left"
                    style={{ transform: `scaleX(${xpProgress})` }}
                  />
                </div>
                <div className="mt-1.5 flex justify-between text-[11px] text-[#8e99aa] font-mono-num">
                  <span>{rankDef.minXp} XP</span>
                  <span>
                    {nextRank
                      ? `Next: ${nextRank.name} (${nextRank.minXp} XP)`
                      : 'Maximum Rank Reached'}
                  </span>
                </div>
              </div>

              {/* Explicit Rank Decay Rules */}
              <div className="border border-amber-500/30 bg-[#17120a] p-4 text-xs leading-relaxed text-[#dfd5bf]">
                <div className="flex items-center gap-2 font-semibold text-amber-300">
                  <Shield className="h-4 w-4" /> Rank Decay Rules
                </div>
                <ul className="mt-2 space-y-1.5 text-[#cbc0a9]">
                  <li>• Grace period: 3 full days (72 hours) of inactivity causes zero XP loss.</li>
                  <li>• After 3 inactive days, XP decays by 5% per additional inactive day (checked on load).</li>
                  <li>• Rank never drops below Rank 1 (Initiated · 0 XP), and Diamond wallet balance never decays.</li>
                  <li>• Playing any run resets the inactivity timer immediately. Days since last run: {daysSinceActive}.</li>
                  {save.lastDecayAmount > 0 && (
                    <li className="text-amber-300">
                      • Last decay check deducted {save.lastDecayAmount} XP due to inactivity.
                    </li>
                  )}
                </ul>
              </div>

              {/* Rank Ladder */}
              <div className="border border-white/10 divide-y divide-white/10">
                {RANK_TABLE.map((r) => {
                  const active = r.rank === rankDef.rank;
                  return (
                    <div
                      key={r.rank}
                      className={`flex items-center justify-between px-4 py-2.5 text-xs ${
                        active ? 'bg-[#191215] text-white' : 'bg-[#0c0f14] text-[#9aa3b2]'
                      }`}
                    >
                      <span className="font-medium">
                        Rank {r.rank} · {r.name} {active ? '(Current)' : ''}
                      </span>
                      <span className="font-mono-num">
                        {r.minXp} XP · +{r.diamondBonusPct}% Diamond · +{r.coreReward} Cores
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'codex' && (
            <div className="grid gap-3 md:grid-cols-2">
              {ENEMY_CODEX.map((enemy) => (
                <div key={enemy.id} className="border border-white/10 bg-[#0e1218] p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-white">
                      {enemy.name}
                    </h3>
                    <span className="text-[11px] text-[#9aa3b2]">
                      {enemy.threat} · {enemy.activeInChapter1 ? 'Chapter 1' : 'Later Chapters'}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[#9aa3b2]">{enemy.behavior}</p>
                  <p className="mt-2 text-xs text-[#7fe4f2]">Weakness: {enemy.weakness}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
