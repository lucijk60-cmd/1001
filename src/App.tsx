import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Backpack,
  Download,
  Globe,
  Info,
  Play,
  RotateCcw,
  Settings,
  Shield,
  TrendingUp,
} from 'lucide-react';
import { CharacterModal } from './components/CharacterModal';
import { CreditsModal } from './components/CreditsModal';
import { GameHud } from './components/GameHud';
import { InventoryModal } from './components/InventoryModal';
import { MapModal } from './components/MapModal';
import { RunSummaryModal } from './components/RunSummaryModal';
import { SettingsModal } from './components/SettingsModal';
import { TouchControls } from './components/TouchControls';
import { CURSED_REGIONS } from './game/constants';
import { HorrorGameEngine } from './game/engine';
import {
  craftSupplyWithCores,
  getRankForXp,
  loadSave,
  persistSave,
  purchaseUpgrade,
  resetSave,
  settleRun,
  startNewActiveRun,
  updateSettings,
} from './game/saveSystem';
import type {
  GameScreen,
  GameSettings,
  ItemId,
  LiveHudSnapshot,
  ModalPanel,
  RunSummary,
  SaveData,
  UpgradeKey,
} from './game/types';
import { usePWAInstall } from './hooks/usePWAInstall';

const DIAMOND_ROOM_POOL = ['or_1', 'ward_304', 'morgue', 'lab'];

function pickDiamondSpawn(): { roomId: string; baseValue: number } {
  const roomId = DIAMOND_ROOM_POOL[Math.floor(Math.random() * DIAMOND_ROOM_POOL.length)];
  const baseValue =
    roomId === 'lab' ? 460 : roomId === 'morgue' ? 410 : roomId === 'ward_304' ? 370 : 300;
  return { roomId, baseValue };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<HorrorGameEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSave());
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [screen, setScreen] = useState<GameScreen>('menu');
  const screenRef = useRef<GameScreen>(screen);
  screenRef.current = screen;

  const [modal, setModal] = useState<ModalPanel>(null);
  const modalRef = useRef<ModalPanel>(modal);
  modalRef.current = modal;

  const [hud, setHud] = useState<LiveHudSnapshot | null>(null);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const runSyncSigRef = useRef('');

  const { isInstallable, isInstalled, install } = usePWAInstall();

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    setIsTouchDevice(mq.matches || navigator.maxTouchPoints > 0);
  }, []);

  const showTouchControls = useMemo(() => {
    if (screen !== 'playing' || modal !== null) return false;
    if (save.settings.touchMode === 'always') return true;
    if (save.settings.touchMode === 'off') return false;
    return isTouchDevice;
  }, [screen, modal, save.settings.touchMode, isTouchDevice]);

  // Helper to update save state and persist atomically
  const commitSave = (next: SaveData) => {
    saveRef.current = next;
    persistSave(next);
    setSave(next);
    engineRef.current?.syncSave(next);
  };

  // Mount Three.js engine once in isolated container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new HorrorGameEngine(container, saveRef.current, {
      onHudUpdate: (snap) => {
        setHud(snap);
        const cur = saveRef.current;
        if (screenRef.current === 'playing' && cur.activeRun && !cur.activeRun.settlementProcessed) {
          const sig = `${snap.hasWardKey ? 1 : 0}|${snap.hasLabKey ? 1 : 0}|${snap.openedDoors.join(',')}|${snap.collectedLootIds.join(',')}|${snap.revealedSecretDoors.join(',')}|${snap.discoveredRooms.join(',')}|${snap.runGhostCores}`;
          if (sig !== runSyncSigRef.current) {
            runSyncSigRef.current = sig;
            const updated: SaveData = {
              ...cur,
              activeRun: {
                ...cur.activeRun,
                hasWardKey: snap.hasWardKey,
                hasLabKey: snap.hasLabKey,
                openedDoors: snap.openedDoors,
                collectedLootIds: snap.collectedLootIds,
                revealedSecretDoors: snap.revealedSecretDoors,
                discoveredRooms: snap.discoveredRooms,
                ghostCoresEarned: Math.max(cur.activeRun.ghostCoresEarned, snap.runGhostCores),
              },
              lastPlayedAt: Date.now(),
            };
            saveRef.current = updated;
            persistSave(updated);
          }
        }
      },
      onDiamondCollected: (roomId) => {
        const cur = saveRef.current;
        if (!cur.activeRun) return;
        const next: SaveData = {
          ...cur,
          activeRun: {
            ...cur.activeRun,
            diamondCollected: true,
            extractionActive: true,
            diamondSpawnRoom: roomId,
          },
          lastPlayedAt: Date.now(),
        };
        commitSave(next);
      },
      onLootCollected: (kind, amount, _label, roomId) => {
        const cur = saveRef.current;
        const nextInv = { ...cur.inventory };
        let nextCores = cur.activeRun?.ghostCoresEarned ?? 0;
        if (kind === 'ghost_core') {
          nextCores += amount;
        } else {
          nextInv[kind] = (nextInv[kind] ?? 0) + amount;
        }
        const next: SaveData = {
          ...cur,
          inventory: nextInv,
          activeRun: cur.activeRun
            ? {
                ...cur.activeRun,
                ghostCoresEarned: nextCores,
                discoveredRooms: Array.from(new Set([...cur.activeRun.discoveredRooms, roomId])),
              }
            : null,
          lastPlayedAt: Date.now(),
        };
        commitSave(next);
      },
      onRoomDiscovered: (roomId, secret) => {
        const cur = saveRef.current;
        if (!cur.activeRun) return;
        const next: SaveData = {
          ...cur,
          discoveredSecretsGlobal: secret
            ? Array.from(new Set([...cur.discoveredSecretsGlobal, roomId]))
            : cur.discoveredSecretsGlobal,
          activeRun: {
            ...cur.activeRun,
            discoveredRooms: Array.from(new Set([...cur.activeRun.discoveredRooms, roomId])),
            secretsFound: secret
              ? Array.from(new Set([...cur.activeRun.secretsFound, roomId]))
              : cur.activeRun.secretsFound,
          },
        };
        commitSave(next);
      },
      onInventoryConsumed: (itemId: 'medkit' | 'battery' | 'ghost_salt') => {
        const cur = saveRef.current;
        const qty = Math.max(0, (cur.inventory[itemId] ?? 0) - 1);
        commitSave({
          ...cur,
          inventory: { ...cur.inventory, [itemId]: qty },
        });
      },
      onCameraModeChange: (mode) => {
        const next = updateSettings(saveRef.current, { cameraMode: mode });
        commitSave(next);
      },
      onPauseRequested: () => {
        if (modalRef.current) {
          setModal(null);
          if (screenRef.current === 'playing') engine.setScreen('playing');
          return;
        }
        if (screenRef.current === 'playing') {
          setScreen('paused');
          engine.setScreen('paused');
        } else if (screenRef.current === 'paused') {
          setScreen('playing');
          engine.setScreen('playing');
        }
      },
      onToggleModal: (panel) => {
        if (modalRef.current === panel) {
          setModal(null);
          if (screenRef.current === 'playing') engine.setScreen('playing');
        } else {
          setModal(panel);
          engine.setScreen('paused');
        }
      },
      onRunEnded: (outcome, stats) => {
        const cur = saveRef.current;
        const region = CURSED_REGIONS.find((r) => r.id === (cur.activeRun?.regionId ?? 'hospital')) ?? CURSED_REGIONS[0];
        const runId = cur.activeRun?.runId ?? `fallback_${Date.now()}`;
        const settled = settleRun(cur, {
          runId,
          outcome,
          regionName: region.name,
          diamondCollected: stats.diamondCollected,
          diamondRunValue: stats.diamondRunValue,
          ghostCoresEarned: stats.ghostCoresEarned,
          xpEarned: stats.xpEarned,
          secretsFound: stats.secretsFound,
          survivalSeconds: stats.survivalSeconds,
          causeOfDeath: stats.causeOfDeath,
        });
        saveRef.current = settled.save;
        setSave(settled.save);
        engine.syncSave(settled.save);
        setSummary(settled.summary);
        setModal(null);
        setScreen('summary');
        engine.setScreen('summary');
      },
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStartNewGame = (regionId = 'hospital') => {
    const pick = pickDiamondSpawn();
    const { save: nextSave, run } = startNewActiveRun(
      saveRef.current,
      regionId,
      pick.roomId,
      pick.baseValue
    );
    saveRef.current = nextSave;
    runSyncSigRef.current = '';
    setSave(nextSave);
    engineRef.current?.syncSave(nextSave);
    setModal(null);
    setSummary(null);
    setScreen('playing');
    engineRef.current?.startRun(run.diamondSpawnRoom, run.diamondValue, true);
  };

  const handleContinue = () => {
    if (screen === 'paused') {
      setModal(null);
      setScreen('playing');
      engineRef.current?.setScreen('playing');
      return;
    }
    const cur = saveRef.current;
    if (
      cur.activeRun &&
      !cur.activeRun.settlementProcessed &&
      !cur.settledRunIds.includes(cur.activeRun.runId)
    ) {
      runSyncSigRef.current = '';
      setModal(null);
      setSummary(null);
      setScreen('playing');
      engineRef.current?.startRun(
        cur.activeRun.diamondSpawnRoom,
        cur.activeRun.diamondValue,
        true,
        cur.activeRun
      );
      return;
    }
    handleStartNewGame('hospital');
  };

  const handleOpenModal = (panel: ModalPanel) => {
    setModal(panel);
    if (screen === 'playing') {
      engineRef.current?.setScreen('paused');
    }
  };

  const handleCloseModal = () => {
    setModal(null);
    if (screen === 'playing') {
      engineRef.current?.setScreen('playing');
    }
  };

  const handleBuyUpgrade = (key: UpgradeKey) => {
    const next = purchaseUpgrade(saveRef.current, key);
    if (next) commitSave(next);
  };

  const handleCraftSupply = (itemId: 'medkit' | 'battery' | 'ghost_salt') => {
    const next = craftSupplyWithCores(saveRef.current, itemId);
    if (next) commitSave(next);
  };

  const handleSettingsChange = (patch: Partial<GameSettings>) => {
    const next = updateSettings(saveRef.current, patch);
    commitSave(next);
  };

  const handleResetSave = () => {
    const fresh = resetSave();
    commitSave(fresh);
    setSummary(null);
    setModal(null);
    setScreen('menu');
    engineRef.current?.setScreen('menu');
  };

  const handleAbandonRunToMenu = () => {
    setModal(null);
    setScreen('menu');
    engineRef.current?.setScreen('menu');
  };

  const rankDef = getRankForXp(save.xp);
  const hasContinueTarget =
    screen === 'paused' || Boolean(save.activeRun) || save.runsCompleted > 0 || save.xp > 0;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#080a0d] text-[#eceef2]">
      {/* Isolated Full-Viewport WebGL Mount Container */}
      <div ref={mountRef} className="fixed inset-0 z-0 h-full w-full" />

      {/* Atmospheric Cinematic Vignette (Menu & Pause) */}
      {(screen === 'menu' || screen === 'paused') && (
        <div className="pointer-events-none fixed inset-0 z-[2] cinema-vignette" />
      )}

      {/* MAIN MENU */}
      {screen === 'menu' && (
        <div className="fixed inset-0 z-10 flex flex-col justify-between p-6 sm:p-10 md:p-14">
          {/* Quiet Account Readout Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[#9aa3b2] font-mono-num">
            <span>Chapter 1 · The Abandoned Hospital</span>
            <div className="flex items-center gap-3">
              <span>Rank {rankDef.rank} ({rankDef.name})</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#7fe4f2]">{save.ghostCores} Cores</span>
              <span aria-hidden="true">·</span>
              <span className="text-white">{save.diamondWallet} Diamonds</span>
            </div>
          </div>

          {/* Left Editorial Menu Column (Leaves Live 3D Corridor Visible on Right) */}
          <div className="my-auto max-w-md bg-gradient-to-r from-[#080a0d]/85 via-[#080a0d]/55 to-transparent p-2 sm:p-4">
            <h1
              className="font-display text-4xl font-semibold tracking-wider text-white sm:text-5xl md:text-6xl leading-[1.06]"
              style={{ textWrap: 'balance' }}
            >
              DON&apos;T LOOK BEHIND
            </h1>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#a8b2c1]">
              One Diamond spawns inside the cursed hospital each run. Extract alive to keep 100%. Fall in the dark and lose half.
            </p>

            {/* Primary & Secondary Menu Actions */}
            <div className="mt-7 grid grid-cols-1 gap-2 sm:max-w-xs">
              <button
                type="button"
                onClick={handleContinue}
                className="flex items-center justify-between bg-[#c23030] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#a62626]"
              >
                <span>{hasContinueTarget ? 'Continue' : 'Play Chapter 1'}</span>
                <Play className="h-4 w-4 fill-current" />
              </button>

              <button
                type="button"
                onClick={() => handleStartNewGame('hospital')}
                className="flex items-center justify-between border border-white/20 bg-[#0d1117]/90 px-5 py-2.5 text-sm font-medium text-[#eceef2] transition-colors hover:border-white/45"
              >
                <span>New Game</span>
                <RotateCcw className="h-3.5 w-3.5 text-[#9aa3b2]" />
              </button>

              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenModal('character')}
                  className="flex items-center gap-2 border border-white/15 bg-[#0b0f14]/88 px-3.5 py-2 text-xs font-medium text-[#d5dce6] hover:border-white/40 whitespace-nowrap"
                >
                  <Shield className="h-3.5 w-3.5 text-[#9aa3b2]" /> Character
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenModal('inventory')}
                  className="flex items-center gap-2 border border-white/15 bg-[#0b0f14]/88 px-3.5 py-2 text-xs font-medium text-[#d5dce6] hover:border-white/40 whitespace-nowrap"
                >
                  <Backpack className="h-3.5 w-3.5 text-[#9aa3b2]" /> Inventory
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenModal('upgrades')}
                  className="flex items-center gap-2 border border-white/15 bg-[#0b0f14]/88 px-3.5 py-2 text-xs font-medium text-[#7fe4f2] hover:border-[#47c1d6]/60 whitespace-nowrap"
                >
                  <TrendingUp className="h-3.5 w-3.5" /> Upgrade
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenModal('map')}
                  className="flex items-center gap-2 border border-white/15 bg-[#0b0f14]/88 px-3.5 py-2 text-xs font-medium text-[#d5dce6] hover:border-white/40 whitespace-nowrap"
                >
                  <Globe className="h-3.5 w-3.5 text-[#9aa3b2]" /> World Map
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenModal('settings')}
                  className="flex items-center gap-2 border border-white/15 bg-[#0b0f14]/88 px-3.5 py-2 text-xs font-medium text-[#d5dce6] hover:border-white/40 whitespace-nowrap"
                >
                  <Settings className="h-3.5 w-3.5 text-[#9aa3b2]" /> Settings
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenModal('credits')}
                  className="flex items-center gap-2 border border-white/15 bg-[#0b0f14]/88 px-3.5 py-2 text-xs font-medium text-[#d5dce6] hover:border-white/40 whitespace-nowrap"
                >
                  <Info className="h-3.5 w-3.5 text-[#9aa3b2]" /> Credits
                </button>
              </div>

              {!isInstalled && isInstallable && (
                <button
                  type="button"
                  onClick={install}
                  className="mt-1 flex items-center justify-center gap-2 border border-white/25 bg-[#121821]/90 py-2 text-xs font-medium text-white hover:border-white/50"
                >
                  <Download className="h-3.5 w-3.5" /> Install App
                </button>
              )}
            </div>
          </div>

          {/* Quiet Bottom Info */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7c8798]">
            <span>
              Runs Extracted: {save.runsCompleted} · Lost: {save.runsFailed}
            </span>
            <span className="flex items-center gap-1.5">
              <Award className="h-3.5 w-3.5" /> Best Survival: {save.bestSurvivalSeconds}s
            </span>
          </div>
        </div>
      )}

      {/* IN-GAME HUD */}
      {screen === 'playing' && hud && modal === null && (
        <GameHud
          hud={hud}
          rank={rankDef.rank}
          rankName={rankDef.name}
          xp={save.xp}
          ghostCoresWallet={save.ghostCores}
          diamondWallet={save.diamondWallet}
          showTouchHints={showTouchControls}
          onOpenMap={() => handleOpenModal('map')}
          onOpenInventory={() => handleOpenModal('inventory')}
          onToggleCamera={() => engineRef.current?.toggleCameraMode()}
          onPause={() => {
            setScreen('paused');
            engineRef.current?.setScreen('paused');
          }}
          onQuickInteract={() => engineRef.current?.triggerInteract()}
          onQuickHeal={() => engineRef.current?.useInventoryItem('medkit')}
          onQuickSalt={() => engineRef.current?.useInventoryItem('ghost_salt')}
          onGhostSense={() => engineRef.current?.triggerGhostSense()}
          onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
        />
      )}

      {/* MOBILE TOUCH CONTROLS */}
      {hud && (
        <TouchControls
          visible={showTouchControls}
          canInteract={hud.canInteract}
          flashlightOn={hud.flashlightOn}
          crouching={hud.crouching}
          ghostSenseReady={hud.ghostSenseCooldown <= 0}
          onMove={(x, y) => engineRef.current?.setJoystick(x, y)}
          onSprintChange={(active) => engineRef.current?.setTouchSprint(active)}
          onToggleCrouch={() => engineRef.current?.toggleCrouch()}
          onJump={() => engineRef.current?.triggerJump()}
          onInteract={() => engineRef.current?.triggerInteract()}
          onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
          onOpenInventory={() => handleOpenModal('inventory')}
          onGhostSense={() => engineRef.current?.triggerGhostSense()}
        />
      )}

      {/* PAUSE OVERLAY */}
      {screen === 'paused' && modal === null && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/72 p-4">
          <div className="w-full max-w-sm border border-white/15 bg-[#0b0e13] p-6 text-center">
            <h2 className="font-display text-2xl font-semibold tracking-wider text-white">
              Paused
            </h2>
            <p className="mt-1 text-xs text-[#8e99aa]">
              {hud?.currentRoomName ?? 'Chapter 1: The Abandoned Hospital'}
            </p>
            <div className="mt-5 grid gap-2">
              <button
                type="button"
                onClick={handleContinue}
                className="bg-[#c23030] py-2.5 text-sm font-semibold text-white hover:bg-[#a62626]"
              >
                Resume Run
              </button>
              <button
                type="button"
                onClick={() => handleOpenModal('map')}
                className="border border-white/15 bg-[#12171f] py-2 text-xs font-medium text-[#eceef2] hover:border-white/35"
              >
                Exploration Map
              </button>
              <button
                type="button"
                onClick={() => handleOpenModal('inventory')}
                className="border border-white/15 bg-[#12171f] py-2 text-xs font-medium text-[#eceef2] hover:border-white/35"
              >
                Inventory
              </button>
              <button
                type="button"
                onClick={() => handleOpenModal('settings')}
                className="border border-white/15 bg-[#12171f] py-2 text-xs font-medium text-[#eceef2] hover:border-white/35"
              >
                Settings
              </button>
              <button
                type="button"
                onClick={handleAbandonRunToMenu}
                className="mt-2 border border-white/10 py-2 text-xs text-[#9aa3b2] hover:text-white"
              >
                Return to Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      {(modal === 'character' || modal === 'upgrades') && (
        <CharacterModal
          save={save}
          initialTab={modal === 'upgrades' ? 'upgrades' : 'rank'}
          onClose={handleCloseModal}
          onBuyUpgrade={handleBuyUpgrade}
        />
      )}

      {modal === 'inventory' && (
        <InventoryModal
          save={save}
          inRun={screen === 'playing' || screen === 'paused'}
          onClose={handleCloseModal}
          onUseItem={(id) => {
            const ok = engineRef.current?.useInventoryItem(id);
            if (ok && screen === 'playing') {
              handleCloseModal();
            }
          }}
          onCraftSupply={handleCraftSupply}
        />
      )}

      {modal === 'map' && (
        <MapModal
          save={save}
          hud={hud}
          inRun={screen === 'playing' || screen === 'paused'}
          onClose={handleCloseModal}
          onDeployRegion={(id) => handleStartNewGame(id)}
        />
      )}

      {modal === 'settings' && (
        <SettingsModal
          save={save}
          onClose={handleCloseModal}
          onChangeSettings={handleSettingsChange}
          onResetSave={handleResetSave}
        />
      )}

      {modal === 'credits' && <CreditsModal onClose={handleCloseModal} />}

      {/* RUN SUMMARY */}
      {screen === 'summary' && summary && (
        <RunSummaryModal
          summary={summary}
          onRetry={() => handleStartNewGame('hospital')}
          onMenu={() => {
            setScreen('menu');
            engineRef.current?.setScreen('menu');
          }}
          onOpenUpgrades={() => {
            setScreen('menu');
            engineRef.current?.setScreen('menu');
            setModal('upgrades');
          }}
        />
      )}
    </div>
  );
}
