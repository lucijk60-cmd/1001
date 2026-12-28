import React, { useRef, useState } from 'react';
import {
  Backpack,
  Check,
  ChevronRight,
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
  Server,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingBag,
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
import { getTeamCapacityForMode } from '../game/constants';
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
  onCreateRoom: (overrideMode?: GameModeId) => void;
  onJoinRoomByCode: (code: string) => void;
  onMatchmake: (overrideMode?: GameModeId) => void;
  onQuickModeChange: (modeId: 'br_solo' | 'br_duo' | 'br_squad') => void;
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
  onQuickModeChange,
  onLeaveRoom,
  onToggleReady,
  onStartMatch,
  onToggleVoice,
  onToggleVoiceMute,
  onSendChat,
  onClearError,
  onRotateLobby,
  rankTierLabel,
  activeTitle,
  claimableCount = 0,
}) => {
  const [inviteDrawerOpen, setInviteDrawerOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [chatDraft, setChatDraft] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const dragPointerIdRef = useRef<number | null>(null);
  const lastDragXRef = useRef<number>(0);

  const connected = mpStatus === 'connected';
  const hasRemoteSquad = Boolean(squadRoom && squadRoom.members.length > 1);
  const isHost = !squadRoom || (Boolean(localPlayerId) && squadRoom.hostId === localPlayerId);
  const localMember = squadRoom?.members.find((m) => m.playerId === localPlayerId) ?? null;
  const isReady = squadRoom ? Boolean(localMember?.ready) : localReadySolo;
  const teamCap: 1 | 2 | 4 = squadRoom
    ? (squadRoom.maxPlayers <= 1 ? 1 : squadRoom.maxPlayers <= 2 ? 2 : 4)
    : getTeamCapacityForMode(selectedMode);
  const teamMemberCount = squadRoom ? squadRoom.members.length : 1;
  const teamLabel = teamCap === 1 ? 'Solo' : teamCap === 2 ? 'Duo' : 'Squad';
  const activeQuickMode: 'br_solo' | 'br_duo' | 'br_squad' =
    teamCap === 1 ? 'br_solo' : teamCap === 2 ? 'br_duo' : 'br_squad';
  const modeTitle = getModeDisplayTitle(selectedMode);
  const modePreview = getModePreviewImage(selectedMode);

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
    if (!squadRoom && connected && teamCap > 1) {
      onCreateRoom(teamCap === 2 ? 'br_duo' : 'br_squad');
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

  const fallbackX = hasRemoteSquad ? [26, 42, 58, 74] : [50, 31, 69, 80];

  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden select-none"
      style={{ zIndex: 'var(--z-lobby)' }}
    >
      {/* Subtle full-bleed cinematic edge scrims keeping the 3D scene open */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-24 bg-gradient-to-b from-[#06080b]/78 via-[#06080b]/25 to-transparent" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#06080b]/84 via-[#06080b]/28 to-transparent" />
      <div className="pointer-events-none fixed inset-y-0 left-0 w-36 bg-gradient-to-r from-[#06080b]/45 to-transparent" />
      <div className="pointer-events-none fixed inset-y-0 right-0 w-44 bg-gradient-to-l from-[#06080b]/50 to-transparent" />

      {/* Interactive 3D Drag-to-Spin Layer */}
      <div
        role="application"
        aria-label="Drag horizontally to rotate survivor"
        onPointerDown={handleSpinPointerDown}
        onPointerMove={handleSpinPointerMove}
        onPointerUp={handleSpinPointerEnd}
        onPointerCancel={handleSpinPointerEnd}
        className="pointer-events-auto fixed inset-0 z-[8] cursor-grab touch-none active:cursor-grabbing"
      />

      {/* 3D World-Space Player Slot Anchors (Real Players Only) */}
      <div className="pointer-events-none fixed inset-0 z-[11]">
        {[0, 1, 2, 3].map((slotIdx) => {
          const proj = projectedSlots.find((s) => s.slotIndex === slotIdx);
          const xPct = proj && proj.visible ? proj.xPct : fallbackX[slotIdx];
          const headYPct = proj && proj.visible ? Math.max(13, Math.min(44, proj.yHeadPct - 2.5)) : 21;
          const feetYPct = proj && proj.visible ? Math.max(58, Math.min(86, proj.yFeetPct + 1.5)) : 79;
          const inviteYPct =
            proj && proj.visible
              ? Math.max(38, Math.min(64, (proj.yHeadPct + proj.yFeetPct) * 0.5))
              : 54;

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

          if (!member && slotIdx >= teamCap) return null;
          if (!hasRemoteSquad && teamCap === 4 && slotIdx === 3) return null;

          return (
            <React.Fragment key={slotIdx}>
              {member ? (
                <>
                  <div
                    style={{ left: `${xPct}%`, top: `${headYPct}%` }}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
                  >
                    <div className="flex flex-col items-center">
                      <div className="flex items-center gap-1.5 whitespace-nowrap border border-white/15 bg-[#080a0e]/85 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#eceef2]">
                        {slotHost && <Crown className="h-3 w-3 shrink-0 text-[#cbd5e1]" aria-label="Host" />}
                        <span className="max-w-[120px] truncate">{member.playerName}</span>
                      </div>
                      <span
                        className={`mt-0.5 text-[9px] font-medium tracking-[0.16em] uppercase drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                          member.ready ? 'text-[#d1e7dd]' : 'text-[#9aa3b2]'
                        }`}
                      >
                        {slotHost
                          ? member.ready
                            ? 'Host · Ready'
                            : 'Host'
                          : member.ready
                            ? 'Ready'
                            : 'Waiting'}
                      </span>
                    </div>
                  </div>

                  <div
                    style={{ left: `${xPct}%`, top: `${feetYPct}%` }}
                    className="pointer-events-none absolute -translate-x-1/2 whitespace-nowrap text-[9px] font-mono-num tracking-[0.18em] text-[#eceef2]/60 uppercase drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
                  >
                    {hasRemoteSquad ? `P${slotIdx + 1}` : 'Drag to Rotate'}
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenInvite}
                  style={{ left: `${xPct}%`, top: `${inviteYPct}%` }}
                  className="pointer-events-auto group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 transition-transform duration-150 hover:scale-105 active:scale-95"
                >
                  <span className="flex h-9 w-9 items-center justify-center border border-white/25 bg-[#0b0e13]/80 text-[#cbd5e1] transition-colors group-hover:border-[#b82929]/80 group-hover:text-white">
                    <Plus className="h-4 w-4" />
                  </span>
                  <span className="bg-[#080a0e]/80 px-1.5 py-0.5 text-[9px] font-semibold tracking-[0.14em] text-[#cbd5e1] uppercase group-hover:text-white">
                    Invite
                  </span>
                </button>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Top-Left: Compact Profile Card + Restrained Progression Tabs */}
      <div className="safe-top-left pointer-events-auto fixed z-20 flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => onOpenModal('profile')}
          className="flex items-center gap-2 border border-white/14 bg-[#0b0e13]/88 py-1 pr-2.5 pl-1.5 text-left transition-colors hover:border-[#94a3b8]/45 sm:gap-2.5 sm:py-1.5 sm:pr-3 sm:pl-2 [@media(max-height:520px)]:py-1"
        >
          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center border border-white/18 bg-[#141922] font-display text-xs font-semibold text-[#eceef2] sm:h-10 sm:w-10 [@media(max-height:520px)]:h-7 [@media(max-height:520px)]:w-7">
            {initials}
            <span className="absolute -right-1 -bottom-1 bg-[#9b2121] px-1 font-mono-num text-[8px] font-bold leading-tight text-white">
              {rank}
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="max-w-[100px] truncate text-xs font-semibold text-[#eceef2] sm:max-w-[144px] sm:text-[13px] [@media(max-height:520px)]:text-[11px]">
                {playerName}
              </span>
              <span className="hidden font-mono-num text-[9px] text-[#9aa3b2] sm:inline">
                Lv.{rank}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 sm:mt-1">
              <div className="h-1 w-16 overflow-hidden bg-white/12 sm:w-24">
                <div className="h-full bg-[#b82929]" style={{ width: `${xpPct}%` }} />
              </div>
              <span className="hidden truncate text-[9px] text-[#9aa3b2] lg:inline">
                {rankTierLabel || rankName}
                {activeTitle ? ` · ${activeTitle}` : ''}
              </span>
            </div>
          </div>
        </button>

        {/* Progression Triggers — Unified Charcoal & Steel */}
        <div className="hidden items-center gap-1 sm:flex">
          <button
            type="button"
            onClick={() => onOpenModal('ff_pass')}
            className="flex h-8 items-center gap-1.5 border border-white/14 bg-[#0b0e13]/84 px-2 text-[10px] font-semibold tracking-wider text-[#cbd5e1] uppercase transition-colors hover:border-[#94a3b8]/45 hover:text-white sm:h-9 sm:px-2.5 [@media(max-height:520px)]:h-8"
          >
            <Crown className="h-3.5 w-3.5 text-[#9aa3b2]" />
            <span className="hidden md:inline">Pass</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('ff_events')}
            className="flex h-8 items-center gap-1.5 border border-white/14 bg-[#0b0e13]/84 px-2 text-[10px] font-semibold tracking-wider text-[#cbd5e1] uppercase transition-colors hover:border-[#94a3b8]/45 hover:text-white sm:h-9 sm:px-2.5 [@media(max-height:520px)]:h-8"
          >
            <Target className="h-3.5 w-3.5 text-[#9aa3b2]" />
            <span className="hidden md:inline">Events</span>
            {claimableCount > 0 && (
              <span className="bg-[#9b2121] px-1 font-mono-num text-[9px] font-bold text-white">
                {claimableCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('ff_royale')}
            className="flex h-8 items-center gap-1.5 border border-white/14 bg-[#0b0e13]/84 px-2 text-[10px] font-semibold tracking-wider text-[#cbd5e1] uppercase transition-colors hover:border-[#94a3b8]/45 hover:text-white sm:h-9 sm:px-2.5 [@media(max-height:520px)]:h-8"
          >
            <Gift className="h-3.5 w-3.5 text-[#9aa3b2]" />
            <span className="hidden md:inline">Vault</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('ff_rank')}
            className="flex h-8 items-center gap-1.5 border border-white/14 bg-[#0b0e13]/84 px-2 text-[10px] font-semibold tracking-wider text-[#cbd5e1] uppercase transition-colors hover:border-[#94a3b8]/45 hover:text-white sm:h-9 sm:px-2.5 [@media(max-height:520px)]:h-8"
          >
            <Shield className="h-3.5 w-3.5 text-[#9aa3b2]" />
            <span className="hidden md:inline">Rank</span>
          </button>
        </div>
      </div>

      {/* Top-Right: Wallets + Account + Settings (Zero duplicate Social button) */}
      <div className="safe-top-right pointer-events-auto fixed z-20 flex items-center gap-1 sm:gap-1.5">
        <div
          title="Diamonds (Extraction Currency)"
          className="flex h-8 items-center gap-1 border border-white/14 bg-[#0b0e13]/88 px-2 font-mono-num text-xs tabular-nums text-[#eceef2] sm:h-9 sm:gap-1.5 sm:px-2.5 [@media(max-height:520px)]:h-8"
        >
          <Diamond className="h-3.5 w-3.5 text-[#e2e8f0]" />
          <span className="font-semibold">{diamondWallet}</span>
        </div>
        <div
          title="Ghost Cores (Upgrades Currency)"
          className="flex h-8 items-center gap-1 border border-[#47c1d6]/25 bg-[#0b1318]/88 px-2 font-mono-num text-xs tabular-nums text-[#9ee8f3] sm:h-9 sm:gap-1.5 sm:px-2.5 [@media(max-height:520px)]:h-8"
        >
          <Zap className="h-3.5 w-3.5 text-[#47c1d6]" />
          <span className="font-semibold">{ghostCores}</span>
        </div>
        <button
          type="button"
          onClick={() => onOpenModal('account')}
          aria-label="Account"
          title="Account"
          className="flex h-8 w-8 items-center justify-center border border-white/14 bg-[#0b0e13]/88 text-[#cbd5e1] transition-colors hover:border-[#94a3b8]/45 hover:text-white sm:h-9 sm:w-9 [@media(max-height:520px)]:h-8 [@media(max-height:520px)]:w-8"
        >
          <ShieldCheck className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onOpenModal('settings')}
          aria-label="Settings"
          title="Settings"
          className="flex h-8 w-8 items-center justify-center border border-white/14 bg-[#0b0e13]/88 text-[#cbd5e1] transition-colors hover:border-[#94a3b8]/45 hover:text-white sm:h-9 sm:w-9 [@media(max-height:520px)]:h-8 [@media(max-height:520px)]:w-8"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>

      {/* Left Dock: Social & Team (anchored cleanly below profile on short landscape) */}
      <aside className="lobby-left-dock pointer-events-auto fixed top-[66px] left-2.5 z-20 flex w-[118px] flex-col gap-1 sm:top-1/2 sm:left-4 sm:w-[136px] sm:-translate-y-1/2 sm:gap-1.5">
        <button
          type="button"
          onClick={() => onOpenModal('social')}
          className="flex h-8 items-center gap-2 border border-white/14 bg-[#0b0e13]/84 px-2.5 text-left text-[10px] font-semibold tracking-wider text-[#eceef2] uppercase transition-colors hover:border-[#94a3b8]/45 sm:h-9 sm:text-[11px] [@media(max-height:520px)]:h-7 [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:text-[9px]"
        >
          <Users className="h-3.5 w-3.5 shrink-0 text-[#9aa3b2]" />
          <span>Friends</span>
        </button>

        <button
          type="button"
          onClick={handleOpenInvite}
          className="flex h-8 items-center gap-2 border border-white/14 bg-[#0b0e13]/84 px-2.5 text-left text-[10px] font-semibold tracking-wider text-[#eceef2] uppercase transition-colors hover:border-[#94a3b8]/45 sm:h-9 sm:text-[11px] [@media(max-height:520px)]:h-7 [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:text-[9px]"
        >
          <UserPlus className="h-3.5 w-3.5 shrink-0 text-[#9aa3b2]" />
          <span>Invite</span>
        </button>

        <div className="border border-white/14 bg-[#0b0e13]/84 px-2.5 py-2 [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1.5">
          <div className="flex items-center justify-between text-[9px] font-semibold tracking-wider text-[#9aa3b2] uppercase">
            <span>{teamLabel}</span>
            <span className="font-mono-num tabular-nums text-[#eceef2]">
              {teamMemberCount}/{teamCap}
            </span>
          </div>
          {squadRoom && (
            <div className="mt-1 space-y-1">
              <button
                type="button"
                onClick={() => void copyText(squadRoom.roomCode, 'code')}
                className="flex w-full items-center justify-between border border-white/12 bg-[#141922] px-1.5 py-0.5 font-mono-num text-[10px] font-semibold tracking-wider text-[#eceef2]"
              >
                <span>{squadRoom.roomCode}</span>
                {copiedCode ? <Check className="h-3 w-3 text-[#d1e7dd]" /> : <Copy className="h-3 w-3 text-[#9aa3b2]" />}
              </button>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={voiceActive ? onToggleVoiceMute : onToggleVoice}
                  className={`flex h-6 flex-1 items-center justify-center gap-1 border text-[9px] font-medium sm:h-7 ${
                    voiceActive && !voiceMuted
                      ? 'border-white/30 bg-[#182220] text-[#d1e7dd]'
                      : 'border-white/12 bg-[#12161e] text-[#cbd5e1]'
                  }`}
                >
                  {voiceActive && !voiceMuted ? <Mic className="h-3 w-3" /> : <MicOff className="h-3 w-3" />}
                  <span>{voiceActive ? (voiceMuted ? 'Muted' : `${voicePeerCount}`) : 'Mic'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChatOpen((v) => !v)}
                  aria-label="Toggle squad chat"
                  className="flex h-6 w-6 items-center justify-center border border-white/12 bg-[#12161e] text-[#cbd5e1] hover:text-white sm:h-7 sm:w-7"
                >
                  <MessageSquare className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  aria-label="Leave squad"
                  className="flex h-6 w-6 items-center justify-center border border-white/12 bg-[#12161e] text-[#9aa3b2] hover:text-[#e05858] sm:h-7 sm:w-7"
                >
                  <LogOut className="h-3 w-3" />
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpenModal('multiplayer')}
          className="flex h-8 items-center gap-2 border border-white/14 bg-[#0b0e13]/84 px-2.5 text-left text-[10px] font-semibold tracking-wider text-[#cbd5e1] uppercase transition-colors hover:border-[#94a3b8]/45 hover:text-white sm:h-9 sm:text-[11px] [@media(max-height:520px)]:h-7 [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:text-[9px]"
        >
          <Server className="h-3.5 w-3.5 shrink-0 text-[#9aa3b2]" />
          <span>Server</span>
        </button>

        {/* Compact mobile progression grid (only when top progression bar hidden <640px) */}
        <div className="grid grid-cols-2 gap-1 sm:hidden">
          <button
            type="button"
            onClick={() => onOpenModal('ff_pass')}
            className="flex h-7 items-center justify-center border border-white/14 bg-[#0b0e13]/86 text-[9px] font-semibold text-[#cbd5e1] uppercase"
          >
            Pass
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('ff_events')}
            className="flex h-7 items-center justify-center gap-1 border border-white/14 bg-[#0b0e13]/86 text-[9px] font-semibold text-[#cbd5e1] uppercase"
          >
            <span>Events</span>
            {claimableCount > 0 && <span className="text-[#e05858]">{claimableCount}</span>}
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('ff_royale')}
            className="flex h-7 items-center justify-center border border-white/14 bg-[#0b0e13]/86 text-[9px] font-semibold text-[#cbd5e1] uppercase"
          >
            Vault
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('ff_rank')}
            className="flex h-7 items-center justify-center border border-white/14 bg-[#0b0e13]/86 text-[9px] font-semibold text-[#cbd5e1] uppercase"
          >
            Rank
          </button>
        </div>
      </aside>

      {/* Right Dock: Loadout & Store (2-column grid anchored ABOVE Battle Royale cluster on short landscape) */}
      <aside className="lobby-right-dock pointer-events-auto fixed top-[58px] right-2.5 z-20 flex w-[124px] flex-col gap-1 sm:top-1/2 sm:right-4 sm:w-[144px] sm:-translate-y-1/2 sm:gap-1.5">
        <button
          type="button"
          onClick={() => onOpenCharacterTab('survivors')}
          className="lobby-char-btn flex h-9 items-center gap-2 border border-white/14 bg-[#0b0e13]/84 px-2.5 text-left text-[10px] font-semibold tracking-wider text-[#eceef2] uppercase transition-colors hover:border-[#94a3b8]/45 sm:h-10 sm:text-[11px]"
        >
          <User className="h-3.5 w-3.5 shrink-0 text-[#9aa3b2]" />
          <span className="min-w-0 truncate">
            <span className="block leading-none">Character</span>
            <span className="mt-0.5 block truncate text-[9px] font-normal tracking-normal text-[#9aa3b2] normal-case">
              {selectedCharName}
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenModal('weapons')}
          className="lobby-dock-item flex h-8 items-center gap-1.5 border border-white/14 bg-[#0b0e13]/84 px-2.5 text-left text-[10px] font-semibold tracking-wider text-[#eceef2] uppercase transition-colors hover:border-[#94a3b8]/45 sm:h-9 sm:gap-2 sm:text-[11px]"
        >
          <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#9aa3b2]" />
          <span className="truncate">Armory</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenModal('inventory')}
          className="lobby-dock-item flex h-8 items-center gap-1.5 border border-white/14 bg-[#0b0e13]/84 px-2.5 text-left text-[10px] font-semibold tracking-wider text-[#eceef2] uppercase transition-colors hover:border-[#94a3b8]/45 sm:h-9 sm:gap-2 sm:text-[11px]"
        >
          <Backpack className="h-3.5 w-3.5 shrink-0 text-[#9aa3b2]" />
          <span className="truncate">Inventory</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenCharacterTab('upgrades')}
          className="lobby-dock-item flex h-8 items-center gap-1.5 border border-white/14 bg-[#0b0e13]/84 px-2.5 text-left text-[10px] font-semibold tracking-wider text-[#eceef2] uppercase transition-colors hover:border-[#47c1d6]/45 sm:h-9 sm:gap-2 sm:text-[11px]"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#47c1d6]" />
          <span className="truncate">Upgrades</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenModal('shop')}
          className="lobby-dock-item flex h-8 items-center gap-1.5 border border-[#b82929]/45 bg-[#160d0e]/88 px-2.5 text-left text-[10px] font-semibold tracking-wider text-[#eceef2] uppercase transition-colors hover:border-[#d63c3c] sm:h-9 sm:gap-2 sm:text-[11px]"
        >
          <ShoppingBag className="h-3.5 w-3.5 shrink-0 text-[#d63c3c]" />
          <span className="truncate">Shop</span>
        </button>
      </aside>

      {/* Bottom-Left: Chat Preview + Region Status */}
      <div className="safe-bottom-left pointer-events-auto fixed z-20 flex flex-col gap-1 sm:gap-1.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (squadRoom) setChatOpen((v) => !v);
              else handleOpenInvite();
            }}
            className="flex h-8 max-w-[205px] items-center gap-2 border border-white/14 bg-[#0b0e13]/84 px-2.5 text-left text-[10px] text-[#cbd5e1] transition-colors hover:border-[#94a3b8]/45 hover:text-white sm:max-w-[250px]"
          >
            <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[#9aa3b2]" />
            <span className="truncate">
              {latestChat
                ? `${latestChat.playerName}: ${latestChat.text}`
                : squadRoom
                  ? `Squad chat · ${squadRoom.roomCode}`
                  : 'Create squad or join by code'}
            </span>
          </button>

          {squadRoom && (
            <button
              type="button"
              onClick={voiceActive ? onToggleVoiceMute : onToggleVoice}
              aria-label="Toggle microphone"
              className={`flex h-8 w-8 items-center justify-center border ${
                voiceActive && !voiceMuted
                  ? 'border-white/30 bg-[#15221f] text-[#d1e7dd]'
                  : 'border-white/14 bg-[#0b0e13]/84 text-[#cbd5e1]'
              }`}
            >
              {voiceActive && !voiceMuted ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 pl-0.5 text-[10px] font-medium tracking-wider text-[#9aa3b2]">
          <Globe className="h-3 w-3" />
          <span>BD / Asia</span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span className={connected ? 'text-[#d1e7dd]' : 'text-[#e0a858]'}>
            {connected ? `Online (${onlineCount})` : 'Offline'}
          </span>
        </div>
      </div>

      {/* Bottom-Right: Mode Card + Solo/Duo/Squad Selector + Ready + Blood-Red Start */}
      <div className="safe-bottom-right lobby-br-cluster pointer-events-auto fixed z-20 flex w-[188px] flex-col gap-1.5 sm:w-[232px]">
        <button
          type="button"
          onClick={() => onOpenModal('modes')}
          className="group relative overflow-hidden border border-white/18 bg-[#0b0e13]/92 text-left transition-colors hover:border-[#94a3b8]/55"
        >
          <div className="lobby-mode-preview relative h-12 w-full sm:h-14">
            <img
              src={modePreview}
              alt={modeTitle}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-70 transition-transform duration-200 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#080a0d]/92 via-[#080a0d]/60 to-[#080a0d]/82" />
            <div className="absolute inset-0 flex items-center justify-between px-3">
              <div className="min-w-0">
                <div className="text-[9px] font-medium tracking-[0.14em] text-[#9aa3b2] uppercase">
                  {teamLabel} · {teamMemberCount}/{teamCap}
                </div>
                <div className="truncate font-display text-xs font-semibold tracking-wide text-[#eceef2] sm:text-sm">
                  {modeTitle}
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#cbd5e1]" />
            </div>
          </div>
        </button>

        {/* Team Size Toggle: Solo (1) / Duo (2) / Squad (4) */}
        <div role="radiogroup" aria-label="Team Size" className="grid grid-cols-3 gap-1">
          {(
            [
              { id: 'br_solo', label: 'Solo', cap: 1 },
              { id: 'br_duo', label: 'Duo', cap: 2 },
              { id: 'br_squad', label: 'Squad', cap: 4 },
            ] as const
          ).map((opt) => {
            const active = activeQuickMode === opt.id;
            const disabled = !isHost || (squadRoom !== null && squadRoom.members.length > opt.cap);
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={disabled}
                onClick={() => onQuickModeChange(opt.id)}
                className={`lobby-team-btn flex h-8 items-center justify-center gap-1 border text-[10px] font-semibold tracking-wider uppercase transition-colors ${
                  active
                    ? 'border-[#eceef2]/55 bg-[#1b212c] text-white'
                    : 'border-white/14 bg-[#0b0e13]/88 text-[#9aa3b2] hover:border-white/30 hover:text-white disabled:opacity-40'
                }`}
              >
                <span>{opt.label}</span>
                <span className="font-mono-num text-[9px] opacity-75">{opt.cap}</span>
              </button>
            );
          })}
        </div>

        {/* Ready toggle + Single Primary Blood-Red START Action */}
        <div className="flex gap-1.5">
          {isHost && (
            <button
              type="button"
              onClick={onToggleReady}
              className={`lobby-start-btn flex h-11 shrink-0 items-center justify-center border px-3 text-[10px] font-semibold tracking-wider uppercase transition-colors sm:h-12 ${
                isReady
                  ? 'border-[#94a3b8]/50 bg-[#13201b] text-[#d1e7dd]'
                  : 'border-white/16 bg-[#0f131a]/92 text-[#cbd5e1] hover:border-white/35 hover:text-white'
              }`}
              title={isReady ? 'Ready' : 'Ready Up'}
            >
              <Check className="h-4 w-4" />
            </button>
          )}

          {isHost ? (
            <button
              type="button"
              onClick={onStartMatch}
              className="lobby-start-btn flex h-11 flex-1 items-center justify-center gap-2 border border-[#d63c3c]/75 bg-[#9b2121] font-display text-sm font-bold tracking-[0.2em] text-white uppercase transition-colors hover:bg-[#b82929] active:bg-[#821b1b] sm:h-12 sm:text-base"
            >
              <Play className="h-4 w-4 fill-current" />
              Start
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleReady}
              className={`lobby-start-btn flex h-11 flex-1 items-center justify-center gap-2 border font-display text-sm font-bold tracking-[0.16em] uppercase transition-colors sm:h-12 ${
                isReady
                  ? 'border-[#94a3b8]/55 bg-[#13201b] text-[#d1e7dd]'
                  : 'border-[#d63c3c]/75 bg-[#9b2121] text-white hover:bg-[#b82929]'
              }`}
            >
              <Check className="h-4 w-4" />
              {isReady ? 'Waiting Host' : 'Ready Up'}
            </button>
          )}
        </div>
      </div>

      {/* Inline Room / Voice Error Banner */}
      {(roomError || voiceError) && (
        <div className="pointer-events-auto fixed top-16 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 border border-red-500/50 bg-[#1e0d0d]/96 px-3.5 py-1.5 text-xs text-red-200">
          <span>{roomError || voiceError}</span>
          <button type="button" onClick={onClearError} aria-label="Dismiss error" className="hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Squad Chat Drawer */}
      {chatOpen && squadRoom && (
        <div className="pointer-events-auto fixed bottom-16 left-3 z-30 flex max-h-[68dvh] w-72 flex-col border border-white/16 bg-[#0b0e13]/96 p-3 sm:bottom-20 sm:left-4">
          <div className="mb-1.5 flex items-center justify-between border-b border-white/10 pb-1.5 text-[10px] font-semibold tracking-wider text-[#cbd5e1] uppercase">
            <span>Squad Chat · {squadRoom.roomCode}</span>
            <button type="button" onClick={() => setChatOpen(false)} aria-label="Close chat">
              <X className="h-3.5 w-3.5 text-[#9aa3b2] hover:text-white" />
            </button>
          </div>
          <div className="horror-scroll max-h-28 space-y-1 text-[11px]">
            {chatMessages.length === 0 ? (
              <div className="py-2 text-center text-[#687385]">No squad messages yet</div>
            ) : (
              chatMessages.slice(-20).map((m) => (
                <div key={m.id} className="leading-snug text-[#eceef2]">
                  <span className="font-semibold text-[#cbd5e1]">{m.playerName}: </span>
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
              className="h-8 flex-1 border border-white/14 bg-[#080a0d] px-2 text-xs text-white focus:border-[#94a3b8]/55 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="flex h-8 w-8 items-center justify-center border border-white/18 bg-[#141922] text-white hover:border-white/35"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Invite Friends / Room Dialog */}
      {inviteDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Invite Friends and Squad Room"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInviteDrawerOpen(false);
          }}
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/84 p-3"
        >
          <div className="horror-scroll max-h-[88dvh] w-full max-w-md border border-[#94a3b8]/20 bg-[#0b0e13] p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display text-base font-semibold tracking-wide text-[#eceef2] uppercase">
                  Team Room &amp; Invite
                </h3>
                <p className="mt-0.5 text-[11px] text-[#9aa3b2]">
                  Create a Duo (2) or Squad (4) room for real friends, or join with a code.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInviteDrawerOpen(false)}
                aria-label="Close invite dialog"
                className="flex h-9 w-9 items-center justify-center border border-white/14 text-[#cbd5e1] hover:border-[#b82929]/70 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              {squadRoom ? (
                <div className="border border-white/14 bg-[#0e1218] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold tracking-wider text-[#9aa3b2] uppercase">
                      Active Room Code
                    </span>
                    <span className="font-mono-num text-[10px] text-[#cbd5e1]">
                      {squadRoom.members.length}/{squadRoom.maxPlayers} Joined
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="font-mono-num text-xl font-bold tracking-[0.2em] text-white">
                      {squadRoom.roomCode}
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void copyText(squadRoom.roomCode, 'code')}
                        className="flex items-center gap-1 border border-white/16 bg-[#141922] px-2.5 py-1.5 text-[11px] font-medium text-[#eceef2] hover:border-white/40"
                      >
                        {copiedCode ? <Check className="h-3.5 w-3.5 text-[#d1e7dd]" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedCode ? 'Copied' : 'Code'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyText(buildInviteUrl(), 'link')}
                        className="flex items-center gap-1 border border-[#d63c3c]/65 bg-[#9b2121] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#b82929]"
                      >
                        {copiedLink ? <Check className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
                        {copiedLink ? 'Copied' : 'Copy Link'}
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1 border-t border-white/10 pt-2">
                    {squadRoom.members.map((m) => (
                      <div key={m.playerId} className="flex items-center justify-between text-[11px]">
                        <span className="flex items-center gap-1.5 text-[#eceef2]">
                          <span className="font-mono-num text-[#7c8798]">P{m.slotIndex + 1}</span>
                          {m.playerId === squadRoom.hostId && <Crown className="h-3 w-3 text-[#cbd5e1]" />}
                          <span>{m.playerName}</span>
                        </span>
                        <span className="text-[#9aa3b2]">
                          {CHARACTER_MAP[m.characterId]?.name ?? m.characterId} ·{' '}
                          <span className={m.ready ? 'text-[#d1e7dd]' : 'text-[#9aa3b2]'}>
                            {m.playerId === squadRoom.hostId ? 'Host' : m.ready ? 'Ready' : 'Waiting'}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!connected}
                      onClick={() => {
                        onQuickModeChange('br_duo');
                        onCreateRoom('br_duo');
                      }}
                      className="flex h-10 items-center justify-center gap-1.5 border border-white/16 bg-[#141922] font-semibold text-[#eceef2] hover:border-white/40 disabled:opacity-45"
                    >
                      <Plus className="h-4 w-4" /> Create Duo (2)
                    </button>
                    <button
                      type="button"
                      disabled={!connected}
                      onClick={() => {
                        onQuickModeChange('br_squad');
                        onCreateRoom('br_squad');
                      }}
                      className="flex h-10 items-center justify-center gap-1.5 border border-white/16 bg-[#141922] font-semibold text-[#eceef2] hover:border-white/40 disabled:opacity-45"
                    >
                      <Plus className="h-4 w-4" /> Create Squad (4)
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={!connected}
                    onClick={() => onMatchmake(teamCap === 2 ? 'br_duo' : 'br_squad')}
                    className="flex h-9 w-full items-center justify-center gap-1.5 border border-[#b82929]/50 bg-[#1a1112] font-semibold text-[#eceef2] hover:border-[#d63c3c] disabled:opacity-45"
                  >
                    <Users className="h-4 w-4" /> Find Random {teamCap === 2 ? 'Duo' : 'Squad'}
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
                  className="h-10 flex-1 border border-white/16 bg-[#080a0d] px-3 font-mono-num text-xs uppercase tracking-widest text-white placeholder:text-[#687385] focus:border-[#94a3b8]/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!connected || codeInput.length < 4}
                  className="h-10 border border-white/20 bg-[#141922] px-4 text-xs font-semibold text-[#eceef2] hover:border-white/45 disabled:opacity-45"
                >
                  Join
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
