import React, { useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  Crown,
  Gift,
  Shield,
  Target,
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
import {
  HorrorButton,
  HorrorCurrencyBadge,
  HorrorModalShell,
  HorrorStatTile,
  HorrorStatusBanner,
  HorrorTabButton,
} from './ui/HorrorUI';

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

const RARITY_STYLES: Record<RoyalePrizeDef['rarity'], { border: string; label: string }> = {
  common: { border: 'border-white/12', label: 'text-[#9aa3b2]' },
  rare: { border: 'border-[#94a3b8]/35', label: 'text-[#cbd5e1]' },
  epic: { border: 'border-[#47c1d6]/40', label: 'text-[#9ee8f3]' },
  legendary: { border: 'border-[#b82929]/60', label: 'text-[#e05858]' },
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
      setSpinError(`Need ${ROYALE_SPIN_COST_CORES} Ghost Cores to draw.`);
      return;
    }
    const prize = onSpinRoyale();
    if (prize) setLastPrize(prize);
  };

  const tabs: Array<{ id: MetaTabId; label: string; icon: React.ReactNode }> = [
    { id: 'pass', label: 'Horror Pass', icon: <Crown className="h-3.5 w-3.5" /> },
    { id: 'events', label: 'Daily Events', icon: <Target className="h-3.5 w-3.5" /> },
    { id: 'checkin', label: 'Check-In', icon: <Calendar className="h-3.5 w-3.5" /> },
    { id: 'royale', label: 'Supply Vault', icon: <Gift className="h-3.5 w-3.5" /> },
    { id: 'rank', label: 'Rank & Titles', icon: <Shield className="h-3.5 w-3.5" /> },
  ];

  const totalRoyaleWeight = ROYALE_PRIZES.reduce((sum, p) => sum + p.weight, 0);

  return (
    <HorrorModalShell
      ariaLabel="Horror Progression Hub"
      title="Progression Hub"
      subtitle={`${curTier.label} · ${rankPoints} RP`}
      maxWidthClass="max-w-3xl"
      onClose={onClose}
      headerRight={
        <div className="hidden items-center gap-1.5 sm:flex">
          <HorrorCurrencyBadge currency="ghost_cores" amount={save.ghostCores} />
          <HorrorCurrencyBadge currency="diamonds" amount={save.diamondWallet} />
        </div>
      }
    >
      <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-white/10 bg-[#080a0e] px-3 py-2">
        {tabs.map((t) => (
          <HorrorTabButton
            key={t.id}
            active={tab === t.id}
            onClick={() => setTab(t.id)}
            icon={t.icon}
          >
            {t.label}
          </HorrorTabButton>
        ))}
      </div>

      <div className="horror-scroll flex-1 overflow-y-auto p-4 sm:p-5">
        {tab === 'pass' && (
          <div className="space-y-4">
            <div className="border border-white/12 bg-[#0e1218] p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-semibold tracking-wide text-[#eceef2] uppercase">
                  Season 01 · Blood Moon Pass
                </span>
                <span className="font-mono-num tabular-nums text-[#cbd5e1]">
                  {seasonXp} / {passCapXp} XP
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full bg-white/10">
                <div className="h-full bg-[#b82929]" style={{ width: `${passPct}%` }} />
              </div>
              <p className="mt-1.5 text-[11px] text-[#9aa3b2]">
                Earn Season XP from matches and daily events to unlock supply crates and titles.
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
                        ? 'border-white/10 bg-[#0c1211]'
                        : unlocked
                          ? 'border-[#b82929]/55 bg-[#150f10]'
                          : 'border-white/10 bg-[#0e1218]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono-num text-[10px] font-semibold text-[#9aa3b2]">
                          T{tier.tier}
                        </span>
                        <span className="truncate text-xs font-semibold text-[#eceef2]">{tier.label}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 font-mono-num text-[10px] text-[#cbd5e1]">
                        <span className="text-[#9ee8f3]">+{tier.cores} Cores</span>
                        {tier.diamonds > 0 && <span>+{tier.diamonds} ◆</span>}
                        {tier.medkits && <span>+{tier.medkits} Medkit</span>}
                        {tier.salt && <span>+{tier.salt} Salt</span>}
                        {tier.title && <span className="text-[#eceef2]">Title: {tier.title}</span>}
                      </div>
                      <div className="mt-0.5 font-mono-num text-[9px] text-[#687385]">
                        Requires {tier.requiredXp} XP
                      </div>
                    </div>
                    <HorrorButton
                      variant={claimed ? 'ghost' : unlocked ? 'primary' : 'steel'}
                      disabled={!unlocked || claimed}
                      onClick={() => onClaimPassTier(tier.tier)}
                      className="min-h-[32px] px-3 py-1 text-[10px]"
                    >
                      {claimed ? (
                        <>
                          <Check className="h-3 w-3" /> Claimed
                        </>
                      ) : unlocked ? (
                        'Claim'
                      ) : (
                        'Locked'
                      )}
                    </HorrorButton>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'events' && (
          <div className="space-y-2.5">
            <p className="text-[11px] text-[#9aa3b2]">
              Daily objectives reset each UTC day and update automatically after matches.
            </p>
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
                      ? 'border-white/10 bg-[#0c1211]'
                      : done
                        ? 'border-[#b82929]/55 bg-[#150f10]'
                        : 'border-white/10 bg-[#0e1218]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#eceef2]">{m.title}</span>
                      <span className="font-mono-num text-[10px] tabular-nums text-[#cbd5e1]">
                        {Math.min(progress, m.target)} / {m.target}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#9aa3b2]">{m.description}</div>
                    <div className="mt-1.5 h-1.5 w-full bg-white/10">
                      <div
                        className={`h-full ${done ? 'bg-[#d1e7dd]' : 'bg-[#b82929]'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex gap-3 font-mono-num text-[10px] text-[#cbd5e1]">
                      <span className="text-[#9ee8f3]">+{m.rewardCores} Cores</span>
                      <span>+{m.rewardDiamonds} ◆</span>
                      <span className="text-[#9aa3b2]">+{m.rewardXp} XP</span>
                    </div>
                  </div>
                  <HorrorButton
                    variant={claimed ? 'ghost' : done ? 'primary' : 'steel'}
                    disabled={!done || claimed}
                    onClick={() => onClaimMission(m.id)}
                    className="min-h-[34px] px-3 py-1 text-[10px]"
                  >
                    {claimed ? 'Done' : done ? 'Claim' : 'Active'}
                  </HorrorButton>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'checkin' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-white/12 bg-[#0e1218] p-3.5">
              <div>
                <div className="font-display text-sm font-semibold tracking-wide text-[#eceef2] uppercase">
                  7-Day Supply Check-In
                </div>
                <div className="mt-0.5 text-[11px] text-[#9aa3b2]">
                  Streak: <span className="font-mono-num text-[#eceef2]">{checkInStreak}/7 days</span>
                  {canCheckInToday ? ' · Ready to claim' : ' · Claimed today'}
                </div>
              </div>
              <HorrorButton
                variant={canCheckInToday ? 'primary' : 'ghost'}
                disabled={!canCheckInToday}
                onClick={onClaimCheckIn}
              >
                {canCheckInToday ? `Claim Day ${nextCheckInDay}` : 'Claimed Today'}
              </HorrorButton>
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
                        ? 'border-[#b82929]/70 bg-[#181011]'
                        : claimed
                          ? 'border-white/10 bg-[#0c1211]'
                          : 'border-white/10 bg-[#0e1218]'
                    }`}
                  >
                    <div className="text-[10px] font-medium tracking-widest text-[#9aa3b2] uppercase">
                      {r.label}
                    </div>
                    <div className="mt-1.5 font-mono-num text-sm font-semibold text-[#9ee8f3]">
                      +{r.cores} Cores
                    </div>
                    <div className="font-mono-num text-[11px] text-[#eceef2]">+{r.diamonds} ◆</div>
                    {r.item && (
                      <div className="mt-1 text-[10px] text-[#cbd5e1]">
                        +{r.itemQty} {r.item === 'ghost_salt' ? 'Salt' : r.item === 'medkit' ? 'Medkit' : 'Battery'}
                      </div>
                    )}
                    {claimed && (
                      <div className="mt-1.5 inline-flex items-center gap-1 text-[9px] font-medium text-[#d1e7dd] uppercase">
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
            <div className="flex flex-col items-start justify-between gap-3 border border-white/14 bg-[#0e1218] p-4 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-display text-base font-semibold tracking-wide text-[#eceef2] uppercase">
                  Ghost Core Supply Vault
                </h3>
                <p className="mt-1 text-[11px] text-[#9aa3b2]">
                  Draw using earned Ghost Cores only. Instant dye and title unlocks.
                </p>
              </div>
              <HorrorButton
                variant="primary"
                onClick={handleSpin}
                disabled={save.ghostCores < ROYALE_SPIN_COST_CORES}
              >
                <Zap className="h-3.5 w-3.5" />
                Draw ({ROYALE_SPIN_COST_CORES} Cores)
              </HorrorButton>
            </div>

            {spinError && <HorrorStatusBanner kind="error" message={spinError} onDismiss={() => setSpinError(null)} />}

            {lastPrize && (
              <div className={`flex items-center justify-between border bg-[#11151d] px-4 py-3 ${RARITY_STYLES[lastPrize.rarity].border}`}>
                <div>
                  <div className="text-[10px] font-medium tracking-widest text-[#9aa3b2] uppercase">
                    Latest Reward · {lastPrize.rarity}
                  </div>
                  <div className={`font-display text-base font-semibold ${RARITY_STYLES[lastPrize.rarity].label}`}>
                    {lastPrize.label}
                  </div>
                </div>
                {lastPrize.dye && (
                  <span className="text-[10px] font-medium text-[#d1e7dd] uppercase">
                    Equipped on Hero
                  </span>
                )}
              </div>
            )}

            <div>
              <div className="mb-2 text-[10px] font-semibold tracking-widest text-[#7c8798] uppercase">
                Reward Pool &amp; Odds
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ROYALE_PRIZES.map((p) => {
                  const st = RARITY_STYLES[p.rarity];
                  const pct = ((p.weight / totalRoyaleWeight) * 100).toFixed(1);
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between border bg-[#0e1218] px-3 py-2 text-xs ${st.border}`}
                    >
                      <div>
                        <div className={`font-semibold ${st.label}`}>{p.label}</div>
                        <div className="text-[10px] text-[#7c8798] capitalize">{p.rarity}</div>
                      </div>
                      <span className="font-mono-num text-[11px] tabular-nums text-[#eceef2]">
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
            <div className="flex flex-col gap-3 border border-white/14 bg-[#0e1218] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center border border-white/20 bg-[#141922] text-[#eceef2]">
                  <Shield className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-[10px] font-medium tracking-[0.16em] text-[#9aa3b2] uppercase">
                    Current Tier
                  </div>
                  <div className="font-display text-lg font-bold tracking-wide text-[#eceef2] uppercase">
                    {curTier.label}
                  </div>
                  <div className="font-mono-num text-[11px] tabular-nums text-[#cbd5e1]">
                    {rankPoints} RP · Peak {highestRp} RP
                  </div>
                </div>
              </div>
              <div className="w-full sm:w-52">
                <div className="flex justify-between font-mono-num text-[10px] text-[#9aa3b2]">
                  <span>{curTier.label}</span>
                  <span>{nextTier ? `${nextTier.label} (${nextTier.minRp})` : 'Max'}</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full bg-white/10">
                  <div className="h-full bg-[#b82929]" style={{ width: `${rpProgressPct}%` }} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <HorrorStatTile label="Matches" value={save.brStats.matchesPlayed} />
              <HorrorStatTile label="Wins" value={save.brStats.wins} tone="crimson" />
              <HorrorStatTile label="Kills" value={save.brStats.playerKills} />
              <HorrorStatTile label="Ghosts" value={save.brStats.monsterKills} tone="steel" />
              <div className="col-span-2 sm:col-span-1">
                <HorrorStatTile label="Top 10" value={save.brStats.topTenFinishes} />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold tracking-widest text-[#9aa3b2] uppercase">
                <Award className="h-3.5 w-3.5" /> Equipped Title
              </div>
              <div className="flex flex-wrap gap-2">
                {unlockedTitles.map((title) => {
                  const selected = activeTitle === title;
                  return (
                    <button
                      key={title}
                      type="button"
                      onClick={() => onSelectTitle(title)}
                      className={`border px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors ${
                        selected
                          ? 'border-[#b82929]/75 bg-[#1b1214] text-white'
                          : 'border-white/14 bg-[#0e1218] text-[#cbd5e1] hover:border-white/35'
                      }`}
                    >
                      {title}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-2 text-[10px] font-semibold tracking-widest text-[#9aa3b2] uppercase">
                Rank Ladder (Local RP)
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                {FREE_FIRE_RANK_TIERS.map((t) => {
                  const reached = rankPoints >= t.minRp;
                  return (
                    <div
                      key={t.id}
                      className={`border px-2 py-1.5 text-center ${
                        curTier.id === t.id
                          ? 'border-[#b82929]/70 bg-[#1a1112]'
                          : reached
                            ? 'border-white/16 bg-[#0e1218]'
                            : 'border-white/8 bg-[#080a0d] opacity-55'
                      }`}
                    >
                      <div className="text-[10px] font-semibold text-[#eceef2]">{t.label}</div>
                      <div className="font-mono-num text-[9px] text-[#9aa3b2]">{t.minRp} RP</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </HorrorModalShell>
  );
};
