import { useEffect, useMemo, useRef, useState } from 'react';
import { BrMapModal } from './components/BrMapModal';
import { CharacterModal } from './components/CharacterModal';
import { CreditsModal } from './components/CreditsModal';
import { CustomHudEditor } from './components/CustomHudEditor';
import { FeniOsmModal } from './components/FeniOsmModal';
import { HauntedVillage3D } from './components/HauntedVillage3D';
import {
  FreeFireLobbyOverlay,
  type ProjectedLobbySlot,
} from './components/FreeFireLobbyOverlay';
import { FreeFireMetaModal } from './components/FreeFireMetaModal';
import { GameHud } from './components/GameHud';
import { InventoryModal } from './components/InventoryModal';
import { LoadoutModal } from './components/LoadoutModal';
import { MapModal } from './components/MapModal';
import { MatchSummaryModal } from './components/MatchSummaryModal';
import { ModeSelectModal } from './components/ModeSelectModal';
import { AccountModal, loadStoredAuth, type AuthUserSession } from './components/AccountModal';
import { useFirebase } from './firebase/FirebaseProvider';
import { recordExtractionRunToFirestore } from './firebase/cloudSync';
import { MultiplayerModal } from './components/MultiplayerModal';
import { ProfileModal } from './components/ProfileModal';
import { RunSummaryModal } from './components/RunSummaryModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal, type ShopCatalogItem } from './components/ShopModal';
import { RotateGate, tryLockLandscape } from './components/RotateGate';
import { ShooterHud } from './components/ShooterHud';
import { SocialModal } from './components/SocialModal';
import { SplashScreen } from './components/SplashScreen';
import { TouchControls } from './components/TouchControls';
import { BattleRoyaleEngine } from './game/brEngine';
import { CHARACTER_MAP } from './game/characters';
import { CURSED_REGIONS, GAME_MODES, getTeamCapacityForMode } from './game/constants';
import { HorrorGameEngine } from './game/engine';
import {
  DAILY_MISSIONS,
  HORROR_PASS_TIERS,
  getFreeFireRankForRp,
  getTodayDayKey,
} from './game/freeFireMeta';
import {
  MultiplayerClient,
  settleExtractionOnServer,
  submitLeaderboardEntry,
  type MultiplayerStatus,
} from './game/multiplayer';
import {
  claimDailyCheckIn,
  claimDailyMission,
  claimHorrorPassTier,
  craftSupplyWithCores,
  getRankForXp,
  loadSave,
  persistSave,
  purchaseUpgrade,
  resetSave,
  saveHudLayout,
  selectCharacter,
  selectMode,
  setActivePlayerTitle,
  settleBrMatch,
  settleRun,
  spinRoyaleCrate,
  startNewActiveRun,
  unlockCharacter,
  updateOutfit,
  updatePlayerName,
  updateSettings,
} from './game/saveSystem';
import type {
  BrHudSnapshot,
  BrMatchSummary,
  CharacterId,
  CharacterOutfit,
  GameModeId,
  GameScreen,
  GameSettings,
  LiveHudSnapshot,
  ModalPanel,
  RunSummary,
  SaveData,
  SquadChatMessage,
  SquadRoomSnapshot,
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
  const brEngineRef = useRef<BattleRoyaleEngine | null>(null);
  const hospitalEngineRef = useRef<HorrorGameEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSave());
  const { user: fbUser } = useFirebase();
  const fbUserRef = useRef(fbUser);
  fbUserRef.current = fbUser;
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [engineKind, setEngineKind] = useState<'br' | 'hospital'>('br');
  const [screen, setScreen] = useState<GameScreen>('menu');
  const screenRef = useRef<GameScreen>(screen);
  screenRef.current = screen;

  const [modal, setModal] = useState<ModalPanel>(null);
  const modalRef = useRef<ModalPanel>(modal);
  modalRef.current = modal;

  const [brHud, setBrHud] = useState<BrHudSnapshot | null>(null);
  const [hospHud, setHospHud] = useState<LiveHudSnapshot | null>(null);
  const [brSummary, setBrSummary] = useState<BrMatchSummary | null>(null);
  const [hospSummary, setHospSummary] = useState<RunSummary | null>(null);
  const [eliminatedBanner, setEliminatedBanner] = useState<BrMatchSummary | null>(null);
  const eliminatedTimerRef = useRef<number | null>(null);
  const [mpStatus, setMpStatus] = useState<MultiplayerStatus>('disconnected');
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [localPlayerId, setLocalPlayerId] = useState<string | null>(null);
  const localPlayerIdRef = useRef<string | null>(null);
  localPlayerIdRef.current = localPlayerId;
  const [squadRoom, setSquadRoom] = useState<SquadRoomSnapshot | null>(null);
  const squadRoomRef = useRef<SquadRoomSnapshot | null>(null);
  squadRoomRef.current = squadRoom;
  const [chatMessages, setChatMessages] = useState<SquadChatMessage[]>([]);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [projectedSlots, setProjectedSlots] = useState<ProjectedLobbySlot[]>([]);
  const [localReadySolo, setLocalReadySolo] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [authSession, setAuthSession] = useState<AuthUserSession | null>(() => loadStoredAuth());
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voicePeerCount, setVoicePeerCount] = useState(0);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voicePeersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const voiceAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const pendingRoomCodeRef = useRef<string | null>(
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('room')?.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || null
      : null
  );
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [loadState, setLoadState] = useState<{ active: boolean; pct: number; label: string }>({
    active: true,
    pct: 0,
    label: 'Preparing Bangladesh world...',
  });
  const runSyncSigRef = useRef('');
  const netSeqRef = useRef(0);

  const [isMobileRoute, setIsMobileRoute] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.location.pathname.toLowerCase().startsWith('/mobile') ||
      new URLSearchParams(window.location.search).get('mobile') === '1'
    );
  });
  const computePortraitBlocked = () => {
    if (typeof window === 'undefined') return false;
    const isPortraitDims = window.innerHeight > window.innerWidth;
    const orientType = window.screen?.orientation?.type ?? '';
    const isPortraitOrient = orientType.startsWith('portrait');
    const isLandscapeOrient = orientType.startsWith('landscape');
    const isPortrait = isLandscapeOrient ? false : isPortraitOrient || isPortraitDims;
    if (!isPortrait) return false;
    const touch =
      window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    const mobileQuery =
      window.location.pathname.toLowerCase().startsWith('/mobile') ||
      new URLSearchParams(window.location.search).get('mobile') === '1';
    return touch || mobileQuery || window.innerWidth < 960;
  };
  const [isPortraitBlocked, setIsPortraitBlocked] = useState<boolean>(() =>
    computePortraitBlocked()
  );
  const [hasEnteredLandscape, setHasEnteredLandscape] = useState<boolean>(
    () => !computePortraitBlocked()
  );
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useEffect(() => {
    let t1: number | undefined;
    let t2: number | undefined;
    const updateDevice = () => {
      const mq = window.matchMedia('(pointer: coarse)');
      const touch = mq.matches || navigator.maxTouchPoints > 0;
      setIsTouchDevice(touch);
      const blocked = computePortraitBlocked();
      setIsPortraitBlocked(blocked);
      if (!blocked) {
        setHasEnteredLandscape(true);
      } else if (screenRef.current === 'playing') {
        setScreen('paused');
        brEngineRef.current?.setScreen('paused');
        hospitalEngineRef.current?.setScreen('paused');
      }
    };
    const onOrientationChange = () => {
      updateDevice();
      // Android Chrome often lags updating innerWidth/innerHeight after orientationchange
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      t1 = window.setTimeout(updateDevice, 160);
      t2 = window.setTimeout(updateDevice, 380);
    };
    updateDevice();
    window.addEventListener('resize', updateDevice);
    window.addEventListener('orientationchange', onOrientationChange);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', updateDevice);
      window.removeEventListener('orientationchange', onOrientationChange);
    };
  }, []);

  // Automatically attempt landscape orientation lock & immersive view on first mobile gesture (no root required)
  useEffect(() => {
    if (!isTouchDevice) return;
    void tryLockLandscape(false);
    let tried = false;
    const lockLandscapeOnGesture = () => {
      if (tried) return;
      tried = true;
      void tryLockLandscape(true);
    };
    window.addEventListener('pointerdown', lockLandscapeOnGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', lockLandscapeOnGesture);
    };
  }, [isTouchDevice]);

  // Keep remote WebRTC voice audio volume synchronized with settings
  useEffect(() => {
    const vol = save.settings.muted ? 0 : save.settings.masterVolume * save.settings.voiceVolume;
    voiceAudiosRef.current.forEach((audio) => {
      audio.volume = Math.max(0, Math.min(1, vol));
    });
  }, [save.settings.muted, save.settings.masterVolume, save.settings.voiceVolume]);

  // Close open modals with Escape key even when in the lobby or summary screens
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showIOSGuide) {
        setShowIOSGuide(false);
        return;
      }
      if (modalRef.current !== null && screenRef.current !== 'playing') {
        setModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSGuide]);

  const toggleMobileFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
        const orientation = window.screen.orientation as unknown as { lock?: (o: string) => Promise<void> };
        await orientation?.lock?.('landscape').catch(() => {});
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Fullscreen may be restricted in embedded previews
    }
  };

  const toggleMobileRouteMode = () => {
    const nextMobile = !isMobileRoute;
    setIsMobileRoute(nextMobile);
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      window.history.replaceState({}, '', nextMobile ? '/mobile' : '/');
    }
    commitSave(
      updateSettings(saveRef.current, {
        touchMode: nextMobile ? 'always' : 'auto',
      })
    );
  };

  // WebRTC voice helpers (real audio relay signaled over /ws)
  const closeVoicePeer = (peerId: string) => {
    const pc = voicePeersRef.current.get(peerId);
    if (pc) {
      pc.close();
      voicePeersRef.current.delete(peerId);
    }
    const audio = voiceAudiosRef.current.get(peerId);
    if (audio) {
      audio.srcObject = null;
      audio.remove();
      voiceAudiosRef.current.delete(peerId);
    }
    setVoicePeerCount(voicePeersRef.current.size);
  };

  const stopVoiceChat = () => {
    for (const pid of Array.from(voicePeersRef.current.keys())) {
      closeVoicePeer(pid);
    }
    if (voiceStreamRef.current) {
      voiceStreamRef.current.getTracks().forEach((t) => t.stop());
      voiceStreamRef.current = null;
    }
    setVoiceActive(false);
    setVoiceMuted(false);
    setVoicePeerCount(0);
  };

  const ensureVoicePeer = (peerId: string, initiateOffer: boolean): RTCPeerConnection | null => {
    const existing = voicePeersRef.current.get(peerId);
    if (existing) return existing;
    const stream = voiceStreamRef.current;
    if (!stream || typeof RTCPeerConnection === 'undefined') return null;

    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        mpClientRef.current?.send({
          type: 'rtc:signal',
          targetPlayerId: peerId,
          signal: { type: 'candidate', candidate: ev.candidate.toJSON() },
        });
      }
    };
    pc.ontrack = (ev) => {
      let audio = voiceAudiosRef.current.get(peerId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.style.display = 'none';
        document.body.appendChild(audio);
        voiceAudiosRef.current.set(peerId, audio);
      }
      audio.srcObject = ev.streams[0];
      const v = saveRef.current.settings.muted
        ? 0
        : saveRef.current.settings.masterVolume * saveRef.current.settings.voiceVolume;
      audio.volume = Math.max(0, Math.min(1, v));
      void audio.play().catch(() => {});
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed' || pc.connectionState === 'disconnected') {
        closeVoicePeer(peerId);
      }
    };

    voicePeersRef.current.set(peerId, pc);
    setVoicePeerCount(voicePeersRef.current.size);

    if (initiateOffer) {
      void pc
        .createOffer()
        .then((offer) => pc.setLocalDescription(offer).then(() => offer))
        .then((offer) => {
          mpClientRef.current?.send({
            type: 'rtc:signal',
            targetPlayerId: peerId,
            signal: { type: 'offer', sdp: offer.sdp },
          });
        })
        .catch(() => {});
    }
    return pc;
  };

  // Sync live squad room members & team capacity onto the 3D Padma Riverside podium whenever roster, mode, or engine changes
  useEffect(() => {
    const cap: 1 | 2 | 4 = squadRoom
      ? (squadRoom.maxPlayers <= 1 ? 1 : squadRoom.maxPlayers <= 2 ? 2 : 4)
      : getTeamCapacityForMode(save.selectedMode);
    brEngineRef.current?.setLobbyTeamCapacity(cap);
    brEngineRef.current?.syncSquadLobbyMembers(squadRoom?.members ?? [], localPlayerId);
  }, [squadRoom, localPlayerId, engineKind, save.selectedMode]);

  // Connect to the built-in Node.js WebSocket multiplayer server (/ws)
  useEffect(() => {
    const client = new MultiplayerClient();
    mpClientRef.current = client;
    const unsubStatus = client.onStatus((st) => setMpStatus(st));
    const unsubMsg = client.onMessage((msg) => {
      if (msg.type === 'server:welcome') {
        setOnlineCount(msg.onlinePlayers);
        setLocalPlayerId(msg.playerId);
        // Auto-join invite link ?room=CODE once connected
        if (pendingRoomCodeRef.current) {
          const code = pendingRoomCodeRef.current;
          pendingRoomCodeRef.current = null;
          const chId = saveRef.current.selectedCharacter;
          client.send({
            type: 'room:join',
            roomCode: code,
            playerName: saveRef.current.playerName || CHARACTER_MAP[chId]?.name || 'Survivor',
            characterId: chId,
          });
        }
        return;
      }
      if (msg.type === 'error') {
        setRoomError(msg.message);
        return;
      }
      if (msg.type === 'room:update') {
        setSquadRoom(msg.room);
        setOnlineCount(msg.room.members.length);
        setRoomError(null);
        if (voiceStreamRef.current) {
          const myId = client.getLocalPlayerId();
          const activeIds = new Set(msg.room.members.map((m) => m.playerId));
          for (const pid of Array.from(voicePeersRef.current.keys())) {
            if (!activeIds.has(pid)) closeVoicePeer(pid);
          }
          for (const m of msg.room.members) {
            if (myId && m.playerId !== myId && myId < m.playerId) {
              ensureVoicePeer(m.playerId, true);
            }
          }
        }
        return;
      }
      if (msg.type === 'room:chat') {
        setChatMessages((prev) => [...prev.slice(-39), msg.message]);
        return;
      }
      if (msg.type === 'match:start') {
        setSquadRoom(msg.room);
        setRoomError(null);
        const targetMode = (
          msg.mode === 'br_solo' ||
          msg.mode === 'br_duo' ||
          msg.mode === 'br_squad' ||
          msg.mode === 'ghost_hunt' ||
          msg.mode === 'boss_survival' ||
          msg.mode === 'ranked_survival' ||
          msg.mode === 'training'
            ? msg.mode
            : 'br_squad'
        ) as GameModeId;
        setModal(null);
        setBrSummary(null);
        setHospSummary(null);
        setScreen('playing');
        if (brEngineRef.current) {
          brEngineRef.current.startMatch(targetMode);
        } else {
          setEngineKind('br');
          window.setTimeout(() => brEngineRef.current?.startMatch(targetMode), 60);
        }
        return;
      }
      if (msg.type === 'rtc:signal') {
        const sig = msg.signal as { type?: string; sdp?: string; candidate?: RTCIceCandidateInit };
        if (!voiceStreamRef.current) return;
        const pc = ensureVoicePeer(msg.fromPlayerId, false);
        if (!pc) return;
        if (sig.type === 'offer' && sig.sdp) {
          void pc
            .setRemoteDescription({ type: 'offer', sdp: sig.sdp })
            .then(() => pc.createAnswer())
            .then((ans) => pc.setLocalDescription(ans).then(() => ans))
            .then((ans) => {
              client.send({
                type: 'rtc:signal',
                targetPlayerId: msg.fromPlayerId,
                signal: { type: 'answer', sdp: ans.sdp },
              });
            })
            .catch(() => {});
        } else if (sig.type === 'answer' && sig.sdp) {
          void pc.setRemoteDescription({ type: 'answer', sdp: sig.sdp }).catch(() => {});
        } else if (sig.type === 'candidate' && sig.candidate) {
          void pc.addIceCandidate(sig.candidate).catch(() => {});
        }
        return;
      }

      const eng = brEngineRef.current;
      if (!eng) return;
      const myId = client.getLocalPlayerId();
      if (msg.type === 'room:init') {
        eng.clearRemotePlayers();
        setOnlineCount(msg.players.length);
        for (const p of msg.players) {
          if (p.playerId !== myId) eng.syncRemotePlayer(p);
        }
      } else if (msg.type === 'state:delta') {
        if (msg.removedIds) {
          for (const rid of msg.removedIds) eng.removeRemotePlayer(rid);
        }
        for (const p of msg.players) {
          if (p.playerId && p.playerId !== myId) {
            eng.syncRemotePlayer({
              playerId: p.playerId,
              characterId: p.characterId,
              x: p.x,
              y: p.y,
              z: p.z,
              yaw: p.yaw,
              hp: p.hp,
              alive: p.alive,
            });
          }
        }
      } else if (msg.type === 'combat:fire' && msg.shooterId !== myId) {
        eng.spawnRemoteTracer(msg.origin, msg.dir);
      } else if (msg.type === 'combat:hit' && msg.targetId !== myId) {
        eng.syncRemotePlayer({
          playerId: msg.targetId,
          hp: msg.hpAfter,
          alive: msg.hpAfter > 0 || Boolean(msg.downed),
        });
      } else if (msg.type === 'combat:elim' && msg.victimId !== myId) {
        eng.syncRemotePlayer({
          playerId: msg.victimId,
          hp: 0,
          alive: false,
        });
      } else if (msg.type === 'squad:revive' && msg.targetId !== myId) {
        eng.syncRemotePlayer({
          playerId: msg.targetId,
          hp: msg.hpAfter,
          alive: true,
        });
      }
    });
    client.connect();

    // Sync local player movement state to Node.js room at 10 Hz during gameplay
    const syncId = window.setInterval(() => {
      if (screenRef.current !== 'playing') return;
      const eng = brEngineRef.current;
      if (!eng || client.getStatus() !== 'connected') return;
      const st = eng.getPlayerNetState();
      netSeqRef.current += 1;
      client.send({
        type: 'input:move',
        seq: netSeqRef.current,
        ...st,
      });
    }, 100);

    return () => {
      window.clearInterval(syncId);
      stopVoiceChat();
      unsubStatus();
      unsubMsg();
      client.disconnect();
      mpClientRef.current = null;
    };
  }, []);

  const showTouchControls = useMemo(() => {
    if (screen !== 'playing' || modal !== null) return false;
    if (isMobileRoute) return true;
    if (save.settings.touchMode === 'always') return true;
    if (save.settings.touchMode === 'off') return false;
    return isTouchDevice;
  }, [screen, modal, isMobileRoute, save.settings.touchMode, isTouchDevice]);

  const commitSave = (next: SaveData) => {
    saveRef.current = next;
    persistSave(next);
    setSave(next);
    brEngineRef.current?.syncSave(next);
    hospitalEngineRef.current?.syncSave(next);
  };

  // Mount either BattleRoyaleEngine (primary) or legacy HorrorGameEngine (Chapter 1 Extraction)
  useEffect(() => {
    const container = mountRef.current;
    if (!container || !hasEnteredLandscape) return;

    if (engineKind === 'br') {
      const engine = new BattleRoyaleEngine(container, saveRef.current, {
        onHudUpdate: (snap) => setBrHud(snap),
        onMatchEnded: (stats) => {
          const settled = settleBrMatch(saveRef.current, stats);
          saveRef.current = settled.save;
          setSave(settled.save);
          engine.syncSave(settled.save);
          setHospSummary(null);
          setModal(null);
          mpClientRef.current?.send({ type: 'queue:leave' });
          engine.clearRemotePlayers();
          const chName = CHARACTER_MAP[saveRef.current.selectedCharacter]?.name ?? 'Survivor';
          void submitLeaderboardEntry({
            matchId: stats.matchId,
            playerName: chName,
            mode: stats.mode,
            placement: stats.placement,
            kills: stats.playerKills,
            monsterKills: stats.monsterKills,
            damageDealt: stats.damageDealt,
            survivalSeconds: stats.survivalSeconds,
            diamondExtracted: settled.summary.diamondRetained,
            victory: stats.victory,
            isOfflineBots: stats.isOfflineBots,
          });
          if (eliminatedTimerRef.current !== null) {
            window.clearTimeout(eliminatedTimerRef.current);
            eliminatedTimerRef.current = null;
          }
          if (!stats.victory) {
            setBrSummary(null);
            setEliminatedBanner(settled.summary);
            eliminatedTimerRef.current = window.setTimeout(() => {
              eliminatedTimerRef.current = null;
              setEliminatedBanner(null);
              setSquadRoom(null);
              setChatMessages([]);
              stopVoiceChat();
              brEngineRef.current?.syncSquadLobbyMembers([], localPlayerIdRef.current);
              setScreen('menu');
              brEngineRef.current?.setScreen('menu');
            }, 2500);
          } else {
            setEliminatedBanner(null);
            setBrSummary(settled.summary);
            setScreen('summary');
            engine.setScreen('summary');
          }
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
        onCameraModeChange: (mode) => {
          const next = updateSettings(saveRef.current, { cameraMode: mode });
          commitSave(next);
        },
        onLoadProgress: (pct, label) => {
          setLoadState({ active: pct < 100, pct, label });
        },
        onLobbySlotsProjected: (slots) => {
          setProjectedSlots(slots);
        },
      });
      brEngineRef.current = engine;
      return () => {
        if (eliminatedTimerRef.current !== null) {
          window.clearTimeout(eliminatedTimerRef.current);
          eliminatedTimerRef.current = null;
        }
        engine.dispose();
        brEngineRef.current = null;
      };
    }

    // Legacy Chapter 1 Hospital Extraction Engine
    const engine = new HorrorGameEngine(container, saveRef.current, {
      onHudUpdate: (snap) => {
        setHospHud(snap);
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
        commitSave({
          ...cur,
          activeRun: {
            ...cur.activeRun,
            diamondCollected: true,
            extractionActive: true,
            diamondSpawnRoom: roomId,
          },
          lastPlayedAt: Date.now(),
        });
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
        commitSave({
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
        });
      },
      onRoomDiscovered: (roomId, secret) => {
        const cur = saveRef.current;
        if (!cur.activeRun) return;
        commitSave({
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
        });
      },
      onInventoryConsumed: (itemId) => {
        const cur = saveRef.current;
        commitSave({
          ...cur,
          inventory: {
            ...cur.inventory,
            [itemId]: Math.max(0, (cur.inventory[itemId] ?? 0) - 1),
          },
        });
      },
      onCameraModeChange: (mode) => {
        commitSave(updateSettings(saveRef.current, { cameraMode: mode }));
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
        const region =
          CURSED_REGIONS.find((r) => r.id === (cur.activeRun?.regionId ?? 'hospital')) ??
          CURSED_REGIONS[0];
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
        setHospSummary(settled.summary);
        setBrSummary(null);
        setModal(null);
        setScreen('summary');
        engine.setScreen('summary');
        void settleExtractionOnServer(
          {
            runId,
            outcome,
            diamondCollected: stats.diamondCollected,
            diamondValue: stats.diamondRunValue,
            ghostCoresEarned: stats.ghostCoresEarned,
          },
          authSession?.token
        ).then((receipt) => {
          if (receipt?.ok && receipt.wallet) {
            const curSave = saveRef.current;
            commitSave({
              ...curSave,
              diamondWallet: receipt.wallet.diamonds,
              ghostCores: receipt.wallet.ghostCores,
            });
          }
          if (fbUserRef.current && receipt?.ok) {
            void recordExtractionRunToFirestore(fbUserRef.current, {
              runId,
              outcome,
              diamondCollected: stats.diamondCollected,
              diamondValue: stats.diamondRunValue,
              diamondRetained: receipt.diamondRetained,
              diamondLost: receipt.diamondLost,
              ghostCoresEarned: stats.ghostCoresEarned,
            }).catch(() => {});
          }
        });
      },
    });
    hospitalEngineRef.current = engine;

    // Immediately start the pending hospital run after swapping engines
    const pick = pickDiamondSpawn();
    const cur = saveRef.current;
    if (
      cur.activeRun &&
      !cur.activeRun.settlementProcessed &&
      !cur.settledRunIds.includes(cur.activeRun.runId)
    ) {
      runSyncSigRef.current = '';
      engine.startRun(
        cur.activeRun.diamondSpawnRoom,
        cur.activeRun.diamondValue,
        true,
        cur.activeRun
      );
    } else {
      const { save: nextSave, run } = startNewActiveRun(
        cur,
        'hospital',
        pick.roomId,
        pick.baseValue
      );
      saveRef.current = nextSave;
      runSyncSigRef.current = '';
      setSave(nextSave);
      engine.syncSave(nextSave);
      engine.startRun(run.diamondSpawnRoom, run.diamondValue, true);
    }

    return () => {
      engine.dispose();
      hospitalEngineRef.current = null;
    };
  }, [engineKind, hasEnteredLandscape]);

  const setActiveEngineScreen = (next: GameScreen) => {
    setScreen(next);
    if (engineKind === 'br') {
      brEngineRef.current?.setScreen(next);
    } else {
      hospitalEngineRef.current?.setScreen(next);
    }
  };

  const handleLaunchMode = (modeId: GameModeId) => {
    const updated = selectMode(saveRef.current, modeId);
    commitSave(updated);
    setModal(null);
    setBrSummary(null);
    setHospSummary(null);

    if (modeId === 'hospital_extraction') {
      setScreen('playing');
      setEngineKind('hospital');
      return;
    }

    if (engineKind !== 'br') {
      setEngineKind('br');
      // Small tick to let BR engine mount before starting match
      window.setTimeout(() => {
        setScreen('playing');
        brEngineRef.current?.startMatch(modeId);
      }, 40);
      return;
    }
    setScreen('playing');
    brEngineRef.current?.startMatch(modeId);
    const chId = saveRef.current.selectedCharacter;
    const chName = CHARACTER_MAP[chId]?.name ?? 'Survivor';
    const netMode =
      modeId === 'br_duo'
        ? 'duo'
        : modeId === 'br_squad'
          ? 'squad'
          : modeId === 'ranked_survival'
            ? 'ranked'
            : modeId === 'ghost_hunt'
              ? 'ghost_hunting'
              : modeId === 'boss_survival'
                ? 'boss_survival'
                : modeId === 'training'
                  ? 'training'
                  : 'solo';
    mpClientRef.current?.send({
      type: 'queue:join',
      mode: netMode,
      roomId: `bd-${netMode}`,
      playerName: chName,
      characterId: chId,
    });
  };

  const handleReturnToLobby = () => {
    if (eliminatedTimerRef.current !== null) {
      window.clearTimeout(eliminatedTimerRef.current);
      eliminatedTimerRef.current = null;
    }
    setEliminatedBanner(null);
    setModal(null);
    setBrSummary(null);
    setHospSummary(null);
    setScreen('menu');
    mpClientRef.current?.send({ type: 'queue:leave' });
    setSquadRoom(null);
    setChatMessages([]);
    stopVoiceChat();
    brEngineRef.current?.clearRemotePlayers();
    brEngineRef.current?.syncSquadLobbyMembers([], localPlayerId);
    if (engineKind === 'hospital') {
      setEngineKind('br');
    } else {
      brEngineRef.current?.setScreen('menu');
    }
  };

  const handleCreateSquadRoom = (overrideMode?: GameModeId) => {
    setRoomError(null);
    const targetMode = overrideMode ?? saveRef.current.selectedMode;
    const maxPlayers = getTeamCapacityForMode(targetMode);
    const chId = saveRef.current.selectedCharacter;
    mpClientRef.current?.send({
      type: 'room:create',
      mode: targetMode,
      playerName: saveRef.current.playerName || CHARACTER_MAP[chId]?.name || 'Survivor',
      characterId: chId,
      maxPlayers,
    });
  };

  const handleJoinSquadByCode = (code: string) => {
    setRoomError(null);
    const chId = saveRef.current.selectedCharacter;
    mpClientRef.current?.send({
      type: 'room:join',
      roomCode: code,
      playerName: saveRef.current.playerName || CHARACTER_MAP[chId]?.name || 'Survivor',
      characterId: chId,
    });
  };

  const handleRandomSquadMatch = (overrideMode?: GameModeId) => {
    setRoomError(null);
    const targetMode = overrideMode ?? saveRef.current.selectedMode;
    const chId = saveRef.current.selectedCharacter;
    mpClientRef.current?.send({
      type: 'room:matchmake',
      mode: targetMode,
      playerName: saveRef.current.playerName || CHARACTER_MAP[chId]?.name || 'Survivor',
      characterId: chId,
    });
  };

  const handleChangeLobbyTeamMode = (modeId: 'br_solo' | 'br_duo' | 'br_squad') => {
    setRoomError(null);
    const nextMax = getTeamCapacityForMode(modeId);
    const activeRoom = squadRoomRef.current;
    if (activeRoom && activeRoom.members.length > nextMax) {
      setRoomError(`Room has ${activeRoom.members.length} players — cannot switch to ${nextMax}-player mode.`);
      return;
    }
    commitSave(selectMode(saveRef.current, modeId));
    brEngineRef.current?.setLobbyTeamCapacity(nextMax);
    if (activeRoom && activeRoom.hostId === localPlayerId) {
      mpClientRef.current?.send({ type: 'room:mode', mode: modeId, maxPlayers: nextMax });
    }
  };

  const handleLeaveSquadRoom = () => {
    mpClientRef.current?.send({ type: 'queue:leave' });
    setSquadRoom(null);
    setChatMessages([]);
    setRoomError(null);
    stopVoiceChat();
    brEngineRef.current?.syncSquadLobbyMembers([], localPlayerId);
  };

  const handleToggleSquadReady = () => {
    const me = squadRoomRef.current?.members.find((m) => m.playerId === localPlayerId);
    if (!me) return;
    mpClientRef.current?.send({ type: 'room:ready', ready: !me.ready });
  };

  const handleStartSquadMatch = () => {
    mpClientRef.current?.send({ type: 'room:start' });
  };

  const handleSendSquadChat = (text: string) => {
    mpClientRef.current?.send({ type: 'room:chat', text });
  };

  const handleToggleVoice = async () => {
    setVoiceError(null);
    if (voiceActive) {
      stopVoiceChat();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Voice chat requires HTTPS microphone access in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceStreamRef.current = stream;
      setVoiceActive(true);
      setVoiceMuted(false);
      const members = squadRoomRef.current?.members ?? [];
      for (const m of members) {
        if (localPlayerId && m.playerId !== localPlayerId) {
          ensureVoicePeer(m.playerId, true);
        }
      }
    } catch {
      setVoiceError('Microphone permission denied or no mic detected.');
      setVoiceActive(false);
    }
  };

  const handleToggleVoiceMute = () => {
    const stream = voiceStreamRef.current;
    if (!stream) return;
    const nextMuted = !voiceMuted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setVoiceMuted(nextMuted);
  };

  const handleResume = () => {
    setModal(null);
    setActiveEngineScreen('playing');
  };

  const handleOpenModal = (panel: ModalPanel) => {
    setModal(panel);
    if (screen === 'playing') {
      brEngineRef.current?.setScreen('paused');
      hospitalEngineRef.current?.setScreen('paused');
    }
  };

  const handleCloseModal = () => {
    setModal(null);
    if (screen === 'playing') {
      brEngineRef.current?.setScreen('playing');
      hospitalEngineRef.current?.setScreen('playing');
    }
  };

  const handleBuyUpgrade = (key: UpgradeKey) => {
    const next = purchaseUpgrade(saveRef.current, key);
    if (next) commitSave(next);
  };

  const handleSelectCharacter = (id: CharacterId) => {
    const next = selectCharacter(saveRef.current, id);
    commitSave(next);
    if (squadRoomRef.current) {
      mpClientRef.current?.send({
        type: 'room:character',
        characterId: id,
        playerName: next.playerName || CHARACTER_MAP[id]?.name || 'Survivor',
      });
    }
  };

  const handleUnlockCharacter = (id: CharacterId) => {
    const next = unlockCharacter(saveRef.current, id);
    if (next) commitSave(next);
  };

  const handleUpdateOutfit = (patch: Partial<CharacterOutfit>) => {
    const next = updateOutfit(saveRef.current, patch);
    saveRef.current = next;
    setSave(next);
    brEngineRef.current?.setOutfit(next.outfit);
  };

  const handleCraftSupply = (itemId: 'medkit' | 'battery' | 'ghost_salt') => {
    const next = craftSupplyWithCores(saveRef.current, itemId);
    if (next) commitSave(next);
  };

  const handleSettingsChange = (patch: Partial<GameSettings>) => {
    commitSave(updateSettings(saveRef.current, patch));
  };

  const handlePlayerNameChange = (name: string) => {
    const next = updatePlayerName(saveRef.current, name);
    commitSave(next);
    if (squadRoomRef.current) {
      mpClientRef.current?.send({
        type: 'room:character',
        characterId: next.selectedCharacter,
        playerName: next.playerName,
      });
    }
  };

  const handleResetSave = () => {
    const fresh = resetSave();
    commitSave(fresh);
    handleReturnToLobby();
  };

  const rankDef = getRankForXp(save.xp);
  const ffMeta = save.freeFireMeta;
  const ffRankTier = getFreeFireRankForRp(ffMeta?.rankPoints ?? 0);
  const claimableCount = useMemo(() => {
    const passReady = HORROR_PASS_TIERS.filter(
      (t) => save.brStats.seasonXp >= t.requiredXp && !(ffMeta?.claimedPassTiers ?? []).includes(t.tier)
    ).length;
    const dailyStats = ffMeta?.dailyStats ?? { matches: 0, kills: 0, ghosts: 0, damage: 0, wins: 0 };
    const missionsReady = DAILY_MISSIONS.filter(
      (m) =>
        (dailyStats[m.statKey] ?? 0) >= m.target && !(ffMeta?.claimedDailyIds ?? []).includes(m.id)
    ).length;
    const checkInReady = (ffMeta?.lastCheckInDay ?? '') !== getTodayDayKey() ? 1 : 0;
    return passReady + missionsReady + checkInReady;
  }, [ffMeta, save.brStats.seasonXp]);

  const selectedModeDef = GAME_MODES.find((m) => m.id === save.selectedMode) ?? GAME_MODES[0];
  const selectedCharDef = CHARACTER_MAP[save.selectedCharacter] ?? CHARACTER_MAP.vex;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#080a0d] text-[#eceef2]">
      {/* Isolated Full-Viewport WebGL Mount */}
      <div ref={mountRef} className="fixed inset-0 z-0 h-full w-full" />

      {/* Subtle Vignette in Lobby / Pause */}
      {(screen === 'menu' || screen === 'paused') && (
        <div className="pointer-events-none fixed inset-0 z-[2] cinema-vignette" />
      )}

      {/* Mandatory Landscape Gate: blocks loading & gameplay on portrait phones */}
      <RotateGate visible={isPortraitBlocked} />

      {/* Boot Splash Screen with real server connection indicator */}
      {showSplash && (
        <SplashScreen
          mpStatus={mpStatus}
          onlineCount={onlineCount}
          paused={isPortraitBlocked}
          onEnter={() => setShowSplash(false)}
        />
      )}

      {/* Real Staged World Loading Progress Overlay */}
      {!isPortraitBlocked && loadState.active && engineKind === 'br' && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070b0f] p-4 sm:p-6">
          <div className="w-full max-w-md space-y-3 border border-white/15 bg-[#0b1016] p-6">
            <h2 className="font-display text-xl font-semibold tracking-wider text-white">
              DON&apos;T LOOK BEHIND
            </h2>
            <p className="text-xs text-[#94a3b8]">{loadState.label}</p>
            <div className="h-2 w-full bg-white/10">
              <div
                className="h-full bg-[#c23030] origin-left transition-transform duration-150"
                style={{ transform: `scaleX(${Math.max(0.02, loadState.pct / 100)})` }}
              />
            </div>
            <div className="flex justify-between font-mono-num text-[11px] text-[#7c8798]">
              <span>Bangladesh Open World</span>
              <span>{Math.round(loadState.pct)}%</span>
            </div>
          </div>
        </div>
      )}

      {/* ==================== FREE FIRE-STYLE 3D MULTIPLAYER LOBBY ==================== */}
      {screen === 'menu' && (
        <FreeFireLobbyOverlay
          playerName={save.playerName || selectedCharDef.name}
          rank={rankDef.rank}
          rankName={rankDef.name}
          xp={save.xp}
          diamondWallet={save.diamondWallet}
          ghostCores={save.ghostCores}
          selectedMode={save.selectedMode}
          selectedCharName={selectedCharDef.name}
          mpStatus={mpStatus}
          onlineCount={onlineCount}
          squadRoom={squadRoom}
          localPlayerId={localPlayerId}
          projectedSlots={projectedSlots}
          localReadySolo={localReadySolo}
          voiceActive={voiceActive}
          voiceMuted={voiceMuted}
          voiceError={voiceError}
          voicePeerCount={voicePeerCount}
          chatMessages={chatMessages}
          roomError={roomError}
          onOpenModal={handleOpenModal}
          onOpenCharacterTab={(tab) => handleOpenModal(tab === 'upgrades' ? 'upgrades' : 'character')}
          onCreateRoom={handleCreateSquadRoom}
          onJoinRoomByCode={handleJoinSquadByCode}
          onMatchmake={handleRandomSquadMatch}
          onQuickModeChange={handleChangeLobbyTeamMode}
          onLeaveRoom={handleLeaveSquadRoom}
          onToggleReady={() => {
            if (squadRoomRef.current) handleToggleSquadReady();
            else setLocalReadySolo((v) => !v);
          }}
          onStartMatch={() => {
            if (squadRoomRef.current) handleStartSquadMatch();
            else handleLaunchMode(selectedModeDef.id);
          }}
          onToggleVoice={() => void handleToggleVoice()}
          onToggleVoiceMute={handleToggleVoiceMute}
          onSendChat={handleSendSquadChat}
          onClearError={() => {
            setRoomError(null);
            setVoiceError(null);
          }}
          onRotateLobby={(dx) => brEngineRef.current?.rotateLobbyCharacter(dx)}
          rankTierLabel={ffRankTier.label}
          rankTierColor={ffRankTier.color}
          activeTitle={ffMeta?.activeTitle ?? 'Survivor'}
          claimableCount={claimableCount}
        />
      )}

      {/* ==================== IN-GAME HUD ==================== */}
      {screen === 'playing' && modal === null && engineKind === 'br' && brHud && (
        <ShooterHud
          hud={brHud}
          showTouchControls={showTouchControls}
          onOpenMap={() => handleOpenModal('map')}
          onOpenInventory={() => handleOpenModal('inventory')}
          onOpenWeapons={() => handleOpenModal('weapons')}
          onToggleCamera={() => brEngineRef.current?.toggleCameraMode()}
          onPause={() => setActiveEngineScreen('paused')}
          onSwitchSlot={(idx) => brEngineRef.current?.switchSlot(idx)}
          onReload={() => brEngineRef.current?.triggerReload()}
          onGrenade={() => brEngineRef.current?.throwGrenade()}
          onHeal={() => brEngineRef.current?.useMedkit()}
          onSkill={() => brEngineRef.current?.triggerSkill()}
          onInteract={() => brEngineRef.current?.triggerInteract()}
          onWardWall={() => brEngineRef.current?.deployWardWall()}
          onEjectFromPlane={() => brEngineRef.current?.ejectFromPlane()}
          onDeployParachute={() => brEngineRef.current?.deployParachute()}
        />
      )}

      {screen === 'playing' && modal === null && engineKind === 'hospital' && hospHud && (
        <GameHud
          hud={hospHud}
          rank={rankDef.rank}
          rankName={rankDef.name}
          xp={save.xp}
          ghostCoresWallet={save.ghostCores}
          diamondWallet={save.diamondWallet}
          showTouchHints={showTouchControls}
          onOpenMap={() => handleOpenModal('map')}
          onOpenInventory={() => handleOpenModal('inventory')}
          onToggleCamera={() => hospitalEngineRef.current?.toggleCameraMode()}
          onPause={() => setActiveEngineScreen('paused')}
          onQuickInteract={() => hospitalEngineRef.current?.triggerInteract()}
          onQuickHeal={() => hospitalEngineRef.current?.useInventoryItem('medkit')}
          onQuickSalt={() => hospitalEngineRef.current?.useInventoryItem('ghost_salt')}
          onGhostSense={() => hospitalEngineRef.current?.triggerGhostSense()}
          onToggleFlashlight={() => hospitalEngineRef.current?.toggleFlashlight()}
        />
      )}

      {/* ==================== MOBILE TOUCH CONTROLS ==================== */}
      {engineKind === 'br' && brHud && (
        <TouchControls
          visible={showTouchControls}
          shooterMode
          touchScale={save.settings.touchScale}
          hudLayout={save.settings.hudLayouts[save.settings.activeHudLayoutId]}
          canInteract={brHud.canInteract}
          canRevive={Boolean(brHud.downedTeammate)}
          flashlightOn={Boolean(brHud.flashlightOn)}
          crouching={brHud.crouching}
          ghostSenseReady={brHud.skillCooldown <= 0}
          aiming={brHud.aiming}
          skillReady={brHud.skillCooldown <= 0}
          grenades={brHud.grenades}
          medkits={brHud.medkits}
          onMove={(x, y) => brEngineRef.current?.setJoystick(x, y)}
          onSprintChange={(active) => brEngineRef.current?.setTouchSprint(active)}
          onToggleCrouch={() => brEngineRef.current?.toggleCrouch()}
          onJump={() => brEngineRef.current?.triggerJump()}
          onInteract={() => brEngineRef.current?.triggerInteract()}
          onRevive={() => brEngineRef.current?.triggerInteract()}
          onToggleFlashlight={() => brEngineRef.current?.toggleFlashlight()}
          onOpenInventory={() => handleOpenModal('inventory')}
          onOpenMap={() => handleOpenModal('map')}
          onGhostSense={() => brEngineRef.current?.triggerSkill()}
          onFireChange={(f) => brEngineRef.current?.setFiring(f)}
          onAimChange={(active) => brEngineRef.current?.setAiming(active)}
          onToggleAim={() => brEngineRef.current?.toggleAim()}
          onReload={() => brEngineRef.current?.triggerReload()}
          onSwitchWeapon={() => brEngineRef.current?.switchSlot()}
          onGrenade={() => brEngineRef.current?.throwGrenade()}
          onHeal={() => brEngineRef.current?.useMedkit()}
          onSkill={() => brEngineRef.current?.triggerSkill()}
          onLookDelta={(dx, dy) => brEngineRef.current?.adjustLookDelta(dx, dy)}
        />
      )}


      {/* iOS Safari Home Screen Install Guide Modal */}
      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install on iPhone or iPad"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowIOSGuide(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4"
        >
          <div className="horror-scroll max-h-[90dvh] w-full max-w-sm border border-white/20 bg-[#0b0e13] p-4 text-xs text-[#cbd5e1] sm:p-5">
            <h3 className="font-display text-base font-semibold text-white">
              Install on iPhone / iPad
            </h3>
            <p className="mt-2 leading-relaxed">
              1. Tap the <strong className="text-white">Share</strong> button in Safari toolbar.
              <br />
              2. Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
              <br />
              3. Launch from your Home Screen in full-screen Mobile Mode.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full border border-white/25 bg-[#141923] py-2 font-semibold text-white hover:bg-[#1e2635]"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {engineKind === 'hospital' && hospHud && (
        <TouchControls
          visible={showTouchControls}
          touchScale={save.settings.touchScale}
          hudLayout={save.settings.hudLayouts[save.settings.activeHudLayoutId]}
          canInteract={hospHud.canInteract}
          flashlightOn={hospHud.flashlightOn}
          crouching={hospHud.crouching}
          ghostSenseReady={hospHud.ghostSenseCooldown <= 0}
          onMove={(x, y) => hospitalEngineRef.current?.setJoystick(x, y)}
          onSprintChange={(active) => hospitalEngineRef.current?.setTouchSprint(active)}
          onToggleCrouch={() => hospitalEngineRef.current?.toggleCrouch()}
          onJump={() => hospitalEngineRef.current?.triggerJump()}
          onInteract={() => hospitalEngineRef.current?.triggerInteract()}
          onToggleFlashlight={() => hospitalEngineRef.current?.toggleFlashlight()}
          onOpenInventory={() => handleOpenModal('inventory')}
          onOpenMap={() => handleOpenModal('map')}
          onGhostSense={() => hospitalEngineRef.current?.triggerGhostSense()}
        />
      )}

      {/* ==================== PAUSE OVERLAY ==================== */}
      {screen === 'paused' && modal === null && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/74 p-3 sm:p-4">
          <div className="horror-scroll max-h-[92dvh] w-full max-w-sm border border-white/15 bg-[#0b0e13] p-4 text-center sm:p-6 [@media(max-height:620px)]:max-w-md [@media(max-height:620px)]:p-4">
            <h2 className="font-display text-xl font-semibold tracking-wider text-white sm:text-2xl">
              Paused
            </h2>
            <p className="mt-1 text-xs text-[#8e99aa]">
              {engineKind === 'br'
                ? brHud?.districtName ?? selectedModeDef.name
                : hospHud?.currentRoomName ?? 'Chapter 1: The Abandoned Hospital'}
            </p>
            <div className="mt-4 grid gap-2 sm:mt-5 [@media(max-height:620px)]:grid-cols-2">
              <button
                type="button"
                onClick={handleResume}
                className="bg-[#c23030] py-2.5 text-sm font-semibold text-white hover:bg-[#a62626] [@media(max-height:620px)]:col-span-2 [@media(max-height:620px)]:py-2"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => handleOpenModal('map')}
                className="border border-white/15 bg-[#12171f] py-2 text-xs font-medium text-[#eceef2] hover:border-white/35"
              >
                Tactical Map
              </button>
              {engineKind === 'br' && (
                <button
                  type="button"
                  onClick={() => handleOpenModal('weapons')}
                  className="border border-white/15 bg-[#12171f] py-2 text-xs font-medium text-amber-200 hover:border-amber-300/45"
                >
                  Armory & Weapons
                </button>
              )}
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
                onClick={handleReturnToLobby}
                className="border border-white/10 py-2 text-xs text-[#9aa3b2] hover:text-white [@media(max-height:620px)]:col-span-2"
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODE SELECTOR MODAL ==================== */}
      {modal === 'modes' && (
        <ModeSelectModal
          selectedMode={save.selectedMode}
          onSelectMode={(modeId) => commitSave(selectMode(saveRef.current, modeId))}
          onOpenNaighorGram={() => handleOpenModal('naighor_gram')}
          onClose={handleCloseModal}
        />
      )}

      {/* ==================== SHARED MODALS ==================== */}
      {modal === 'profile' && (
        <ProfileModal
          save={save}
          localPlayerId={localPlayerId}
          onClose={handleCloseModal}
          onChangePlayerName={handlePlayerNameChange}
          onSelectTitle={(title) => commitSave(setActivePlayerTitle(saveRef.current, title))}
          onOpenCharacters={() => handleOpenModal('character')}
          onOpenUpgrades={() => handleOpenModal('upgrades')}
          onOpenRank={() => handleOpenModal('ff_rank')}
        />
      )}

      {modal === 'shop' && (
        <ShopModal
          save={save}
          authSession={authSession}
          onRequestSignIn={() => handleOpenModal('account')}
          onClose={handleCloseModal}
          onPurchaseSettled={({ item, newBalance, currency, wallet, ownedTitles, inventory }) => {
            const cur = saveRef.current;
            let nextSave: SaveData = {
              ...cur,
              diamondWallet: wallet ? wallet.diamonds : currency === 'diamonds' ? newBalance : cur.diamondWallet,
              ghostCores: wallet ? wallet.ghostCores : currency === 'ghost_cores' ? newBalance : cur.ghostCores,
            };
            if (inventory) {
              nextSave = {
                ...nextSave,
                inventory: {
                  ...nextSave.inventory,
                  medkit: inventory.medkit ?? nextSave.inventory.medkit,
                  battery: inventory.battery ?? nextSave.inventory.battery,
                  ghost_salt: inventory.ghost_salt ?? nextSave.inventory.ghost_salt,
                },
              };
            } else if (item.rewardKind === 'item') {
              const key = item.rewardValue as 'medkit' | 'battery' | 'ghost_salt';
              nextSave = {
                ...nextSave,
                inventory: {
                  ...nextSave.inventory,
                  [key]: (nextSave.inventory[key] ?? 0) + (item.rewardQty ?? 1),
                },
              };
            }
            if (item.rewardKind === 'dye') {
              nextSave = {
                ...nextSave,
                outfit: { ...nextSave.outfit, dyeColor: item.rewardValue },
              };
              brEngineRef.current?.setOutfit(nextSave.outfit);
            } else if (item.rewardKind === 'title' && nextSave.freeFireMeta) {
              const unlocked = new Set([...nextSave.freeFireMeta.unlockedTitles, ...(ownedTitles ?? [])]);
              unlocked.add(item.rewardValue);
              nextSave = {
                ...nextSave,
                freeFireMeta: {
                  ...nextSave.freeFireMeta,
                  unlockedTitles: Array.from(unlocked),
                  activeTitle: item.rewardValue,
                },
              };
            }
            commitSave(nextSave);
          }}
        />
      )}

      {modal === 'social' && (
        <SocialModal
          activeRoomCode={squadRoom?.roomCode ?? null}
          claimableCount={claimableCount}
          connected={mpStatus === 'connected'}
          onClose={handleCloseModal}
          onJoinCode={handleJoinSquadByCode}
          onOpenEvents={() => handleOpenModal('ff_events')}
        />
      )}

      {modal === 'account' && (
        <AccountModal
          save={save}
          session={authSession}
          onClose={handleCloseModal}
          onApplyCloudSave={(cloud) => {
            const cur = saveRef.current;
            commitSave({
              ...cur,
              playerName: cloud.playerName,
              selectedCharacter: cloud.selectedCharacterId,
              diamondWallet: cloud.diamondWallet,
              ghostCores: cloud.ghostCores,
              rank: cloud.level,
              xp: cloud.xp,
              brStats: {
                ...cur.brStats,
                playerKills: cloud.kills,
                wins: cloud.wins,
              },
              ...(cur.freeFireMeta
                ? {
                    freeFireMeta: {
                      ...cur.freeFireMeta,
                      activeTitle: cloud.activeTitle,
                    },
                  }
                : {}),
            });
          }}
          onAuthChange={(next) => {
            setAuthSession(next);
            if (next?.user?.username) {
              handlePlayerNameChange(next.user.username);
            }
            if (next?.user?.wallet) {
              const cur = saveRef.current;
              commitSave({
                ...cur,
                diamondWallet: next.user.wallet.diamonds,
                ghostCores: next.user.wallet.ghostCores,
                ...(next.user.inventory
                  ? {
                      inventory: {
                        ...cur.inventory,
                        medkit: next.user.inventory.medkit ?? cur.inventory.medkit,
                        battery: next.user.inventory.battery ?? cur.inventory.battery,
                        ghost_salt: next.user.inventory.ghost_salt ?? cur.inventory.ghost_salt,
                      },
                    }
                  : {}),
                ...(next.user.ownedTitles && cur.freeFireMeta
                  ? {
                      freeFireMeta: {
                        ...cur.freeFireMeta,
                        unlockedTitles: Array.from(
                          new Set([...cur.freeFireMeta.unlockedTitles, ...next.user.ownedTitles])
                        ),
                      },
                    }
                  : {}),
              });
            }
          }}
        />
      )}

      {(modal === 'character' || modal === 'upgrades') && (
        <CharacterModal
          save={save}
          initialTab={modal === 'upgrades' ? 'upgrades' : 'survivors'}
          onClose={handleCloseModal}
          onBuyUpgrade={handleBuyUpgrade}
          onSelectCharacter={handleSelectCharacter}
          onUnlockCharacter={handleUnlockCharacter}
          onUpdateOutfit={handleUpdateOutfit}
        />
      )}

      {modal === 'weapons' && (
        <LoadoutModal
          inTraining={engineKind === 'br' && brHud?.mode === 'training'}
          onClose={handleCloseModal}
          onEquipTrainingWeapon={(id) => brEngineRef.current?.equipTrainingWeapon(id)}
        />
      )}

      {modal === 'inventory' && (
        <InventoryModal
          save={save}
          inRun={screen === 'playing' || screen === 'paused'}
          onClose={handleCloseModal}
          onUseItem={(id) => {
            if (engineKind === 'br') {
              if (id === 'medkit') brEngineRef.current?.useMedkit();
              if (screen === 'playing') handleCloseModal();
            } else {
              const ok = hospitalEngineRef.current?.useInventoryItem(id);
              if (ok && screen === 'playing') handleCloseModal();
            }
          }}
          onCraftSupply={handleCraftSupply}
        />
      )}

      {modal === 'map' && engineKind === 'br' && (
        <BrMapModal
          hud={brHud}
          onClose={handleCloseModal}
          onOpenFeniOsm={() => handleOpenModal('feni_osm')}
          onOpenNaighorGram={() => handleOpenModal('naighor_gram')}
        />
      )}

      {modal === 'feni_osm' && <FeniOsmModal onClose={handleCloseModal} />}

      {modal === 'naighor_gram' && <HauntedVillage3D onClose={handleCloseModal} />}

      {modal === 'map' && engineKind === 'hospital' && (
        <MapModal
          save={save}
          hud={hospHud}
          inRun={screen === 'playing' || screen === 'paused'}
          onClose={handleCloseModal}
          onDeployRegion={() => handleLaunchMode('hospital_extraction')}
        />
      )}

      {modal === 'multiplayer' && (
        <MultiplayerModal
          status={mpStatus}
          serverUrl={mpClientRef.current?.getServerUrl() ?? ''}
          onClose={handleCloseModal}
          onRetryConnect={() => mpClientRef.current?.connect()}
        />
      )}

      {modal === 'settings' && (
        <SettingsModal
          save={save}
          onClose={handleCloseModal}
          onChangeSettings={handleSettingsChange}
          onChangePlayerName={handlePlayerNameChange}
          onOpenCustomHud={() => handleOpenModal('hud_editor')}
          onResetSave={handleResetSave}
        />
      )}

      {modal === 'hud_editor' && (
        <CustomHudEditor
          layouts={save.settings.hudLayouts}
          activeSlotId={save.settings.activeHudLayoutId}
          onSaveAndApply={(slotId, layout) => {
            commitSave(saveHudLayout(saveRef.current, slotId, layout));
          }}
          onCancel={() => handleOpenModal('settings')}
        />
      )}

      {modal === 'credits' && <CreditsModal onClose={handleCloseModal} />}

      {(modal === 'ff_pass' ||
        modal === 'ff_events' ||
        modal === 'ff_royale' ||
        modal === 'ff_rank') && (
        <FreeFireMetaModal
          save={save}
          initialTab={
            modal === 'ff_pass'
              ? 'pass'
              : modal === 'ff_events'
                ? 'events'
                : modal === 'ff_royale'
                  ? 'royale'
                  : 'rank'
          }
          onClose={handleCloseModal}
          onClaimPassTier={(tier) => commitSave(claimHorrorPassTier(saveRef.current, tier))}
          onClaimMission={(id) => commitSave(claimDailyMission(saveRef.current, id))}
          onClaimCheckIn={() => commitSave(claimDailyCheckIn(saveRef.current))}
          onSpinRoyale={() => {
            const { save: next, prize } = spinRoyaleCrate(saveRef.current);
            commitSave(next);
            if (prize?.dye) {
              brEngineRef.current?.setOutfit(next.outfit);
            }
            return prize;
          }}
          onSelectTitle={(title) => commitSave(setActivePlayerTitle(saveRef.current, title))}
        />
      )}

      {/* ==================== ELIMINATED AUTO-RETURN OVERLAY (~2.5s) ==================== */}
      {eliminatedBanner && (
        <div
          role="alertdialog"
          aria-live="assertive"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#06070a]/78 px-3 py-2 text-center sm:px-4"
        >
          <div className="horror-scroll max-h-[92dvh] w-full max-w-md border border-[#9b2121]/75 bg-[#0b0e13]/96 px-4 py-4 sm:px-6 sm:py-7">
            <div className="font-mono-num text-[11px] font-semibold tracking-[0.26em] text-[#d63c3c] uppercase">
              Rank #{eliminatedBanner.placement} / {eliminatedBanner.totalPlayers}
            </div>
            <h2 className="mt-1 font-display text-3xl font-bold tracking-[0.14em] text-[#eceef2] uppercase sm:text-4xl">
              Eliminated
            </h2>
            {eliminatedBanner.causeOfDeath && (
              <p className="mt-2 text-xs text-[#9aa3b2]">
                Fallen to <span className="font-semibold text-[#eceef2]">{eliminatedBanner.causeOfDeath}</span>
              </p>
            )}
            <div className="mt-5 grid grid-cols-3 gap-2 border-y border-white/10 py-3 font-mono-num text-xs">
              <div>
                <div className="text-[10px] text-[#7c8798] uppercase">Kills</div>
                <div className="mt-0.5 text-base font-bold text-[#eceef2]">{eliminatedBanner.playerKills}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#7c8798] uppercase">XP</div>
                <div className="mt-0.5 text-base font-bold text-[#eceef2]">+{eliminatedBanner.xpEarned}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#7c8798] uppercase">Cores</div>
                <div className="mt-0.5 text-base font-bold text-[#eceef2]">+{eliminatedBanner.ghostCoresEarned}</div>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-[11px] text-[#9aa3b2]">
              <span>Returning to Lobby…</span>
              <button
                type="button"
                onClick={handleReturnToLobby}
                className="border border-white/20 bg-[#141922] px-3 py-1 font-semibold text-[#eceef2] hover:border-[#b82929]"
              >
                Skip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUMMARIES ==================== */}
      {screen === 'summary' && brSummary && (
        <MatchSummaryModal
          summary={brSummary}
          seasonTier={save.brStats.seasonTier}
          onPlayAgain={() => handleLaunchMode(brSummary.mode)}
          onLobby={handleReturnToLobby}
          onOpenUpgrades={() => {
            handleReturnToLobby();
            setModal('upgrades');
          }}
        />
      )}

      {screen === 'summary' && hospSummary && (
        <RunSummaryModal
          summary={hospSummary}
          onRetry={() => handleLaunchMode('hospital_extraction')}
          onMenu={handleReturnToLobby}
          onOpenUpgrades={() => {
            handleReturnToLobby();
            setModal('upgrades');
          }}
        />
      )}
    </div>
  );
}
