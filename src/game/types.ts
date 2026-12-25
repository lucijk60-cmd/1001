export type GameScreen = 'menu' | 'playing' | 'paused' | 'summary';

export type ModalPanel =
  | null
  | 'character'
  | 'inventory'
  | 'upgrades'
  | 'map'
  | 'settings'
  | 'credits';

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type CameraMode = 'third-person' | 'first-person';
export type TouchMode = 'auto' | 'always' | 'off';

export type EnemyTypeId =
  | 'shadow_stalker'
  | 'cursed_nurse'
  | 'faceless_patient'
  | 'crawling_creature'
  | 'invisible_entity'
  | 'ancient_demon'
  | 'mutated_experiment'
  | 'the_watcher';

export type UpgradeKey =
  | 'health'
  | 'stamina'
  | 'strength'
  | 'speed'
  | 'resistance'
  | 'supernatural';

export type ItemId =
  | 'medkit'
  | 'battery'
  | 'ward_key'
  | 'lab_key'
  | 'ghost_salt'
  | 'evidence_file'
  | 'cursed_charm'
  | 'surgical_log';

export interface InventoryItem {
  id: ItemId;
  name: string;
  category: 'medical' | 'utility' | 'key' | 'tactical' | 'collectible' | 'artifact';
  description: string;
  quantity: number;
  usableInRun: boolean;
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  cameraSensitivity: number; // 0.3 to 2.0
  cameraMode: CameraMode;
  touchMode: TouchMode;
  masterVolume: number; // 0 to 1
  sfxVolume: number; // 0 to 1
  muted: boolean;
}

export interface RankDefinition {
  rank: number;
  name: string;
  minXp: number;
  coreReward: number;
  diamondBonusPct: number;
}

export interface CursedRegionDef {
  id: string;
  chapter: number;
  name: string;
  subtitle: string;
  difficulty: 'Moderate' | 'Severe' | 'Extreme' | 'Nightmare' | 'Abyssal';
  playable: boolean;
  environment: string;
  enemies: EnemyTypeId[];
  hazards: string[];
  secretsCount: number;
  rewardRange: [number, number];
  unlockRequirement: string;
  themeColor: string;
}

export interface EnemyCodexDef {
  id: EnemyTypeId;
  name: string;
  threat: 'High' | 'Severe' | 'Extreme' | 'Anomaly';
  behavior: string;
  weakness: string;
  activeInChapter1: boolean;
}

export interface ActiveRunState {
  runId: string;
  regionId: string;
  startedAt: number;
  diamondSpawnRoom: string;
  diamondValue: number;
  diamondCollected: boolean;
  extractionActive: boolean;
  ghostCoresEarned: number;
  xpEarned: number;
  secretsFound: string[];
  discoveredRooms: string[];
  evidenceCollected: number;
  settlementProcessed: boolean;
  hasWardKey?: boolean;
  hasLabKey?: boolean;
  openedDoors?: string[];
  collectedLootIds?: string[];
  revealedSecretDoors?: string[];
}

export interface RunSummary {
  runId: string;
  outcome: 'extracted' | 'died';
  regionName: string;
  diamondCollected: boolean;
  diamondRunValue: number;
  diamondRetained: number;
  diamondLost: number;
  walletBefore: number;
  walletAfter: number;
  ghostCoresEarned: number;
  xpEarned: number;
  rankBefore: number;
  rankAfter: number;
  rankName: string;
  secretsFound: number;
  survivalSeconds: number;
  causeOfDeath?: string;
  duplicateBlocked?: boolean;
}

export interface SaveData {
  version: number;
  playerName: string;
  xp: number;
  rank: number;
  ghostCores: number;
  diamondWallet: number;
  totalDiamondsLost: number;
  upgrades: Record<UpgradeKey, number>;
  inventory: Record<ItemId, number>;
  unlockedRegions: string[];
  storyProgress: number;
  runsCompleted: number;
  runsFailed: number;
  bestSurvivalSeconds: number;
  discoveredSecretsGlobal: string[];
  settledRunIds: string[];
  activeRun: ActiveRunState | null;
  lastPlayedAt: number;
  lastDecayCheckAt: number;
  lastDecayAmount: number;
  settings: GameSettings;
}

export interface LiveHudSnapshot {
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  battery: number;
  flashlightOn: boolean;
  crouching: boolean;
  sprinting: boolean;
  ghostSenseCooldown: number;
  ghostSenseActive: boolean;
  runDiamondValue: number;
  diamondCollected: boolean;
  extractionActive: boolean;
  extractionProgress: number; // 0..1
  runGhostCores: number;
  nearestEnemyDist: number;
  nearestEnemyName: string;
  nearestEnemyState: string;
  fearLevel: number; // 0..1
  watcherGaze: number; // 0..1
  hurtFlash: number; // 0..1
  saltFlash: number; // 0..1
  currentRoomId: string;
  currentRoomName: string;
  discoveredRooms: string[];
  revealedSecretDoors: string[];
  promptText: string;
  promptSubtext: string;
  canInteract: boolean;
  objectiveText: string;
  diamondHintText: string;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  cameraMode: CameraMode;
  enemiesOnRadar: Array<{ x: number; z: number; type: EnemyTypeId; state: string }>;
  diamondRadar: { x: number; z: number; collected: boolean } | null;
  toastText: string;
  elapsedSeconds: number;
  hasWardKey: boolean;
  hasLabKey: boolean;
  medkits: number;
  batteries: number;
  ghostSalt: number;
  openedDoors: string[];
  collectedLootIds: string[];
  staminaExhausted: boolean;
}

export interface MapRoomDef {
  id: string;
  name: string;
  shortName: string;
  x: number;
  z: number;
  w: number;
  d: number;
  kind: 'lobby' | 'corridor' | 'ward' | 'or' | 'elevator' | 'secret' | 'lab' | 'morgue' | 'extraction';
  lockedBy?: 'ward_key' | 'lab_key';
  secret?: boolean;
  floorTone?: string;
}

export interface ColliderBox {
  id?: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  blocksSight?: boolean;
  isDoor?: boolean;
  open?: boolean;
  height?: number;
}
