import React, { useState } from 'react';
import { Award, Check, Copy, Shield, Sparkles, User } from 'lucide-react';
import { CHARACTER_MAP } from '../game/characters';
import { getFreeFireRankForRp, getNextFreeFireRank } from '../game/freeFireMeta';
import { getNextRank, getRankForXp } from '../game/saveSystem';
import type { SaveData } from '../game/types';
import { HorrorButton, HorrorCurrencyBadge, HorrorModalShell, HorrorStatTile } from './ui/HorrorUI';

interface ProfileModalProps {
  save: SaveData;
  localPlayerId: string | null;
  onClose: () => void;
  onChangePlayerName: (name: string) => void;
  onSelectTitle: (title: string) => void;
  onOpenCharacters: () => void;
  onOpenUpgrades: () => void;
  onOpenRank: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  save,
  localPlayerId,
  onClose,
  onChangePlayerName,
  onSelectTitle,
  onOpenCharacters,
  onOpenUpgrades,
  onOpenRank,
}) => {
  const [nameDraft, setNameDraft] = useState(save.playerName);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const curRank = getRankForXp(save.xp);
  const nextRank = getNextRank(curRank.rank);
  const xpPct = nextRank
    ? Math.max(
        4,
        Math.min(
          100,
          Math.round(((save.xp - curRank.minXp) / Math.max(1, nextRank.minXp - curRank.minXp)) * 100)
        )
      )
    : 100;

  const meta = save.freeFireMeta;
  const rp = meta?.rankPoints ?? 0;
  const curTier = getFreeFireRankForRp(rp);
  const nextTier = getNextFreeFireRank(rp);
  const unlockedTitles = meta?.unlockedTitles ?? ['Survivor'];
  const activeTitle = meta?.activeTitle ?? 'Survivor';

  const charDef = CHARACTER_MAP[save.selectedCharacter] ?? CHARACTER_MAP.vex;
  const displayId = localPlayerId || `LOCAL-${save.selectedCharacter.toUpperCase()}-${curRank.rank}`;
  const kd = (save.brStats.playerKills / Math.max(1, save.brStats.matchesPlayed - save.brStats.wins)).toFixed(2);
  const winRate =
    save.brStats.matchesPlayed > 0
      ? Math.round((save.brStats.wins / save.brStats.matchesPlayed) * 100)
      : 0;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim().slice(0, 22);
    if (!cleaned) return;
    onChangePlayerName(cleaned);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(displayId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1600);
    } catch {
      // Clipboard may be restricted in iframe sandboxes
    }
  };

  return (
    <HorrorModalShell
      ariaLabel="Player Profile"
      title={save.playerName || charDef.name}
      subtitle={`${curTier.label} · ${activeTitle} · Lv.${curRank.rank}`}
      maxWidthClass="max-w-2xl"
      onClose={onClose}
      headerRight={
        <div className="hidden items-center gap-1.5 sm:flex">
          <HorrorCurrencyBadge currency="diamonds" amount={save.diamondWallet} />
          <HorrorCurrencyBadge currency="ghost_cores" amount={save.ghostCores} />
        </div>
      }
    >
      <div className="horror-scroll flex-1 space-y-5 p-4 sm:p-5">
        {/* Callsign + ID */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-[#9aa3b2]">
            <span>Player ID</span>
            <button
              type="button"
              onClick={() => void handleCopyId()}
              className="inline-flex items-center gap-1.5 font-mono-num text-[#cbd5e1] hover:text-white"
            >
              <span>{displayId}</span>
              {copiedId ? <Check className="h-3 w-3 text-[#d1e7dd]" /> : <Copy className="h-3 w-3" />}
            </button>
          </div>
          <form onSubmit={handleSaveName} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value.slice(0, 22))}
              placeholder="Enter callsign"
              maxLength={22}
              className="h-10 flex-1 border border-white/16 bg-[#080a0d] px-3 text-xs font-medium text-white focus:border-[#94a3b8]/55 focus:outline-none"
            />
            <HorrorButton type="submit" variant={savedNotice ? 'steel' : 'primary'}>
              {savedNotice ? <Check className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
              {savedNotice ? 'Saved' : 'Save Name'}
            </HorrorButton>
          </form>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <HorrorStatTile label="Diamonds" value={save.diamondWallet} />
          <HorrorStatTile label="Ghost Cores" value={save.ghostCores} tone="steel" />
          <HorrorStatTile label="Level" value={`LV.${curRank.rank}`} />
          <HorrorStatTile
            label={nextTier ? `RP (Next ${nextTier.minRp})` : 'RP (Peak)'}
            value={rp}
            tone="crimson"
          />
        </div>

        {/* XP Progress */}
        <div className="border border-white/10 bg-[#0e1218] p-3">
          <div className="flex justify-between font-mono-num text-[11px] tabular-nums">
            <span className="font-medium text-[#cbd5e1]">Experience Progress</span>
            <span className="text-[#eceef2]">
              {save.xp} XP {nextRank ? `/ ${nextRank.minXp} XP` : '(Max)'}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden bg-white/10">
            <div className="h-full bg-[#b82929]" style={{ width: `${xpPct}%` }} />
          </div>
        </div>

        {/* Career Stats */}
        <div>
          <h3 className="mb-2 text-[10px] font-semibold tracking-[0.16em] text-[#9aa3b2] uppercase">
            Career Stats
          </h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <HorrorStatTile label="Matches" value={save.brStats.matchesPlayed} />
            <HorrorStatTile label="Wins" value={save.brStats.wins} tone="crimson" />
            <HorrorStatTile label="Win Rate" value={`${winRate}%`} />
            <HorrorStatTile label="K / D Ratio" value={kd} />
            <HorrorStatTile label="Eliminations" value={save.brStats.playerKills} />
            <HorrorStatTile label="Ghosts Purged" value={save.brStats.monsterKills} tone="steel" />
            <HorrorStatTile label="Top 10" value={save.brStats.topTenFinishes} />
            <HorrorStatTile label="Extractions" value={save.runsCompleted} />
          </div>
        </div>

        {/* Equipped Title */}
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.16em] text-[#9aa3b2] uppercase">
            <Award className="h-3.5 w-3.5" /> Equipped Title
          </div>
          <div className="flex flex-wrap gap-2">
            {unlockedTitles.map((title) => {
              const selected = title === activeTitle;
              return (
                <button
                  key={title}
                  type="button"
                  onClick={() => onSelectTitle(title)}
                  className={`border px-3 py-1.5 text-[11px] font-semibold tracking-wide transition-colors ${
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

        {/* Direct Navigation */}
        <div className="grid grid-cols-1 gap-2 border-t border-white/10 pt-4 sm:grid-cols-3">
          <HorrorButton variant="steel" onClick={onOpenCharacters}>
            <User className="h-3.5 w-3.5" /> Character
          </HorrorButton>
          <HorrorButton variant="steel" onClick={onOpenUpgrades}>
            <Sparkles className="h-3.5 w-3.5" /> Upgrades
          </HorrorButton>
          <HorrorButton variant="steel" onClick={onOpenRank}>
            <Shield className="h-3.5 w-3.5" /> Rank Ladder
          </HorrorButton>
        </div>
      </div>
    </HorrorModalShell>
  );
};
