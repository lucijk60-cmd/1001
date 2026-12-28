import React, { useEffect, useRef } from 'react';
import {
  Backpack,
  Crosshair,
  Eye,
  Heart,
  Map as MapIcon,
  Pause,
  Plane,
  Shield,
  ShieldAlert,
  Skull,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  BANGLADESH_BRIDGES,
  BANGLADESH_OUTLINE,
  BANGLADESH_RIVERS,
  BD_DISTRICTS,
} from '../game/bangladeshGeo';
import { ATTACHMENT_DEFS, RARITY_COLORS } from '../game/weapons';
import type { BrHudSnapshot } from '../game/types';

interface ShooterHudProps {
  hud: BrHudSnapshot;
  showTouchControls: boolean;
  onOpenMap: () => void;
  onOpenInventory: () => void;
  onOpenWeapons: () => void;
  onToggleCamera: () => void;
  onPause: () => void;
  onSwitchSlot: (idx: number) => void;
  onReload: () => void;
  onGrenade: () => void;
  onHeal: () => void;
  onSkill: () => void;
  onInteract: () => void;
  onWardWall?: () => void;
  onEjectFromPlane?: () => void;
  onDeployParachute?: () => void;
}

const COMPASS_LABELS: Array<{ deg: number; label: string; major?: boolean }> = [
  { deg: 0, label: 'N', major: true },
  { deg: 45, label: 'NE' },
  { deg: 90, label: 'E', major: true },
  { deg: 135, label: 'SE' },
  { deg: 180, label: 'S', major: true },
  { deg: 225, label: 'SW' },
  { deg: 270, label: 'W', major: true },
  { deg: 315, label: 'NW' },
];

export const ShooterHud: React.FC<ShooterHudProps> = ({
  hud,
  showTouchControls,
  onOpenMap,
  onOpenInventory,
  onOpenWeapons,
  onToggleCamera,
  onPause,
  onSwitchSlot,
  onReload,
  onGrenade,
  onHeal,
  onSkill,
  onInteract,
  onWardWall,
  onEjectFromPlane,
  onDeployParachute,
}) => {
  const miniCanvasRef = useRef<HTMLCanvasElement>(null);

  // Render live tactical Bangladesh minimap
  useEffect(() => {
    const canvas = miniCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size / 2;
    const scale = size / 155; // Show 155m tactical window centered on player

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 1, 0, Math.PI * 2);
    ctx.clip();

    // Bay of Bengal / surrounding water
    ctx.fillStyle = '#082536';
    ctx.fillRect(0, 0, size, size);

    const toMini = (wx: number, wz: number): [number, number] => [
      half + (wx - hud.playerX) * scale,
      half + (wz - hud.playerZ) * scale,
    ];

    // Bangladesh landmass polygon
    ctx.beginPath();
    BANGLADESH_OUTLINE.forEach((p, idx) => {
      const [sx, sz] = toMini(p.x, p.z);
      if (idx === 0) ctx.moveTo(sx, sz);
      else ctx.lineTo(sx, sz);
    });
    ctx.closePath();
    ctx.fillStyle = '#1f472d';
    ctx.fill();
    ctx.strokeStyle = '#62b389';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 10 Rivers
    ctx.strokeStyle = 'rgba(56,189,248,0.75)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const r of BANGLADESH_RIVERS) {
      ctx.lineWidth = Math.max(1.5, r.widthEnd * scale * 0.6);
      ctx.beginPath();
      r.points.forEach((p, idx) => {
        const [sx, sz] = toMini(p.x, p.z);
        if (idx === 0) ctx.moveTo(sx, sz);
        else ctx.lineTo(sx, sz);
      });
      ctx.stroke();
    }

    // 5 Bridges
    ctx.fillStyle = '#fbbf24';
    for (const b of BANGLADESH_BRIDGES) {
      const [bx, bz] = toMini(b.x, b.z);
      ctx.save();
      ctx.translate(bx, bz);
      ctx.rotate(-b.angle);
      ctx.fillRect(-3, -1.2, 6, 2.4);
      ctx.restore();
    }

    // District markers
    for (const d of BD_DISTRICTS) {
      const [dx, dz] = toMini(d.x, d.z);
      ctx.fillStyle = `${d.color}88`;
      ctx.beginPath();
      ctx.arc(dx, dz, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Next safe zone (white dashed)
    const [zcx, zcz] = toMini(hud.zoneCenterX, hud.zoneCenterZ);
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = 'rgba(226,232,240,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(zcx, zcz, Math.max(2, hud.zoneNextRadius * scale), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Current Cursed Zone wall (crimson)
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(zcx, zcz, Math.max(2, hud.zoneRadius * scale), 0, Math.PI * 2);
    ctx.stroke();

    // Radar entities
    for (const ent of hud.radarEntities) {
      const [ex, ez] = toMini(ent.x, ent.z);
      if (ex < -6 || ex > size + 6 || ez < -6 || ez > size + 6) continue;
      if (ent.kind === 'teammate') {
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(ex, ez, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'airdrop') {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(ex - 3.5, ez - 3.5, 7, 7);
      } else if (ent.kind === 'diamond') {
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(ex, ez - 4);
        ctx.lineTo(ex + 3.5, ez);
        ctx.lineTo(ex, ez + 4);
        ctx.lineTo(ex - 3.5, ez);
        ctx.closePath();
        ctx.fill();
      } else if (ent.kind === 'boss') {
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(ex, ez, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (ent.kind === 'monster') {
        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.arc(ex, ez, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'enemy') {
        ctx.fillStyle = '#f87171';
        ctx.beginPath();
        ctx.arc(ex, ez, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'loot') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(ex - 1.5, ez - 1.5, 3, 3);
      }
    }

    // Biman A310-300 flight path line & plane marker on minimap
    if (hud.dropState) {
      const [sx, sz] = toMini(hud.dropState.routeStartX, hud.dropState.routeStartZ);
      const [ex, ez] = toMini(hud.dropState.routeEndX, hud.dropState.routeEndZ);
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sz);
      ctx.lineTo(ex, ez);
      ctx.stroke();
      ctx.restore();

      const [px, pz] = toMini(hud.dropState.planeX, hud.dropState.planeZ);
      ctx.save();
      ctx.translate(px, pz);
      ctx.rotate(-hud.dropState.planeYaw);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(5.5, 3);
      ctx.lineTo(1.5, 2.5);
      ctx.lineTo(1.5, 6);
      ctx.lineTo(-1.5, 6);
      ctx.lineTo(-1.5, 2.5);
      ctx.lineTo(-5.5, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Player chevron at center rotated by yaw
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-hud.playerYaw);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(4, 4);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }, [hud]);

  const hpPct = Math.max(0, Math.min(100, (hud.health / Math.max(1, hud.maxHealth)) * 100));
  const armorPct = Math.max(0, Math.min(100, (hud.armor / Math.max(1, hud.maxArmor)) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));
  const epVal = hud.ep ?? 0;
  const epMax = Math.max(1, hud.maxEp ?? 200);
  const epPct = Math.max(0, Math.min(100, (epVal / epMax) * 100));
  const wardWalls = hud.wardWalls ?? 0;
  const skillReady = hud.skillCooldown <= 0;

  // Heading in degrees (0=N, 90=E, 180=S, 270=W)
  const headingDeg = (((-hud.playerYaw * 180) / Math.PI) % 360 + 360) % 360;

  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden select-none"
      style={{ zIndex: 'var(--z-hud)' }}
    >
      {/* Screen-edge Damage Flash */}
      {hud.hurtFlash > 0.02 && (
        <div
          className="fixed inset-0 border-[10px] border-[#c23030]"
          style={{
            opacity: hud.hurtFlash * 0.65,
            boxShadow: 'inset 0 0 90px rgba(194,48,48,0.8)',
          }}
        />
      )}

      {/* Outside Cursed Zone Vignette */}
      {hud.outsideZone && (
        <div
          className="fixed inset-0"
          style={{
            boxShadow: 'inset 0 0 110px rgba(220,38,38,0.58)',
          }}
        />
      )}

      {/* Biman Bangladesh Airlines Airbus A310-300 Airborne Drop & Parachute HUD */}
      {hud.dropState && hud.dropState.phase !== 'ground' && (
        <>
          <div className="pointer-events-none fixed left-1/2 top-9 z-20 flex -translate-x-1/2 items-center gap-2.5 border border-[#0f6b3e]/70 bg-[#0b0e13]/90 px-3 py-1 font-mono-num text-[10px] text-[#eceef2] sm:top-11">
            <span className="flex items-center gap-1 font-semibold text-[#fca5a5]">
              <Plane className="h-3.5 w-3.5 text-[#ef4444]" />
              BIMAN A310-300
            </span>
            <span className="h-3 w-px bg-white/20" />
            <span className="uppercase tracking-wider text-emerald-300">
              {hud.dropState.phase === 'plane'
                ? 'ON BOARD'
                : hud.dropState.phase === 'freefall'
                  ? 'FREEFALL'
                  : 'PARACHUTE'}
            </span>
            <span className="h-3 w-px bg-white/20" />
            <span>ALT {hud.dropState.altitude}m</span>
            <span className="hidden text-[#9aa3b2] sm:inline">
              {hud.dropState.verticalSpeed} m/s
            </span>
          </div>

          <div className="pointer-events-auto fixed bottom-16 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-1.5 sm:bottom-20">
            {hud.dropState.phase === 'plane' && (
              <button
                type="button"
                onClick={onEjectFromPlane}
                className="flex items-center gap-2 border border-amber-300/80 bg-[#b91c1c] px-5 py-2.5 font-display text-sm font-bold tracking-wider text-white uppercase hover:bg-[#dc2626] active:scale-95"
              >
                <Plane className="h-4 w-4" />
                EJECT / JUMP [SPACE]
              </button>
            )}
            {hud.dropState.phase === 'freefall' && (
              <>
                <button
                  type="button"
                  onClick={onDeployParachute}
                  disabled={!hud.dropState.canDeployChute}
                  className={`flex items-center gap-2 border px-5 py-2 font-display text-xs font-bold tracking-wider uppercase transition-colors sm:text-sm ${
                    hud.dropState.canDeployChute
                      ? 'border-emerald-300 bg-[#0f6b3e] text-white hover:bg-[#15803d] active:scale-95'
                      : 'border-white/20 bg-[#0b0e13]/85 text-[#9aa3b2]'
                  }`}
                >
                  {hud.dropState.canDeployChute
                    ? 'OPEN PARACHUTE [SPACE]'
                    : `AUTO-CHUTE AT 28m (${hud.dropState.altitude}m)`}
                </button>
                <span className="bg-black/65 px-2 py-0.5 font-mono-num text-[9px] text-[#cbd5e1]">
                  Steer with WASD / Joystick
                </span>
              </>
            )}
            {hud.dropState.phase === 'parachute' && (
              <div className="border border-emerald-400/50 bg-[#0b0e13]/88 px-3.5 py-1.5 font-mono-num text-[10px] font-semibold tracking-wider text-emerald-200 uppercase">
                Parachute Open · Steer to land ({hud.dropState.altitude}m)
              </div>
            )}
          </div>
        </>
      )}

      {/* 3D->2D Floating Damage Popups */}
      {hud.damagePopups && hud.damagePopups.length > 0 && (
        <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
          {hud.damagePopups.map((p) => {
            const isHead = p.kind === 'headshot';
            const isGhost = p.kind === 'ghost';
            return (
              <div
                key={p.id}
                className="absolute -translate-x-1/2 -translate-y-1/2 font-display font-black leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
                style={{
                  left: `${p.xPct}%`,
                  top: `${p.yPct}%`,
                  opacity: Math.max(0, Math.min(1, p.alpha)),
                  color: isHead ? '#ffd873' : isGhost ? '#d8b4fe' : '#f8fafc',
                  fontSize: isHead ? '20px' : isGhost ? '16px' : '14px',
                }}
              >
                {isHead && (
                  <span className="mr-0.5 block text-center text-[8px] font-bold tracking-widest text-[#ef4444]">
                    HEAD
                  </span>
                )}
                {Math.round(p.amount)}
              </div>
            );
          })}
        </div>
      )}

      {/* Top-Center Compass */}
      <div className="hud-compass fixed left-1/2 top-1.5 z-10 hidden -translate-x-1/2 flex-col items-center sm:top-2 sm:flex">
        <div className="relative h-6 w-[250px] overflow-hidden border-b border-white/20 bg-[#080a0e]/76">
          {COMPASS_LABELS.map((c) => {
            let diff = c.deg - headingDeg;
            while (diff > 180) diff -= 360;
            while (diff < -180) diff += 360;
            if (Math.abs(diff) > 85) return null;
            const leftPct = 50 + (diff / 85) * 48;
            return (
              <span
                key={c.deg}
                className={`absolute top-1 -translate-x-1/2 font-mono-num leading-none ${
                  c.major
                    ? 'text-[11px] font-bold text-[#eceef2]'
                    : 'text-[9px] font-medium text-[#9aa3b2]'
                }`}
                style={{ left: `${leftPct}%` }}
              >
                {c.label}
              </span>
            );
          })}
          <span className="absolute bottom-0 left-1/2 h-1.5 w-[2px] -translate-x-1/2 bg-[#ef4444]" />
        </div>
        <span className="bg-[#070a10]/85 px-1.5 font-mono-num text-[9px] font-bold text-[#e2e8f0]">
          {Math.round(headingDeg).toString().padStart(3, '0')}°
        </span>
      </div>

      {/* Kill Streak Banner */}
      {hud.streakBanner && hud.streakBanner.ttl > 0 && (
        <div className="fixed left-1/2 top-[62px] z-30 -translate-x-1/2">
          <div className="border border-white/20 bg-[#0b0e13]/92 px-5 py-1.5 text-center">
            <div
              className="font-display text-lg font-bold tracking-[0.14em] uppercase leading-none sm:text-xl"
              style={{ color: hud.streakBanner.color }}
            >
              {hud.streakBanner.text}
            </div>
            <div className="mt-0.5 text-[9px] font-medium tracking-[0.18em] text-[#cbd5e1] uppercase">
              {hud.streakBanner.sub}
            </div>
          </div>
        </div>
      )}

      {/* Top-Left: Match Counters + Sector + Zone */}
      <div className="safe-top-left fixed flex flex-col gap-1 sm:gap-1.5">
        <div className="flex flex-wrap items-center gap-1 font-mono-num text-[11px] tabular-nums sm:gap-1.5 sm:text-xs">
          <div className="flex items-center gap-1 border border-white/14 bg-[#0b0e13]/88 px-2 py-0.5 sm:gap-1.5 sm:px-2.5 sm:py-1">
            <span className="text-[10px] font-medium text-[#9aa3b2]">Alive</span>
            <span className="font-semibold text-[#eceef2]">
              {hud.aliveCount}
              <span className="text-[#687385]">/{hud.totalPlayers}</span>
            </span>
          </div>
          <div className="flex items-center gap-1.5 border border-white/14 bg-[#0b0e13]/88 px-2.5 py-1">
            <Skull className="h-3.5 w-3.5 text-[#d63c3c]" />
            <span className="font-semibold text-[#eceef2]">{hud.kills}</span>
          </div>
          <div className="flex items-center gap-1.5 border border-white/14 bg-[#0b0e13]/88 px-2.5 py-1">
            <span className="text-[10px] font-medium text-[#9aa3b2]">Ghosts</span>
            <span className="font-semibold text-[#cbd5e1]">{hud.monsterKills}</span>
          </div>
          {hud.diamondCarried && (
            <div className="border border-cyan-400/40 bg-[#081a20]/92 px-2 py-1 text-[11px] font-semibold text-cyan-200">
              ◆ {hud.diamondValue}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="border border-white/12 bg-[#0b0e13]/84 px-2.5 py-0.5 text-[10px] font-medium tracking-wider text-[#cbd5e1] uppercase">
            {hud.districtName}
          </div>
          <div
            className={`border px-2 py-0.5 font-mono-num text-[10px] font-semibold tabular-nums ${
              hud.outsideZone
                ? 'border-red-500/75 bg-[#2a0d0e]/92 text-red-200'
                : hud.zoneShrinking
                  ? 'border-amber-400/50 bg-[#21190c]/90 text-amber-200'
                  : 'border-white/12 bg-[#0b0e13]/84 text-[#9aa3b2]'
            }`}
          >
            {hud.outsideZone
              ? 'Outside Zone'
              : hud.zoneShrinking
                ? `Zone ${hud.zonePhase} Closing`
                : `Zone ${hud.zonePhase} · ${Math.ceil(hud.zoneTimer)}s`}
          </div>
          {hud.isOfflineBots && (
            <div className="hidden border border-white/10 bg-[#090c10]/78 px-2 py-0.5 text-[10px] text-[#94a3b8] sm:block">
              Offline AI (Bots)
            </div>
          )}
        </div>

        {/* Squad Teammates Status */}
        {hud.teammates.length > 0 && (
          <div className="mt-0.5 flex flex-col gap-1">
            {hud.teammates.map((tm) => {
              const pct = Math.max(0, Math.min(100, (tm.hp / Math.max(1, tm.maxHp)) * 100));
              return (
                <div
                  key={tm.id}
                  className="w-36 border border-white/12 bg-[#090c10]/85 px-2 py-1"
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span
                      className={`truncate font-medium ${
                        !tm.alive ? 'text-[#64748b] line-through' : tm.downed ? 'text-amber-300' : 'text-[#e2e8f0]'
                      }`}
                    >
                      {tm.name}
                    </span>
                    <span className="font-mono-num text-[9px] text-[#94a3b8]">
                      {!tm.alive ? 'OUT' : tm.downed ? 'DOWN' : `${Math.round(tm.hp)}`}
                    </span>
                  </div>
                  <div className="mt-0.5 h-1 w-full bg-white/10">
                    <div
                      className={`h-full ${tm.downed ? 'bg-amber-400' : 'bg-emerald-400'}`}
                      style={{ width: `${tm.alive ? pct : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* TOP-CENTER: Boss Health Bar */}
      {hud.bossInfo && (
        <div className="fixed left-1/2 top-12 z-20 w-[260px] -translate-x-1/2 border border-red-500/45 bg-[#0f090a]/92 px-3 py-1.5 sm:w-[340px]">
          <div className="flex items-baseline justify-between gap-2 text-[11px]">
            <span className="font-display font-semibold uppercase tracking-wide text-red-200">
              {hud.bossInfo.name}
            </span>
            <span className="font-mono-num text-[10px] text-red-300/90">
              {Math.ceil(hud.bossInfo.hp)} / {hud.bossInfo.maxHp} · {Math.round(hud.bossInfo.dist)}m
            </span>
          </div>
          <div className="mt-1 h-2 w-full bg-white/10">
            <div
              className="h-full bg-[#c23030]"
              style={{
                width: `${Math.max(0, Math.min(100, (hud.bossInfo.hp / Math.max(1, hud.bossInfo.maxHp)) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* TOP-RIGHT: Minimap + Quick Action Buttons + Kill Feed */}
      <div className="safe-top-right fixed flex flex-col items-end gap-1 sm:gap-1.5">
        <div className="flex items-start gap-1.5 sm:gap-2">
          {/* Quick Utility Buttons */}
          <div className="pointer-events-auto flex flex-col gap-1">
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause"
              className="hud-quick-btn flex h-8 w-8 items-center justify-center border border-white/15 bg-[#090c10]/88 text-[#e2e8f0] hover:border-white/40"
            >
              <Pause className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenMap}
              aria-label="Tactical map"
              className="hud-quick-btn flex h-8 w-8 items-center justify-center border border-white/15 bg-[#090c10]/88 text-[#e2e8f0] hover:border-white/40"
            >
              <MapIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenInventory}
              aria-label="Inventory"
              className="hud-quick-btn flex h-8 w-8 items-center justify-center border border-white/15 bg-[#090c10]/88 text-[#e2e8f0] hover:border-white/40"
            >
              <Backpack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenWeapons}
              aria-label="Armory"
              className="hud-quick-btn flex h-8 w-8 items-center justify-center border border-white/15 bg-[#090c10]/88 text-[#fbbf24] hover:border-amber-300/60"
            >
              <Wrench className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleCamera}
              aria-label="Switch camera"
              className="hud-quick-btn flex h-8 w-8 items-center justify-center border border-white/15 bg-[#090c10]/88 text-[#cbd5e1] hover:border-white/40"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Circular Tactical Minimap */}
          <button
            type="button"
            onClick={onOpenMap}
            aria-label="Open full map"
            className="hud-minimap-btn pointer-events-auto relative h-[92px] w-[92px] shrink-0 overflow-hidden rounded-full border border-white/25 bg-[#090c10] sm:h-[124px] sm:w-[124px]"
          >
            <canvas ref={miniCanvasRef} width={124} height={124} className="h-full w-full" />
            <span className="pointer-events-none absolute left-1/2 top-0.5 -translate-x-1/2 text-[8px] font-semibold text-white/70">
              N
            </span>
          </button>
        </div>

        {/* Kill Feed */}
        {hud.killFeed.length > 0 && (
          <div className="hud-killfeed flex max-w-[210px] flex-col items-end gap-1 sm:max-w-[250px]">
            {hud.killFeed.slice(-4).map((item) => (
              <div
                key={item.id}
                className={`border px-2 py-0.5 text-[10px] leading-tight ${
                  item.isLocalKill
                    ? 'border-[#c23030]/60 bg-[#2a0e0e]/90 text-white'
                    : 'border-white/10 bg-[#090c10]/82 text-[#cbd5e1]'
                }`}
              >
                <span className="font-semibold">{item.killer}</span>
                <span className="mx-1 text-[#94a3b8]">[{item.weapon}]</span>
                <span className={item.isMonster ? 'text-[#d8b4fe]' : 'text-[#fca5a5]'}>
                  {item.victim}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* OPTICAL SCOPE RETICLE OVERLAY (only when scope attachment is installed & aiming) */}
      {hud.aiming && hud.activeOptic && hud.activeOptic !== 'none' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          {(hud.activeOptic === '4x' || hud.activeOptic === '8x') ? (
            <div className="relative h-full w-full overflow-hidden">
              {/* Crisp dark vignette mask around circular scope lens */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    hud.activeOptic === '8x'
                      ? 'radial-gradient(circle at center, transparent 0%, transparent 29%, rgba(4,6,9,0.92) 30.5%, #040609 55%)'
                      : 'radial-gradient(circle at center, transparent 0%, transparent 33%, rgba(4,6,9,0.88) 34.5%, #040609 62%)',
                }}
              />
              <svg
                viewBox="0 0 400 400"
                className="absolute left-1/2 top-1/2 h-[min(78vh,78vw)] w-[min(78vh,78vw)] -translate-x-1/2 -translate-y-1/2"
              >
                <circle cx="200" cy="200" r="186" fill="none" stroke="rgba(226,232,240,0.45)" strokeWidth="2" />
                <circle cx="200" cy="200" r="176" fill="none" stroke="rgba(184,41,41,0.35)" strokeWidth="1" />
                {/* Crosshair hairlines */}
                <line x1="14" y1="200" x2="180" y2="200" stroke="rgba(236,238,242,0.82)" strokeWidth="1.2" />
                <line x1="220" y1="200" x2="386" y2="200" stroke="rgba(236,238,242,0.82)" strokeWidth="1.2" />
                <line x1="200" y1="14" x2="200" y2="180" stroke="rgba(236,238,242,0.82)" strokeWidth="1.2" />
                <line x1="200" y1="220" x2="200" y2="386" stroke="rgba(236,238,242,0.82)" strokeWidth="1.2" />
                {/* Mil-dot stadia ticks */}
                {[-120, -90, -60, -30, 30, 60, 90, 120].map((off) => (
                  <g key={off}>
                    <line x1={200 + off} y1="196" x2={200 + off} y2="204" stroke="rgba(236,238,242,0.75)" strokeWidth="1" />
                    <line x1="196" y1={200 + off} x2="204" y2={200 + off} stroke="rgba(236,238,242,0.75)" strokeWidth="1" />
                  </g>
                ))}
                {/* Center precision dot */}
                <circle cx="200" cy="200" r="2.2" fill="#d63c3c" />
                {hud.activeOptic === '8x' && (
                  <circle cx="200" cy="200" r="18" fill="none" stroke="rgba(214,60,60,0.45)" strokeWidth="1" />
                )}
              </svg>
              <span className="absolute left-1/2 top-[calc(50%+min(36vh,36vw))] -translate-x-1/2 border border-white/15 bg-[#080a0d]/85 px-2.5 py-0.5 font-mono-num text-[10px] font-semibold tracking-widest text-[#cbd5e1] uppercase">
                {hud.opticLabel ?? hud.activeOptic.toUpperCase()}
              </span>
            </div>
          ) : hud.activeOptic === '2x' ? (
            <div className="relative flex items-center justify-center">
              <svg viewBox="0 0 180 180" className="h-44 w-44">
                <circle cx="90" cy="90" r="78" fill="none" stroke="rgba(236,238,242,0.32)" strokeWidth="2" />
                <circle cx="90" cy="90" r="24" fill="none" stroke="rgba(214,60,60,0.65)" strokeWidth="1.2" />
                <line x1="16" y1="90" x2="72" y2="90" stroke="rgba(236,238,242,0.8)" strokeWidth="1.4" />
                <line x1="108" y1="90" x2="164" y2="90" stroke="rgba(236,238,242,0.8)" strokeWidth="1.4" />
                <line x1="90" y1="108" x2="90" y2="164" stroke="rgba(236,238,242,0.8)" strokeWidth="1.4" />
                <circle cx="90" cy="90" r="2.2" fill="#d63c3c" />
              </svg>
              <span className="absolute -bottom-5 font-mono-num text-[9px] font-semibold tracking-widest text-[#9aa3b2]">
                2X OPTIC
              </span>
            </div>
          ) : hud.activeOptic === 'holo' ? (
            <svg viewBox="0 0 96 96" className="h-24 w-24">
              <circle cx="48" cy="48" r="26" fill="none" stroke="rgba(214,60,60,0.85)" strokeWidth="1.8" />
              <line x1="48" y1="18" x2="48" y2="27" stroke="rgba(214,60,60,0.85)" strokeWidth="1.8" />
              <line x1="48" y1="69" x2="48" y2="78" stroke="rgba(214,60,60,0.85)" strokeWidth="1.8" />
              <line x1="18" y1="48" x2="27" y2="48" stroke="rgba(214,60,60,0.85)" strokeWidth="1.8" />
              <line x1="69" y1="48" x2="78" y2="48" stroke="rgba(214,60,60,0.85)" strokeWidth="1.8" />
              <circle cx="48" cy="48" r="2.2" fill="#ff4d4d" />
            </svg>
          ) : (
            <svg viewBox="0 0 64 64" className="h-16 w-16">
              <rect x="8" y="8" width="48" height="48" rx="6" fill="none" stroke="rgba(236,238,242,0.28)" strokeWidth="1.5" />
              <circle cx="32" cy="32" r="2.8" fill="#ff4d4d" />
            </svg>
          )}
        </div>
      )}

      {/* CENTER: Dynamic Crosshair + Hit/Kill Marker + Reload Bar */}
      <div className="fixed left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2">
        <div className="relative flex h-12 w-12 items-center justify-center">
          {/* Show standard crosshair when hip-firing or using iron sights */}
          {!(hud.aiming && hud.activeOptic && hud.activeOptic !== 'none') && (
            <>
              <span
                className="absolute left-1/2 top-1/2 h-2.5 w-[2px] -translate-x-1/2 bg-white/90 transition-transform"
                style={{ transform: `translate(-50%, ${hud.aiming ? -11 : -18}px)` }}
              />
              <span
                className="absolute left-1/2 top-1/2 h-2.5 w-[2px] -translate-x-1/2 bg-white/90 transition-transform"
                style={{ transform: `translate(-50%, ${hud.aiming ? 2 : 9}px)` }}
              />
              <span
                className="absolute left-1/2 top-1/2 h-[2px] w-2.5 -translate-y-1/2 bg-white/90 transition-transform"
                style={{ transform: `translate(${hud.aiming ? -11 : -18}px, -50%)` }}
              />
              <span
                className="absolute left-1/2 top-1/2 h-[2px] w-2.5 -translate-y-1/2 bg-white/90 transition-transform"
                style={{ transform: `translate(${hud.aiming ? 2 : 9}px, -50%)` }}
              />
              <span className="h-1 w-1 bg-white/95" />
            </>
          )}

          {/* Hit / Kill X-Marker */}
          {(hud.hitMarker > 0.05 || hud.killMarker > 0.05) && (
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
              style={{ opacity: Math.max(hud.hitMarker, hud.killMarker) }}
            >
              <span
                className={`absolute h-[2px] w-6 rotate-45 ${
                  hud.killMarker > 0.05 ? 'bg-red-500' : 'bg-white'
                }`}
              />
              <span
                className={`absolute h-[2px] w-6 -rotate-45 ${
                  hud.killMarker > 0.05 ? 'bg-red-500' : 'bg-white'
                }`}
              />
            </div>
          )}
        </div>

        {/* Reload Progress Bar */}
        {hud.reloading && (
          <div className="mt-1 flex flex-col items-center gap-0.5">
            <div className="h-1 w-16 bg-black/70 border border-white/15">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
              />
            </div>
            <span className="text-[9px] font-semibold tracking-wider text-amber-200">
              RELOADING
            </span>
          </div>
        )}

        {/* Cover Indicator */}
        {hud.inCover && !hud.reloading && (
          <div className="mt-1 text-center text-[9px] font-semibold tracking-wider text-emerald-300/90">
            IN COVER
          </div>
        )}
      </div>

      {/* TOAST & INTERACT PROMPT */}
      <div className="hud-br-toast fixed bottom-[118px] left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5 sm:bottom-[128px]">
        {hud.toastText && (
          <div className="max-w-[90vw] border border-white/15 bg-[#090c10]/90 px-3 py-1 text-center text-xs text-[#e2e8f0]">
            {hud.toastText}
          </div>
        )}

        {hud.downedTeammate && (
          <button
            type="button"
            onClick={onInteract}
            className="pointer-events-auto border border-emerald-400/70 bg-[#082418]/92 px-3.5 py-1.5 text-xs font-semibold text-emerald-200"
          >
            {hud.downedTeammate.reviveProgress > 0
              ? `Reviving ${hud.downedTeammate.name} ${Math.round(hud.downedTeammate.reviveProgress * 100)}%`
              : `[E] Revive ${hud.downedTeammate.name}`}
          </button>
        )}

        {hud.canInteract && hud.promptText && !hud.downedTeammate && (
          <button
            type="button"
            onClick={onInteract}
            className="pointer-events-auto flex items-center gap-2 border border-amber-300/60 bg-[#090c10]/92 px-3.5 py-1.5 text-xs text-white"
          >
            <span className="border border-amber-300/60 bg-amber-950/60 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-amber-200">
              E
            </span>
            <span className="font-semibold">{hud.promptText}</span>
            {hud.promptSubtext && (
              <span className="hidden text-[#94a3b8] sm:inline">{hud.promptSubtext}</span>
            )}
          </button>
        )}
      </div>

      {/* BOTTOM-CENTER: Vitals + Weapon Slots + Desktop Quick Keys */}
      <div
        className={`hud-br-bottom fixed bottom-2.5 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5 sm:bottom-3.5 ${
          showTouchControls ? 'w-[220px] sm:w-[320px]' : 'w-[340px] sm:w-[500px]'
        }`}
      >
        {/* EP + Armor + Health + Stamina Bars */}
        <div className="w-full border border-white/14 bg-[#0b0e13]/90 px-2 py-1 sm:px-2.5 sm:py-1.5 [@media(max-height:620px)]:px-2 [@media(max-height:620px)]:py-1">
          <div className="mb-1 flex items-center gap-2 font-mono-num text-[9px] tabular-nums">
            <span className="w-3 shrink-0 font-semibold text-[#9aa3b2]">EP</span>
            <div className="h-1 flex-1 bg-white/10">
              <div
                className="h-full bg-[#cbd5e1]"
                style={{ width: `${epPct}%` }}
              />
            </div>
            <span className="w-12 text-right font-medium text-[#cbd5e1]">
              {Math.round(epVal)}/{epMax}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-mono-num">
            <Shield className="h-3 w-3 shrink-0 text-cyan-300" />
            <div className="h-1.5 flex-1 bg-white/10">
              <div className="h-full bg-cyan-400" style={{ width: `${armorPct}%` }} />
            </div>
            <span className="w-12 text-right text-cyan-200">
              Lv{hud.armorLevel} {Math.round(hud.armor)}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2 text-[11px] font-mono-num">
            <Heart className="h-3 w-3 shrink-0 text-[#ef4444]" />
            <div className="h-2.5 flex-1 bg-white/10">
              <div
                className={`h-full ${hpPct < 30 ? 'bg-[#ef4444]' : 'bg-[#e2e8f0]'}`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <span className="w-12 text-right font-semibold text-white">
              {Math.ceil(hud.health)}/{hud.maxHealth}
            </span>
          </div>
          <div className="mt-1 h-1 w-full bg-white/10">
            <div className="h-full bg-amber-400/85" style={{ width: `${stamPct}%` }} />
          </div>
        </div>

        {/* 3 Weapon Slots */}
        <div className="pointer-events-auto grid w-full grid-cols-3 gap-1">
          {hud.weaponSlots.map((slot, idx) => {
            const active = hud.activeSlot === idx;
            const rarityBorder = slot ? RARITY_COLORS[slot.rarity].border : 'rgba(255,255,255,0.12)';
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSwitchSlot(idx)}
                className={`flex min-w-0 flex-col justify-between border px-2 py-1 text-left transition-colors ${
                  active ? 'bg-[#18202b]/95' : 'bg-[#090c10]/85 hover:bg-[#111720]/90'
                }`}
                style={{ borderColor: active ? rarityBorder : 'rgba(255,255,255,0.14)' }}
              >
                <div className="flex items-center justify-between gap-1 text-[9px] font-mono-num text-[#94a3b8]">
                  <span>{idx + 1}</span>
                  {slot && (
                    <span className="truncate font-semibold text-white">{slot.shortName}</span>
                  )}
                </div>
                {slot ? (
                  <div className="mt-0.5 flex items-baseline justify-between gap-1 font-mono-num">
                    <span className="text-xs font-semibold text-white">
                      {slot.category === 'melee' ? '∞' : slot.ammoInMag}
                    </span>
                    <span className="text-[10px] text-[#94a3b8]">
                      {slot.category === 'melee' ? 'MELEE' : `/${slot.reserve}`}
                    </span>
                  </div>
                ) : (
                  <div className="mt-0.5 text-[10px] text-[#475569]">EMPTY</div>
                )}
                {!showTouchControls && slot && slot.attachments.length > 0 && (
                  <div className="mt-0.5 flex flex-wrap gap-0.5">
                    {slot.attachments.slice(0, 3).map((att) => (
                      <span
                        key={att}
                        className="bg-white/10 px-1 text-[8px] text-[#cbd5e1]"
                      >
                        {ATTACHMENT_DEFS[att].short}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Desktop Quick Action Bar */}
        {!showTouchControls ? (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-mono-num">
            <button
              type="button"
              onClick={onReload}
              className="border border-white/15 bg-[#090c10]/85 px-2 py-0.5 text-[#cbd5e1] hover:border-white/40"
            >
              [R] Reload
            </button>
            <button
              type="button"
              onClick={onWardWall}
              disabled={wardWalls <= 0}
              className={`flex items-center gap-1 border px-2 py-0.5 ${
                wardWalls > 0
                  ? 'border-cyan-400/60 bg-[#072029]/90 text-cyan-200 hover:border-cyan-300'
                  : 'border-white/10 bg-[#090c10]/80 text-[#64748b]'
              }`}
            >
              <ShieldAlert className="h-3 w-3" />
              [F] Wall ({wardWalls})
            </button>
            <button
              type="button"
              onClick={onGrenade}
              className="border border-white/15 bg-[#090c10]/85 px-2 py-0.5 text-amber-200 hover:border-amber-300/60"
            >
              [G] Frag ({hud.grenades})
            </button>
            <button
              type="button"
              onClick={onHeal}
              className="border border-white/15 bg-[#090c10]/85 px-2 py-0.5 text-emerald-200 hover:border-emerald-300/60"
            >
              [Q] Medkit ({hud.medkits})
            </button>
            <button
              type="button"
              onClick={onSkill}
              className={`flex items-center gap-1 border px-2 py-0.5 ${
                skillReady
                  ? 'border-[#b82929]/65 bg-[#1b1112]/92 text-[#eceef2] hover:border-[#d63c3c]'
                  : 'border-white/10 bg-[#0b0e13]/80 text-[#687385]'
              }`}
            >
              <Zap className="h-3 w-3" />
              [X] {hud.skillName} {skillReady ? '' : `${Math.ceil(hud.skillCooldown)}s`}
            </button>
            <span className="hidden items-center gap-1 border border-white/10 bg-[#090c10]/70 px-2 py-0.5 text-[#94a3b8] sm:flex">
              <Crosshair className="h-3 w-3" /> LMB Fire · RMB ADS
            </span>
          </div>
        ) : (
          onWardWall && (
            <div className="pointer-events-auto flex items-center justify-center gap-1.5 font-mono-num text-[10px]">
              <button
                type="button"
                onClick={onWardWall}
                disabled={wardWalls <= 0}
                className={`flex items-center gap-1 border px-2.5 py-1 font-semibold uppercase ${
                  wardWalls > 0
                    ? 'border-cyan-400/55 bg-[#091c24]/92 text-cyan-200'
                    : 'border-white/12 bg-[#0b0e13]/84 text-[#687385]'
                }`}
              >
                <ShieldAlert className="h-3 w-3" />
                Wall ({wardWalls})
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
};
