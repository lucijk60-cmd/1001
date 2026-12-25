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
]);
const VALID_CHARACTERS = new Set(['vex', 'nyx', 'kael', 'sable', 'orion', 'zara']);
const MAX_ROOMS = 32;
const MAX_PLAYERS_PER_ROOM = 50;
const MAX_LEADERBOARD_ENTRIES = 50;
const MAX_WS_PAYLOAD_BYTES = 8 * 1024;
const MAX_MSGS_PER_SECOND = 45;

interface PlayerState {
  playerId: string;
  playerName: string;
  teamId: number;
  characterId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  armor: number;
  weaponId: string;
  alive: boolean;
  downed: boolean;
  crouch: boolean;
  sprint: boolean;
  ads: boolean;
  kills: number;
  lastSeenMs: number;
}

interface RoomState {
  roomId: string;
  mode: string;
  seed: number;
  createdAtMs: number;
  players: Map<string, PlayerState>;
  sockets: Map<string, WebSocket>;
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
  roomId: string | null;
  msgWindowStart: number;
  msgCount: number;
}

const rooms = new Map<string, RoomState>();
const settledMatchIds = new Set<string>();
let leaderboard: LeaderboardEntry[] = [];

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

function getOrCreateRoom(requestedRoomId: string, requestedMode: string): RoomState | null {
  const mode = VALID_MODES.has(requestedMode) ? requestedMode : 'solo';
  const cleanId = sanitizeId(requestedRoomId, 28) || `bd-${mode}`;
  const existing = rooms.get(cleanId);
  if (existing) return existing;
  if (rooms.size >= MAX_ROOMS) return null;

  const created: RoomState = {
    roomId: cleanId,
    mode,
    seed: crypto.randomInt(100000, 999999),
    createdAtMs: Date.now(),
    players: new Map(),
    sockets: new Map(),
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
  const roomList: Array<{ roomId: string; mode: string; players: number; maxPlayers: number }> = [];
  for (const r of rooms.values()) {
    onlinePlayers += r.players.size;
    roomList.push({
      roomId: r.roomId,
      mode: r.mode,
      players: r.players.size,
      maxPlayers: MAX_PLAYERS_PER_ROOM,
    });
  }
  return { onlinePlayers, roomCount: rooms.size, rooms: roomList };
}

function removePlayerFromRoom(session: ClientSession): void {
  if (!session.roomId) return;
  const room = rooms.get(session.roomId);
  if (!room) {
    session.roomId = null;
    return;
  }
  room.players.delete(session.playerId);
  room.sockets.delete(session.playerId);
  broadcastToRoom(room, {
    type: 'state:delta',
    tick: Date.now(),
    players: [],
    removedIds: [session.playerId],
  });
  if (room.players.size === 0) {
    rooms.delete(room.roomId);
  }
  session.roomId = null;
}

loadLeaderboard();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '32kb' }));

// Security headers for iframe-compatible Express serving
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
  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object') {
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

  settledMatchIds.add(matchId);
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

async function startServer() {
  const httpServer = http.createServer(app);

  // Real-time WebSocket multiplayer server on the same HTTP port (/ws)
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: MAX_WS_PAYLOAD_BYTES,
  });

  wss.on('connection', (ws) => {
    const session: ClientSession = {
      playerId: `p_${crypto.randomBytes(6).toString('hex')}`,
      roomId: null,
      msgWindowStart: Date.now(),
      msgCount: 0,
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

      if (msg.type === 'auth:hello' || msg.type === 'queue:join') {
        const mode = typeof msg.mode === 'string' && VALID_MODES.has(msg.mode) ? msg.mode : 'solo';
        const roomId = sanitizeId(msg.roomId, 28) || `bd-${mode}`;
        const playerName = sanitizeText(msg.playerName, 22, 'Survivor');
        const characterId =
          typeof msg.characterId === 'string' && VALID_CHARACTERS.has(msg.characterId)
            ? msg.characterId
            : 'vex';

        if (session.roomId && session.roomId !== roomId) {
          removePlayerFromRoom(session);
        }

        const room = getOrCreateRoom(roomId, mode);
        if (!room) {
          safeSend(ws, { type: 'error', code: 'ROOM_LIMIT', message: 'Server room capacity reached' });
          return;
        }
        if (room.players.size >= MAX_PLAYERS_PER_ROOM && !room.players.has(session.playerId)) {
          safeSend(ws, { type: 'error', code: 'ROOM_FULL', message: 'Room is full' });
          return;
        }

        const player: PlayerState = {
          playerId: session.playerId,
          playerName,
          teamId: room.players.size % (mode === 'squad' ? 4 : mode === 'duo' ? 2 : 50),
          characterId,
          x: clampNum(msg.x, -220, 220, -4),
          y: clampNum(msg.y, -10, 40, 2),
          z: clampNum(msg.z, -240, 240, 8),
          yaw: clampNum(msg.yaw, -Math.PI * 4, Math.PI * 4, 0),
          hp: 100,
          maxHp: 100,
          armor: 0,
          weaponId: 'm4_spector',
          alive: true,
          downed: false,
          crouch: false,
          sprint: false,
          ads: false,
          kills: 0,
          lastSeenMs: now,
        };

        room.players.set(session.playerId, player);
        room.sockets.set(session.playerId, ws);
        session.roomId = room.roomId;

        safeSend(ws, {
          type: 'room:init',
          roomId: room.roomId,
          seed: room.seed,
          mode: room.mode,
          players: Array.from(room.players.values()),
          zone: room.zone,
        });

        broadcastToRoom(
          room,
          {
            type: 'state:delta',
            tick: now,
            players: [player],
          },
          session.playerId
        );
        return;
      }

      if (msg.type === 'queue:leave') {
        removePlayerFromRoom(session);
        return;
      }

      if (!session.roomId) return;
      const room = rooms.get(session.roomId);
      if (!room) return;
      const self = room.players.get(session.playerId);
      if (!self) return;
      self.lastSeenMs = now;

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
        if (typeof msg.hp === 'number') {
          self.hp = clampNum(msg.hp, 0, self.maxHp, self.hp);
          self.alive = self.hp > 0;
        }

        // Coalesce movement into dirtyPlayers so 15 Hz server tick batches once per room (zero broadcast storm!)
        room.dirtyPlayers.add(self.playerId);
        return;
      }

      if (msg.type === 'combat:fire') {
        const origin = Array.isArray(msg.origin) ? msg.origin : [self.x, self.y + 1.4, self.z];
        const dir = Array.isArray(msg.dir) ? msg.dir : [0, 0, -1];
        const targetId = typeof msg.targetId === 'string' ? sanitizeId(msg.targetId, 40) : '';
        const weaponId = sanitizeId(msg.weaponId, 32) || self.weaponId;

        broadcastToRoom(
          room,
          {
            type: 'combat:fire',
            shooterId: self.playerId,
            weaponId,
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

        // Optional validated PvP hit notification
        if (targetId && room.players.has(targetId) && targetId !== self.playerId) {
          const victim = room.players.get(targetId)!;
          const dist = Math.hypot(victim.x - self.x, victim.z - self.z);
          if (victim.alive && dist <= 165) {
            const dmg = Math.round(clampNum(msg.damage, 1, 85, 16));
            const headshot = Boolean(msg.headshot);
            victim.hp = Math.max(0, victim.hp - dmg);
            broadcastToRoom(room, {
              type: 'combat:hit',
              attackerId: self.playerId,
              targetId: victim.playerId,
              damage: dmg,
              hpAfter: victim.hp,
              headshot,
            });
            if (victim.hp <= 0) {
              victim.alive = false;
              self.kills += 1;
              broadcastToRoom(room, {
                type: 'combat:elim',
                killerId: self.playerId,
                victimId: victim.playerId,
                weaponId,
              });
            }
          }
        }
      }
    });

    ws.on('close', () => {
      removePlayerFromRoom(session);
    });
    ws.on('error', () => {
      removePlayerFromRoom(session);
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
    const cutoff = Date.now() - 120000;
    for (const [rid, room] of rooms.entries()) {
      for (const [pid, p] of room.players.entries()) {
        const sock = room.sockets.get(pid);
        if (!sock || sock.readyState !== WebSocket.OPEN || p.lastSeenMs < cutoff) {
          room.players.delete(pid);
          room.sockets.delete(pid);
          room.dirtyPlayers.delete(pid);
        }
      }
      if (room.players.size === 0) rooms.delete(rid);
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
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
