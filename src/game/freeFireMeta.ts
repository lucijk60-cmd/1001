import type { ItemId } from './types';

export interface FreeFireRankTier {
  id: string;
  label: string;
  group: 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond' | 'Heroic' | 'Grandmaster';
  minRp: number;
  color: string;
  bg: string;
}

/**
 * Free Fire-style Ranked Ladder adapted to Don't Look Behind horror survival.
 * Real Rank Points (RP) are earned/lost from placement, kills, ghost kills, and survival time.
 */
export const FREE_FIRE_RANK_TIERS: FreeFireRankTier[] = [
  { id: 'bronze_1', label: 'Bronze I', group: 'Bronze', minRp: 0, color: '#cd7f32', bg: '#26180c' },
  { id: 'bronze_2', label: 'Bronze II', group: 'Bronze', minRp: 150, color: '#cd7f32', bg: '#26180c' },
  { id: 'bronze_3', label: 'Bronze III', group: 'Bronze', minRp: 300, color: '#d8924d', bg: '#2a1a0d' },
  { id: 'silver_1', label: 'Silver I', group: 'Silver', minRp: 500, color: '#cbd5e1', bg: '#181e27' },
  { id: 'silver_2', label: 'Silver II', group: 'Silver', minRp: 750, color: '#cbd5e1', bg: '#181e27' },
  { id: 'silver_3', label: 'Silver III', group: 'Silver', minRp: 1000, color: '#e2e8f0', bg: '#1c2430' },
  { id: 'gold_1', label: 'Gold I', group: 'Gold', minRp: 1300, color: '#f5b841', bg: '#261d09' },
  { id: 'gold_2', label: 'Gold II', group: 'Gold', minRp: 1650, color: '#f5b841', bg: '#261d09' },
  { id: 'gold_3', label: 'Gold III', group: 'Gold', minRp: 2000, color: '#ffd166', bg: '#2c220a' },
  { id: 'platinum_1', label: 'Platinum I', group: 'Platinum', minRp: 2400, color: '#5eead4', bg: '#0a2220' },
  { id: 'platinum_2', label: 'Platinum II', group: 'Platinum', minRp: 2850, color: '#5eead4', bg: '#0a2220' },
  { id: 'diamond_1', label: 'Diamond I', group: 'Diamond', minRp: 3350, color: '#38bdf8', bg: '#081d2b' },
  { id: 'diamond_2', label: 'Diamond II', group: 'Diamond', minRp: 3900, color: '#60a5fa', bg: '#091b30' },
  { id: 'heroic', label: 'Heroic', group: 'Heroic', minRp: 4500, color: '#ef4444', bg: '#2c0d0e' },
  { id: 'grandmaster', label: 'Grandmaster', group: 'Grandmaster', minRp: 5500, color: '#fde047', bg: '#2c1709' },
];

export function getFreeFireRankForRp(rp: number): FreeFireRankTier {
  const safe = Math.max(0, rp);
  let cur = FREE_FIRE_RANK_TIERS[0];
  for (const t of FREE_FIRE_RANK_TIERS) {
    if (safe >= t.minRp) cur = t;
    else break;
  }
  return cur;
}

export function getNextFreeFireRank(rp: number): FreeFireRankTier | null {
  const safe = Math.max(0, rp);
  return FREE_FIRE_RANK_TIERS.find((t) => t.minRp > safe) ?? null;
}

export function calculateMatchRpDelta(params: {
  mode: string;
  placement: number;
  totalPlayers: number;
  victory: boolean;
  playerKills: number;
  monsterKills: number;
  headshots: number;
  survivalSeconds: number;
  currentRp: number;
}): number {
  if (params.mode === 'training') return 0;
  const ratio = params.totalPlayers > 1 ? 1 - (params.placement - 1) / (params.totalPlayers - 1) : 1;
  let delta = Math.round((ratio - 0.38) * 34);
  if (params.victory) delta += 22;
  delta += Math.min(28, params.playerKills * 5);
  delta += Math.min(18, params.monsterKills * 3);
  delta += Math.min(8, params.headshots * 2);
  delta += Math.min(10, Math.floor(params.survivalSeconds / 45));

  // Slightly stricter loss at higher tiers (just like Free Fire Heroic/Diamond)
  if (params.currentRp >= 3350 && !params.victory && params.placement > 12) {
    delta -= 12;
  } else if (params.currentRp >= 2400 && !params.victory && params.placement > 18) {
    delta -= 8;
  }
  return Math.max(-28, Math.min(85, delta));
}

export interface HorrorPassTierDef {
  tier: number;
  requiredXp: number;
  label: string;
  cores: number;
  diamonds: number;
  medkits?: number;
  salt?: number;
  title?: string;
}

export const HORROR_PASS_TIERS: HorrorPassTierDef[] = [
  { tier: 1, requiredXp: 0, label: 'Initiate Supply', cores: 25, diamonds: 0, medkits: 2 },
  { tier: 2, requiredXp: 250, label: 'Night Watch', cores: 40, diamonds: 20, salt: 1 },
  { tier: 3, requiredXp: 650, label: 'Zamindar Scout', cores: 60, diamonds: 35, medkits: 3 },
  { tier: 4, requiredXp: 1200, label: 'Ghost Hunter', cores: 85, diamonds: 50, title: 'Ghost Hunter' },
  { tier: 5, requiredXp: 1950, label: 'Padma Warden', cores: 110, diamonds: 70, salt: 2 },
  { tier: 6, requiredXp: 2900, label: 'Blood Moon', cores: 145, diamonds: 95, medkits: 4 },
  { tier: 7, requiredXp: 4100, label: 'Cursed Revenant', cores: 190, diamonds: 130, title: 'Cursed Revenant' },
  { tier: 8, requiredXp: 5600, label: 'Grand Exorcist', cores: 260, diamonds: 180, title: 'Grand Exorcist' },
];

export interface DailyMissionDef {
  id: string;
  title: string;
  description: string;
  statKey: 'matches' | 'kills' | 'ghosts' | 'damage' | 'wins';
  target: number;
  rewardCores: number;
  rewardXp: number;
  rewardDiamonds: number;
}

export const DAILY_MISSIONS: DailyMissionDef[] = [
  {
    id: 'dm_match_1',
    title: 'First Deployment',
    description: 'Complete 1 survival match',
    statKey: 'matches',
    target: 1,
    rewardCores: 35,
    rewardXp: 120,
    rewardDiamonds: 15,
  },
  {
    id: 'dm_kills_3',
    title: 'Survivor Elimination',
    description: 'Eliminate 3 rival survivors',
    statKey: 'kills',
    target: 3,
    rewardCores: 55,
    rewardXp: 180,
    rewardDiamonds: 25,
  },
  {
    id: 'dm_ghosts_2',
    title: 'Spirit Banisher',
    description: 'Banish 2 cursed ghosts',
    statKey: 'ghosts',
    target: 2,
    rewardCores: 60,
    rewardXp: 190,
    rewardDiamonds: 30,
  },
  {
    id: 'dm_dmg_400',
    title: 'Heavy Firepower',
    description: 'Deal 400 total combat damage',
    statKey: 'damage',
    target: 400,
    rewardCores: 50,
    rewardXp: 160,
    rewardDiamonds: 20,
  },
  {
    id: 'dm_win_1',
    title: 'BOOYAH Survivor',
    description: 'Win 1 match (1st Place)',
    statKey: 'wins',
    target: 1,
    rewardCores: 95,
    rewardXp: 300,
    rewardDiamonds: 50,
  },
];

export interface CheckInRewardDef {
  day: number;
  label: string;
  cores: number;
  diamonds: number;
  item?: ItemId;
  itemQty?: number;
}

export const CHECK_IN_REWARDS: CheckInRewardDef[] = [
  { day: 1, label: 'Day 1', cores: 25, diamonds: 10, item: 'medkit', itemQty: 1 },
  { day: 2, label: 'Day 2', cores: 35, diamonds: 15 },
  { day: 3, label: 'Day 3', cores: 45, diamonds: 20, item: 'ghost_salt', itemQty: 1 },
  { day: 4, label: 'Day 4', cores: 55, diamonds: 25, item: 'battery', itemQty: 2 },
  { day: 5, label: 'Day 5', cores: 70, diamonds: 35, item: 'medkit', itemQty: 2 },
  { day: 6, label: 'Day 6', cores: 85, diamonds: 45, item: 'ghost_salt', itemQty: 2 },
  { day: 7, label: 'Day 7', cores: 140, diamonds: 90, item: 'medkit', itemQty: 3 },
];

export interface RoyalePrizeDef {
  id: string;
  label: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  weight: number;
  cores?: number;
  diamonds?: number;
  item?: ItemId;
  itemQty?: number;
  dye?: string;
  title?: string;
}

export const ROYALE_SPIN_COST_CORES = 40;

export const ROYALE_PRIZES: RoyalePrizeDef[] = [
  { id: 'r_med', label: '2× Field Medkits', rarity: 'common', weight: 28, item: 'medkit', itemQty: 2 },
  { id: 'r_salt', label: '2× Ghost Salt', rarity: 'common', weight: 24, item: 'ghost_salt', itemQty: 2 },
  { id: 'r_core_30', label: '+30 Ghost Cores', rarity: 'common', weight: 18, cores: 30 },
  { id: 'r_dia_35', label: '+35 Diamonds', rarity: 'rare', weight: 14, diamonds: 35 },
  { id: 'r_core_75', label: '+75 Ghost Cores', rarity: 'rare', weight: 8, cores: 75 },
  { id: 'r_dye_crimson', label: 'Crimson Hunter Dye', rarity: 'epic', weight: 4, dye: '#591b1f', title: 'Crimson Hunter' },
  { id: 'r_dia_120', label: '+120 Diamonds', rarity: 'epic', weight: 3, diamonds: 120 },
  { id: 'r_jackpot', label: 'NIGHTLORD JACKPOT', rarity: 'legendary', weight: 1, cores: 220, diamonds: 180, title: 'Nightlord' },
];

export function rollRoyalePrize(): RoyalePrizeDef {
  const total = ROYALE_PRIZES.reduce((sum, p) => sum + p.weight, 0);
  let r = Math.random() * total;
  for (const p of ROYALE_PRIZES) {
    r -= p.weight;
    if (r <= 0) return p;
  }
  return ROYALE_PRIZES[0];
}

export function getTodayDayKey(now = Date.now()): string {
  const d = new Date(now);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}
