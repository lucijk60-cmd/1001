import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

// Safe data directory strictly confined to workspace root
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const LEADERBOARD_PATH = path.resolve(DATA_DIR, 'leaderboard.json');
const SETTLEMENTS_PATH = path.resolve(DATA_DIR, 'settlements.json');
const ACCOUNTS_PATH = path.resolve(DATA_DIR, 'accounts.json');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');

const VALID_MODES = new Set([
  'solo',
  'duo',
  'squad',
  'ranked',
  'ghost_hunting',
  'boss_survival',
  'training',
  'custom',
  'br_solo',
  'br_duo',
  'br_squad',
  'ranked_survival',
  'ghost_hunt',
  'hospital_extraction',
]);
const VALID_CHARACTERS = new Set(['vex', 'mara', 'kael', 'dante']);
const DIAMOND_SPAWN_SECTORS = [
  'old_dhaka',
  'padma_bridge',
  'sundarban_edge',
  'haunted_hospital',
  'chittagong_port',
  'sylhet_tea',
  'coxs_coast',
  'railway_yard',
  'zamindar_estate',
];
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_ROOMS = 48;
const MAX_PLAYERS_PER_ROOM = 50;
const MAX_SQUAD_ROOM_PLAYERS = 4;

function getMaxPlayersForSquadMode(mode: string): 1 | 2 | 4 {
  if (mode === 'br_duo' || mode === 'duo') return 2;
  if (mode === 'br_squad' || mode === 'squad' || mode === 'boss_survival') return 4;
  return 1;
}
const MAX_LEADERBOARD_ENTRIES = 50;
const MAX_WS_PAYLOAD_BYTES = 16 * 1024;
const MAX_WS_PER_IP = 12;
const MAX_MSGS_PER_SECOND = 45;
const MAX_RTC_SIGNALS_PER_SECOND = 15;
const MAX_RTC_SIGNAL_BYTES = 8192;
const MIN_FIRE_INTERVAL_MS = 70;

const MAX_GRENADES_PER_PLAYER = 6;
const RECONNECT_GRACE_MS = 15_000;
const AUTH_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_ORDINARY_FIREARM_HIT = 190;
const LOOT_PICKUP_MAX_DIST = 12;
const REVIVE_MAX_DIST = 6;
const GRENADE_BLAST_RADIUS = 6.5;

interface ServerWeaponSpec {
  id: string;
  damage: number;
  headshotMult: number;
  range: number;
  reloadMs: number;
  minFireIntervalMs: number;
  pellets: number;
  minFalloff: number;
}

const SERVER_WEAPON_SPECS: Record<string, ServerWeaponSpec> = {
  ash_carbine: { id: 'ash_carbine', damage: 26, headshotMult: 1.75, range: 72, reloadMs: 1900, minFireIntervalMs: 110, pellets: 1, minFalloff: 0.55 },
  nightfall_ar: { id: 'nightfall_ar', damage: 32, headshotMult: 1.85, range: 82, reloadMs: 1650, minFireIntervalMs: 95, pellets: 1, minFalloff: 0.58 },
  viper_smg: { id: 'viper_smg', damage: 19, headshotMult: 1.55, range: 42, reloadMs: 1350, minFireIntervalMs: 70, pellets: 1, minFalloff: 0.48 },
  grim_shotty: { id: 'grim_shotty', damage: 16, headshotMult: 1.45, range: 24, reloadMs: 2300, minFireIntervalMs: 650, pellets: 7, minFalloff: 0.35 },
  raven_sniper: { id: 'raven_sniper', damage: 88, headshotMult: 1.95, range: 145, reloadMs: 2500, minFireIntervalMs: 950, pellets: 1, minFalloff: 0.85 },
  ward_pistol: { id: 'ward_pistol', damage: 22, headshotMult: 1.75, range: 40, reloadMs: 1150, minFireIntervalMs: 180, pellets: 1, minFalloff: 0.5 },
  exorcist_coil: { id: 'exorcist_coil', damage: 44, headshotMult: 1.9, range: 86, reloadMs: 2100, minFireIntervalMs: 145, pellets: 1, minFalloff: 0.65 },
  spectral_minigun: { id: 'spectral_minigun', damage: 29, headshotMult: 1.6, range: 70, reloadMs: 3100, minFireIntervalMs: 80, pellets: 1, minFalloff: 0.55 },
  ritual_blade: { id: 'ritual_blade', damage: 62, headshotMult: 1.25, range: 4.2, reloadMs: 150, minFireIntervalMs: 420, pellets: 1, minFalloff: 1.0 },
  frag_grenade: { id: 'frag_grenade', damage: 110, headshotMult: 1.0, range: 32, reloadMs: 400, minFireIntervalMs: 1000, pellets: 1, minFalloff: 0.2 },
};

function computeAuthoritativeHitDamage(weaponId: string, dist: number, headshot: boolean): number {
  const spec = SERVER_WEAPON_SPECS[weaponId] ?? SERVER_WEAPON_SPECS.ash_carbine;
  if (dist > spec.range * 1.15) return 0;
  const falloffRatio = Math.max(0, Math.min(1, (dist - spec.range * 0.35) / Math.max(1, spec.range * 0.8)));
  const falloff = 1 - falloffRatio * (1 - spec.minFalloff);
  const rawMax =
    spec.pellets > 1
      ? spec.damage * spec.pellets * (headshot ? spec.headshotMult : 1) * Math.max(0.35, 1 - dist / Math.max(1, spec.range))
      : spec.damage * (headshot ? spec.headshotMult : 1) * falloff;
  return Math.max(1, Math.min(MAX_ORDINARY_FIREARM_HIT, Math.round(rawMax)));
}

interface RoomLootItem {
  id: string;
  kind: 'medkit' | 'armor' | 'grenade' | 'ghost_core' | 'diamond';
  x: number;
  y: number;
  z: number;
  value: number;
  pickedUpBy: string | null;
}

interface DisconnectedSlot {
  player: PlayerState;
  expiresAtMs: number;
  timer: NodeJS.Timeout;
}

interface PlayerState {
  playerId: string;
  playerName: string;
  isHuman: boolean;
  teamId: number;
  slotIndex: number;
  ready: boolean;
  characterId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  armor: number;
  grenades: number;
  weaponId: string;
  alive: boolean;
  downed: boolean;
  crouch: boolean;
  sprint: boolean;
  ads: boolean;
  kills: number;
  damageDealt: number;
  ghostCoresRun: number;
  reconnectToken: string;
  lastSeenMs: number;
}

interface RoomState {
  roomId: string;
  roomCode: string;
  matchId: string;
  mode: string;
  hostId: string;
  isSquadRoom: boolean;
  maxPlayers: number;
  inMatch: boolean;
  initialMatchPlayers: number;
  seed: number;
  diamondRoom: string;
  diamondValue: number;
  diamondHolderId: string | null;
  createdAtMs: number;
  players: Map<string, PlayerState>;
  sockets: Map<string, WebSocket>;
  disconnectedSlots: Map<string, DisconnectedSlot>;
  loot: Map<string, RoomLootItem>;
  grenadeTimers: Set<NodeJS.Timeout>;
  dirtyPlayers: Set<string>;
  zone: {
    phase: number;
    centerX: number;
    centerZ: number;
    radius: number;
    nextRadius: number;
    shrinking: boolean;
  };
}

interface LeaderboardEntry {
  matchId: string;
  playerName: string;
  mode: string;
  placement: number;
  kills: number;
  monsterKills: number;
  damageDealt: number;
  survivalSeconds: number;
  diamondExtracted: number;
  victory: boolean;
  isOfflineBots: boolean;
  recordedAt: string;
}

interface ClientSession {
  playerId: string;
  clientIp: string;
  roomId: string | null;
  msgWindowStart: number;
  msgCount: number;
  rtcWindowStart: number;
  rtcCount: number;
  lastFireMs: number;
  lastReloadMs: number;
  lastGrenadeMs: number;
}

const rooms = new Map<string, RoomState>();
const roomsByCode = new Map<string, string>();
const wsCountByIp = new Map<string, number>();
const settledMatchIds = new Set<string>();
const settledExtractionRunIds = new Set<string>();
const settledPurchaseIds = new Set<string>();
const MAX_SETTLED_IDS = 500;
const lbRateLimits = new Map<string, { windowStart: number; count: number }>();
const LB_MAX_PER_MINUTE = 6;
const extractionRateLimits = new Map<string, { windowStart: number; count: number }>();
const EXTRACTION_MAX_PER_MINUTE = 12;
let leaderboard: LeaderboardEntry[] = [];

function recordSettledMatch(matchId: string): void {
  settledMatchIds.add(matchId);
  if (settledMatchIds.size > MAX_SETTLED_IDS) {
    const oldest = settledMatchIds.values().next().value;
    if (oldest) settledMatchIds.delete(oldest);
  }
  saveSettlements();
}

function isAllowedOriginFromHeaders(headers: http.IncomingHttpHeaders): boolean {
  const origin = headers.origin;
  if (!origin) return true; // Non-browser / same-origin CLI or health probe
  const fwdHost = headers['x-forwarded-host'];
  const expectedHost = (Array.isArray(fwdHost) ? fwdHost[0] : fwdHost || headers.host || '').split(',')[0].trim().toLowerCase();
  if (!expectedHost) return true;
  try {
    const parsed = new URL(origin);
    if (parsed.host.toLowerCase() === expectedHost) return true;
    if (process.env.APP_URL) {
      const appHost = new URL(process.env.APP_URL).host.toLowerCase();
      if (parsed.host.toLowerCase() === appHost) return true;
    }
    return false;
  } catch {
    return false;
  }
}

function isAllowedOrigin(req: express.Request): boolean {
  return isAllowedOriginFromHeaders(req.headers);
}

function checkLeaderboardRateLimit(ip: string): boolean {
  const now = Date.now();
  if (lbRateLimits.size > 2000) {
    for (const [k, v] of lbRateLimits.entries()) {
      if (now - v.windowStart > 60000) lbRateLimits.delete(k);
    }
  }
  const existing = lbRateLimits.get(ip);
  if (!existing || now - existing.windowStart >= 60000) {
    lbRateLimits.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  if (existing.count >= LB_MAX_PER_MINUTE) return false;
  existing.count += 1;
  return true;
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeText(v: unknown, maxLen: number, fallback: string): string {
  if (typeof v !== 'string') return fallback;
  const cleaned = v.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeId(v: unknown, maxLen: number): string {
  if (typeof v !== 'string') return '';
  return v.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen);
}

function loadLeaderboard(): void {
  try {
    if (!LEADERBOARD_PATH.startsWith(DATA_DIR + path.sep)) return;
    if (!fs.existsSync(LEADERBOARD_PATH)) return;
    const raw = fs.readFileSync(LEADERBOARD_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      leaderboard = parsed.slice(0, MAX_LEADERBOARD_ENTRIES).filter((item) => {
        return (
          item &&
          typeof item.matchId === 'string' &&
          typeof item.playerName === 'string' &&
          typeof item.kills === 'number'
        );
      });
      for (const e of leaderboard) settledMatchIds.add(e.matchId);
    }
  } catch {
    leaderboard = [];
  }
}

let saveInFlight = false;
let saveQueued = false;

function saveLeaderboard(): void {
  if (!LEADERBOARD_PATH.startsWith(DATA_DIR + path.sep)) return;
  if (saveInFlight) {
    saveQueued = true;
    return;
  }
  saveInFlight = true;
  const payload = JSON.stringify(leaderboard, null, 2);
  const tmp = `${LEADERBOARD_PATH}.tmp`;
  void fs.promises
    .mkdir(DATA_DIR, { recursive: true })
    .then(() => fs.promises.writeFile(tmp, payload, 'utf8'))
    .then(() => fs.promises.rename(tmp, LEADERBOARD_PATH))
    .catch(() => {
      // Non-fatal in read-only runtimes; in-memory state stays valid
    })
    .finally(() => {
      saveInFlight = false;
      if (saveQueued) {
        saveQueued = false;
        saveLeaderboard();
      }
    });
}

let settlementsSaveInFlight = false;
let settlementsSaveQueued = false;

function loadSettlements(): void {
  try {
    if (!SETTLEMENTS_PATH.startsWith(DATA_DIR + path.sep)) return;
    if (!fs.existsSync(SETTLEMENTS_PATH)) return;
    const raw = fs.readFileSync(SETTLEMENTS_PATH, 'utf8');
    const parsed = JSON.parse(raw) as { matchIds?: unknown; runIds?: unknown; purchaseIds?: unknown };
    if (Array.isArray(parsed.matchIds)) {
      for (const id of parsed.matchIds.slice(-MAX_SETTLED_IDS)) {
        if (typeof id === 'string') {
          const clean = sanitizeId(id, 64);
          if (clean) settledMatchIds.add(clean);
        }
      }
    }
    if (Array.isArray(parsed.runIds)) {
      for (const id of parsed.runIds.slice(-MAX_SETTLED_IDS)) {
        if (typeof id === 'string') {
          const clean = sanitizeId(id, 64);
          if (clean) settledExtractionRunIds.add(clean);
        }
      }
    }
    if (Array.isArray(parsed.purchaseIds)) {
      for (const id of parsed.purchaseIds.slice(-MAX_SETTLED_IDS)) {
        if (typeof id === 'string') {
          const clean = sanitizeId(id, 64);
          if (clean) settledPurchaseIds.add(clean);
        }
      }
    }
  } catch {
    // Non-fatal; fresh in-memory replay protection sets remain active
  }
}

function saveSettlements(): void {
  if (!SETTLEMENTS_PATH.startsWith(DATA_DIR + path.sep)) return;
  if (settlementsSaveInFlight) {
    settlementsSaveQueued = true;
    return;
  }
  settlementsSaveInFlight = true;
  const payload = JSON.stringify({
    matchIds: Array.from(settledMatchIds).slice(-MAX_SETTLED_IDS),
    runIds: Array.from(settledExtractionRunIds).slice(-MAX_SETTLED_IDS),
    purchaseIds: Array.from(settledPurchaseIds).slice(-MAX_SETTLED_IDS),
  });
  const tmp = `${SETTLEMENTS_PATH}.tmp`;
  void fs.promises
    .mkdir(DATA_DIR, { recursive: true })
    .then(() => fs.promises.writeFile(tmp, payload, 'utf8'))
    .then(() => fs.promises.rename(tmp, SETTLEMENTS_PATH))
    .catch(() => {
      // Non-fatal in read-only environments
    })
    .finally(() => {
      settlementsSaveInFlight = false;
      if (settlementsSaveQueued) {
        settlementsSaveQueued = false;
        saveSettlements();
      }
    });
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 40; attempt++) {
    const bytes = crypto.randomBytes(6);
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
    }
    if (!roomsByCode.has(code)) return code;
  }
  return `SQ${crypto.randomInt(1000, 9999)}`;
}

function sanitizeRoomCode(v: unknown): string {
  if (typeof v !== 'string') return '';
  return v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function findNextFreeSlot(room: RoomState): number {
  const used = new Set<number>();
  for (const p of room.players.values()) used.add(p.slotIndex);
  for (let i = 0; i < room.maxPlayers; i++) {
    if (!used.has(i)) return i;
  }
  return room.players.size;
}

function pickDiamondSpawn(): { diamondRoom: string; diamondValue: number } {
  const diamondRoom = DIAMOND_SPAWN_SECTORS[crypto.randomInt(0, DIAMOND_SPAWN_SECTORS.length)];
  const diamondValue = crypto.randomInt(300, 560);
  return { diamondRoom, diamondValue };
}

function serializeSquadRoom(room: RoomState) {
  const members = Array.from(room.players.values())
    .sort((a, b) => a.slotIndex - b.slotIndex)
    .map((p) => ({
      playerId: p.playerId,
      playerName: p.playerName,
      characterId: p.characterId,
      slotIndex: p.slotIndex,
      ready: p.ready,
      hp: p.hp,
      maxHp: p.maxHp,
      alive: p.alive,
    }));
  return {
    roomId: room.roomId,
    roomCode: room.roomCode,
    mode: room.mode,
    hostId: room.hostId,
    inMatch: room.inMatch,
    maxPlayers: room.maxPlayers,
    seed: room.seed,
    diamondRoom: room.diamondRoom,
    diamondValue: room.diamondValue,
    members,
  };
}

function broadcastRoomUpdate(room: RoomState): void {
  broadcastToRoom(room, {
    type: 'room:update',
    room: serializeSquadRoom(room),
  });
}

function spawnRoomLoot(room: RoomState): RoomLootItem[] {
  room.loot.clear();
  room.diamondHolderId = null;
  const items: RoomLootItem[] = [
    // Mandatory single Diamond per match/run
    {
      id: `diamond_${room.seed}`,
      kind: 'diamond',
      x: ((room.seed % 37) - 18) * 1.4,
      y: 1.0,
      z: (((room.seed >> 3) % 37) - 18) * 1.4,
      value: room.diamondValue,
      pickedUpBy: null,
    },
    { id: `med_${room.seed}_1`, kind: 'medkit', x: -8, y: 0.8, z: 6, value: 45, pickedUpBy: null },
    { id: `med_${room.seed}_2`, kind: 'medkit', x: 10, y: 0.8, z: -5, value: 45, pickedUpBy: null },
    { id: `arm_${room.seed}_1`, kind: 'armor', x: 4, y: 0.8, z: 12, value: 35, pickedUpBy: null },
    { id: `grd_${room.seed}_1`, kind: 'grenade', x: -12, y: 0.8, z: -4, value: 1, pickedUpBy: null },
    { id: `gc_${room.seed}_1`, kind: 'ghost_core', x: 14, y: 0.9, z: 8, value: 15, pickedUpBy: null },
    { id: `gc_${room.seed}_2`, kind: 'ghost_core', x: -15, y: 0.9, z: -12, value: 15, pickedUpBy: null },
  ];
  for (const item of items) room.loot.set(item.id, item);
  return items;
}

function clearRoomTimers(room: RoomState): void {
  for (const t of room.grenadeTimers) clearTimeout(t);
  room.grenadeTimers.clear();
  for (const slot of room.disconnectedSlots.values()) clearTimeout(slot.timer);
  room.disconnectedSlots.clear();
}

function buildPlacements(room: RoomState) {
  const all = Array.from(room.players.values());
  all.sort((a, b) => {
    if (a.alive !== b.alive) return a.alive ? -1 : 1;
    if (a.kills !== b.kills) return b.kills - a.kills;
    if (a.damageDealt !== b.damageDealt) return b.damageDealt - a.damageDealt;
    return b.hp - a.hp;
  });
  return all.map((p, idx) => ({
    playerId: p.playerId,
    playerName: p.playerName,
    teamId: p.teamId,
    placement: idx + 1,
    kills: p.kills,
    damage: p.damageDealt,
    alive: p.alive,
    isHuman: p.isHuman,
  }));
}

function finishMatchInRoom(room: RoomState): boolean {
  if (!room.inMatch) return false;
  const placements = buildPlacements(room);
  const finishedMatchId = room.matchId;
  room.inMatch = false;
  room.diamondHolderId = null;
  for (const t of room.grenadeTimers) clearTimeout(t);
  room.grenadeTimers.clear();

  broadcastToRoom(room, {
    type: 'match:end',
    matchId: finishedMatchId,
    mode: room.mode,
    placements,
    humanPlayers: room.players.size,
  });

  // Reset surviving/downed players cleanly back to lobby readiness
  for (const p of room.players.values()) {
    p.hp = p.maxHp;
    p.armor = 0;
    p.grenades = 3;
    p.alive = true;
    p.downed = false;
    p.kills = 0;
    p.damageDealt = 0;
    p.ghostCoresRun = 0;
    p.ready = p.playerId === room.hostId;
  }
  broadcastRoomUpdate(room);
  return true;
}

function checkAndFinishMatch(room: RoomState): void {
  if (!room.inMatch || room.initialMatchPlayers < 2) return;
  const livingTeams = new Set<number>();
  for (const p of room.players.values()) {
    if (p.alive) livingTeams.add(p.teamId);
  }
  if (livingTeams.size <= 1) {
    finishMatchInRoom(room);
  }
}

function getOrCreateRoom(
  requestedRoomId: string,
  requestedMode: string,
  options?: { isSquadRoom?: boolean; maxPlayers?: number; hostId?: string }
): RoomState | null {
  const mode = VALID_MODES.has(requestedMode) ? requestedMode : 'br_squad';
  const cleanId = sanitizeId(requestedRoomId, 28) || `bd-${mode}`;
  const existing = rooms.get(cleanId);
  if (existing) return existing;
  if (rooms.size >= MAX_ROOMS) return null;

  const isSquadRoom = Boolean(options?.isSquadRoom);
  const maxPlayers = Math.max(
    1,
    Math.min(MAX_PLAYERS_PER_ROOM, options?.maxPlayers ?? (isSquadRoom ? MAX_SQUAD_ROOM_PLAYERS : MAX_PLAYERS_PER_ROOM))
  );
  const roomCode = generateRoomCode();
  const spawn = pickDiamondSpawn();

  const created: RoomState = {
    roomId: cleanId,
    roomCode,
    matchId: `m_${crypto.randomBytes(6).toString('hex')}`,
    mode,
    hostId: options?.hostId ?? '',
    isSquadRoom,
    maxPlayers,
    inMatch: false,
    initialMatchPlayers: 0,
    seed: crypto.randomInt(100000, 999999),
    diamondRoom: spawn.diamondRoom,
    diamondValue: spawn.diamondValue,
    diamondHolderId: null,
    createdAtMs: Date.now(),
    players: new Map(),
    sockets: new Map(),
    disconnectedSlots: new Map(),
    loot: new Map(),
    grenadeTimers: new Set(),
    dirtyPlayers: new Set(),
    zone: {
      phase: 1,
      centerX: 0,
      centerZ: 0,
      radius: 155,
      nextRadius: 105,
      shrinking: false,
    },
  };
  rooms.set(cleanId, created);
  roomsByCode.set(roomCode, cleanId);
  return created;
}

function broadcastToRoom(room: RoomState, payload: unknown, excludePlayerId?: string): void {
  const text = JSON.stringify(payload);
  for (const [pid, sock] of room.sockets.entries()) {
    if (excludePlayerId && pid === excludePlayerId) continue;
    if (sock.readyState === WebSocket.OPEN) {
      sock.send(text);
    }
  }
}

function safeSend(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function getOnlineSummary() {
  let onlinePlayers = 0;
  const roomList: Array<{ roomId: string; roomCode: string; mode: string; players: number; maxPlayers: number; inMatch: boolean }> = [];
  for (const r of rooms.values()) {
    onlinePlayers += r.players.size;
    roomList.push({
      roomId: r.roomId,
      roomCode: r.roomCode,
      mode: r.mode,
      players: r.players.size,
      maxPlayers: r.maxPlayers,
      inMatch: r.inMatch,
    });
  }
  return { onlinePlayers, roomCount: rooms.size, rooms: roomList };
}

function deleteRoomIfEmpty(room: RoomState): void {
  if (room.players.size === 0 && room.disconnectedSlots.size === 0) {
    clearRoomTimers(room);
    roomsByCode.delete(room.roomCode);
    rooms.delete(room.roomId);
  }
}

function finalizeRemovePlayer(room: RoomState, playerId: string): void {
  room.players.delete(playerId);
  room.sockets.delete(playerId);
  room.dirtyPlayers.delete(playerId);

  if (room.hostId === playerId) {
    const nextMember = Array.from(room.players.values()).sort((a, b) => a.slotIndex - b.slotIndex)[0];
    room.hostId = nextMember ? nextMember.playerId : '';
  }

  broadcastToRoom(room, {
    type: 'state:delta',
    tick: Date.now(),
    players: [],
    removedIds: [playerId],
  });
  if (room.inMatch) checkAndFinishMatch(room);
  if (room.players.size > 0) {
    broadcastRoomUpdate(room);
  } else {
    deleteRoomIfEmpty(room);
  }
}

function removePlayerFromRoom(session: ClientSession, allowReconnect = false): void {
  if (!session.roomId) return;
  const room = rooms.get(session.roomId);
  if (!room) {
    session.roomId = null;
    return;
  }
  const existing = room.players.get(session.playerId);
  // Offer a 15s reconnect grace window when a player drops mid-match
  if (allowReconnect && room.inMatch && existing && room.players.size > 0) {
    room.sockets.delete(session.playerId);
    const oldSlot = room.disconnectedSlots.get(existing.reconnectToken);
    if (oldSlot) clearTimeout(oldSlot.timer);
    const timer = setTimeout(() => {
      const slot = room.disconnectedSlots.get(existing.reconnectToken);
      if (!slot) return;
      room.disconnectedSlots.delete(existing.reconnectToken);
      finalizeRemovePlayer(room, slot.player.playerId);
    }, RECONNECT_GRACE_MS);
    timer.unref();
    room.disconnectedSlots.set(existing.reconnectToken, {
      player: existing,
      expiresAtMs: Date.now() + RECONNECT_GRACE_MS,
      timer,
    });
    session.roomId = null;
    return;
  }
  finalizeRemovePlayer(room, session.playerId);
  session.roomId = null;
}

function recordExtractionRun(runId: string): void {
  settledExtractionRunIds.add(runId);
  if (settledExtractionRunIds.size > MAX_SETTLED_IDS) {
    const oldest = settledExtractionRunIds.values().next().value;
    if (oldest) settledExtractionRunIds.delete(oldest);
  }
  saveSettlements();
}

function checkExtractionRateLimit(ip: string): boolean {
  const now = Date.now();
  if (extractionRateLimits.size > 2000) {
    for (const [k, v] of extractionRateLimits.entries()) {
      if (now - v.windowStart > 60000) extractionRateLimits.delete(k);
    }
  }
  const existing = extractionRateLimits.get(ip);
  if (!existing || now - existing.windowStart >= 60000) {
    extractionRateLimits.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  if (existing.count >= EXTRACTION_MAX_PER_MINUTE) return false;
  existing.count += 1;
  return true;
}

function joinRoomAsPlayer(
  ws: WebSocket,
  session: ClientSession,
  room: RoomState,
  playerName: string,
  characterId: string,
  now: number,
  coords?: { x?: unknown; y?: unknown; z?: unknown; yaw?: unknown }
): boolean {
  if (session.roomId && session.roomId !== room.roomId) {
    removePlayerFromRoom(session);
  }
  if (room.players.size >= room.maxPlayers && !room.players.has(session.playerId)) {
    safeSend(ws, {
      type: 'error',
      code: 'ROOM_FULL',
      message: `Room is full (${room.players.size}/${room.maxPlayers})`,
    });
    return false;
  }

  const existing = room.players.get(session.playerId);
  const slotIndex = existing ? existing.slotIndex : findNextFreeSlot(room);
  if (!room.hostId) room.hostId = session.playerId;
  const modeTeamSize = getMaxPlayersForSquadMode(room.mode);

  const player: PlayerState = existing
    ? {
        ...existing,
        playerName,
        characterId,
        lastSeenMs: now,
      }
    : {
        playerId: session.playerId,
        playerName,
        isHuman: true,
        teamId: room.isSquadRoom ? 0 : modeTeamSize === 1 ? slotIndex : Math.floor(slotIndex / modeTeamSize),
        slotIndex,
        ready: room.hostId === session.playerId,
        characterId,
        x: clampNum(coords?.x, -220, 220, -4 + slotIndex * 2),
        y: clampNum(coords?.y, -10, 40, 2),
        z: clampNum(coords?.z, -240, 240, 8),
        yaw: clampNum(coords?.yaw, -Math.PI * 4, Math.PI * 4, 0),
        hp: 200,
        maxHp: 200,
        armor: 0,
        grenades: 3,
        weaponId: 'ash_carbine',
        alive: true,
        downed: false,
        crouch: false,
        sprint: false,
        ads: false,
        kills: 0,
        damageDealt: 0,
        ghostCoresRun: 0,
        reconnectToken: crypto.randomBytes(16).toString('hex'),
        lastSeenMs: now,
      };

  room.players.set(session.playerId, player);
  room.sockets.set(session.playerId, ws);
  session.roomId = room.roomId;

  safeSend(ws, {
    type: 'room:init',
    roomId: room.roomId,
    roomCode: room.roomCode,
    hostId: room.hostId,
    inMatch: room.inMatch,
    maxPlayers: room.maxPlayers,
    diamondRoom: room.diamondRoom,
    diamondValue: room.diamondValue,
    reconnectToken: player.reconnectToken,
    seed: room.seed,
    mode: room.mode,
    players: Array.from(room.players.values()).map(({ reconnectToken: _rt, ...pub }) => pub),
    loot: Array.from(room.loot.values()),
    zone: room.zone,
  });

  broadcastRoomUpdate(room);
  broadcastToRoom(
    room,
    {
      type: 'state:delta',
      tick: now,
      players: [
        (({ reconnectToken: _rt, ...pub }) => pub)(player),
      ],
    },
    session.playerId
  );
  return true;
}

loadLeaderboard();
loadSettlements();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '32kb' }));

// Clean JSON error response for malformed request bodies (prevents HTML stack traces)
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid JSON payload' });
    return;
  }
  if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
    res.status(413).json({ error: 'Payload too large' });
    return;
  }
  next(err);
});

// Security headers for iframe-compatible Express serving (no X-Frame-Options)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', (_req, res) => {
  const summary = getOnlineSummary();
  res.json({
    ok: true,
    runtime: `Node.js ${process.version}`,
    uptimeSeconds: Math.floor(process.uptime()),
    wsPath: '/ws',
    ...summary,
  });
});

app.get('/api/rooms', (_req, res) => {
  res.json(getOnlineSummary());
});

app.get('/api/leaderboard', (_req, res) => {
  res.json({
    entries: leaderboard.slice(0, 25),
    totalRecorded: leaderboard.length,
  });
});

app.post('/api/leaderboard', (req, res) => {
  if (!isAllowedOrigin(req)) {
    res.status(403).json({ error: 'Origin not allowed' });
    return;
  }
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkLeaderboardRateLimit(clientIp)) {
    res.status(429).json({ error: 'Too many submissions. Please wait a minute.' });
    return;
  }

  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ error: 'Invalid payload' });
    return;
  }
  const matchId = sanitizeId(body.matchId, 64);
  if (!matchId || matchId.length < 6) {
    res.status(400).json({ error: 'Invalid matchId' });
    return;
  }
  if (settledMatchIds.has(matchId)) {
    res.status(409).json({ error: 'Match already recorded', duplicate: true });
    return;
  }

  const mode = sanitizeText(body.mode, 24, 'solo');
  const entry: LeaderboardEntry = {
    matchId,
    playerName: sanitizeText(body.playerName, 24, 'Survivor'),
    mode: VALID_MODES.has(mode) ? mode : 'solo',
    placement: Math.round(clampNum(body.placement, 1, 50, 50)),
    kills: Math.round(clampNum(body.kills, 0, 50, 0)),
    monsterKills: Math.round(clampNum(body.monsterKills, 0, 60, 0)),
    damageDealt: Math.round(clampNum(body.damageDealt, 0, 25000, 0)),
    survivalSeconds: Math.round(clampNum(body.survivalSeconds, 0, 7200, 0)),
    diamondExtracted: Math.round(clampNum(body.diamondExtracted, 0, 2000, 0)),
    victory: Boolean(body.victory),
    isOfflineBots: Boolean(body.isOfflineBots),
    recordedAt: new Date().toISOString(),
  };

  recordSettledMatch(matchId);
  leaderboard.push(entry);
  leaderboard.sort((a, b) => {
    if (a.victory !== b.victory) return a.victory ? -1 : 1;
    if (a.placement !== b.placement) return a.placement - b.placement;
    if (a.kills !== b.kills) return b.kills - a.kills;
    return b.survivalSeconds - a.survivalSeconds;
  });
  leaderboard = leaderboard.slice(0, MAX_LEADERBOARD_ENTRIES);
  saveLeaderboard();

  res.status(201).json({ ok: true, entry, totalRecorded: leaderboard.length });
});

// Authoritative Diamond Extraction settlement validation (exact 100% / 50% / 0% rule + anti-duplication)
app.post('/api/extraction/settle', (req, res) => {
  if (!isAllowedOrigin(req)) {
    res.status(403).json({ error: 'Origin not allowed' });
    return;
  }
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkExtractionRateLimit(clientIp)) {
    res.status(429).json({ error: 'Too many extraction settlements. Please wait.' });
    return;
  }

  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ error: 'Invalid payload' });
    return;
  }
  const runId = sanitizeId(body.runId, 64);
  if (!runId || runId.length < 6) {
    res.status(400).json({ error: 'Invalid runId' });
    return;
  }
  if (settledExtractionRunIds.has(runId)) {
    res.status(409).json({ ok: false, duplicate: true, error: 'Run already settled' });
    return;
  }

  const outcome = body.outcome === 'extracted' ? 'extracted' : body.outcome === 'died' ? 'died' : null;
  if (!outcome) {
    res.status(400).json({ error: 'Invalid outcome' });
    return;
  }
  const diamondCollected = body.diamondCollected === true;
  const diamondRunValue = Math.floor(clampNum(body.diamondValue, 0, 1500, 0));
  const ghostCoresEarned = Math.floor(clampNum(body.ghostCoresEarned, 0, 2500, 0));

  let diamondRetained = 0;
  let diamondLost = 0;
  if (diamondCollected && diamondRunValue > 0) {
    if (outcome === 'extracted') {
      diamondRetained = diamondRunValue;
      diamondLost = 0;
    } else {
      diamondRetained = Math.floor(diamondRunValue * 0.5);
      diamondLost = diamondRunValue - diamondRetained;
    }
  }

  recordExtractionRun(runId);

  // If caller is authenticated, atomically credit the server-side wallet ledger
  const authed = getAuthenticatedAccount(req);
  let wallet: { diamonds: number; ghostCores: number } | undefined;
  if (authed) {
    if (diamondRetained > 0) {
      authed.diamonds += diamondRetained;
      appendTransaction(authed, {
        kind: 'extraction_diamond',
        currency: 'diamonds',
        amount: diamondRetained,
        balanceAfter: authed.diamonds,
        refId: runId,
      });
    }
    if (ghostCoresEarned > 0) {
      authed.ghostCores += ghostCoresEarned;
      appendTransaction(authed, {
        kind: 'extraction_ghost_cores',
        currency: 'ghost_cores',
        amount: ghostCoresEarned,
        balanceAfter: authed.ghostCores,
        refId: runId,
      });
    }
    saveAccounts();
    wallet = { diamonds: authed.diamonds, ghostCores: authed.ghostCores };
  }

  res.status(200).json({
    ok: true,
    runId,
    outcome,
    diamondCollected,
    diamondRunValue,
    diamondRetained,
    diamondLost,
    ghostCoresEarned,
    ...(wallet ? { wallet } : {}),
  });
});

// ==================== SERVER-AUTHORITATIVE SHOP CATALOG & PURCHASE ====================
interface ServerShopItem {
  id: string;
  name: string;
  category: 'supply' | 'outfit' | 'title';
  description: string;
  currency: 'ghost_cores' | 'diamonds';
  price: number;
  rewardKind: 'item' | 'dye' | 'title';
  rewardValue: string;
  rewardQty?: number;
}

const SHOP_CATALOG: ServerShopItem[] = [
  {
    id: 'supply_medkit',
    name: 'Field Medkit',
    category: 'supply',
    description: 'Restores health during survival runs or open-world combat.',
    currency: 'ghost_cores',
    price: 20,
    rewardKind: 'item',
    rewardValue: 'medkit',
    rewardQty: 1,
  },
  {
    id: 'supply_battery',
    name: 'Torch Cell Pack',
    category: 'supply',
    description: 'Recharges tactical flashlight battery for dark wards.',
    currency: 'ghost_cores',
    price: 15,
    rewardKind: 'item',
    rewardValue: 'battery',
    rewardQty: 1,
  },
  {
    id: 'supply_ghost_salt',
    name: 'Consecrated Ghost Salt',
    category: 'supply',
    description: 'Temporarily stuns and weakens pursuing spirits.',
    currency: 'ghost_cores',
    price: 25,
    rewardKind: 'item',
    rewardValue: 'ghost_salt',
    rewardQty: 1,
  },
  {
    id: 'dye_blood_rust',
    name: 'Blood Rust Dye',
    category: 'outfit',
    description: 'Weathered crimson-oxide jacket finish for night deployments.',
    currency: 'ghost_cores',
    price: 60,
    rewardKind: 'dye',
    rewardValue: '#6e2828',
  },
  {
    id: 'dye_slate_ash',
    name: 'Slate Ash Dye',
    category: 'outfit',
    description: 'Muted storm-steel coat tint blending into wet concrete.',
    currency: 'diamonds',
    price: 45,
    rewardKind: 'dye',
    rewardValue: '#394652',
  },
  {
    id: 'title_warden',
    name: 'Title: Night Warden',
    category: 'title',
    description: 'Displayable profile title unlocked for extraction veterans.',
    currency: 'diamonds',
    price: 60,
    rewardKind: 'title',
    rewardValue: 'Night Warden',
  },
];

const shopRateLimits = new Map<string, { windowStart: number; count: number }>();

function checkSimpleRateLimit(map: Map<string, { windowStart: number; count: number }>, key: string, maxPerMin: number): boolean {
  const now = Date.now();
  const cur = map.get(key);
  if (!cur || now - cur.windowStart >= 60000) {
    map.set(key, { windowStart: now, count: 1 });
    return true;
  }
  if (cur.count >= maxPerMin) return false;
  cur.count += 1;
  return true;
}

// ==================== ACCOUNT AUTH & AUTHORITATIVE WALLET ====================
interface WalletTransaction {
  id: string;
  kind: 'purchase' | 'extraction_diamond' | 'extraction_ghost_cores';
  currency: 'ghost_cores' | 'diamonds';
  amount: number;
  balanceAfter: number;
  refId: string;
  ts: string;
}

interface AccountRecord {
  id: string;
  username: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  diamonds: number;
  ghostCores: number;
  ownedTitles: string[];
  ownedDyes: string[];
  inventory: Record<string, number>;
  transactions: WalletTransaction[];
}

const accounts = new Map<string, AccountRecord>();
const accountsById = new Map<string, AccountRecord>();
const authTokens = new Map<string, { accountId: string; username: string; createdAt: number; expiresAt: number }>();
const authRateLimits = new Map<string, { windowStart: number; count: number }>();
const DUMMY_SALT = crypto.randomBytes(16).toString('hex');

function ensureAccountShape(raw: Partial<AccountRecord>): AccountRecord {
  return {
    id: String(raw.id || `acc_${crypto.randomBytes(6).toString('hex')}`),
    username: String(raw.username || 'Survivor'),
    passwordSalt: String(raw.passwordSalt || ''),
    passwordHash: String(raw.passwordHash || ''),
    createdAt: String(raw.createdAt || new Date().toISOString()),
    diamonds: Math.max(0, Math.floor(Number.isFinite(raw.diamonds) ? (raw.diamonds as number) : 0)),
    ghostCores: Math.max(0, Math.floor(Number.isFinite(raw.ghostCores) ? (raw.ghostCores as number) : 0)),
    ownedTitles: Array.isArray(raw.ownedTitles) ? raw.ownedTitles.filter((t): t is string => typeof t === 'string') : [],
    ownedDyes: Array.isArray(raw.ownedDyes) ? raw.ownedDyes.filter((d): d is string => typeof d === 'string') : [],
    inventory:
      raw.inventory && typeof raw.inventory === 'object' && !Array.isArray(raw.inventory)
        ? Object.fromEntries(
            Object.entries(raw.inventory)
              .filter(([k, v]) => typeof k === 'string' && typeof v === 'number' && Number.isFinite(v))
              .map(([k, v]) => [k, Math.max(0, Math.floor(v))])
          )
        : {},
    transactions: Array.isArray(raw.transactions) ? raw.transactions.slice(-50) : [],
  };
}

function appendTransaction(account: AccountRecord, tx: Omit<WalletTransaction, 'id' | 'ts'>): void {
  account.transactions.push({
    ...tx,
    id: `tx_${crypto.randomBytes(5).toString('hex')}`,
    ts: new Date().toISOString(),
  });
  if (account.transactions.length > 50) {
    account.transactions = account.transactions.slice(-50);
  }
}

function serializeAccountPublic(account: AccountRecord) {
  return {
    id: account.id,
    username: account.username,
    createdAt: account.createdAt,
    wallet: {
      diamonds: account.diamonds,
      ghostCores: account.ghostCores,
    },
    ownedTitles: account.ownedTitles,
    ownedDyes: account.ownedDyes,
    inventory: account.inventory,
  };
}

function recordPurchaseId(purchaseId: string): void {
  settledPurchaseIds.add(purchaseId);
  if (settledPurchaseIds.size > MAX_SETTLED_IDS) {
    const oldest = settledPurchaseIds.values().next().value;
    if (oldest) settledPurchaseIds.delete(oldest);
  }
  saveSettlements();
}

function getAuthenticatedAccount(req: express.Request): AccountRecord | null {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;
  const session = authTokens.get(token);
  if (!session) return null;
  if (Date.now() >= session.expiresAt) {
    authTokens.delete(token);
    return null;
  }
  return accountsById.get(session.accountId) ?? null;
}

function loadAccounts(): void {
  try {
    if (!ACCOUNTS_PATH.startsWith(DATA_DIR + path.sep) || !fs.existsSync(ACCOUNTS_PATH)) return;
    const raw = JSON.parse(fs.readFileSync(ACCOUNTS_PATH, 'utf8'));
    if (Array.isArray(raw)) {
      for (const a of raw) {
        if (a && typeof a.username === 'string' && typeof a.passwordHash === 'string' && typeof a.passwordSalt === 'string') {
          const rec = ensureAccountShape(a as Partial<AccountRecord>);
          accounts.set(rec.username.toLowerCase(), rec);
          accountsById.set(rec.id, rec);
        }
      }
    }
  } catch {
    // Non-fatal
  }
}

let accountsSaveInFlight = false;
let accountsSaveQueued = false;

function saveAccounts(): void {
  if (!ACCOUNTS_PATH.startsWith(DATA_DIR + path.sep)) return;
  if (accountsSaveInFlight) {
    accountsSaveQueued = true;
    return;
  }
  accountsSaveInFlight = true;
  const payload = JSON.stringify(Array.from(accounts.values()), null, 2);
  const tmp = `${ACCOUNTS_PATH}.tmp`;
  void fs.promises
    .mkdir(DATA_DIR, { recursive: true })
    .then(() => fs.promises.writeFile(tmp, payload, 'utf8'))
    .then(() => fs.promises.rename(tmp, ACCOUNTS_PATH))
    .catch(() => {})
    .finally(() => {
      accountsSaveInFlight = false;
      if (accountsSaveQueued) {
        accountsSaveQueued = false;
        saveAccounts();
      }
    });
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 32).toString('hex');
}

loadAccounts();

app.get('/api/shop', (_req, res) => {
  res.json({ ok: true, items: SHOP_CATALOG });
});

app.get('/api/wallet', (req, res) => {
  const account = getAuthenticatedAccount(req);
  if (!account) {
    res.status(401).json({ ok: false, error: 'Sign in required to read server wallet.' });
    return;
  }
  res.json({
    ok: true,
    wallet: { diamonds: account.diamonds, ghostCores: account.ghostCores },
    ownedTitles: account.ownedTitles,
    ownedDyes: account.ownedDyes,
    inventory: account.inventory,
    transactions: account.transactions.slice(-20).reverse(),
  });
});

app.post('/api/shop/purchase', (req, res) => {
  if (!isAllowedOrigin(req)) {
    res.status(403).json({ ok: false, error: 'Origin not allowed' });
    return;
  }
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkSimpleRateLimit(shopRateLimits, clientIp, 20)) {
    res.status(429).json({ ok: false, error: 'Too many purchases. Please wait a moment.' });
    return;
  }
  const account = getAuthenticatedAccount(req);
  if (!account) {
    res.status(401).json({ ok: false, code: 'AUTH_REQUIRED', error: 'Sign in to complete server-validated shop purchases.' });
    return;
  }
  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ ok: false, error: 'Invalid purchase request' });
    return;
  }
  const itemId = sanitizeId(body.itemId, 48);
  const purchaseId = sanitizeId(body.purchaseId, 64);
  if (!itemId || !purchaseId || purchaseId.length < 6) {
    res.status(400).json({ ok: false, error: 'Missing itemId or purchaseId' });
    return;
  }
  if (settledPurchaseIds.has(purchaseId)) {
    res.status(409).json({ ok: false, duplicate: true, error: 'Purchase already processed' });
    return;
  }
  const item = SHOP_CATALOG.find((i) => i.id === itemId);
  if (!item) {
    res.status(404).json({ ok: false, error: 'Item not found in shop catalog' });
    return;
  }
  if (item.rewardKind === 'title' && account.ownedTitles.includes(item.rewardValue)) {
    res.status(409).json({ ok: false, code: 'ALREADY_OWNED', error: 'You already own this title.' });
    return;
  }
  if (item.rewardKind === 'dye' && account.ownedDyes.includes(item.rewardValue)) {
    res.status(409).json({ ok: false, code: 'ALREADY_OWNED', error: 'You already own this outfit dye.' });
    return;
  }

  // Strictly read authoritative balance from server ledger (never trust client-sent balance or price)
  const currentBalance = item.currency === 'diamonds' ? account.diamonds : account.ghostCores;
  if (currentBalance < item.price) {
    res.status(400).json({
      ok: false,
      code: 'INSUFFICIENT_FUNDS',
      error: `Insufficient ${item.currency === 'diamonds' ? 'Diamonds' : 'Ghost Cores'} on server ledger (need ${item.price}, have ${currentBalance}).`,
    });
    return;
  }

  // Atomic synchronous commit (single Node.js event-loop turn: debit + reward + tx + replay guard)
  const newBalance = currentBalance - item.price;
  if (item.currency === 'diamonds') account.diamonds = newBalance;
  else account.ghostCores = newBalance;

  if (item.rewardKind === 'item') {
    const qty = Math.max(1, item.rewardQty ?? 1);
    account.inventory[item.rewardValue] = (account.inventory[item.rewardValue] ?? 0) + qty;
  } else if (item.rewardKind === 'dye') {
    account.ownedDyes.push(item.rewardValue);
  } else if (item.rewardKind === 'title') {
    account.ownedTitles.push(item.rewardValue);
  }

  appendTransaction(account, {
    kind: 'purchase',
    currency: item.currency,
    amount: -item.price,
    balanceAfter: newBalance,
    refId: purchaseId,
  });
  recordPurchaseId(purchaseId);
  saveAccounts();

  res.status(200).json({
    ok: true,
    purchaseId,
    item,
    charged: item.price,
    currency: item.currency,
    newBalance,
    wallet: { diamonds: account.diamonds, ghostCores: account.ghostCores },
    ownedTitles: account.ownedTitles,
    ownedDyes: account.ownedDyes,
    inventory: account.inventory,
  });
});

app.post('/api/auth/register', (req, res) => {
  if (!isAllowedOrigin(req)) {
    res.status(403).json({ ok: false, error: 'Origin not allowed' });
    return;
  }
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkSimpleRateLimit(authRateLimits, clientIp, 12)) {
    res.status(429).json({ ok: false, error: 'Too many account attempts. Wait a minute.' });
    return;
  }
  const body = req.body as Record<string, unknown> | undefined;
  const username = sanitizeText(body?.username, 20, '').replace(/[^a-zA-Z0-9_-]/g, '');
  const password = typeof body?.password === 'string' ? body.password : '';
  if (username.length < 3) {
    res.status(400).json({ ok: false, error: 'Username must be at least 3 characters (letters, numbers, _ or -).' });
    return;
  }
  if (password.length < 6 || password.length > 72) {
    res.status(400).json({ ok: false, error: 'Password must be 6 to 72 characters.' });
    return;
  }
  const key = username.toLowerCase();
  if (accounts.has(key)) {
    res.status(409).json({ ok: false, error: 'That username is already registered.' });
    return;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const record: AccountRecord = ensureAccountShape({
    id: `acc_${crypto.randomBytes(6).toString('hex')}`,
    username,
    passwordSalt: salt,
    passwordHash: hashPassword(password, salt),
    createdAt: new Date().toISOString(),
    diamonds: 0,
    ghostCores: 0,
  });
  accounts.set(key, record);
  accountsById.set(record.id, record);
  saveAccounts();
  const now = Date.now();
  const token = crypto.randomBytes(24).toString('hex');
  authTokens.set(token, { accountId: record.id, username: record.username, createdAt: now, expiresAt: now + AUTH_TOKEN_TTL_MS });
  res.status(201).json({ ok: true, token, user: serializeAccountPublic(record) });
});

app.post('/api/auth/login', (req, res) => {
  if (!isAllowedOrigin(req)) {
    res.status(403).json({ ok: false, error: 'Origin not allowed' });
    return;
  }
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkSimpleRateLimit(authRateLimits, clientIp, 15)) {
    res.status(429).json({ ok: false, error: 'Too many login attempts. Wait a minute.' });
    return;
  }
  const body = req.body as Record<string, unknown> | undefined;
  const username = sanitizeText(body?.username, 20, '').replace(/[^a-zA-Z0-9_-]/g, '');
  const password = typeof body?.password === 'string' ? body.password : '';
  const record = accounts.get(username.toLowerCase());
  if (!record) {
    // Perform dummy scrypt work to reduce username-timing differences
    hashPassword(password || 'placeholder', DUMMY_SALT);
    res.status(401).json({ ok: false, error: 'Invalid username or password.' });
    return;
  }
  const computed = Buffer.from(hashPassword(password, record.passwordSalt), 'hex');
  const stored = Buffer.from(record.passwordHash, 'hex');
  if (computed.length !== stored.length || !crypto.timingSafeEqual(computed, stored)) {
    res.status(401).json({ ok: false, error: 'Invalid username or password.' });
    return;
  }
  const now = Date.now();
  const token = crypto.randomBytes(24).toString('hex');
  authTokens.set(token, { accountId: record.id, username: record.username, createdAt: now, expiresAt: now + AUTH_TOKEN_TTL_MS });
  res.status(200).json({ ok: true, token, user: serializeAccountPublic(record) });
});

app.get('/api/auth/me', (req, res) => {
  const account = getAuthenticatedAccount(req);
  if (!account) {
    res.status(401).json({ ok: false, error: 'Session expired or not signed in.' });
    return;
  }
  res.json({ ok: true, user: serializeAccountPublic(account) });
});

app.post('/api/auth/logout', (req, res) => {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (token) authTokens.delete(token);
  res.json({ ok: true });
});

async function startServer() {
  const httpServer = http.createServer(app);

  // Real-time WebSocket multiplayer server on the same HTTP port (/ws)
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: MAX_WS_PAYLOAD_BYTES,
    verifyClient: ({ req }, done) => {
      if (!isAllowedOriginFromHeaders(req.headers)) {
        done(false, 403, 'Origin not allowed');
        return;
      }
      const fwd = req.headers['x-forwarded-for'];
      const ip = (Array.isArray(fwd) ? fwd[0] : fwd || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
      if ((wsCountByIp.get(ip) ?? 0) >= MAX_WS_PER_IP) {
        done(false, 429, 'Too many connections');
        return;
      }
      done(true);
    },
  });

  wss.on('connection', (ws, req) => {
    const fwd = req.headers['x-forwarded-for'];
    const clientIp = (Array.isArray(fwd) ? fwd[0] : fwd || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
    wsCountByIp.set(clientIp, (wsCountByIp.get(clientIp) ?? 0) + 1);
    let ipReleased = false;
    const releaseIp = () => {
      if (ipReleased) return;
      ipReleased = true;
      const next = (wsCountByIp.get(clientIp) ?? 1) - 1;
      if (next <= 0) wsCountByIp.delete(clientIp);
      else wsCountByIp.set(clientIp, next);
    };

    const session: ClientSession = {
      playerId: `p_${crypto.randomBytes(6).toString('hex')}`,
      clientIp,
      roomId: null,
      msgWindowStart: Date.now(),
      msgCount: 0,
      rtcWindowStart: Date.now(),
      rtcCount: 0,
      lastFireMs: 0,
      lastReloadMs: 0,
      lastGrenadeMs: 0,
    };

    safeSend(ws, {
      type: 'server:welcome',
      playerId: session.playerId,
      runtime: `Node.js ${process.version}`,
      ...getOnlineSummary(),
    });

    ws.on('message', (raw) => {
      const now = Date.now();
      if (now - session.msgWindowStart >= 1000) {
        session.msgWindowStart = now;
        session.msgCount = 0;
      }
      session.msgCount += 1;
      if (session.msgCount > MAX_MSGS_PER_SECOND) {
        return; // Drop excess burst frames safely
      }

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString('utf8')) as Record<string, unknown>;
      } catch {
        safeSend(ws, { type: 'error', code: 'BAD_JSON', message: 'Malformed message' });
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'room:create') {
        const mode = typeof msg.mode === 'string' && VALID_MODES.has(msg.mode) ? msg.mode : 'br_solo';
        const playerName = sanitizeText(msg.playerName, 22, 'Survivor');
        const characterId =
          typeof msg.characterId === 'string' && VALID_CHARACTERS.has(msg.characterId)
            ? msg.characterId
            : 'vex';
        const modeDefaultMax = getMaxPlayersForSquadMode(mode);
        const requestedMax = Math.round(clampNum(msg.maxPlayers, 1, MAX_SQUAD_ROOM_PLAYERS, modeDefaultMax));
        const roomId = `sq_${crypto.randomBytes(4).toString('hex')}`;
        const room = getOrCreateRoom(roomId, mode, {
          isSquadRoom: true,
          maxPlayers: requestedMax,
          hostId: session.playerId,
        });
        if (!room) {
          safeSend(ws, { type: 'error', code: 'ROOM_LIMIT', message: 'Server room capacity reached' });
          return;
        }
        joinRoomAsPlayer(ws, session, room, playerName, characterId, now);
        return;
      }

      if (msg.type === 'room:join') {
        const playerName = sanitizeText(msg.playerName, 22, 'Survivor');
        const characterId =
          typeof msg.characterId === 'string' && VALID_CHARACTERS.has(msg.characterId)
            ? msg.characterId
            : 'vex';
        const code = sanitizeRoomCode(msg.roomCode);
        const targetId = code ? roomsByCode.get(code) ?? '' : sanitizeId(msg.roomId, 28);
        const room = targetId ? rooms.get(targetId) : undefined;
        if (!room) {
          safeSend(ws, { type: 'error', code: 'ROOM_NOT_FOUND', message: `No active room found for code ${code || targetId}` });
          return;
        }
        joinRoomAsPlayer(ws, session, room, playerName, characterId, now);
        return;
      }

      if (msg.type === 'room:matchmake') {
        const mode = typeof msg.mode === 'string' && VALID_MODES.has(msg.mode) ? msg.mode : 'br_solo';
        const playerName = sanitizeText(msg.playerName, 22, 'Survivor');
        const characterId =
          typeof msg.characterId === 'string' && VALID_CHARACTERS.has(msg.characterId)
            ? msg.characterId
            : 'vex';
        const modeMax = getMaxPlayersForSquadMode(mode);
        let targetRoom: RoomState | null = null;
        for (const r of rooms.values()) {
          if (r.isSquadRoom && !r.inMatch && r.mode === mode && r.players.size < r.maxPlayers) {
            targetRoom = r;
            break;
          }
        }
        if (!targetRoom) {
          targetRoom = getOrCreateRoom(`sq_${crypto.randomBytes(4).toString('hex')}`, mode, {
            isSquadRoom: true,
            maxPlayers: modeMax,
            hostId: session.playerId,
          });
        }
        if (!targetRoom) {
          safeSend(ws, { type: 'error', code: 'ROOM_LIMIT', message: 'Server room capacity reached' });
          return;
        }
        joinRoomAsPlayer(ws, session, targetRoom, playerName, characterId, now);
        return;
      }

      if (msg.type === 'auth:hello' || msg.type === 'queue:join') {
        const mode = typeof msg.mode === 'string' && VALID_MODES.has(msg.mode) ? msg.mode : 'br_solo';
        const roomId = sanitizeId(msg.roomId, 28) || `bd-${mode}`;
        const playerName = sanitizeText(msg.playerName, 22, 'Survivor');
        const characterId =
          typeof msg.characterId === 'string' && VALID_CHARACTERS.has(msg.characterId)
            ? msg.characterId
            : 'vex';

        const room = getOrCreateRoom(roomId, mode);
        if (!room) {
          safeSend(ws, { type: 'error', code: 'ROOM_LIMIT', message: 'Server room capacity reached' });
          return;
        }
        joinRoomAsPlayer(ws, session, room, playerName, characterId, now, {
          x: msg.x,
          y: msg.y,
          z: msg.z,
          yaw: msg.yaw,
        });
        return;
      }

      if (msg.type === 'room:reconnect') {
        const roomId = sanitizeId(msg.roomId, 28);
        const token = typeof msg.reconnectToken === 'string' ? msg.reconnectToken.replace(/[^a-f0-9]/gi, '') : '';
        const room = roomId ? rooms.get(roomId) : undefined;
        const slot = room && token ? room.disconnectedSlots.get(token) : undefined;
        if (!room || !slot || Date.now() > slot.expiresAtMs) {
          safeSend(ws, { type: 'error', code: 'RECONNECT_EXPIRED', message: 'Reconnect window expired or room closed' });
          return;
        }
        clearTimeout(slot.timer);
        room.disconnectedSlots.delete(token);
        session.playerId = slot.player.playerId;
        session.roomId = room.roomId;
        slot.player.lastSeenMs = now;
        room.players.set(session.playerId, slot.player);
        room.sockets.set(session.playerId, ws);
        safeSend(ws, {
          type: 'room:init',
          roomId: room.roomId,
          roomCode: room.roomCode,
          hostId: room.hostId,
          inMatch: room.inMatch,
          maxPlayers: room.maxPlayers,
          diamondRoom: room.diamondRoom,
          diamondValue: room.diamondValue,
          reconnectToken: slot.player.reconnectToken,
          seed: room.seed,
          mode: room.mode,
          players: Array.from(room.players.values()).map(({ reconnectToken: _rt, ...pub }) => pub),
          loot: Array.from(room.loot.values()),
          zone: room.zone,
        });
        broadcastRoomUpdate(room);
        return;
      }

      if (msg.type === 'queue:leave') {
        removePlayerFromRoom(session, false);
        return;
      }

      if (!session.roomId) return;
      const room = rooms.get(session.roomId);
      if (!room) return;
      const self = room.players.get(session.playerId);
      if (!self) return;
      self.lastSeenMs = now;

      if (msg.type === 'room:ready') {
        self.ready = Boolean(msg.ready);
        broadcastRoomUpdate(room);
        return;
      }

      if (msg.type === 'room:mode') {
        if (room.hostId !== session.playerId) {
          safeSend(ws, { type: 'error', code: 'NOT_HOST', message: 'Only the host can change team size' });
          return;
        }
        if (room.inMatch) {
          safeSend(ws, { type: 'error', code: 'IN_MATCH', message: 'Cannot change mode while match is running' });
          return;
        }
        const nextMode = typeof msg.mode === 'string' && VALID_MODES.has(msg.mode) ? msg.mode : '';
        if (!nextMode) {
          safeSend(ws, { type: 'error', code: 'BAD_MODE', message: 'Invalid game mode' });
          return;
        }
        const modeDefaultMax = getMaxPlayersForSquadMode(nextMode);
        const nextMax = Math.round(clampNum(msg.maxPlayers, 1, MAX_SQUAD_ROOM_PLAYERS, modeDefaultMax));
        if (room.players.size > nextMax) {
          safeSend(ws, {
            type: 'error',
            code: 'TEAM_TOO_SMALL',
            message: `Cannot switch to ${nextMax}-player mode while ${room.players.size} players are in the room`,
          });
          return;
        }
        room.mode = nextMode;
        room.maxPlayers = nextMax;
        broadcastRoomUpdate(room);
        return;
      }

      if (msg.type === 'room:character') {
        if (typeof msg.characterId === 'string' && VALID_CHARACTERS.has(msg.characterId)) {
          self.characterId = msg.characterId;
        }
        if (typeof msg.playerName === 'string') {
          self.playerName = sanitizeText(msg.playerName, 22, self.playerName);
        }
        broadcastRoomUpdate(room);
        return;
      }

      if (msg.type === 'room:start') {
        if (room.hostId !== session.playerId) {
          safeSend(ws, { type: 'error', code: 'NOT_HOST', message: 'Only the squad host can start the match' });
          return;
        }
        const spawn = pickDiamondSpawn();
        room.matchId = `m_${crypto.randomBytes(6).toString('hex')}`;
        room.seed = crypto.randomInt(100000, 999999);
        room.diamondRoom = spawn.diamondRoom;
        room.diamondValue = spawn.diamondValue;
        room.inMatch = true;
        room.initialMatchPlayers = room.players.size;
        for (const p of room.players.values()) {
          p.hp = p.maxHp;
          p.armor = 0;
          p.grenades = 3;
          p.alive = true;
          p.downed = false;
          p.kills = 0;
          p.damageDealt = 0;
          p.ghostCoresRun = 0;
        }
        const loot = spawnRoomLoot(room);
        const snapshot = serializeSquadRoom(room);
        broadcastToRoom(room, {
          type: 'match:start',
          matchId: room.matchId,
          room: snapshot,
          seed: room.seed,
          diamondRoom: room.diamondRoom,
          diamondValue: room.diamondValue,
          mode: room.mode,
          loot,
        });
        return;
      }

      if (msg.type === 'room:chat') {
        const text = sanitizeText(msg.text, 180, '');
        if (!text) return;
        broadcastToRoom(room, {
          type: 'room:chat',
          message: {
            id: `m_${crypto.randomBytes(4).toString('hex')}`,
            playerId: self.playerId,
            playerName: self.playerName,
            text,
            ts: now,
          },
        });
        return;
      }

      if (msg.type === 'rtc:signal') {
        if (now - session.rtcWindowStart >= 1000) {
          session.rtcWindowStart = now;
          session.rtcCount = 0;
        }
        session.rtcCount += 1;
        if (session.rtcCount > MAX_RTC_SIGNALS_PER_SECOND) return;
        const targetId = sanitizeId(msg.targetPlayerId, 40);
        if (!targetId || targetId === self.playerId) return;
        const targetSock = room.sockets.get(targetId);
        if (!targetSock || !msg.signal || typeof msg.signal !== 'object' || Array.isArray(msg.signal)) return;
        let signalLen = 0;
        try {
          signalLen = JSON.stringify(msg.signal).length;
        } catch {
          return;
        }
        if (signalLen > MAX_RTC_SIGNAL_BYTES) return;
        safeSend(targetSock, {
          type: 'rtc:signal',
          fromPlayerId: self.playerId,
          signal: msg.signal,
        });
        return;
      }

      if (msg.type === 'input:move') {
        self.x = clampNum(msg.x, -240, 240, self.x);
        self.y = clampNum(msg.y, -10, 45, self.y);
        self.z = clampNum(msg.z, -260, 260, self.z);
        self.yaw = clampNum(msg.yaw, -Math.PI * 4, Math.PI * 4, self.yaw);
        self.crouch = Boolean(msg.crouch);
        self.sprint = Boolean(msg.sprint);
        self.ads = Boolean(msg.ads);
        if (typeof msg.weaponId === 'string') {
          self.weaponId = sanitizeId(msg.weaponId, 32) || self.weaponId;
        }
        // Server owns PvP HP/alive state — client input:move cannot self-heal or resurrect.

        // Coalesce movement into dirtyPlayers so 15 Hz server tick batches once per room (zero broadcast storm!)
        room.dirtyPlayers.add(self.playerId);
        return;
      }

      if (msg.type === 'combat:fire') {
        if (!self.alive || self.downed) return;
        const weaponId = sanitizeId(msg.weaponId, 32) || self.weaponId;
        const spec = SERVER_WEAPON_SPECS[weaponId] ?? SERVER_WEAPON_SPECS.ash_carbine;
        if (now - session.lastFireMs < Math.max(MIN_FIRE_INTERVAL_MS, spec.minFireIntervalMs * 0.8)) return;
        session.lastFireMs = now;
        const origin = Array.isArray(msg.origin) ? msg.origin : [self.x, self.y + 1.4, self.z];
        const dir = Array.isArray(msg.dir) ? msg.dir : [0, 0, -1];
        const targetId = typeof msg.targetId === 'string' ? sanitizeId(msg.targetId, 40) : '';

        broadcastToRoom(
          room,
          {
            type: 'combat:fire',
            shooterId: self.playerId,
            weaponId: spec.id,
            origin: [
              clampNum(origin[0], -240, 240, self.x),
              clampNum(origin[1], -10, 45, self.y + 1.4),
              clampNum(origin[2], -260, 260, self.z),
            ],
            dir: [
              clampNum(dir[0], -1, 1, 0),
              clampNum(dir[1], -1, 1, 0),
              clampNum(dir[2], -1, 1, -1),
            ],
          },
          session.playerId
        );

        // Authoritative PvP hit calculation using server weapon specs (ignores client-sent damage)
        if (targetId && room.players.has(targetId) && targetId !== self.playerId) {
          const victim = room.players.get(targetId)!;
          const dist = Math.hypot(victim.x - self.x, victim.z - self.z);
          if (victim.alive && victim.teamId !== self.teamId) {
            const headshot = Boolean(msg.headshot);
            const rawDmg = computeAuthoritativeHitDamage(spec.id, dist, headshot);
            if (rawDmg > 0) {
              const armorAbsorb = Math.min(victim.armor, Math.floor(rawDmg * 0.35));
              victim.armor = Math.max(0, victim.armor - armorAbsorb);
              const hpDmg = Math.max(1, rawDmg - armorAbsorb);
              victim.hp = Math.max(0, victim.hp - hpDmg);
              self.damageDealt += rawDmg;

              const hasLivingTeammate = Array.from(room.players.values()).some(
                (p) => p.playerId !== victim.playerId && p.teamId === victim.teamId && p.alive && !p.downed
              );
              let eliminated = false;
              if (victim.hp <= 0) {
                if (!victim.downed && hasLivingTeammate) {
                  victim.downed = true;
                  victim.hp = 35;
                } else {
                  victim.alive = false;
                  victim.downed = false;
                  victim.hp = 0;
                  eliminated = true;
                  self.kills += 1;
                  if (room.diamondHolderId === victim.playerId) {
                    room.diamondHolderId = null;
                    const diamondItem = Array.from(room.loot.values()).find((l) => l.kind === 'diamond');
                    if (diamondItem) {
                      diamondItem.x = victim.x;
                      diamondItem.y = victim.y + 0.8;
                      diamondItem.z = victim.z;
                      diamondItem.pickedUpBy = null;
                    }
                  }
                }
              }

              broadcastToRoom(room, {
                type: 'combat:hit',
                attackerId: self.playerId,
                targetId: victim.playerId,
                weaponId: spec.id,
                damage: rawDmg,
                hpAfter: victim.hp,
                armorAfter: victim.armor,
                headshot,
                downed: victim.downed,
              });
              room.dirtyPlayers.add(victim.playerId);

              if (eliminated) {
                const aliveRemaining = Array.from(room.players.values()).filter((p) => p.alive).length;
                broadcastToRoom(room, {
                  type: 'combat:elim',
                  killerId: self.playerId,
                  victimId: victim.playerId,
                  weaponId: spec.id,
                  aliveRemaining,
                });
                checkAndFinishMatch(room);
              }
            }
          }
        }
        return;
      }

      if (msg.type === 'combat:reload') {
        if (!self.alive || self.downed) return;
        const weaponId = sanitizeId(msg.weaponId, 32) || self.weaponId;
        const spec = SERVER_WEAPON_SPECS[weaponId] ?? SERVER_WEAPON_SPECS.ash_carbine;
        if (now - session.lastReloadMs < 600) return;
        session.lastReloadMs = now;
        self.weaponId = spec.id;
        broadcastToRoom(room, {
          type: 'combat:reload',
          playerId: self.playerId,
          weaponId: spec.id,
          durationMs: spec.reloadMs,
        });
        return;
      }

      if (msg.type === 'combat:grenade') {
        if (!self.alive || self.downed) return;
        if (now - session.lastGrenadeMs < 1200) return;
        if (self.grenades <= 0) {
          safeSend(ws, { type: 'error', code: 'NO_GRENADES', message: 'No grenades remaining' });
          return;
        }
        session.lastGrenadeMs = now;
        self.grenades -= 1;

        const rawOrigin = Array.isArray(msg.origin) ? msg.origin : [self.x, self.y + 1.5, self.z];
        const ox = clampNum(rawOrigin[0], self.x - 4, self.x + 4, self.x);
        const oy = clampNum(rawOrigin[1], self.y - 2, self.y + 4, self.y + 1.5);
        const oz = clampNum(rawOrigin[2], self.z - 4, self.z + 4, self.z);
        const rawVel = Array.isArray(msg.velocity) ? msg.velocity : [0, 6, -12];
        let vx = clampNum(rawVel[0], -32, 32, 0);
        let vy = clampNum(rawVel[1], -15, 24, 6);
        let vz = clampNum(rawVel[2], -32, 32, -12);
        const speed = Math.hypot(vx, vy, vz);
        if (speed > 32) {
          const s = 32 / speed;
          vx *= s;
          vy *= s;
          vz *= s;
        }
        const grenadeId = `grd_${crypto.randomBytes(4).toString('hex')}`;
        const fuseMs = 2400;
        broadcastToRoom(room, {
          type: 'combat:grenade',
          throwerId: self.playerId,
          grenadeId,
          origin: [ox, oy, oz],
          velocity: [vx, vy, vz],
          fuseMs,
          remainingGrenades: self.grenades,
        });

        const tSec = 1.15;
        const bx = clampNum(ox + vx * tSec, -240, 240, self.x);
        const bz = clampNum(oz + vz * tSec, -260, 260, self.z);
        const by = Math.max(0, oy + vy * tSec - 4.9 * tSec * tSec);
        const timer = setTimeout(() => {
          room.grenadeTimers.delete(timer);
          if (!rooms.has(room.roomId)) return;
          broadcastToRoom(room, {
            type: 'combat:grenade:explode',
            throwerId: self.playerId,
            grenadeId,
            position: [bx, by, bz],
            radius: GRENADE_BLAST_RADIUS,
          });
          for (const target of room.players.values()) {
            if (!target.alive) continue;
            const d = Math.hypot(target.x - bx, target.z - bz);
            if (d > GRENADE_BLAST_RADIUS) continue;
            const dmg = Math.max(12, Math.round(110 * (1 - d / (GRENADE_BLAST_RADIUS + 0.8))));
            target.hp = Math.max(0, target.hp - dmg);
            if (target.playerId !== self.playerId) self.damageDealt += dmg;
            let eliminated = false;
            if (target.hp <= 0) {
              target.alive = false;
              target.downed = false;
              eliminated = true;
              if (target.playerId !== self.playerId) self.kills += 1;
            }
            broadcastToRoom(room, {
              type: 'combat:hit',
              attackerId: self.playerId,
              targetId: target.playerId,
              weaponId: 'frag_grenade',
              damage: dmg,
              hpAfter: target.hp,
              armorAfter: target.armor,
              headshot: false,
              downed: target.downed,
            });
            room.dirtyPlayers.add(target.playerId);
            if (eliminated) {
              const aliveRemaining = Array.from(room.players.values()).filter((p) => p.alive).length;
              broadcastToRoom(room, {
                type: 'combat:elim',
                killerId: self.playerId,
                victimId: target.playerId,
                weaponId: 'frag_grenade',
                aliveRemaining,
              });
              checkAndFinishMatch(room);
            }
          }
        }, fuseMs);
        timer.unref();
        room.grenadeTimers.add(timer);
        return;
      }

      if (msg.type === 'loot:pickup') {
        if (!self.alive || self.downed) return;
        const lootId = sanitizeId(msg.lootId, 48);
        const item = lootId ? room.loot.get(lootId) : undefined;
        if (!item) {
          safeSend(ws, { type: 'error', code: 'LOOT_NOT_FOUND', message: 'Loot item does not exist' });
          return;
        }
        if (item.pickedUpBy !== null) {
          safeSend(ws, { type: 'error', code: 'LOOT_ALREADY_TAKEN', message: 'Loot already collected' });
          return;
        }
        const dist = Math.hypot(item.x - self.x, item.z - self.z);
        if (dist > LOOT_PICKUP_MAX_DIST) {
          safeSend(ws, { type: 'error', code: 'LOOT_TOO_FAR', message: 'Move closer to pick up this item' });
          return;
        }
        item.pickedUpBy = self.playerId;
        if (item.kind === 'medkit') {
          self.hp = Math.min(self.maxHp, self.hp + item.value);
        } else if (item.kind === 'armor') {
          self.armor = Math.min(100, self.armor + item.value);
        } else if (item.kind === 'grenade') {
          self.grenades = Math.min(MAX_GRENADES_PER_PLAYER, self.grenades + item.value);
        } else if (item.kind === 'ghost_core') {
          self.ghostCoresRun += item.value;
        } else if (item.kind === 'diamond') {
          room.diamondHolderId = self.playerId;
        }
        room.dirtyPlayers.add(self.playerId);
        broadcastToRoom(room, {
          type: 'loot:picked',
          lootId: item.id,
          playerId: self.playerId,
          kind: item.kind,
          value: item.value,
          hpAfter: self.hp,
          armorAfter: self.armor,
          grenadesAfter: self.grenades,
        });
        return;
      }

      if (msg.type === 'squad:revive') {
        if (!self.alive || self.downed) return;
        const targetId = sanitizeId(msg.targetId, 40);
        const target = targetId ? room.players.get(targetId) : undefined;
        if (!target || target.playerId === self.playerId || target.teamId !== self.teamId) {
          safeSend(ws, { type: 'error', code: 'INVALID_REVIVE_TARGET', message: 'Target is not a teammate in this room' });
          return;
        }
        if (!target.alive || !target.downed) {
          safeSend(ws, { type: 'error', code: 'TARGET_NOT_DOWNED', message: 'Teammate does not need revival' });
          return;
        }
        const dist = Math.hypot(target.x - self.x, target.z - self.z);
        if (dist > REVIVE_MAX_DIST) {
          safeSend(ws, { type: 'error', code: 'REVIVE_TOO_FAR', message: 'Move closer to revive your teammate' });
          return;
        }
        target.downed = false;
        target.hp = Math.round(target.maxHp * 0.45);
        room.dirtyPlayers.add(target.playerId);
        broadcastToRoom(room, {
          type: 'squad:revive',
          reviverId: self.playerId,
          targetId: target.playerId,
          hpAfter: target.hp,
        });
        return;
      }

      if (msg.type === 'match:end') {
        if (room.hostId !== session.playerId) {
          safeSend(ws, { type: 'error', code: 'NOT_HOST', message: 'Only the host can conclude a room match' });
          return;
        }
        finishMatchInRoom(room);
        return;
      }
    });

    ws.on('close', () => {
      releaseIp();
      removePlayerFromRoom(session, true);
    });
    ws.on('error', () => {
      releaseIp();
      removePlayerFromRoom(session, true);
    });
  });

  // Coalesced 15 Hz room delta broadcast tick (smooth networking, minimal CPU/JSON overhead)
  const deltaTickTimer = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.dirtyPlayers.size === 0) continue;
      const updates: Array<Partial<PlayerState>> = [];
      for (const pid of room.dirtyPlayers) {
        const p = room.players.get(pid);
        if (!p) continue;
        updates.push({
          playerId: p.playerId,
          playerName: p.playerName,
          characterId: p.characterId,
          x: p.x,
          y: p.y,
          z: p.z,
          yaw: p.yaw,
          hp: p.hp,
          maxHp: p.maxHp,
          weaponId: p.weaponId,
          alive: p.alive,
          downed: p.downed,
        });
      }
      room.dirtyPlayers.clear();
      if (updates.length > 0) {
        broadcastToRoom(room, {
          type: 'state:delta',
          tick: now,
          players: updates,
        });
      }
    }
  }, 66);
  deltaTickTimer.unref();

  // Periodic room cleanup for stale sockets (every 30s)
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    const cutoff = now - 120000;
    for (const [, room] of rooms.entries()) {
      for (const [token, slot] of room.disconnectedSlots.entries()) {
        if (now > slot.expiresAtMs) {
          clearTimeout(slot.timer);
          room.disconnectedSlots.delete(token);
          finalizeRemovePlayer(room, slot.player.playerId);
        }
      }
      for (const [pid, p] of room.players.entries()) {
        const isGraceDisconnected = Array.from(room.disconnectedSlots.values()).some((s) => s.player.playerId === pid);
        if (isGraceDisconnected) continue;
        const sock = room.sockets.get(pid);
        if (!sock || sock.readyState !== WebSocket.OPEN || p.lastSeenMs < cutoff) {
          room.players.delete(pid);
          room.sockets.delete(pid);
          room.dirtyPlayers.delete(pid);
        }
      }
      deleteRoomIfEmpty(room);
    }
  }, 30000);
  cleanupTimer.unref();

  if (IS_PROD) {
    app.use(express.static(DIST_DIR));
    app.get(/^(?!\/api|\/ws).*/, (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    app.use(express.static(path.resolve(ROOT_DIR, 'public')));
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`[DON'T LOOK BEHIND] Node.js ${process.version} server listening on http://${HOST}:${PORT}`);
    console.log(`[DON'T LOOK BEHIND] WebSocket multiplayer endpoint active at ws://${HOST}:${PORT}/ws`);
  });

  const shutdown = () => {
    clearInterval(deltaTickTimer);
    clearInterval(cleanupTimer);
    for (const room of rooms.values()) {
      clearRoomTimers(room);
    }
    wss.clients.forEach((sock) => {
      try {
        sock.close(1001, 'Server shutting down');
      } catch {
        sock.terminate();
      }
    });
    wss.close(() => {
      httpServer.close(() => process.exit(0));
    });
    setTimeout(() => process.exit(0), 2500).unref();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
