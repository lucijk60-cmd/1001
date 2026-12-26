import React, { useRef, useState } from 'react';
import {
  Backpack,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Crosshair,
  Crown,
  Diamond,
  Gift,
  Globe,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  Play,
  Plus,
  Send,
  Settings,
  Shield,
  Shirt,
  Sparkles,
  Target,
  User,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { getModeDisplayTitle, getModePreviewImage } from './ModeSelectModal';
import { CHARACTER_MAP } from '../game/characters';
import { getNextRank, getRankForXp } from '../game/saveSystem';
import type { MultiplayerStatus } from '../game/multiplayer';
import type {
  GameModeId,
  ModalPanel,
  SquadChatMessage,
  SquadRoomSnapshot,
} from '../game/types';

export interface ProjectedLobbySlot {
  slotIndex: number;
  xPct: number;
  yHeadPct: number;
  yFeetPct: number;
  visible: boolean;
}

interface FreeFireLobbyOverlayProps {
  playerName: string;
  rank: number;
  rankName: string;
  xp?: number;
  diamondWallet: number;
  ghostCores: number;
  selectedMode: GameModeId;
  selectedCharName: string;
  mpStatus: MultiplayerStatus;
  onlineCount: number;
  squadRoom: SquadRoomSnapshot | null;
  localPlayerId: string | null;
  projectedSlots: ProjectedLobbySlot[];
  localReadySolo: boolean;
  voiceActive: boolean;
  voiceMuted: boolean;
  voiceError: string | null;
  voicePeerCount: number;
  chatMessages: SquadChatMessage[];
  roomError: string | null;
  onOpenModal: (panel: ModalPanel) => void;
  onOpenCharacterTab: (tab: 'survivors' | 'upgrades') => void;
  onCreateRoom: () => void;
  onJoinRoomByCode: (code: string) => void;
  onMatchmake: () => void;
  onLeaveRoom: () => void;
  onToggleReady: () => void;
  onStartMatch: () => void;
  onToggleVoice: () => void;
  onToggleVoiceMute: () => void;
  onSendChat: (text: string) => void;
  onClearError: () => void;
  onRotateLobby?: (deltaX: number) => void;
  rankTierLabel?: string;
  rankTierColor?: string;
  activeTitle?: string;
  claimableCount?: number;
}

export const FreeFireLobbyOverlay: React.FC<FreeFireLobbyOverlayProps> = ({
  playerName,
  rank,
  rankName,
  xp = 0,
  diamondWallet,
  ghostCores,
  selectedMode,
  selectedCharName,
  mpStatus,
  onlineCount,
  squadRoom,
  localPlayerId,
  projectedSlots,
  localReadySolo,
  voiceActive,
  voiceMuted,
  voiceError,
  voicePeerCount,
  chatMessages,
  roomError,
  onOpenModal,
  onOpenCharacterTab,
  onCreateRoom,
  onJoinRoomByCode,
  onMatchmake,
  onLeaveRoom,
  onToggleReady,
  onStartMatch,
  onToggleVoice,
  onToggleVoiceMute,
  onSendChat,
  onClearError,
  onRotateLobby,
  rankTierLabel,
  rankTierColor = '#f5b841',
  activeTitle,
  claimableCount = 0,
}) => {
  const [inviteDrawerOpen, setInviteDrawerOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [chatDraft, setChatDraft] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Horizontal drag-to-spin survivor state (ref-based for zero re-renders per frame)
  const dragPointerIdRef = useRef<number | null>(null);
  const lastDragXRef = useRef<number>(0);

  const connected = mpStatus === 'connected';
  const hasRemoteSquad = Boolean(squadRoom && squadRoom.members.length > 1);
  const isHost = !squadRoom || (Boolean(localPlayerId) && squadRoom.hostId === localPlayerId);
  const localMember = squadRoom?.members.find((m) => m.playerId === localPlayerId) ?? null;
  const isReady = squadRoom ? Boolean(localMember?.ready) : localReadySolo;
  const modeTitle = getModeDisplayTitle(selectedMode);
  const modePreview = getModePreviewImage(selectedMode);

  // Real XP progress toward next rank
  const curRankDef = getRankForXp(xp);
  const nextRankDef = getNextRank(curRankDef.rank);
  const xpPct = nextRankDef
    ? Math.max(
        4,
        Math.min(
          100,
          Math.round(((xp - curRankDef.minXp) / Math.max(1, nextRankDef.minXp - curRankDef.minXp)) * 100)
        )
      )
    : 100;

  const latestChat = chatMessages.length > 0 ? chatMessages[chatMessages.length - 1] : null;
  const initials = (playerName || 'S').trim().slice(0, 2).toUpperCase();

  const copyText = async (value: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(value);
      if (kind === 'code') {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 1800);
      }
    } catch {
      // Clipboard API may be blocked in restricted iframes
    }
  };

  const buildInviteUrl = () => {
    if (!squadRoom) return '';
    const url = new URL(window.location.href);
    url.searchParams.set('room', squadRoom.roomCode);
    return url.toString();
  };

  const handleOpenInvite = () => {
    setInviteDrawerOpen(true);
    if (!squadRoom && connected) {
      onCreateRoom();
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (cleaned.length < 4) return;
    onJoinRoomByCode(cleaned);
    setCodeInput('');
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text) return;
    onSendChat(text);
    setChatDraft('');
  };

  const handleSpinPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragPointerIdRef.current = e.pointerId;
    lastDragXRef.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleSpinPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - lastDragXRef.current;
    lastDragXRef.current = e.clientX;
    if (dx !== 0) onRotateLobby?.(dx);
  };

  const handleSpinPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPointerIdRef.current === e.pointerId) {
      dragPointerIdRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  // Fallback balanced horizontal positions before first 3D projection arrives
  const fallbackX = hasRemoteSquad ? [26, 42, 58, 74] : [50, 31, 69, 80];

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden select-none">
      {/* Subtle full-bleed cinematic edge vignettes ONLY — zero solid header/footer bars slicing the 3D world */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-28 bg-gradient-to-b from-[#06080c]/75 via-[#06080c]/20 to-transparent" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#06080c]/82 via-[#06080c]/22 to-transparent" />
      <div className="pointer-events-none fixed inset-y-0 left-0 w-40 bg-gradient-to-r from-[#06080c]/48 to-transparent" />
      <div className="pointer-events-none fixed inset-y-0 right-0 w-48 bg-gradient-to-l from-[#06080c]/55 to-transparent" />

      {/* ==================== INTERACTIVE 3D DRAG-TO-SPIN LAYER ==================== */}
      <div
        role="application"
        aria-label="Drag horizontally to rotate survivor"
        onPointerDown={handleSpinPointerDown}
        onPointerMove={handleSpinPointerMove}
        onPointerUp={handleSpinPointerEnd}
        onPointerCancel={handleSpinPointerEnd}
        className="pointer-events-auto fixed inset-0 z-[8] cursor-grab touch-none active:cursor-grabbing"
      />

      {/* ==================== 3D WORLD-SPACE PLAYER SLOT ANCHORS ==================== */}
      <div className="pointer-events-none fixed inset-0 z-[11]">
        {[0, 1, 2, 3].map((slotIdx) => {
          const proj = projectedSlots.find((s) => s.slotIndex === slotIdx);
          const xPct = proj && proj.visible ? proj.xPct : fallbackX[slotIdx];
          const headYPct = proj && proj.visible ? Math.max(12, Math.min(44, proj.yHeadPct - 2.5)) : 21;
          const feetYPct = proj && proj.visible ? Math.max(58, Math.min(88, proj.yFeetPct + 1.5)) : 79;
          const inviteYPct =
            proj && proj.visible
              ? Math.max(38, Math.min(64, (proj.yHeadPct + proj.yFeetPct) * 0.5))
              : 54;

          // Real players only — empty slots stay genuinely empty with + INVITE triggers.
          const member = squadRoom
            ? squadRoom.members.find((m) => m.slotIndex === slotIdx) ?? null
            : slotIdx === 0
              ? {
                  playerId: localPlayerId ?? 'local',
                  playerName,
                  characterId: 'vex' as const,
                  slotIndex: 0,
                  ready: localReadySolo,
                  hp: 100,
                  maxHp: 100,
                  alive: true,
                }
              : null;

          const slotHost = squadRoom ? Boolean(member && member.playerId === squadRoom.hostId) : slotIdx === 0;

          // Hide outermost solo invite spot on ultra-narrow screens so it never crowds right dock
          const hideFarSoloSlot = !hasRemoteSquad && slotIdx === 3;

          if (hideFarSoloSlot) return null;

          return (
            <React.Fragment key={slotIdx}>
              {member ? (
                <>
                  {/* Overhead Free Fire angled nameplate floating over real character's head */}
                  <div
                    style={{ left: `${xPct}%`, top: `${headYPct}%` }}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
                  >
                    <div className="flex flex-col items-center">
                      <div className="flex -skew-x-[10deg] items-center gap-1 whitespace-nowrap border-l-2 border-[#f5b841] bg-[#070a10]/80 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-white shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
                        <span className="flex skew-x-[10deg] items-center gap-1">
                          {slotHost && <Crown className="h-3 w-3 shrink-0 text-[#f5b841]" aria-label="Host" />}
                          <span className="max-w-[116px] truncate">{member.playerName}</span>
                        </span>
                      </div>
                      <span
                        className={`mt-0.5 text-[9px] font-bold uppercase tracking-[0.18em] drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                          slotHost
                            ? 'text-[#f5c85c]'
                            : member.ready
                              ? 'text-emerald-300'
                              : 'text-[#cbd5e1]'
                        }`}
                      >
                        {slotHost
                          ? member.ready
                            ? 'HOST · READY'
                            : 'HOST'
                          : member.ready
                            ? 'READY'
                            : 'WAITING'}
                      </span>
                    </div>
                  </div>

                  {/* Minimal slot floor marker beneath feet */}
                  <div
                    style={{ left: `${xPct}%`, top: `${feetYPct}%` }}
                    className="pointer-events-none absolute -translate-x-1/2 whitespace-nowrap text-[9px] font-mono-num uppercase tracking-[0.22em] text-[#e2e8f0]/65 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
                  >
                    {hasRemoteSquad ? `P${slotIdx + 1}` : 'DRAG TO SPIN'}
                  </div>
                </>
              ) : (
                /* Empty real squad slot — waist-height translucent Free Fire diamond + INVITE button */
                <button
                  type="button"
                  onClick={handleOpenInvite}
                  style={{ left: `${xPct}%`, top: `${inviteYPct}%` }}
                  className="pointer-events-auto group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 transition-transform duration-150 hover:scale-110 active:scale-95"
                >
                  <span className="flex h-9 w-9 rotate-45 items-center justify-center border border-[#f5b841]/65 bg-[#080b10]/70 text-[#f5b841] shadow-[0_0_16px_rgba(245,184,65,0.18)] transition-colors group-hover:border-[#ffd266] group-hover:bg-[#1f1709]/88">
                    <Plus className="h-4 w-4 -rotate-45" />
                  </span>
                  <span className="-skew-x-[8deg] bg-[#070a0f]/78 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.18em] text-[#cbd5e1] group-hover:text-white">
                    <span className="inline-block skew-x-[8deg]">Invite</span>
                  </span>
                </button>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* ==================== TOP-LEFT: FLOATING FREE FIRE PROFILE CREST ==================== */}
      <div className="pointer-events-auto fixed top-2.5 left-2.5 z-20 flex items-center gap-2 sm:top-3 sm:left-4">
        <button
          type="button"
          onClick={() => onOpenCharacterTab('survivors')}
          className="group flex -skew-x-[10deg] items-center gap-2.5 border-l-4 border-[#f5b841] bg-[#080c12]/82 py-1.5 pr-3.5 pl-2 text-left shadow-[0_6px_18px_rgba(0,0,0,0.45)] transition-colors hover:bg-[#111722]/90"
        >
          <div className="relative flex h-9 w-9 skew-x-[10deg] shrink-0 items-center justify-center border border-[#f5b841]/70 bg-gradient-to-br from-[#2a1d0c] to-[#0d1118] font-display text-xs font-bold text-[#f5c85c] sm:h-10 sm:w-10">
            {initials}
            <span className="absolute -right-1 -bottom-1 bg-[#d93838] px-1 font-mono-num text-[8px] font-bold leading-tight text-white">
              {rank}
            </span>
          </div>
          <div className="min-w-0 skew-x-[10deg]">
            <div className="flex items-center gap-1.5">
              <span className="max-w-[118px] truncate text-xs font-bold tracking-wide text-white sm:max-w-[148px] sm:text-[13px]">
                {playerName}
              </span>
              <span className="hidden bg-[#1e160a] px-1 py-0.5 font-mono-num text-[8px] font-bold text-[#f5c85c] sm:inline">
                LV.{rank}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <div className="h-1 w-20 overflow-hidden bg-white/15 sm:w-28">
                <div
                  className="h-full bg-gradient-to-r from-[#f5b841] to-[#ffdf7e]"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
              <span className="hidden text-[9px] font-semibold uppercase tracking-wider text-[#cbd5e1]/85 sm:inline">
                {rankName}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[8px] font-bold tracking-[0.14em] uppercase leading-none">
              <span style={{ color: rankTierColor }}>
                {rankTierLabel || rankName}
              </span>
              {activeTitle && (
                <span className="hidden text-[#cbd5e1]/80 sm:inline">· {activeTitle}</span>
              )}
            </div>
          </div>
        </button>

        {/* Compact angled Free Fire Meta Hub triggers (Pass / Events / Royale / Rank) */}
        <div className="hidden items-center gap-1 sm:flex">
          <button
            type="button"
            onClick={() => onOpenModal('ff_pass')}
            title="Horror Pass"
            className="relative flex h-8 -skew-x-[10deg] items-center gap-1 border border-[#f5b841]/45 bg-[#120e07]/84 px-2 text-[9px] font-black tracking-wider text-[#ffd873] uppercase hover:border-[#ffd266]"
          >
            <span className="flex skew-x-[10deg] items-center gap-1">
              <Crown className="h-3 w-3" />
              <span className="hidden md:inline">Pass</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('ff_events')}
            title="Daily Events & Check-In"
            className="relative flex h-8 -skew-x-[10deg] items-center gap-1 border border-emerald-400/45 bg-[#081713]/84 px-2 text-[9px] font-black tracking-wider text-emerald-200 uppercase hover:border-emerald-300"
          >
            <span className="flex skew-x-[10deg] items-center gap-1">
              <Target className="h-3 w-3" />
              <span className="hidden md:inline">Events</span>
              {claimableCount > 0 && (
                <span className="ml-0.5 bg-[#f5b841] px-1 font-mono-num text-[8px] font-black text-[#090b0f]">
                  {claimableCount}
                </span>
              )}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('ff_royale')}
            title="Ghost Core Luck Royale"
            className="flex h-8 -skew-x-[10deg] items-center gap-1 border border-[#c084fc]/50 bg-[#150c1f]/84 px-2 text-[9px] font-black tracking-wider text-purple-200 uppercase hover:border-purple-300"
          >
            <span className="flex skew-x-[10deg] items-center gap-1">
              <Gift className="h-3 w-3" />
              <span className="hidden md:inline">Royale</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('ff_rank')}
            title="Rank & Titles"
            className="flex h-8 -skew-x-[10deg] items-center gap-1 border border-white/22 bg-[#080c12]/84 px-2 text-[9px] font-black tracking-wider text-white uppercase hover:border-[#f5b841]/70"
          >
            <span className="flex skew-x-[10deg] items-center gap-1">
              <Shield className="h-3 w-3" style={{ color: rankTierColor }} />
              <span className="hidden md:inline">Rank</span>
            </span>
          </button>
        </div>
      </div>

      {/* ==================== TOP-RIGHT: FLOATING ANGLED CURRENCY & UTILITY STRIP ==================== */}
      <div className="pointer-events-auto fixed top-2.5 right-2.5 z-20 flex items-center gap-1.5 sm:top-3 sm:right-4 sm:gap-2">
        <div className="flex -skew-x-[10deg] items-center gap-1.5 border border-[#7fe4f2]/30 bg-[#080c12]/80 px-2.5 py-1.5 font-mono-num text-xs shadow-[0_4px_12px_rgba(0,0,0,0.4)]">
          <span className="flex skew-x-[10deg] items-center gap-1.5">
            <Diamond className="h-3.5 w-3.5 text-[#7fe4f2]" />
            <span className="font-bold text-white">{diamondWallet}</span>
          </span>
        </div>
        <div className="flex -skew-x-[10deg] items-center gap-1.5 border border-[#f5b841]/35 bg-[#080c12]/80 px-2.5 py-1.5 font-mono-num text-xs shadow-[0_4px_12px_rgba(0,0,0,0.4)]">
          <span className="flex skew-x-[10deg] items-center gap-1.5">
            <Zap className="h-3.5 w-3.5 text-[#f5b841]" />
            <span className="font-bold text-[#ffd873]">{ghostCores}</span>
          </span>
        </div>
        <button
          type="button"
          onClick={handleOpenInvite}
          aria-label="Squad Friends"
          title="Friends"
          className="flex h-8 w-8 -skew-x-[10deg] items-center justify-center border border-white/18 bg-[#080c12]/80 text-[#e2e8f0] hover:border-[#f5b841]/70 hover:text-white sm:h-9 sm:w-9"
        >
          <Users className="h-4 w-4 skew-x-[10deg]" />
        </button>
        <button
          type="button"
          onClick={() => onOpenModal('settings')}
          aria-label="Settings"
          title="Settings"
          className="flex h-8 w-8 -skew-x-[10deg] items-center justify-center border border-white/18 bg-[#080c12]/80 text-[#e2e8f0] hover:border-[#f5b841]/70 hover:text-white sm:h-9 sm:w-9"
        >
          <Settings className="h-4 w-4 skew-x-[10deg]" />
        </button>
      </div>

      {/* ==================== LEFT FLOATING DOCK (COMPACT SOCIAL / SQUAD) ==================== */}
      <aside className="pointer-events-auto fixed top-[68px] left-2.5 z-20 flex w-[112px] flex-col gap-1 sm:top-1/2 sm:left-4 sm:w-[132px] sm:-translate-y-1/2 sm:gap-1.5">
        <button
          type="button"
          onClick={handleOpenInvite}
          className="flex h-7 -skew-x-[10deg] items-center gap-2 border-l-2 border-[#f5b841]/80 bg-[#080c12]/76 px-2.5 text-left text-[10px] font-bold tracking-[0.1em] text-[#f1f5f9] uppercase transition-colors hover:bg-[#161b24]/92 sm:h-9 sm:text-[11px]"
        >
          <span className="flex skew-x-[10deg] items-center gap-2">
            <Users className="h-3.5 w-3.5 shrink-0 text-[#f5b841]" />
            <span>Friends</span>
          </span>
        </button>

        <button
          type="button"
          onClick={handleOpenInvite}
          className="flex h-7 -skew-x-[10deg] items-center gap-2 border-l-2 border-emerald-400/80 bg-[#080c12]/76 px-2.5 text-left text-[10px] font-bold tracking-[0.1em] text-[#f1f5f9] uppercase transition-colors hover:bg-[#10201a]/92 sm:h-9 sm:text-[11px]"
        >
          <span className="flex skew-x-[10deg] items-center gap-2">
            <UserPlus className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
            <span>Invite</span>
          </span>
        </button>

        <div className="-skew-x-[10deg] border-l-2 border-white/30 bg-[#080c12]/78 px-2.5 py-1.5">
          <div className="skew-x-[10deg]">
            <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-wider text-[#94a3b8]">
              <span>Team</span>
              <span className="font-mono-num text-[#f5c85c]">
                {squadRoom ? `${squadRoom.members.length}/${squadRoom.maxPlayers}` : '1/4'}
              </span>
            </div>
            {squadRoom ? (
              <div className="mt-1 space-y-1">
                <button
                  type="button"
                  onClick={() => void copyText(squadRoom.roomCode, 'code')}
                  className="flex w-full items-center justify-between bg-[#1b150b] px-1.5 py-0.5 font-mono-num text-[10px] font-bold tracking-wider text-[#ffd873]"
                >
                  <span>{squadRoom.roomCode}</span>
                  {copiedCode ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                </button>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={voiceActive ? onToggleVoiceMute : onToggleVoice}
                    className={`flex h-6 flex-1 items-center justify-center gap-1 text-[9px] font-semibold ${
                      voiceActive && !voiceMuted
                        ? 'bg-[#0e2d22] text-emerald-200'
                        : 'bg-[#121720] text-[#cbd5e1]'
                    }`}
                  >
                    {voiceActive && !voiceMuted ? <Mic className="h-2.5 w-2.5" /> : <MicOff className="h-2.5 w-2.5" />}
                    <span>{voiceActive ? (voiceMuted ? 'M' : `${voicePeerCount}`) : 'Mic'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChatOpen((v) => !v)}
                    aria-label="Toggle squad chat"
                    className="flex h-6 w-6 items-center justify-center bg-[#121720] text-[#cbd5e1] hover:text-white"
                  >
                    <MessageSquare className="h-2.5 w-2.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onLeaveRoom}
                    aria-label="Leave squad"
                    className="flex h-6 w-6 items-center justify-center bg-[#121720] text-[#94a3b8] hover:text-red-300"
                  >
                    <LogOut className="h-2.5 w-2.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-0.5 text-[9px] font-medium text-[#8b98aa]">Solo</div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenModal('multiplayer')}
          className="flex h-7 -skew-x-[10deg] items-center gap-2 border-l-2 border-white/25 bg-[#080c12]/72 px-2.5 text-left text-[10px] font-bold tracking-[0.1em] text-[#cbd5e1] uppercase transition-colors hover:bg-[#161b24]/92 hover:text-white sm:h-9 sm:text-[11px]"
        >
          <span className="flex skew-x-[10deg] items-center gap-2">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#94a3b8]" />
            <span>Recent</span>
          </span>
        </button>

        {/* Compact Pass/Events/Royale/Rank shortcut on narrow portrait screens */}
        <div className="grid grid-cols-2 gap-1 sm:hidden">
          <button
            type="button"
            onClick={() => onOpenModal('ff_pass')}
            className="flex h-6 -skew-x-[10deg] items-center justify-center gap-1 border border-[#f5b841]/45 bg-[#120e07]/84 text-[8px] font-bold text-[#ffd873] uppercase"
          >
            <span className="skew-x-[10deg]">Pass</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('ff_events')}
            className="flex h-6 -skew-x-[10deg] items-center justify-center gap-1 border border-emerald-400/45 bg-[#081713]/84 text-[8px] font-bold text-emerald-200 uppercase"
          >
            <span className="skew-x-[10deg]">Events{claimableCount > 0 ? ` ${claimableCount}` : ''}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('ff_royale')}
            className="flex h-6 -skew-x-[10deg] items-center justify-center gap-1 border border-[#c084fc]/50 bg-[#150c1f]/84 text-[8px] font-bold text-purple-200 uppercase"
          >
            <span className="skew-x-[10deg]">Royale</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('ff_rank')}
            className="flex h-6 -skew-x-[10deg] items-center justify-center gap-1 border border-white/20 bg-[#080c12]/84 text-[8px] font-bold text-white uppercase"
          >
            <span className="skew-x-[10deg]">Rank</span>
          </button>
        </div>
      </aside>

      {/* ==================== RIGHT FLOATING DOCK (ICONIC ANGLED FREE FIRE NAV) ==================== */}
      <aside className="pointer-events-auto fixed top-12 right-2.5 z-20 flex w-[124px] flex-col gap-1 sm:top-16 sm:right-4 sm:w-[146px] sm:gap-1.5">
        <button
          type="button"
          onClick={() => onOpenCharacterTab('survivors')}
          className="flex h-7 -skew-x-[10deg] items-center justify-between border-r-2 border-[#f5b841] bg-[#080c12]/80 px-2.5 text-left text-[10px] font-bold tracking-[0.1em] text-white uppercase transition-colors hover:bg-[#19150b]/92 sm:h-9 sm:text-[11px]"
        >
          <span className="flex min-w-0 skew-x-[10deg] items-center gap-2">
            <User className="h-3.5 w-3.5 shrink-0 text-[#f5b841]" />
            <span className="min-w-0 truncate">
              <span className="block leading-none">Character</span>
              <span className="block truncate text-[8px] font-medium tracking-normal text-[#f5c85c]/80">
                {selectedCharName}
              </span>
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenCharacterTab('survivors')}
          className="flex h-7 -skew-x-[10deg] items-center gap-2 border-r-2 border-white/30 bg-[#080c12]/76 px-2.5 text-left text-[10px] font-bold tracking-[0.1em] text-[#e2e8f0] uppercase transition-colors hover:border-[#f5b841]/70 hover:bg-[#151b26]/92 hover:text-white sm:h-9 sm:text-[11px]"
        >
          <span className="flex skew-x-[10deg] items-center gap-2">
            <Shirt className="h-3.5 w-3.5 shrink-0 text-[#cbd5e1]" />
            <span>Wardrobe</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenModal('weapons')}
          className="flex h-7 -skew-x-[10deg] items-center gap-2 border-r-2 border-[#e14b4b]/80 bg-[#080c12]/76 px-2.5 text-left text-[10px] font-bold tracking-[0.1em] text-[#e2e8f0] uppercase transition-colors hover:border-[#f5b841] hover:bg-[#1e1214]/92 hover:text-white sm:h-9 sm:text-[11px]"
        >
          <span className="flex skew-x-[10deg] items-center gap-2">
            <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#ef6868]" />
            <span>Armory</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenModal('inventory')}
          className="flex h-7 -skew-x-[10deg] items-center gap-2 border-r-2 border-white/30 bg-[#080c12]/76 px-2.5 text-left text-[10px] font-bold tracking-[0.1em] text-[#e2e8f0] uppercase transition-colors hover:border-[#f5b841]/70 hover:bg-[#151b26]/92 hover:text-white sm:h-9 sm:text-[11px]"
        >
          <span className="flex skew-x-[10deg] items-center gap-2">
            <Backpack className="h-3.5 w-3.5 shrink-0 text-[#cbd5e1]" />
            <span>Inventory</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenCharacterTab('upgrades')}
          className="flex h-7 -skew-x-[10deg] items-center gap-2 border-r-2 border-[#f5b841]/60 bg-[#080c12]/76 px-2.5 text-left text-[10px] font-bold tracking-[0.1em] text-[#f5c85c] uppercase transition-colors hover:border-[#f5b841] hover:bg-[#1a150b]/92 sm:h-9 sm:text-[11px]"
        >
          <span className="flex skew-x-[10deg] items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#f5b841]" />
            <span>Upgrades</span>
          </span>
        </button>
      </aside>

      {/* ==================== BOTTOM-LEFT: COMPACT CHAT TICKER + MIC + REGION ==================== */}
      <div className="pointer-events-auto fixed bottom-2.5 left-2.5 z-20 flex flex-col gap-1.5 sm:bottom-3.5 sm:left-4">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (squadRoom) setChatOpen((v) => !v);
              else handleOpenInvite();
            }}
            className="flex h-8 max-w-[205px] -skew-x-[8deg] items-center gap-2 border border-white/15 bg-[#080c12]/78 px-2.5 text-left text-[10px] text-[#cbd5e1] hover:border-[#f5b841]/60 hover:text-white sm:max-w-[260px]"
          >
            <span className="flex min-w-0 skew-x-[8deg] items-center gap-1.5">
              <MessageSquare className="h-3 w-3 shrink-0 text-[#f5b841]" />
              <span className="truncate">
                {latestChat
                  ? `${latestChat.playerName}: ${latestChat.text}`
                  : squadRoom
                    ? `Squad chat · ${squadRoom.roomCode}`
                    : 'Tap to create squad or chat'}
              </span>
            </span>
          </button>

          {squadRoom && (
            <button
              type="button"
              onClick={voiceActive ? onToggleVoiceMute : onToggleVoice}
              aria-label="Toggle microphone"
              className={`flex h-8 w-8 -skew-x-[8deg] items-center justify-center border ${
                voiceActive && !voiceMuted
                  ? 'border-emerald-400/60 bg-[#0b261c]/90 text-emerald-200'
                  : 'border-white/18 bg-[#080c12]/80 text-[#cbd5e1]'
              }`}
            >
              <span className="skew-x-[8deg]">
                {voiceActive && !voiceMuted ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
              </span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 pl-1 text-[10px] font-semibold tracking-wider text-[#cbd5e1]/90 uppercase drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          <Globe className="h-3 w-3 text-[#94a3b8]" />
          <span>BD / Asia</span>
          <span aria-hidden="true" className="text-white/30">·</span>
          <span className={connected ? 'text-emerald-300' : 'text-[#f5c85c]'}>
            {connected ? `Live (${onlineCount})` : 'Offline'}
          </span>
        </div>
      </div>

      {/* ==================== BOTTOM-RIGHT: SIGNATURE FREE FIRE HERO STACK ==================== */}
      <div className="pointer-events-auto fixed right-2.5 bottom-2 z-20 flex w-[184px] flex-col gap-1 sm:right-4 sm:bottom-3.5 sm:w-[228px] sm:gap-1.5">
        {/* 1. Compact Angled Mode Selector Card with 16:9 Thumbnail */}
        <button
          type="button"
          onClick={() => onOpenModal('modes')}
          className="group relative -skew-x-[8deg] overflow-hidden border border-[#f5b841]/55 bg-[#080c12]/90 text-left shadow-[0_6px_20px_rgba(0,0,0,0.55)] transition-colors hover:border-[#ffd266]"
        >
          <div className="relative h-11 w-full sm:h-14">
            <img
              src={modePreview}
              alt={modeTitle}
              className="h-full w-full skew-x-[8deg] scale-[1.12] object-cover opacity-88 transition-transform duration-300 group-hover:scale-[1.18]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#06080d]/88 via-[#06080d]/42 to-[#06080d]/72" />
            <div className="absolute inset-0 flex skew-x-[8deg] items-center justify-between px-3">
              <div className="min-w-0">
                <div className="text-[8px] font-bold tracking-[0.2em] text-[#f5c85c] uppercase">
                  {squadRoom ? `Squad · ${squadRoom.members.length}/4` : 'Mode'}
                </div>
                <div className="truncate font-display text-xs font-bold tracking-wide text-white sm:text-sm">
                  {modeTitle}
                </div>
              </div>
              <span className="flex shrink-0 items-center gap-0.5 bg-black/55 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#ffd873]">
                Change
                <ChevronRight className="h-3 w-3" />
              </span>
            </div>
          </div>
        </button>

        {/* 2. Quick Compact Invite + Ready Row */}
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={handleOpenInvite}
            className="flex h-7 flex-1 -skew-x-[10deg] items-center justify-center gap-1 border border-[#f5b841]/45 bg-[#120e07]/88 text-[10px] font-bold uppercase tracking-wider text-[#ffd873] hover:border-[#ffd266] sm:h-8"
          >
            <span className="flex skew-x-[10deg] items-center gap-1">
              <UserPlus className="h-3 w-3" />
              Invite
            </span>
          </button>
          <button
            type="button"
            onClick={onToggleReady}
            className={`flex h-7 flex-1 -skew-x-[10deg] items-center justify-center gap-1 border text-[10px] font-bold uppercase tracking-wider transition-colors sm:h-8 ${
              isReady
                ? 'border-emerald-400 bg-[#0c261d]/92 text-emerald-200'
                : 'border-white/25 bg-[#0c1118]/88 text-white hover:border-[#f5b841]'
            }`}
          >
            <span className="flex skew-x-[10deg] items-center gap-1">
              <Check className="h-3 w-3" />
              {isReady ? 'Ready' : 'Ready Up'}
            </span>
          </button>
        </div>

        {/* 3. MASSIVE Slanted Free Fire Gold/Amber-Crimson START Button */}
        {isHost ? (
          <button
            type="button"
            onClick={onStartMatch}
            className="group relative flex h-11 w-full -skew-x-[10deg] items-center justify-center overflow-hidden border border-[#ffe18a]/80 bg-gradient-to-r from-[#f5b841] via-[#e29a24] to-[#c9332b] shadow-[0_8px_28px_rgba(245,184,65,0.34)] transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] sm:h-14"
          >
            <span className="pointer-events-none absolute top-0 left-0 h-full w-6 -translate-x-2 bg-white/18 skew-x-[18deg]" />
            <span className="flex skew-x-[10deg] items-center gap-2 font-display text-lg font-black tracking-[0.22em] text-[#090b0f] uppercase drop-shadow-[0_1px_0_rgba(255,255,255,0.35)] sm:text-xl">
              <Play className="h-5 w-5 fill-current" />
              Start
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleReady}
            className={`flex h-11 w-full -skew-x-[10deg] items-center justify-center border font-display text-base font-black tracking-[0.18em] uppercase shadow-[0_8px_24px_rgba(0,0,0,0.45)] sm:h-14 sm:text-lg ${
              isReady
                ? 'border-emerald-300 bg-gradient-to-r from-[#10b981] to-[#059669] text-[#06150f]'
                : 'border-[#ffe18a]/75 bg-gradient-to-r from-[#f5b841] to-[#d97706] text-[#090b0f]'
            }`}
          >
            <span className="flex skew-x-[10deg] items-center gap-2">
              <Check className="h-5 w-5" />
              {isReady ? 'Waiting Host' : 'Ready Up'}
            </span>
          </button>
        )}
      </div>

      {/* Inline errors (room / mic) */}
      {(roomError || voiceError) && (
        <div className="pointer-events-auto fixed top-16 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 border border-red-500/60 bg-[#1a0b0b]/96 px-3.5 py-1.5 text-xs text-red-200">
          <span>{roomError || voiceError}</span>
          <button type="button" onClick={onClearError} aria-label="Dismiss error" className="hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Compact Squad Chat Drawer */}
      {chatOpen && squadRoom && (
        <div className="pointer-events-auto fixed bottom-20 left-3 z-30 w-72 border border-[#f5b841]/35 bg-[#090c11]/96 p-2.5 sm:left-4">
          <div className="mb-1.5 flex items-center justify-between border-b border-white/10 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#cbd5e1]">
            <span>Squad Chat · {squadRoom.roomCode}</span>
            <button type="button" onClick={() => setChatOpen(false)} aria-label="Close chat">
              <X className="h-3.5 w-3.5 text-[#94a3b8] hover:text-white" />
            </button>
          </div>
          <div className="horror-scroll max-h-28 space-y-1 text-[11px]">
            {chatMessages.length === 0 ? (
              <div className="py-2 text-center text-[#64748b]">No squad messages yet</div>
            ) : (
              chatMessages.slice(-20).map((m) => (
                <div key={m.id} className="leading-snug text-[#e2e8f0]">
                  <span className="font-semibold text-[#f5c85c]">{m.playerName}: </span>
                  <span>{m.text}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleChatSubmit} className="mt-2 flex gap-1.5">
            <input
              type="text"
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value.slice(0, 120))}
              placeholder="Message squad..."
              className="h-8 flex-1 border border-white/15 bg-[#0e1218] px-2 text-xs text-white focus:border-[#f5b841]/70 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="flex h-8 w-8 items-center justify-center border border-white/20 bg-[#171d26] text-white hover:border-[#f5b841]/70"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* ==================== INVITE FRIENDS / ROOM MODAL ==================== */}
      {inviteDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Invite Friends and Squad Room"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInviteDrawerOpen(false);
          }}
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3"
        >
          <div className="w-full max-w-md border border-[#f5b841]/35 bg-[#090c11] p-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display text-base font-semibold tracking-wide text-white uppercase">
                  Squad Room & Invite Friends
                </h3>
                <p className="text-[11px] text-[#94a3b8]">
                  Share your 6-character code or link so real friends join your 4-slot podium.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInviteDrawerOpen(false)}
                aria-label="Close invite dialog"
                className="flex h-9 w-9 items-center justify-center border border-white/15 text-[#cbd5e1] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              {squadRoom ? (
                <div className="border border-[#f5b841]/40 bg-[#141009] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#f5c85c]">
                      Active Room Code
                    </span>
                    <span className="font-mono-num text-[10px] text-[#cbd5e1]">
                      {squadRoom.members.length}/{squadRoom.maxPlayers} Joined
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="font-mono-num text-xl font-bold tracking-[0.22em] text-white">
                      {squadRoom.roomCode}
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void copyText(squadRoom.roomCode, 'code')}
                        className="flex items-center gap-1 border border-white/20 bg-[#0b0f15] px-2.5 py-1.5 text-[11px] font-medium text-white hover:border-[#f5b841]"
                      >
                        {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedCode ? 'Copied' : 'Code'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyText(buildInviteUrl(), 'link')}
                        className="flex items-center gap-1 bg-[#c23030] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#a62626]"
                      >
                        {copiedLink ? <Check className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
                        {copiedLink ? 'Link Copied' : 'Copy Link'}
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1 border-t border-white/10 pt-2">
                    {squadRoom.members.map((m) => (
                      <div key={m.playerId} className="flex items-center justify-between text-[11px]">
                        <span className="flex items-center gap-1.5 text-white">
                          <span className="font-mono-num text-[#7e8b9d]">P{m.slotIndex + 1}</span>
                          {m.playerId === squadRoom.hostId && <Crown className="h-3 w-3 text-[#f5b841]" />}
                          <span>{m.playerName}</span>
                        </span>
                        <span className="text-[#94a3b8]">
                          {CHARACTER_MAP[m.characterId]?.name ?? m.characterId} ·{' '}
                          <span className={m.ready ? 'text-emerald-300' : 'text-[#f5c85c]'}>
                            {m.playerId === squadRoom.hostId ? 'HOST' : m.ready ? 'READY' : 'WAIT'}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!connected}
                    onClick={onCreateRoom}
                    className="flex h-10 items-center justify-center gap-1.5 border border-[#f5b841]/50 bg-[#17120a] font-semibold text-[#ffd873] disabled:opacity-45"
                  >
                    <Plus className="h-4 w-4" /> Create Room
                  </button>
                  <button
                    type="button"
                    disabled={!connected}
                    onClick={onMatchmake}
                    className="flex h-10 items-center justify-center gap-1.5 border border-emerald-500/45 bg-[#0a1d17] font-semibold text-emerald-200 disabled:opacity-45"
                  >
                    <Users className="h-4 w-4" /> Random Squad
                  </button>
                </div>
              )}

              <form onSubmit={handleJoinSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                  placeholder="Enter 6-char room code"
                  maxLength={6}
                  className="h-10 flex-1 border border-white/20 bg-[#0d1117] px-3 font-mono-num text-xs uppercase tracking-widest text-white placeholder:text-[#64748b] focus:border-[#f5b841] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!connected || codeInput.length < 4}
                  className="h-10 border border-white/25 bg-[#1a212b] px-4 text-xs font-semibold text-white hover:border-[#f5b841] disabled:opacity-45"
                >
                  Join Room
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
