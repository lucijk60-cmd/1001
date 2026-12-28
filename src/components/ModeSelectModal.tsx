import React from 'react';
import { Check, Trees } from 'lucide-react';
import classicImg from '../assets/images/mode_classic_survival_1798282463111.jpg';
import villageImg from '../assets/images/mode_haunted_village_1798282462337.jpg';
import nightImg from '../assets/images/mode_night_hunt_1798282465065.jpg';
import diamondImg from '../assets/images/mode_diamond_extraction_1798282464965.jpg';
import { GAME_MODES } from '../game/constants';
import type { GameModeId } from '../game/types';
import { HorrorModalShell } from './ui/HorrorUI';

export interface FeaturedModeCard {
  modeId: GameModeId;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  badge: string;
}

export const FEATURED_MODE_CARDS: FeaturedModeCard[] = [
  {
    modeId: 'br_squad',
    title: 'Classic Survival',
    subtitle: 'Battle Royale · Real Squads (1–4)',
    description: 'Drop into the Bangladeshi open world, loot weapons, outlast rival squads and survive The Cursed Zone.',
    image: classicImg,
    badge: 'Battle Royale',
  },
  {
    modeId: 'boss_survival',
    title: 'Haunted Village',
    subtitle: 'Co-Op Raid · 1–4 Real Players',
    description: 'Fight through the cursed zamindar mansion and abandoned village against the Ancient Demon and mutated horrors.',
    image: villageImg,
    badge: 'Co-Op Boss',
  },
  {
    modeId: 'ghost_hunt',
    title: 'Night Hunt',
    subtitle: 'Wave Survival · Ghost Core Bounty',
    description: 'Purge escalating midnight waves of killable spirits across foggy canals and mangrove trails for Ghost Cores.',
    image: nightImg,
    badge: 'PvE Night',
  },
  {
    modeId: 'hospital_extraction',
    title: 'Diamond Extraction',
    subtitle: 'Horror Extraction · High Stakes',
    description: 'Recover the single cursed Diamond inside St. Jude Hospital. Hold extraction 3s for 100% credit or retain 50% on death.',
    image: diamondImg,
    badge: 'Extraction',
  },
];

export function getModePreviewImage(modeId: GameModeId): string {
  if (modeId === 'boss_survival') return villageImg;
  if (modeId === 'ghost_hunt') return nightImg;
  if (modeId === 'hospital_extraction') return diamondImg;
  return classicImg;
}

export function getModeDisplayTitle(modeId: GameModeId): string {
  const featured = FEATURED_MODE_CARDS.find((m) => m.modeId === modeId);
  if (featured) return featured.title;
  return GAME_MODES.find((m) => m.id === modeId)?.name ?? 'Classic Survival';
}

interface ModeSelectModalProps {
  selectedMode: GameModeId;
  onSelectMode: (modeId: GameModeId) => void;
  onOpenNaighorGram?: () => void;
  onClose: () => void;
}

export const ModeSelectModal: React.FC<ModeSelectModalProps> = ({
  selectedMode,
  onSelectMode,
  onOpenNaighorGram,
  onClose,
}) => {
  const secondaryModes = GAME_MODES.filter(
    (m) => !FEATURED_MODE_CARDS.some((f) => f.modeId === m.id)
  );

  return (
    <HorrorModalShell
      ariaLabel="Game Mode Selection"
      title="Select Game Mode"
      subtitle="Solo (1), Duo (2), and Squad (4) rooms use real players only — no forced AI teammates."
      maxWidthClass="max-w-5xl"
      onClose={onClose}
    >
      <div className="horror-scroll flex-1 space-y-5 p-4 sm:p-5">
        <div className="grid gap-3.5 sm:grid-cols-2">
          {FEATURED_MODE_CARDS.map((card) => {
            const active = selectedMode === card.modeId;
            return (
              <button
                key={card.modeId}
                type="button"
                onClick={() => {
                  onSelectMode(card.modeId);
                  onClose();
                }}
                className={`group relative overflow-hidden border text-left transition-colors ${
                  active
                    ? 'border-[#b82929]/80 bg-[#140e0f]'
                    : 'border-white/14 bg-[#0e1218] hover:border-[#94a3b8]/50'
                }`}
              >
                <div className="relative h-36 w-full overflow-hidden sm:h-40">
                  <img
                    src={card.image}
                    alt={card.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b0e13] via-[#0b0e13]/45 to-transparent" />
                  {active && (
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1 border border-[#b82929]/80 bg-[#1c0f10]/92 px-2 py-0.5 text-[10px] font-semibold text-[#eceef2] uppercase">
                      <Check className="h-3 w-3" /> Selected
                    </div>
                  )}
                </div>
                <div className="p-3.5">
                  <div className="flex items-center gap-2 text-[10px] font-medium text-[#9aa3b2]">
                    <span>{card.badge}</span>
                    <span aria-hidden="true">·</span>
                    <span>{card.subtitle}</span>
                  </div>
                  <h3 className="mt-1 font-display text-base font-semibold tracking-wide text-[#eceef2]">
                    {card.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#9aa3b2]">
                    {card.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div>
          <div className="mb-2 text-[10px] font-semibold tracking-widest text-[#7c8798] uppercase">
            Additional Formats
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {secondaryModes.map((m) => {
              const active = selectedMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onSelectMode(m.id);
                    onClose();
                  }}
                  className={`border px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'border-[#b82929]/75 bg-[#191112] text-white'
                      : 'border-white/12 bg-[#0e1218] text-[#cbd5e1] hover:border-white/35'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#eceef2]">{m.shortName}</div>
                  <div className="mt-0.5 text-[10px] text-[#9aa3b2]">{m.playersLabel}</div>
                </button>
              );
            })}
          </div>
        </div>

        {onOpenNaighorGram && (
          <div>
            <div className="mb-2 text-[10px] font-semibold tracking-widest text-[#7c8798] uppercase">
              3D Map Preview
            </div>
            <button
              type="button"
              onClick={onOpenNaighorGram}
              className="flex w-full items-center justify-between gap-3 border border-[#b82929]/55 bg-[#160d0e] px-4 py-3 text-left transition-colors hover:border-[#d63c3c]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#b82929]/50 bg-[#241012] text-[#e05858]">
                  <Trees className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-semibold text-[#eceef2]">
                    নাইঘর গ্রাম (Haunted Village 3D)
                  </div>
                  <div className="truncate text-[11px] text-[#9aa3b2]">
                    Interactive 3D map with central pond, winding roads, haunted houses &amp; 650 trees
                  </div>
                </div>
              </div>
              <span className="shrink-0 border border-[#d63c3c]/60 bg-[#9b2121] px-2.5 py-1 text-[10px] font-bold tracking-wider text-white uppercase">
                Open 3D
              </span>
            </button>
          </div>
        )}
      </div>
    </HorrorModalShell>
  );
};
