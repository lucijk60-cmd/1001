import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { CameraMode, GameSettings, GraphicsQuality, SaveData, TouchMode } from '../game/types';

interface SettingsModalProps {
  save: SaveData;
  onClose: () => void;
  onChangeSettings: (patch: Partial<GameSettings>) => void;
  onResetSave: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  save,
  onClose,
  onChangeSettings,
  onResetSave,
}) => {
  const { settings } = save;
  const [confirmReset, setConfirmReset] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-3 sm:p-6"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col border border-white/15 bg-[#0b0e13]">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <h2 className="font-display text-lg font-semibold tracking-wide text-[#eceef2]">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-10 w-10 items-center justify-center border border-white/15 text-[#cbd5e1] hover:border-white/40 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="horror-scroll flex-1 space-y-5 p-5 text-sm">
          {/* Graphics Quality */}
          <div>
            <div className="text-xs font-medium text-[#cbd5e1]">Graphics Quality</div>
            <p className="mt-0.5 text-[11px] text-[#7c8798]">
              Scales pixel density, shadow maps, post-processing bloom, and view distance.
            </p>
            <div className="mt-2.5 grid grid-cols-4 gap-2">
              {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChangeSettings({ graphicsQuality: q })}
                  className={`py-2 text-xs font-medium capitalize border transition-colors ${
                    settings.graphicsQuality === q
                      ? 'border-white/45 bg-[#19202a] text-white'
                      : 'border-white/10 bg-[#0d1016] text-[#8e99aa] hover:text-white'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Target Frame Rate / FPS Cap */}
          <div>
            <div className="text-xs font-medium text-[#cbd5e1]">Target Frame Rate</div>
            <p className="mt-0.5 text-[11px] text-[#7c8798]">
              Cap FPS at 30 or 45 on mobile to save battery and prevent overheating.
            </p>
            <div className="mt-2.5 grid grid-cols-4 gap-2">
              {([
                [30, '30 FPS'],
                [45, '45 FPS'],
                [60, '60 FPS'],
                [0, 'Max'],
              ] as const).map(([cap, label]) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => onChangeSettings({ fpsCap: cap })}
                  className={`py-2 text-xs font-medium font-mono-num border transition-colors ${
                    settings.fpsCap === cap
                      ? 'border-emerald-400/55 bg-[#0e201b] text-emerald-200'
                      : 'border-white/10 bg-[#0d1016] text-[#8e99aa] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Camera Mode */}
          <div>
            <div className="text-xs font-medium text-[#cbd5e1]">Camera Perspective</div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {([
                ['third-person', 'Third-Person'],
                ['first-person', 'First-Person'],
              ] as Array<[CameraMode, string]>).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeSettings({ cameraMode: mode })}
                  className={`py-2 text-xs font-medium border transition-colors ${
                    settings.cameraMode === mode
                      ? 'border-white/45 bg-[#19202a] text-white'
                      : 'border-white/10 bg-[#0d1016] text-[#8e99aa] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Camera Sensitivity */}
          <div>
            <div className="flex justify-between text-xs">
              <span className="font-medium text-[#cbd5e1]">Camera Sensitivity</span>
              <span className="font-mono-num text-[#9aa3b2]">{settings.cameraSensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min="0.3"
              max="2.0"
              step="0.1"
              value={settings.cameraSensitivity}
              onChange={(e) => onChangeSettings({ cameraSensitivity: parseFloat(e.target.value) })}
              className="mt-2 w-full accent-[#c23030]"
            />
          </div>

          {/* ADS Sensitivity */}
          <div>
            <div className="flex justify-between text-xs">
              <span className="font-medium text-[#cbd5e1]">Aim / ADS Sensitivity</span>
              <span className="font-mono-num text-[#9aa3b2]">{settings.adsSensitivity.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.3"
              max="1.5"
              step="0.05"
              value={settings.adsSensitivity}
              onChange={(e) => onChangeSettings({ adsSensitivity: parseFloat(e.target.value) })}
              className="mt-2 w-full accent-[#c23030]"
            />
          </div>

          {/* Atmosphere / Time of Day */}
          <div>
            <div className="text-xs font-medium text-[#cbd5e1]">Atmosphere & Weather</div>
            <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {([
                ['night', 'Midnight'],
                ['dusk', 'Dusk'],
                ['foggy_dawn', 'Dawn Fog'],
                ['day', 'Daylight'],
                ['storm', 'Storm'],
              ] as const).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeSettings({ dayNightMode: mode })}
                  className={`py-2 text-xs font-medium border transition-colors ${
                    settings.dayNightMode === mode
                      ? 'border-white/45 bg-[#19202a] text-white'
                      : 'border-white/10 bg-[#0d1016] text-[#8e99aa] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Touch Controls */}
          <div className="space-y-3">
            <div>
              <div className="text-xs font-medium text-[#cbd5e1]">Mobile Touch Controls</div>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {(['auto', 'always', 'off'] as TouchMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChangeSettings({ touchMode: m })}
                    className={`py-2 text-xs font-medium capitalize border transition-colors ${
                      settings.touchMode === m
                        ? 'border-white/45 bg-[#19202a] text-white'
                        : 'border-white/10 bg-[#0d1016] text-[#8e99aa] hover:text-white'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs">
                <span className="font-medium text-[#cbd5e1]">Touch Button Scale</span>
                <span className="font-mono-num text-[#9aa3b2]">{Math.round(settings.touchScale * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.8"
                max="1.25"
                step="0.05"
                value={settings.touchScale}
                onChange={(e) => onChangeSettings({ touchScale: parseFloat(e.target.value) })}
                className="mt-2 w-full accent-[#c23030]"
              />
            </div>
          </div>

          {/* Audio */}
          <div className="space-y-3 border-t border-white/10 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#cbd5e1]">Audio Mute</span>
              <button
                type="button"
                onClick={() => onChangeSettings({ muted: !settings.muted })}
                className={`border px-3 py-1 text-xs font-medium ${
                  settings.muted
                    ? 'border-[#c23030] bg-[#361111] text-white'
                    : 'border-white/15 bg-[#0d1016] text-[#cbd5e1]'
                }`}
              >
                {settings.muted ? 'Muted' : 'Active'}
              </button>
            </div>
            <div>
              <div className="flex justify-between text-xs">
                <span className="text-[#9aa3b2]">Master Volume</span>
                <span className="font-mono-num text-[#9aa3b2]">{Math.round(settings.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={settings.masterVolume}
                onChange={(e) => onChangeSettings({ masterVolume: parseFloat(e.target.value) })}
                className="mt-1.5 w-full accent-[#c23030]"
              />
            </div>
          </div>

          {/* PWA Install Section */}
          {!isInstalled && (isInstallable || isIOS) && (
            <div className="border-t border-white/10 pt-4">
              {isInstallable ? (
                <button
                  type="button"
                  onClick={install}
                  className="flex w-full items-center justify-center gap-2 border border-white/25 bg-[#161c24] py-2.5 text-xs font-semibold text-white hover:border-white/45"
                >
                  <Download className="h-4 w-4" /> Install Web App to Home Screen
                </button>
              ) : (
                <p className="text-xs text-[#9aa3b2]">
                  iOS install: tap Share in Safari and choose Add to Home Screen.
                </p>
              )}
            </div>
          )}

          {/* Save Reset with Inline Confirm */}
          <div className="border-t border-white/10 pt-4">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="border border-[#c23030]/45 px-4 py-2 text-xs font-medium text-[#e08282] hover:border-[#c23030] hover:text-white"
              >
                Reset Local Save Data
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 border border-[#c23030]/60 bg-[#1e0d0d] p-3">
                <span className="text-xs text-[#ffd7d7]">
                  Erase all XP, Ghost Cores, Diamonds, and upgrades?
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="border border-white/20 px-3 py-1.5 text-xs text-[#cbd5e1]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      onResetSave();
                    }}
                    className="bg-[#c23030] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Confirm Erase
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
