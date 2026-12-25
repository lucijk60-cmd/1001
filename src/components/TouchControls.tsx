import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Backpack,
  Bomb,
  Crosshair,
  Eye,
  Flame,
  Flashlight,
  Hand,
  Heart,
  RefreshCw,
  RotateCw,
  Sparkles,
  Zap,
} from 'lucide-react';

interface TouchControlsProps {
  visible: boolean;
  canInteract: boolean;
  flashlightOn: boolean;
  crouching: boolean;
  ghostSenseReady: boolean;
  onMove: (x: number, y: number) => void;
  onSprintChange: (active: boolean) => void;
  onToggleCrouch: () => void;
  onJump: () => void;
  onInteract: () => void;
  onToggleFlashlight: () => void;
  onOpenInventory: () => void;
  onGhostSense: () => void;
  // Shooter mode extensions
  shooterMode?: boolean;
  touchScale?: number;
  aiming?: boolean;
  skillReady?: boolean;
  grenades?: number;
  medkits?: number;
  onFireChange?: (firing: boolean) => void;
  onToggleAim?: () => void;
  onReload?: () => void;
  onSwitchWeapon?: () => void;
  onGrenade?: () => void;
  onHeal?: () => void;
  onSkill?: () => void;
  onLookDelta?: (dx: number, dy: number) => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  canInteract,
  flashlightOn,
  crouching,
  ghostSenseReady,
  onMove,
  onSprintChange,
  onToggleCrouch,
  onJump,
  onInteract,
  onToggleFlashlight,
  onOpenInventory,
  onGhostSense,
  shooterMode = false,
  touchScale = 1.0,
  aiming = false,
  skillReady = true,
  grenades = 0,
  medkits = 0,
  onFireChange,
  onToggleAim,
  onReload,
  onSwitchWeapon,
  onGrenade,
  onHeal,
  onSkill,
  onLookDelta,
}) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const activePointer = useRef<number | null>(null);
  const firePtrRef = useRef<number | null>(null);
  const fireLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);
  const [firing, setFiring] = useState(false);
  const [leftFiring, setLeftFiring] = useState(false);

  const tapHaptic = (ms = 10) => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // Ignore on unsupported devices
    }
  };

  if (!visible) return null;

  const updateStick = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, -dy / maxR);
  };

  const resetStick = () => {
    activePointer.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const clampedScale = Math.max(0.8, Math.min(1.25, touchScale));

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-end justify-between px-safe pb-safe">
      {/* Left Virtual Movement Joystick + Optional Left Fire Trigger (Free Fire / Claw style) */}
      <div
        className="pointer-events-auto flex flex-col items-start gap-2"
        style={{ transform: `scale(${clampedScale})`, transformOrigin: 'bottom left' }}
      >
        {shooterMode && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Left Fire Weapon"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setLeftFiring(true);
                tapHaptic(12);
                onFireChange?.(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setLeftFiring(false);
                if (!firing) onFireChange?.(false);
              }}
              onPointerCancel={() => {
                setLeftFiring(false);
                if (!firing) onFireChange?.(false);
              }}
              className={`flex h-11 w-11 items-center justify-center rounded-full border-2 touch-none ${
                leftFiring
                  ? 'border-amber-200 bg-[#d93838]/95 text-white scale-95'
                  : 'border-[#ef4444]/80 bg-[#6b1515]/80 text-[#ffe4e4]'
              }`}
            >
              <Flame className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Heal"
              onPointerDown={(e) => {
                e.stopPropagation();
                tapHaptic(10);
                onHeal?.();
              }}
              className="flex h-9 items-center gap-1 border border-emerald-400/50 bg-[#082118]/85 px-2 text-[10px] font-semibold text-emerald-200"
            >
              <Heart className="h-3.5 w-3.5" />
              <span className="font-mono-num">{medkits}</span>
            </button>
            <button
              type="button"
              aria-label="Throw grenade"
              onPointerDown={(e) => {
                e.stopPropagation();
                onGrenade?.();
              }}
              className="flex h-9 items-center gap-1 border border-amber-400/50 bg-[#231908]/85 px-2 text-[10px] font-semibold text-amber-200"
            >
              <Bomb className="h-3.5 w-3.5" />
              <span className="font-mono-num">{grenades}</span>
            </button>
          </div>
        )}

        <div
          ref={baseRef}
          className="relative flex h-24 w-24 items-center justify-center rounded-full border border-white/25 bg-black/48 touch-none sm:h-28 sm:w-28"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            activePointer.current = e.pointerId;
            updateStick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (activePointer.current !== e.pointerId) return;
            e.stopPropagation();
            updateStick(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (activePointer.current !== e.pointerId) return;
            e.stopPropagation();
            resetStick();
          }}
          onPointerCancel={resetStick}
        >
          <div className="h-2 w-2 rounded-full bg-white/25" />
          <div
            className="absolute h-9 w-9 rounded-full border border-white/45 bg-white/22 sm:h-11 sm:w-11"
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          />
        </div>
      </div>

      {/* Right Thumb Action Cluster */}
      <div
        className="pointer-events-auto flex flex-col items-end gap-1.5 sm:gap-2"
        style={{ transform: `scale(${clampedScale})`, transformOrigin: 'bottom right' }}
      >
        {shooterMode ? (
          <>
            {/* Top Utility Row: Skill, Switch, Reload */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Character Skill"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSkill?.();
                }}
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors sm:h-10 sm:w-10 ${
                  skillReady
                    ? 'border-cyan-400/70 bg-[#08242c]/88 text-cyan-200'
                    : 'border-white/10 bg-black/45 text-white/30'
                }`}
              >
                <Sparkles className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Switch Weapon"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSwitchWeapon?.();
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/58 text-white sm:h-10 sm:w-10"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Reload"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onReload?.();
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-amber-300/45 bg-black/58 text-amber-200 sm:h-10 sm:w-10"
              >
                <RotateCw className="h-4 w-4" />
              </button>
            </div>

            {/* Middle Row: Interact, ADS, Primary FIRE */}
            <div className="flex items-center gap-2">
              {canInteract && (
                <button
                  type="button"
                  aria-label="Interact"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onInteract();
                  }}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-emerald-300/80 bg-emerald-950/88 text-emerald-200"
                >
                  <Hand className="h-5 w-5" />
                </button>
              )}
              <button
                type="button"
                aria-label="Aim Down Sights"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleAim?.();
                }}
                className={`flex h-11 w-11 items-center justify-center rounded-full border transition-colors sm:h-12 sm:w-12 ${
                  aiming
                    ? 'border-amber-300 bg-amber-900/70 text-amber-100'
                    : 'border-white/25 bg-black/58 text-white'
                }`}
              >
                <Crosshair className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Fire Weapon"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  firePtrRef.current = e.pointerId;
                  fireLastRef.current = { x: e.clientX, y: e.clientY };
                  setFiring(true);
                  tapHaptic(14);
                  onFireChange?.(true);
                }}
                onPointerMove={(e) => {
                  if (firePtrRef.current !== e.pointerId) return;
                  e.stopPropagation();
                  const dx = e.clientX - fireLastRef.current.x;
                  const dy = e.clientY - fireLastRef.current.y;
                  fireLastRef.current = { x: e.clientX, y: e.clientY };
                  onLookDelta?.(dx, dy);
                }}
                onPointerUp={(e) => {
                  if (firePtrRef.current !== e.pointerId) return;
                  e.stopPropagation();
                  firePtrRef.current = null;
                  setFiring(false);
                  if (!leftFiring) onFireChange?.(false);
                }}
                onPointerCancel={() => {
                  firePtrRef.current = null;
                  setFiring(false);
                  if (!leftFiring) onFireChange?.(false);
                }}
                className={`flex h-16 w-16 items-center justify-center rounded-full border-2 font-bold touch-none sm:h-[72px] sm:w-[72px] ${
                  firing
                    ? 'border-amber-200 bg-[#d93838]/95 text-white scale-95'
                    : 'border-[#ef4444]/85 bg-[#6b1515]/82 text-[#ffe4e4]'
                }`}
              >
                <Flame className="h-7 w-7" />
              </button>
            </div>

            {/* Bottom Movement Stance Row */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Crouch"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleCrouch();
                }}
                className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                  crouching
                    ? 'border-[#47c1d6] bg-[#102930]/88 text-[#91eaf6]'
                    : 'border-white/20 bg-black/58 text-white/85'
                }`}
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Jump"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onJump();
                }}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/58 text-white/85 active:bg-white/20"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Sprint"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSprinting(true);
                  onSprintChange(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setSprinting(false);
                  onSprintChange(false);
                }}
                onPointerCancel={() => {
                  setSprinting(false);
                  onSprintChange(false);
                }}
                className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                  sprinting
                    ? 'border-[#c23030] bg-[#5c1616]/88 text-white'
                    : 'border-white/20 bg-black/58 text-white/85'
                }`}
              >
                <Zap className="h-4 w-4" />
              </button>
            </div>
          </>
        ) : (
          /* Legacy Chapter 1 Hospital Extraction Touch Layout */
          <>
            <div className="flex items-center gap-1.5 sm:gap-2.5">
              <button
                type="button"
                aria-label="Ghost Sense"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onGhostSense();
                }}
                className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors sm:h-11 sm:w-11 ${
                  ghostSenseReady
                    ? 'border-[#47c1d6]/60 bg-[#0d2228]/80 text-[#7fe4f2]'
                    : 'border-white/10 bg-black/45 text-white/35'
                }`}
              >
                <Eye className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Inventory"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onOpenInventory();
                }}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/55 text-[#eceef2] sm:h-11 sm:w-11"
              >
                <Backpack className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Flashlight"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleFlashlight();
                }}
                className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors sm:h-11 sm:w-11 ${
                  flashlightOn
                    ? 'border-amber-300/60 bg-amber-900/50 text-amber-200'
                    : 'border-white/20 bg-black/55 text-white/60'
                }`}
              >
                <Flashlight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5">
              <button
                type="button"
                aria-label="Crouch"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleCrouch();
                }}
                className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors sm:h-12 sm:w-12 ${
                  crouching
                    ? 'border-[#47c1d6] bg-[#102930]/85 text-[#91eaf6]'
                    : 'border-white/20 bg-black/55 text-white/85'
                }`}
              >
                <ArrowDown className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
              <button
                type="button"
                aria-label="Jump"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onJump();
                }}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white/85 active:bg-white/20 sm:h-12 sm:w-12"
              >
                <ArrowUp className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
              <button
                type="button"
                aria-label="Sprint"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSprinting(true);
                  onSprintChange(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setSprinting(false);
                  onSprintChange(false);
                }}
                onPointerCancel={() => {
                  setSprinting(false);
                  onSprintChange(false);
                }}
                className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors sm:h-12 sm:w-12 ${
                  sprinting
                    ? 'border-[#c23030] bg-[#5c1616]/85 text-white'
                    : 'border-white/20 bg-black/55 text-white/85'
                }`}
              >
                <Zap className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
              <button
                type="button"
                aria-label="Interact"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onInteract();
                }}
                className={`flex h-12 w-12 items-center justify-center rounded-full border font-semibold transition-colors sm:h-14 sm:w-14 ${
                  canInteract
                    ? 'border-emerald-300/80 bg-emerald-950/85 text-emerald-200'
                    : 'border-white/15 bg-black/45 text-white/40'
                }`}
              >
                <Hand className="h-5 w-5 sm:h-6 sm:w-6" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
