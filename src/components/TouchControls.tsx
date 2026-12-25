import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Backpack,
  Eye,
  Flashlight,
  Hand,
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
}) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const activePointer = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);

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

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-end justify-between px-3 pb-4 sm:px-6 sm:pb-6">
      {/* Left Virtual Movement Joystick */}
      <div
        ref={baseRef}
        className="pointer-events-auto relative flex h-24 w-24 items-center justify-center rounded-full border border-white/20 bg-black/45 touch-none sm:h-32 sm:w-32"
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
        <div className="h-2 w-2 rounded-full bg-white/20" />
        <div
          className="absolute h-9 w-9 rounded-full border border-white/40 bg-white/20 sm:h-11 sm:w-11"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>

      {/* Right Thumb Action Cluster */}
      <div className="pointer-events-auto flex flex-col items-end gap-1.5 sm:gap-2.5">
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
      </div>
    </div>
  );
};
