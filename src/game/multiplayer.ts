/**
 * Authoritative WebSocket Multiplayer Protocol & Client Architecture.
 *
 * IMPORTANT: No fake online simulation is used here.
 * When no dedicated authoritative game server URL (`VITE_MP_SERVER_URL`) is configured,
 * `MultiplayerClient.isConfigured()` returns false and matches run explicitly as
 * OFFLINE AI (BOT) matches.
 */

export type MultiplayerStatus = 'not_configured' | 'disconnected' | 'connecting' | 'connected' | 'error';

export type ClientNetMessage =
  | { type: 'auth:hello'; playerId: string; playerName: string; characterId: string; mode: string }
  | { type: 'queue:join'; mode: string; partyIds?: string[] }
  | { type: 'queue:leave' }
  | { type: 'input:move'; seq: number; x: number; y: number; z: number; yaw: number; crouch: boolean; sprint: boolean; ads: boolean }
  | { type: 'combat:fire'; seq: number; weaponId: string; origin: [number, number, number]; dir: [number, number, number]; clientTime: number }
  | { type: 'combat:reload'; weaponId: string }
  | { type: 'combat:grenade'; origin: [number, number, number]; velocity: [number, number, number] }
  | { type: 'loot:pickup'; lootId: string }
  | { type: 'squad:revive'; targetId: string };

export type ServerNetMessage =
  | { type: 'room:init'; roomId: string; seed: number; mode: string; players: RemotePlayerSnapshot[]; zone: ZoneSnapshot }
  | { type: 'state:delta'; tick: number; players: Partial<RemotePlayerSnapshot>[]; removedIds?: string[]; zone?: ZoneSnapshot }
  | { type: 'combat:hit'; attackerId: string; targetId: string; damage: number; hpAfter: number; headshot: boolean }
  | { type: 'combat:elim'; killerId: string; victimId: string; weaponId: string }
  | { type: 'match:end'; placements: Array<{ playerId: string; placement: number; kills: number; damage: number }> }
  | { type: 'error'; code: string; message: string };

export interface RemotePlayerSnapshot {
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
}

export interface ZoneSnapshot {
  phase: number;
  centerX: number;
  centerZ: number;
  radius: number;
  nextRadius: number;
  shrinking: boolean;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private status: MultiplayerStatus = 'not_configured';
  private serverUrl: string;
  private listeners = new Set<(msg: ServerNetMessage) => void>();
  private statusListeners = new Set<(status: MultiplayerStatus) => void>();

  constructor(serverUrl?: string) {
    const envUrl =
      typeof import.meta !== 'undefined'
        ? (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_MP_SERVER_URL
        : undefined;
    this.serverUrl = (serverUrl ?? envUrl ?? '').trim();
    this.status = this.serverUrl ? 'disconnected' : 'not_configured';
  }

  public isConfigured(): boolean {
    return this.serverUrl.length > 0;
  }

  public getServerUrl(): string {
    return this.serverUrl;
  }

  public getStatus(): MultiplayerStatus {
    return this.status;
  }

  private setStatus(next: MultiplayerStatus): void {
    this.status = next;
    this.statusListeners.forEach((cb) => cb(next));
  }

  public onMessage(cb: (msg: ServerNetMessage) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public onStatus(cb: (status: MultiplayerStatus) => void): () => void {
    this.statusListeners.add(cb);
    cb(this.status);
    return () => this.statusListeners.delete(cb);
  }

  public connect(): void {
    if (!this.isConfigured()) {
      this.setStatus('not_configured');
      return;
    }
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.setStatus('connecting');
    try {
      const ws = new WebSocket(this.serverUrl);
      this.ws = ws;
      ws.onopen = () => this.setStatus('connected');
      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(String(evt.data)) as ServerNetMessage;
          if (parsed && typeof parsed.type === 'string') {
            this.listeners.forEach((cb) => cb(parsed));
          }
        } catch {
          // Ignore malformed packet
        }
      };
      ws.onerror = () => this.setStatus('error');
      ws.onclose = () => {
        this.ws = null;
        this.setStatus(this.isConfigured() ? 'disconnected' : 'not_configured');
      };
    } catch {
      this.setStatus('error');
    }
  }

  public send(msg: ClientNetMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  public disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.setStatus(this.isConfigured() ? 'disconnected' : 'not_configured');
  }
}

export const MULTIPLAYER_SPEC_SUMMARY = {
  transport: 'WebSocket (WSS) with JSON/binary delta packets',
  authority: 'Server-authoritative movement validation, raycast hit detection, Cursed Zone tick, loot ownership, and elimination events',
  tickRate: '20 Hz snapshot deltas, 60 Hz client prediction with reconciliation',
  squadSupport: 'Team IDs, downed/revive timers, and shared match settlement',
  envVar: 'VITE_MP_SERVER_URL',
};
