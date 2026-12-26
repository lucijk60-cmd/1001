import React, { useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  Crown,
  Diamond,
  Gift,
  Shield,
  Sparkles,
  Target,
  X,
  Zap,
} from 'lucide-react';
import {
  CHECK_IN_REWARDS,
  DAILY_MISSIONS,
  FREE_FIRE_RANK_TIERS,
  HORROR_PASS_TIERS,
  ROYALE_PRIZES,
  ROYALE_SPIN_COST_CORES,
  getFreeFireRankForRp,
  getNextFreeFireRank,
  getTodayDayKey,
  type RoyalePrizeDef,
} from '../game/freeFireMeta';
import type { SaveData } from '../game/types';

export type MetaTabId = 'pass' | 'events' | 'checkin' | 'royale' | 'rank';

interface FreeFireMetaModalProps {
  save: SaveData;
  initialTab: MetaTabId;
  onClose: () => void;
  onClaimPassTier: (tier: number) => void;
  onClaimMission: (missionId: string) => void;
  onClaimCheckIn: () => void;
  onSpinRoyale: () => RoyalePrizeDef | null;
  onSelectTitle: (title: string) => void;
}

const RARITY_STYLES: Record<RoyalePrizeDef['rarity'], { border: string; text: string; bg: string }> = {
  common: { border: '#475569', text: '#cbd5e1', bg: '#11161f' },
  rare: { border: '#38bdf8', text: '#7dd3fc', bg: '#0a1c29' },
  epic: { border: '#c084fc', text: '#e9d5ff', bg: '#1e102c' },
  legendary: { border: '#f5b841', text: '#fde047', bg: '#261808' },
};

export const FreeFireMetaModal: React.FC<FreeFireMetaModalProps> = ({
  save,
  initialTab,
  onClose,
  onClaimPassTier,
  onClaimMission,
  onClaimCheckIn,
  onSpinRoyale,
  onSelectTitle,
}) => {
  const [tab, setTab] = useState<MetaTabId>(initialTab);
  const [lastPrize, setLastPrize] = useState<RoyalePrizeDef | null>(null);
  const [spinError, setSpinError] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const meta = save.freeFireMeta;
  const rankPoints = meta?.rankPoints ?? 0;
  const highestRp = meta?.highestRp ?? rankPoints;
  const claimedPassTiers = meta?.claimedPassTiers ?? [];
  const dailyStats = meta?.dailyStats ?? { matches: 0, kills: 0, ghosts: 0, damage: 0, wins: 0 };
  const claimedDailyIds = meta?.claimedDailyIds ?? [];
  const checkInStreak = meta?.checkInStreak ?? 0;
  const lastCheckInDay = meta?.lastCheckInDay ?? '';
  const unlockedTitles = meta?.unlockedTitles ?? ['Survivor'];
  const activeTitle = meta?.activeTitle ?? 'Survivor';
  const today = getTodayDayKey();
  const canCheckInToday = lastCheckInDay !== today;
  const nextCheckInDay = checkInStreak >= 7 ? 1 : checkInStreak + 1;

  const curTier = getFreeFireRankForRp(rankPoints);
  const nextTier = getNextFreeFireRank(rankPoints);
  const rpProgressPct = nextTier
    ? Math.max(
        4,
        Math.min(
          100,
          Math.round(((rankPoints - curTier.minRp) / Math.max(1, nextTier.minRp - curTier.minRp)) * 100)
        )
      )
    : 100;

  const seasonXp = save.brStats.seasonXp;
  const passCapXp = HORROR_PASS_TIERS[HORROR_PASS_TIERS.length - 1].requiredXp;
  const passPct = Math.max(2, Math.min(100, Math.round((seasonXp / passCapXp) * 100)));

  const handleSpin = () => {
    setSpinError(null);
    if (save.ghostCores < ROYALE_SPIN_COST_CORES) {
      setSpinError(`Need ${ROYALE_SPIN_COST_CORES} Ghost Cores to spin.`);
      return;
    }
    const prize = onSpinRoyale();
    if (prize) setLastPrize(prize);
  };

  const tabs: Array<{ id: MetaTabId; label: string; icon: React.ReactNode }> = [
    { id: 'pass', label: 'Horror Pass', icon: <Crown className="h-3.5 w-3.5" /> },
    { id: 'events', label: 'Daily Events', icon: <Target className="h-3.5 w-3.5" /> },
    { id: 'checkin', label: 'Check-In', icon: <Calendar className="h-3.5 w-3.5" /> },
    { id: 'royale', label: 'Luck Royale', icon: <Gift className="h-3.5 w-3.5" /> },
    { id: 'rank', label: 'Rank & Titles', icon: <Shield className="h-3.5 w-3.5" /> },
  ];

  const totalRoyaleWeight = ROYALE_PRIZES.reduce((sum, p) => sum + p.weight, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Free Fire Horror Progression Hub"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/84 p-2.5 sm:p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden border border-[#f5b841]/35 bg-[#090c11] shadow-[0_24px_70px_rgba(0,0,0,0.8)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#0c1017] px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 -skew-x-[10deg] items-center justify-center border border-[#f5b841]/70 bg-[#221707]">
              <Sparkles className="h-4 w-4 skew-x-[10deg] text-[#f5b841]" />
            </div>
            <div>
              <h2 className="font-display text-base font-black tracking-wider text-white uppercase sm:text-lg">
                Horror Survival Hub
              </h2>
              <div className="flex items-center gap-3 text-[11px] font-mono-num">
                <span className="flex items-center gap-1 text-[#ffd873]">
                  <Zap className="h-3 w-3" /> {save.ghostCores} Cores
                </span>
                <span className="flex items-center gap-1 text-[#7fe4f2]">
                  <Diamond className="h-3 w-3" /> {save.diamondWallet} Diamonds
                </span>
                <span className="hidden text-[#94a3b8] sm:inline" style={{ color: curTier.color }}>
                  {curTier.label} · {rankPoints} RP
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close hub"
            className="flex h-9 w-9 items-center justify-center border border-white/15 text-[#cbd5e1] hover:border-[#f5b841]/60 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Slanted Tab Bar */}
        <div className="flex gap-1 overflow-x-auto border-b border-white/10 bg-[#070a0f] px-3 py-2">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex shrink-0 -skew-x-[10deg] items-center gap-1.5 border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-colors ${
                  active
                    ? 'border-[#f5b841] bg-[#241a08] text-[#ffd873]'
                    : 'border-white/12 bg-[#0d121a] text-[#94a3b8] hover:border-white/30 hover:text-white'
                }`}
              >
                <span className="flex skew-x-[10deg] items-center gap-1.5">
                  {t.icon}
                  {t.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="horror-scroll flex-1 overflow-y-auto p-4">
          {tab === 'pass' && (
            <div className="space-y-4">
              <div className="border border-[#f5b841]/30 bg-[#141009] p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-bold tracking-wide text-[#ffd873] uppercase">
                    Season 01 · Blood Moon Pass
                  </span>
                  <span className="font-mono-num text-[#cbd5e1]">
                    {seasonXp} / {passCapXp} Season XP
                  </span>
                </div>
                <div className="mt-2 h-2 w-full bg-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-[#f5b841] to-[#ef4444]"
                    style={{ width: `${passPct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-[#94a3b8]">
                  Earn Season XP from matches and Daily Events to unlock supply crates and titles. Free track only.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {HORROR_PASS_TIERS.map((tier) => {
                  const unlocked = seasonXp >= tier.requiredXp;
                  const claimed = claimedPassTiers.includes(tier.tier);
                  return (
                    <div
                      key={tier.tier}
                      className={`flex items-center justify-between gap-3 border p-3 ${
                        claimed
                          ? 'border-emerald-500/35 bg-[#0a1a14]'
                          : unlocked
                            ? 'border-[#f5b841]/60 bg-[#1a1409]'
                            : 'border-white/10 bg-[#0d1219]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="bg-white/10 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#ffd873]">
                            T{tier.tier}
                          </span>
                          <span className="truncate text-xs font-bold text-white">{tier.label}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-2 font-mono-num text-[10px] text-[#cbd5e1]">
                          <span>+{tier.cores} Cores</span>
                          {tier.diamonds > 0 && <span className="text-[#7fe4f2]">+{tier.diamonds} ◆</span>}
                          {tier.medkits && <span className="text-emerald-300">+{tier.medkits} Medkit</span>}
                          {tier.salt && <span className="text-purple-300">+{tier.salt} Salt</span>}
                          {tier.title && <span className="text-[#ffd873]">Title: {tier.title}</span>}
                        </div>
                        <div className="mt-0.5 font-mono-num text-[9px] text-[#64748b]">
                          Req: {tier.requiredXp} XP
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!unlocked || claimed}
                        onClick={() => onClaimPassTier(tier.tier)}
                        className={`shrink-0 -skew-x-[8deg] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider ${
                          claimed
                            ? 'border border-emerald-500/40 bg-[#0b261c] text-emerald-300'
                            : unlocked
                              ? 'border border-[#ffe18a]/70 bg-gradient-to-r from-[#f5b841] to-[#c9332b] text-[#090b0f]'
                              : 'border border-white/10 bg-[#121720] text-[#64748b]'
                        }`}
                      >
                        <span className="inline-flex skew-x-[8deg] items-center gap-1">
                          {claimed ? (
                            <>
                              <Check className="h-3 w-3" /> Claimed
                            </>
                          ) : unlocked ? (
                            'Claim'
                          ) : (
                            'Locked'
                          )}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'events' && (
            <div className="space-y-2.5">
              <div className="text-[11px] text-[#94a3b8]">
                Daily objectives reset every UTC day. Progress updates automatically after each match.
              </div>
              {DAILY_MISSIONS.map((m) => {
                const progress = dailyStats[m.statKey] ?? 0;
                const pct = Math.min(100, Math.round((progress / Math.max(1, m.target)) * 100));
                const done = progress >= m.target;
                const claimed = claimedDailyIds.includes(m.id);
                return (
                  <div
                    key={m.id}
                    className={`flex items-center justify-between gap-3 border p-3 ${
                      claimed
                        ? 'border-emerald-500/35 bg-[#0a1a14]'
                        : done
                          ? 'border-[#f5b841]/60 bg-[#1a1409]'
                          : 'border-white/10 bg-[#0d1219]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">{m.title}</span>
                        <span className="font-mono-num text-[10px] text-[#cbd5e1]">
                          {Math.min(progress, m.target)} / {m.target}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#94a3b8]">{m.description}</div>
                      <div className="mt-1.5 h-1.5 w-full bg-white/10">
                        <div
                          className={`h-full ${done ? 'bg-emerald-400' : 'bg-[#f5b841]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex gap-3 font-mono-num text-[10px] text-[#cbd5e1]">
                        <span className="text-[#ffd873]">+{m.rewardCores} Cores</span>
                        <span className="text-[#7fe4f2]">+{m.rewardDiamonds} ◆</span>
                        <span>+{m.rewardXp} XP</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!done || claimed}
                      onClick={() => onClaimMission(m.id)}
                      className={`shrink-0 -skew-x-[8deg] px-3 py-2 text-[10px] font-bold uppercase tracking-wider ${
                        claimed
                          ? 'border border-emerald-500/40 bg-[#0b261c] text-emerald-300'
                          : done
                            ? 'border border-[#ffe18a]/70 bg-gradient-to-r from-[#f5b841] to-[#c9332b] text-[#090b0f]'
                            : 'border border-white/10 bg-[#121720] text-[#64748b]'
                      }`}
                    >
                      <span className="inline-block skew-x-[8deg]">
                        {claimed ? 'Done' : done ? 'Claim' : 'In Progress'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'checkin' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border border-white/12 bg-[#0d1219] p-3">
                <div>
                  <div className="font-display text-sm font-bold tracking-wide text-white uppercase">
                    7-Day Login Vault
                  </div>
                  <div className="text-[11px] text-[#94a3b8]">
                    Streak: <span className="font-mono-num text-[#ffd873]">{checkInStreak}/7 days</span>
                    {canCheckInToday ? ' · Today’s supply crate ready' : ' · Already claimed today'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!canCheckInToday}
                  onClick={onClaimCheckIn}
                  className={`-skew-x-[8deg] px-4 py-2 text-xs font-black uppercase tracking-wider ${
                    canCheckInToday
                      ? 'border border-[#ffe18a]/80 bg-gradient-to-r from-[#f5b841] to-[#c9332b] text-[#090b0f]'
                      : 'border border-emerald-500/35 bg-[#0b261c] text-emerald-300'
                  }`}
                >
                  <span className="inline-block skew-x-[8deg]">
                    {canCheckInToday ? `Claim Day ${nextCheckInDay}` : 'Claimed Today'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CHECK_IN_REWARDS.map((r) => {
                  const claimed = r.day <= checkInStreak && !(checkInStreak === 7 && canCheckInToday);
                  const isToday = canCheckInToday && r.day === nextCheckInDay;
                  return (
                    <div
                      key={r.day}
                      className={`border p-3 text-center ${
                        isToday
                          ? 'border-[#f5b841] bg-[#1e1508]'
                          : claimed
                            ? 'border-emerald-500/40 bg-[#0a1a14]'
                            : 'border-white/12 bg-[#0d1219]'
                      }`}
                    >
                      <div className="text-[10px] font-bold uppercase tracking-widest text-[#94a3b8]">
                        {r.label}
                      </div>
                      <div className="mt-1.5 font-mono-num text-sm font-bold text-[#ffd873]">
                        +{r.cores} Cores
                      </div>
                      <div className="font-mono-num text-[11px] text-[#7fe4f2]">+{r.diamonds} ◆</div>
                      {r.item && (
                        <div className="mt-1 text-[10px] text-emerald-300">
                          +{r.itemQty} {r.item === 'ghost_salt' ? 'Ghost Salt' : r.item === 'medkit' ? 'Medkit' : 'Battery'}
                        </div>
                      )}
                      {claimed && (
                        <div className="mt-1.5 inline-flex items-center gap-1 text-[9px] font-bold uppercase text-emerald-300">
                          <Check className="h-3 w-3" /> Claimed
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'royale' && (
            <div className="space-y-4">
              <div className="flex flex-col items-center justify-between gap-3 border border-[#f5b841]/40 bg-gradient-to-r from-[#1a0d12] via-[#120f17] to-[#1a1308] p-4 sm:flex-row">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#f5c85c]">
                    Haunted Supply Crate
                  </div>
                  <h3 className="font-display text-lg font-black tracking-wide text-white uppercase">
                    Ghost Core Luck Royale
                  </h3>
                  <p className="text-[11px] text-[#cbd5e1]">
                    Spin using earned Ghost Cores only. No real money or ads. Instant dye &amp; title unlocks.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSpin}
                  disabled={save.ghostCores < ROYALE_SPIN_COST_CORES}
                  className="shrink-0 -skew-x-[10deg] border border-[#ffe18a]/80 bg-gradient-to-r from-[#f5b841] to-[#c9332b] px-5 py-3 text-xs font-black tracking-widest text-[#090b0f] uppercase disabled:opacity-45"
                >
                  <span className="flex skew-x-[10deg] items-center gap-1.5">
                    <Zap className="h-4 w-4" />
                    Spin ({ROYALE_SPIN_COST_CORES} Cores)
                  </span>
                </button>
              </div>

              {spinError && (
                <div className="border border-red-500/50 bg-[#260d0d] px-3 py-2 text-xs text-red-200">
                  {spinError}
                </div>
              )}

              {lastPrize && (
                <div
                  className="flex items-center justify-between border px-4 py-3"
                  style={{
                    borderColor: RARITY_STYLES[lastPrize.rarity].border,
                    backgroundColor: RARITY_STYLES[lastPrize.rarity].bg,
                  }}
                >
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-[#cbd5e1]">
                      Latest Prize · {lastPrize.rarity}
                    </div>
                    <div
                      className="font-display text-base font-black tracking-wide"
                      style={{ color: RARITY_STYLES[lastPrize.rarity].text }}
                    >
                      {lastPrize.label}
                    </div>
                  </div>
                  {lastPrize.dye && (
                    <span className="text-[10px] font-bold uppercase text-emerald-300">
                      Equipped on 3D Hero
                    </span>
                  )}
                </div>
              )}

              <div>
                <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-[#94a3b8]">
                  Prize Pool &amp; Drop Odds
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {ROYALE_PRIZES.map((p) => {
                    const st = RARITY_STYLES[p.rarity];
                    const pct = ((p.weight / totalRoyaleWeight) * 100).toFixed(1);
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between border px-3 py-2 text-xs"
                        style={{ borderColor: st.border, backgroundColor: st.bg }}
                      >
                        <div>
                          <div className="font-bold" style={{ color: st.text }}>
                            {p.label}
                          </div>
                          <div className="text-[10px] uppercase text-[#94a3b8]">{p.rarity}</div>
                        </div>
                        <span className="font-mono-num text-[11px] font-semibold text-white">
                          {pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'rank' && (
            <div className="space-y-4">
              {/* Current Tier Card */}
              <div className="flex flex-col gap-3 border border-white/15 bg-[#0d1219] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-12 w-12 -skew-x-[10deg] items-center justify-center border-2 bg-[#111722]"
                    style={{ borderColor: curTier.color }}
                  >
                    <Shield className="h-6 w-6 skew-x-[10deg]" style={{ color: curTier.color }} />
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#94a3b8]">
                      Current Ranked Tier
                    </div>
                    <div
                      className="font-display text-xl font-black tracking-wide uppercase"
                      style={{ color: curTier.color }}
                    >
                      {curTier.label}
                    </div>
                    <div className="font-mono-num text-[11px] text-[#cbd5e1]">
                      {rankPoints} RP · Peak: {highestRp} RP
                    </div>
                  </div>
                </div>
                <div className="w-full sm:w-56">
                  <div className="flex justify-between font-mono-num text-[10px] text-[#94a3b8]">
                    <span>{curTier.label}</span>
                    <span>{nextTier ? `${nextTier.label} (${nextTier.minRp})` : 'MAX'}</span>
                  </div>
                  <div className="mt-1 h-2 w-full bg-white/10">
                    <div
                      className="h-full"
                      style={{ width: `${rpProgressPct}%`, backgroundColor: curTier.color }}
                    />
                  </div>
                </div>
              </div>

              {/* Career Stats */}
              <div className="grid grid-cols-2 gap-2 font-mono-num sm:grid-cols-5">
                <div className="border border-white/10 bg-[#0d1219] p-2.5 text-center">
                  <div className="text-[9px] text-[#94a3b8]">MATCHES</div>
                  <div className="text-base font-bold text-white">{save.brStats.matchesPlayed}</div>
                </div>
                <div className="border border-white/10 bg-[#0d1219] p-2.5 text-center">
                  <div className="text-[9px] text-[#f5c85c]">BOOYAH</div>
                  <div className="text-base font-bold text-[#ffd873]">{save.brStats.wins}</div>
                </div>
                <div className="border border-white/10 bg-[#0d1219] p-2.5 text-center">
                  <div className="text-[9px] text-[#94a3b8]">KILLS</div>
                  <div className="text-base font-bold text-white">{save.brStats.playerKills}</div>
                </div>
                <div className="border border-white/10 bg-[#0d1219] p-2.5 text-center">
                  <div className="text-[9px] text-[#c084fc]">GHOSTS</div>
                  <div className="text-base font-bold text-purple-200">{save.brStats.monsterKills}</div>
                </div>
                <div className="border border-white/10 bg-[#0d1219] p-2.5 text-center col-span-2 sm:col-span-1">
                  <div className="text-[9px] text-[#94a3b8]">TOP 10</div>
                  <div className="text-base font-bold text-emerald-300">{save.brStats.topTenFinishes}</div>
                </div>
              </div>

              {/* Unlocked Titles */}
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#94a3b8]">
                  <Award className="h-3.5 w-3.5 text-[#f5b841]" /> Equipped Title
                </div>
                <div className="flex flex-wrap gap-2">
                  {unlockedTitles.map((title) => {
                    const selected = activeTitle === title;
                    return (
                      <button
                        key={title}
                        type="button"
                        onClick={() => onSelectTitle(title)}
                        className={`-skew-x-[10deg] border px-3 py-1.5 text-xs font-bold uppercase tracking-wider ${
                          selected
                            ? 'border-[#f5b841] bg-[#241a08] text-[#ffd873]'
                            : 'border-white/15 bg-[#0d1219] text-[#cbd5e1] hover:border-white/35'
                        }`}
                      >
                        <span className="inline-block skew-x-[10deg]">{title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Rank Ladder */}
              <div>
                <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-[#94a3b8]">
                  Rank Tier Ladder (Local RP)
                </div>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                  {FREE_FIRE_RANK_TIERS.map((t) => {
                    const reached = rankPoints >= t.minRp;
                    return (
                      <div
                        key={t.id}
                        className={`border px-2 py-1.5 text-center ${
                          curTier.id === t.id
                            ? 'border-white bg-[#1a1f2b]'
                            : reached
                              ? 'border-white/20 bg-[#0d1219]'
                              : 'border-white/8 bg-[#080b10] opacity-55'
                        }`}
                      >
                        <div className="text-[10px] font-bold" style={{ color: t.color }}>
                          {t.label}
                        </div>
                        <div className="font-mono-num text-[9px] text-[#94a3b8]">{t.minRp} RP</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
