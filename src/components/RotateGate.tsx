import React from 'react';
import { Maximize2, Smartphone } from 'lucide-react';

export async function tryLockLandscape(requestFullscreen = true): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    if (requestFullscreen && document.fullscreenEnabled && !document.fullscreenElement) {
      const root = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      if (typeof root.requestFullscreen === 'function') {
        await root.requestFullscreen().catch(() => {});
      } else if (typeof root.webkitRequestFullscreen === 'function') {
        await root.webkitRequestFullscreen();
      }
    }
  } catch {
    // Fullscreen can be restricted in embedded previews or iOS Safari
  }
  try {
    const orientation = window.screen?.orientation as unknown as {
      lock?: (mode: string) => Promise<void>;
    };
    if (typeof orientation?.lock === 'function') {
      await orientation.lock('landscape');
      return true;
    }
  } catch {
    // Orientation lock requires user gesture / fullscreen / PWA install on some browsers
  }
  return false;
}

interface RotateGateProps {
  visible: boolean;
  onRequestLandscape?: () => void;
}

export const RotateGate: React.FC<RotateGateProps> = ({ visible, onRequestLandscape }) => {
  if (!visible) return null;

  const handleTap = () => {
    void tryLockLandscape(true).finally(() => {
      onRequestLandscape?.();
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Rotate device to landscape orientation"
      className="fixed inset-0 flex flex-col items-center justify-center bg-[#06080b] p-4 sm:p-6 text-center select-none"
      style={{ zIndex: 'var(--z-rotate)' }}
    >
      <div className="pointer-events-none fixed inset-0 cinema-vignette" />
      <div className="horror-scroll relative z-10 flex max-h-[92dvh] w-full max-w-sm flex-col items-center border border-white/14 bg-[#0b0f15]/96 px-5 py-6 sm:px-6 sm:py-7">
        <div className="mb-4 h-0.5 w-16 bg-[#b82929]" />

        {/* Animated phone-to-landscape icon */}
        <div className="relative mb-5 flex h-20 w-20 items-center justify-center border border-[#d63c3c]/40 bg-[#140d0e]">
          <Smartphone className="h-10 w-10 text-[#eceef2] rotate-phone-anim" />
        </div>

        <h1 className="font-display text-lg font-bold tracking-[0.12em] text-[#eceef2] uppercase">
          DON&apos;T LOOK <span className="text-[#c83333]">BEHIND</span>
        </h1>

        <h2 className="mt-3 text-base font-bold text-white">
          ফোনটি Landscape (আড়াআড়ি) ঘোরান
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[#9aa3b2]">
          Rotate your device to <strong className="text-[#eceef2]">Landscape</strong> to load and play.
          এই গেমটি শুধুমাত্র Landscape মোডে চলে — ঘোরানোর পরই লোডিং শুরু হবে।
        </p>

        <button
          type="button"
          onClick={handleTap}
          className="mt-5 flex h-11 w-full items-center justify-center gap-2 border border-[#d63c3c]/75 bg-[#9b2121] px-4 text-xs font-bold tracking-[0.12em] text-white uppercase transition-colors hover:bg-[#b82929] active:bg-[#821b1b]"
        >
          <Maximize2 className="h-4 w-4 shrink-0" />
          <span>Landscape ও Fullscreen চালু করুন</span>
        </button>

        <p className="mt-3 text-[10px] leading-snug text-[#687385]">
          Auto-rotate চালু রাখুন। মোবাইল ব্রাউজারে রুট ছাড়াই খেলা যাবে।
        </p>
      </div>
    </div>
  );
};
