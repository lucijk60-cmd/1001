import {
  DAILY_DECAY_RATE,
  DEFAULT_SETTINGS,
  getUpgradeCost,
  INACTIVITY_GRACE_MS,
  MAX_UPGRADE_LEVEL,
  RANK_TABLE,
  SAVE_STORAGE_KEY,
  SAVE_VERSION,
} from './constants';
import type {
  ActiveRunState,
  GameSettings,
  ItemId,
  RunSummary,
  SaveData,
  UpgradeKey,
} from './types';

function createDefaultInventory(): Record<ItemId, number> {
  return {
    medkit: 2,
    battery: 2,
    ghost_salt: 1,
    ward_key: 0,
    lab_key: 0,
    evidence_file: 0,
    surgical_log: 0,
    cursed_charm: 0,
  };
}

function createDefaultUpgrades(): Record<UpgradeKey, number> {
  return {
    health: 0,
    stamina: 0,
    strength: 0,
    speed: 0,
    resistance: 0,
    supernatural: 0,
  };
}

export function getRankForXp(xp: number) {
  let current = RANK_TABLE[0];
  for (const r of RANK_TABLE) {
    if (xp >= r.minXp) {
      current = r;
    } else {
      break;
    }
  }
  return current;
}

export function getNextRank(rank: number) {
  return RANK_TABLE.find((r) => r.rank === rank + 1) ?? null;
}

export function createInitialSave(now = Date.now()): SaveData {
  return {
    version: SAVE_VERSION,
    playerName: 'Subject 09',
    xp: 0,
    rank: 1,
    ghostCores: 40, // Small starter reserve so player can test progression
    diamondWallet: 0,
    totalDiamondsLost: 0,
    upgrades: createDefaultUpgrades(),
    inventory: createDefaultInventory(),
    unlockedRegions: ['hospital'],
    storyProgress: 0,
    runsCompleted: 0,
    runsFailed: 0,
    bestSurvivalSeconds: 0,
    discoveredSecretsGlobal: [],
    settledRunIds: [],
    activeRun: null,
    lastPlayedAt: now,
    lastDecayCheckAt: now,
    lastDecayAmount: 0,
    settings: { ...DEFAULT_SETTINGS },
  };
}

function sanitizeNumber(value: unknown, fallback: number, min = 0, max = 1e9): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function sanitizeSave(raw: unknown): SaveData {
  const base = createInitialSave();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<SaveData>;

  const xp = Math.floor(sanitizeNumber(obj.xp, 0, 0, 10_000_000));
  const rankDef = getRankForXp(xp);

  const upgrades = createDefaultUpgrades();
  if (obj.upgrades && typeof obj.upgrades === 'object') {
    (Object.keys(upgrades) as UpgradeKey[]).forEach((k) => {
      upgrades[k] = Math.floor(
        sanitizeNumber(obj.upgrades?.[k], 0, 0, MAX_UPGRADE_LEVEL)
      );
    });
  }

  const inventory = createDefaultInventory();
  if (obj.inventory && typeof obj.inventory === 'object') {
    (Object.keys(inventory) as ItemId[]).forEach((k) => {
      inventory[k] = Math.floor(sanitizeNumber(obj.inventory?.[k], inventory[k], 0, 999));
    });
  }

  const settings: GameSettings = {
    graphicsQuality:
      obj.settings?.graphicsQuality === 'low' ||
      obj.settings?.graphicsQuality === 'medium' ||
      obj.settings?.graphicsQuality === 'high'
        ? obj.settings.graphicsQuality
        : DEFAULT_SETTINGS.graphicsQuality,
    cameraSensitivity: sanitizeNumber(
      obj.settings?.cameraSensitivity,
      DEFAULT_SETTINGS.cameraSensitivity,
      0.3,
      2.0
    ),
    cameraMode:
      obj.settings?.cameraMode === 'first-person' ? 'first-person' : 'third-person',
    touchMode:
      obj.settings?.touchMode === 'always' || obj.settings?.touchMode === 'off'
        ? obj.settings.touchMode
        : 'auto',
    masterVolume: sanitizeNumber(obj.settings?.masterVolume, DEFAULT_SETTINGS.masterVolume, 0, 1),
    sfxVolume: sanitizeNumber(obj.settings?.sfxVolume, DEFAULT_SETTINGS.sfxVolume, 0, 1),
    muted: Boolean(obj.settings?.muted),
  };

  const settledRunIds = Array.isArray(obj.settledRunIds)
    ? obj.settledRunIds.filter((s): s is string => typeof s === 'string').slice(-200)
    : [];

  const unlockedRegions = Array.isArray(obj.unlockedRegions)
    ? Array.from(new Set(['hospital', ...obj.unlockedRegions.filter((s): s is string => typeof s === 'string')]))
    : ['hospital'];

  const discoveredSecretsGlobal = Array.isArray(obj.discoveredSecretsGlobal)
    ? Array.from(new Set(obj.discoveredSecretsGlobal.filter((s): s is string => typeof s === 'string')))
    : [];

  const activeRun =
    obj.activeRun &&
    typeof obj.activeRun === 'object' &&
    typeof obj.activeRun.runId === 'string' &&
    obj.activeRun.settlementProcessed !== true &&
    !settledRunIds.includes(obj.activeRun.runId)
      ? {
          runId: obj.activeRun.runId,
          regionId: typeof obj.activeRun.regionId === 'string' ? obj.activeRun.regionId : 'hospital',
          startedAt: sanitizeNumber(obj.activeRun.startedAt, Date.now(), 0, Date.now() + 86400000),
          diamondSpawnRoom:
            typeof obj.activeRun.diamondSpawnRoom === 'string'
              ? obj.activeRun.diamondSpawnRoom
              : 'or_1',
          diamondValue: Math.floor(sanitizeNumber(obj.activeRun.diamondValue, 320, 100, 10000)),
          diamondCollected: Boolean(obj.activeRun.diamondCollected),
          extractionActive: Boolean(obj.activeRun.extractionActive),
          ghostCoresEarned: Math.floor(sanitizeNumber(obj.activeRun.ghostCoresEarned, 0, 0, 100000)),
          xpEarned: Math.floor(sanitizeNumber(obj.activeRun.xpEarned, 0, 0, 100000)),
          secretsFound: Array.isArray(obj.activeRun.secretsFound)
            ? obj.activeRun.secretsFound.filter((s): s is string => typeof s === 'string')
            : [],
          discoveredRooms: Array.isArray(obj.activeRun.discoveredRooms)
            ? obj.activeRun.discoveredRooms.filter((s): s is string => typeof s === 'string')
            : ['lobby'],
          evidenceCollected: Math.floor(sanitizeNumber(obj.activeRun.evidenceCollected, 0, 0, 100)),
          settlementProcessed: false,
          hasWardKey: obj.activeRun.hasWardKey === true,
          hasLabKey: obj.activeRun.hasLabKey === true,
          openedDoors: Array.isArray(obj.activeRun.openedDoors)
            ? obj.activeRun.openedDoors.filter((s): s is string => typeof s === 'string')
            : [],
          collectedLootIds: Array.isArray(obj.activeRun.collectedLootIds)
            ? obj.activeRun.collectedLootIds.filter((s): s is string => typeof s === 'string')
            : [],
          revealedSecretDoors: Array.isArray(obj.activeRun.revealedSecretDoors)
            ? obj.activeRun.revealedSecretDoors.filter((s): s is string => typeof s === 'string')
            : [],
        }
      : null;

  return {
    version: SAVE_VERSION,
    playerName: typeof obj.playerName === 'string' && obj.playerName.trim() ? obj.playerName.trim().slice(0, 24) : 'Subject 09',
    xp,
    rank: rankDef.rank,
    ghostCores: Math.floor(sanitizeNumber(obj.ghostCores, 40, 0, 10_000_000)),
    diamondWallet: Math.floor(sanitizeNumber(obj.diamondWallet, 0, 0, 100_000_000)),
    totalDiamondsLost: Math.floor(sanitizeNumber(obj.totalDiamondsLost, 0, 0, 100_000_000)),
    upgrades,
    inventory,
    unlockedRegions,
    storyProgress: Math.floor(sanitizeNumber(obj.storyProgress, 0, 0, 100)),
    runsCompleted: Math.floor(sanitizeNumber(obj.runsCompleted, 0, 0, 1_000_000)),
    runsFailed: Math.floor(sanitizeNumber(obj.runsFailed, 0, 0, 1_000_000)),
    bestSurvivalSeconds: Math.floor(sanitizeNumber(obj.bestSurvivalSeconds, 0, 0, 1_000_000)),
    discoveredSecretsGlobal,
    settledRunIds,
    activeRun,
    lastPlayedAt: sanitizeNumber(obj.lastPlayedAt, Date.now(), 0, Date.now() + 86400000),
    lastDecayCheckAt: sanitizeNumber(obj.lastDecayCheckAt, Date.now(), 0, Date.now() + 86400000),
    lastDecayAmount: Math.floor(sanitizeNumber(obj.lastDecayAmount, 0, 0, 1_000_000)),
    settings,
  };
}

export function applyInactivityDecay(save: SaveData, now = Date.now()): SaveData {
  const inactiveMs = now - save.lastPlayedAt;
  if (inactiveMs <= INACTIVITY_GRACE_MS || save.xp <= 0) {
    return { ...save, lastDecayCheckAt: now, lastDecayAmount: 0 };
  }
  const DAY_MS = 24 * 60 * 60 * 1000;
  // Exact rule: 0% during first 3 full days (72h), then 5% per additional inactive day
  const extraDays = Math.max(1, Math.ceil((inactiveMs - INACTIVITY_GRACE_MS) / DAY_MS));
  const decayFactor = Math.min(0.65, extraDays * DAILY_DECAY_RATE);
  const lostXp = Math.max(1, Math.floor(save.xp * decayFactor));
  const nextXp = Math.max(0, save.xp - lostXp);
  const nextRank = getRankForXp(nextXp).rank;
  return {
    ...save,
    xp: nextXp,
    rank: nextRank,
    lastDecayCheckAt: now,
    lastDecayAmount: lostXp,
    lastPlayedAt: now,
  };
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw);
    const clean = sanitizeSave(parsed);
    const decayed = applyInactivityDecay(clean);
    persistSave(decayed);
    return decayed;
  } catch {
    return createInitialSave();
  }
}

export function persistSave(save: SaveData): void {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore quota failures gracefully
  }
}

export function resetSave(): SaveData {
  const fresh = createInitialSave();
  persistSave(fresh);
  return fresh;
}

export function generateRunId(): string {
  return `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function startNewActiveRun(save: SaveData, regionId: string, diamondSpawnRoom: string, baseDiamondValue: number): {
  save: SaveData;
  run: ActiveRunState;
} {
  const rankDef = getRankForXp(save.xp);
  const scaledDiamond = Math.round(baseDiamondValue * (1 + rankDef.diamondBonusPct / 100));
  const run: ActiveRunState = {
    runId: generateRunId(),
    regionId,
    startedAt: Date.now(),
    diamondSpawnRoom,
    diamondValue: scaledDiamond,
    diamondCollected: false,
    extractionActive: false,
    ghostCoresEarned: 0,
    xpEarned: 0,
    secretsFound: [],
    discoveredRooms: ['lobby'],
    evidenceCollected: 0,
    settlementProcessed: false,
    hasWardKey: false,
    hasLabKey: false,
    openedDoors: [],
    collectedLootIds: [],
    revealedSecretDoors: [],
  };

  // Keys are run-scoped in Chapter 1 so players must explore to unlock rooms each run
  const nextInventory: Record<ItemId, number> = {
    ...save.inventory,
    ward_key: 0,
    lab_key: 0,
    medkit: Math.max(save.inventory.medkit, 2),
    battery: Math.max(save.inventory.battery, 2),
    ghost_salt: Math.max(save.inventory.ghost_salt, 1),
  };

  const nextSave: SaveData = {
    ...save,
    inventory: nextInventory,
    activeRun: run,
    lastPlayedAt: Date.now(),
  };
  persistSave(nextSave);
  return { save: nextSave, run };
}

/**
 * Atomic, idempotent run settlement.
 * Guarantees ZERO duplicate Diamond crediting or Ghost Core duplication.
 */
export function settleRun(
  save: SaveData,
  params: {
    runId: string;
    outcome: 'extracted' | 'died';
    regionName: string;
    diamondCollected: boolean;
    diamondRunValue: number;
    ghostCoresEarned: number;
    xpEarned: number;
    secretsFound: string[];
    survivalSeconds: number;
    causeOfDeath?: string;
  }
): { save: SaveData; summary: RunSummary } {
  const walletBefore = save.diamondWallet;
  const rankBefore = save.rank;

  const alreadySettled =
    save.settledRunIds.includes(params.runId) ||
    Boolean(save.activeRun && save.activeRun.runId === params.runId && save.activeRun.settlementProcessed);

  if (alreadySettled) {
    return {
      save,
      summary: {
        runId: params.runId,
        outcome: params.outcome,
        regionName: params.regionName,
        diamondCollected: params.diamondCollected,
        diamondRunValue: Math.max(0, Math.floor(params.diamondRunValue)),
        diamondRetained: 0,
        diamondLost: 0,
        walletBefore,
        walletAfter: walletBefore,
        ghostCoresEarned: 0,
        xpEarned: 0,
        rankBefore,
        rankAfter: rankBefore,
        rankName: getRankForXp(save.xp).name,
        secretsFound: params.secretsFound.length,
        survivalSeconds: Math.max(0, Math.floor(params.survivalSeconds)),
        causeOfDeath: params.causeOfDeath,
        duplicateBlocked: true,
      },
    };
  }

  // Strictly validate Diamond value against activeRun when matching to prevent tampering
  const safeDiamondValue =
    save.activeRun && save.activeRun.runId === params.runId
      ? Math.floor(sanitizeNumber(save.activeRun.diamondValue, 0, 0, 10000))
      : Math.floor(sanitizeNumber(params.diamondRunValue, 0, 0, 10000));

  const safeDiamondCollected =
    save.activeRun && save.activeRun.runId === params.runId
      ? Boolean(params.diamondCollected || save.activeRun.diamondCollected)
      : Boolean(params.diamondCollected);

  let diamondRetained = 0;
  let diamondLost = 0;
  if (safeDiamondCollected && safeDiamondValue > 0) {
    if (params.outcome === 'extracted') {
      diamondRetained = safeDiamondValue;
      diamondLost = 0;
    } else {
      // Death rule: 50% retained, 50% permanently lost
      diamondRetained = Math.floor(safeDiamondValue * 0.5);
      diamondLost = safeDiamondValue - diamondRetained;
    }
  }

  const safeXpEarned = Math.floor(sanitizeNumber(params.xpEarned, 0, 0, 5000));
  const safeRunCores = Math.floor(sanitizeNumber(params.ghostCoresEarned, 0, 0, 2500));
  const safeSurvivalSeconds = Math.floor(sanitizeNumber(params.survivalSeconds, 0, 0, 1_000_000));

  const nextXp = save.xp + safeXpEarned;
  const nextRankDef = getRankForXp(nextXp);
  let rankBonusCores = 0;
  for (const r of RANK_TABLE) {
    if (r.rank > rankBefore && r.rank <= nextRankDef.rank) {
      rankBonusCores += r.coreReward;
    }
  }

  const totalGhostCores = safeRunCores + rankBonusCores;

  const nextSave: SaveData = {
    ...save,
    xp: nextXp,
    rank: nextRankDef.rank,
    ghostCores: save.ghostCores + totalGhostCores,
    diamondWallet: save.diamondWallet + diamondRetained,
    totalDiamondsLost: save.totalDiamondsLost + diamondLost,
    runsCompleted: save.runsCompleted + (params.outcome === 'extracted' ? 1 : 0),
    runsFailed: save.runsFailed + (params.outcome === 'died' ? 1 : 0),
    bestSurvivalSeconds: Math.max(save.bestSurvivalSeconds, safeSurvivalSeconds),
    storyProgress:
      params.outcome === 'extracted'
        ? Math.min(100, Math.max(save.storyProgress, 15 + save.runsCompleted * 10))
        : save.storyProgress,
    discoveredSecretsGlobal: Array.from(
      new Set([...save.discoveredSecretsGlobal, ...params.secretsFound])
    ),
    settledRunIds: [...save.settledRunIds, params.runId].slice(-200),
    activeRun: null,
    lastPlayedAt: Date.now(),
  };

  persistSave(nextSave);

  return {
    save: nextSave,
    summary: {
      runId: params.runId,
      outcome: params.outcome,
      regionName: params.regionName,
      diamondCollected: safeDiamondCollected,
      diamondRunValue: safeDiamondValue,
      diamondRetained,
      diamondLost,
      walletBefore,
      walletAfter: nextSave.diamondWallet,
      ghostCoresEarned: totalGhostCores,
      xpEarned: safeXpEarned,
      rankBefore,
      rankAfter: nextRankDef.rank,
      rankName: nextRankDef.name,
      secretsFound: params.secretsFound.length,
      survivalSeconds: safeSurvivalSeconds,
      causeOfDeath: params.causeOfDeath,
    },
  };
}

export function purchaseUpgrade(save: SaveData, key: UpgradeKey): SaveData | null {
  const currentLevel = save.upgrades[key] ?? 0;
  if (currentLevel >= MAX_UPGRADE_LEVEL) return null;
  const cost = getUpgradeCost(key, currentLevel);
  if (save.ghostCores < cost) return null;

  const nextSave: SaveData = {
    ...save,
    ghostCores: save.ghostCores - cost,
    upgrades: {
      ...save.upgrades,
      [key]: currentLevel + 1,
    },
    lastPlayedAt: Date.now(),
  };
  persistSave(nextSave);
  return nextSave;
}

export function craftSupplyWithCores(save: SaveData, itemId: 'medkit' | 'battery' | 'ghost_salt'): SaveData | null {
  const costs = { medkit: 20, battery: 15, ghost_salt: 25 };
  const cost = costs[itemId];
  if (save.ghostCores < cost) return null;
  const nextSave: SaveData = {
    ...save,
    ghostCores: save.ghostCores - cost,
    inventory: {
      ...save.inventory,
      [itemId]: (save.inventory[itemId] ?? 0) + 1,
    },
    lastPlayedAt: Date.now(),
  };
  persistSave(nextSave);
  return nextSave;
}

export function updateSettings(save: SaveData, patch: Partial<GameSettings>): SaveData {
  const nextSave: SaveData = {
    ...save,
    settings: {
      ...save.settings,
      ...patch,
    },
  };
  persistSave(nextSave);
  return nextSave;
}
