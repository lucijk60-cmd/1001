import React, { useState } from 'react';
import { ATTACHMENT_DEFS, RARITY_COLORS, WEAPON_LIST } from '../game/weapons';
import type { AttachmentType, WeaponCategory } from '../game/types';
import { HorrorButton, HorrorModalShell, HorrorTabButton } from './ui/HorrorUI';
import { ThreeModelViewer } from './ThreeModelViewer';

interface LoadoutModalProps {
  inTraining: boolean;
  onClose: () => void;
  onEquipTrainingWeapon?: (weaponId: string) => void;
}

const CATEGORIES: Array<{ id: 'all' | 'ak_3d' | WeaponCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'ak_3d', label: 'RAINIER AK 3D' },
  { id: 'ar', label: 'AR' },
  { id: 'smg', label: 'SMG' },
  { id: 'shotgun', label: 'Shotgun' },
  { id: 'sniper', label: 'Sniper' },
  { id: 'anti_ghost', label: 'Anti-Ghost' },
  { id: 'heavy', label: 'Heavy' },
  { id: 'pistol', label: 'Pistol' },
  { id: 'melee', label: 'Melee' },
  { id: 'explosive', label: 'Explosive' },
];

export const LoadoutModal: React.FC<LoadoutModalProps> = ({
  inTraining,
  onClose,
  onEquipTrainingWeapon,
}) => {
  const [filter, setFilter] = useState<'all' | 'ak_3d' | WeaponCategory>('all');
  const weapons =
    filter === 'all' || filter === 'ak_3d'
      ? WEAPON_LIST
      : WEAPON_LIST.filter((w) => w.category === filter);

  return (
    <HorrorModalShell
      ariaLabel="Armory and Attachments"
      title="Armory"
      subtitle={
        filter === 'ak_3d'
          ? 'Real-time procedural Three.js PBR model — rotate, swap finishes, toggle attachments, or export .GLB.'
          : inTraining
            ? 'Training Ground active — equip any weapon immediately.'
            : 'Loot weapons across Bangladesh sectors or recover crates from airdrops.'
      }
      maxWidthClass="max-w-4xl"
      onClose={onClose}
    >
      <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-white/10 bg-[#080a0e] px-4 py-2">
        {CATEGORIES.map((c) => (
          <HorrorTabButton key={c.id} active={filter === c.id} onClick={() => setFilter(c.id)}>
            {c.label}
          </HorrorTabButton>
        ))}
      </div>

      <div className="horror-scroll flex-1 space-y-5 p-4 sm:p-5">
        {filter === 'ak_3d' ? (
          <div className="space-y-2.5">
            <ThreeModelViewer mode="rainier_ak" />
            <div className="flex flex-wrap items-center justify-between gap-2 border border-white/10 bg-[#0e1218] px-3 py-1.5 text-[11px] text-[#9aa3b2]">
              <span>
                Procedural Three.js build · Brushed steel, M-LOK handguard, curved waffle mag, optic &amp; bolt animation
              </span>
              <span className="text-[10px] uppercase tracking-wider text-[#7c8798]">
                Offline Ready · GLB Export
              </span>
            </div>
          </div>
        ) : (
        <>
        <div className="grid gap-3 md:grid-cols-2">
          {weapons.map((w) => {
            const rc = RARITY_COLORS[w.rarity];
            const dmgPct = Math.min(100, ((w.damage * w.pellets) / 115) * 100);
            const ratePct = Math.min(100, (w.fireRate / 12.5) * 100);
            const rangePct = Math.min(100, (w.range / 145) * 100);
            return (
              <div
                key={w.id}
                className="flex flex-col justify-between border border-white/12 bg-[#0e1218] p-4"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-[#eceef2]">
                      {w.name}
                    </h3>
                    <span
                      className="text-[10px] font-medium tracking-wider uppercase"
                      style={{ color: rc.text }}
                    >
                      {w.rarity}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#9aa3b2]">{w.description}</p>

                  <div className="mt-3 space-y-1.5 font-mono-num text-[10px] tabular-nums">
                    <div className="flex items-center gap-2">
                      <span className="w-16 text-[#7c8798]">Damage</span>
                      <div className="h-1 flex-1 bg-white/10">
                        <div className="h-full bg-[#b82929]" style={{ width: `${dmgPct}%` }} />
                      </div>
                      <span className="w-14 text-right text-[#eceef2]">
                        {w.pellets > 1 ? `${w.damage}×${w.pellets}` : w.damage}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-16 text-[#7c8798]">Fire Rate</span>
                      <div className="h-1 flex-1 bg-white/10">
                        <div className="h-full bg-[#94a3b8]" style={{ width: `${ratePct}%` }} />
                      </div>
                      <span className="w-14 text-right text-[#eceef2]">{w.fireRate.toFixed(1)}/s</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-16 text-[#7c8798]">Range</span>
                      <div className="h-1 flex-1 bg-white/10">
                        <div className="h-full bg-[#cbd5e1]" style={{ width: `${rangePct}%` }} />
                      </div>
                      <span className="w-14 text-right text-[#eceef2]">{w.range}m</span>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-2 font-mono-num text-[10px] text-[#9aa3b2]">
                    <span>Mag: {w.category === 'melee' ? '∞' : w.magSize}</span>
                    <span>·</span>
                    <span>Reload: {w.reloadTime}s</span>
                    <span>·</span>
                    <span className="text-[#9ee8f3]">Ghost: {w.antiGhostMult.toFixed(2)}×</span>
                  </div>
                </div>

                {inTraining && onEquipTrainingWeapon && (
                  <HorrorButton
                    variant="primary"
                    onClick={() => {
                      onEquipTrainingWeapon(w.id);
                      onClose();
                    }}
                    className="mt-3 w-full"
                  >
                    Equip in Training
                  </HorrorButton>
                )}
              </div>
            );
          })}
        </div>

        <div className="border-t border-white/10 pt-4">
          <h3 className="font-display text-sm font-semibold text-[#eceef2]">
            Weapon Attachments
          </h3>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2 md:grid-cols-3">
            {(Object.keys(ATTACHMENT_DEFS) as AttachmentType[]).map((key) => {
              const att = ATTACHMENT_DEFS[key];
              return (
                <div key={key} className="border border-white/10 bg-[#0e1218] p-3">
                  <div className="text-xs font-semibold text-[#eceef2]">{att.name}</div>
                  <p className="mt-1 text-[11px] text-[#9aa3b2]">{att.description}</p>
                </div>
              );
            })}
          </div>
        </div>
        </>
        )}
      </div>
    </HorrorModalShell>
  );
};
