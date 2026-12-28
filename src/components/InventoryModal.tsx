import React, { useState } from 'react';
import { Backpack } from 'lucide-react';
import { ITEM_CATALOG } from '../game/constants';
import type { ItemId, SaveData } from '../game/types';
import {
  HorrorButton,
  HorrorCurrencyBadge,
  HorrorEmptyState,
  HorrorModalShell,
  HorrorTabButton,
} from './ui/HorrorUI';

interface InventoryModalProps {
  save: SaveData;
  inRun: boolean;
  onClose: () => void;
  onUseItem: (itemId: 'medkit' | 'battery' | 'ghost_salt') => void;
  onCraftSupply: (itemId: 'medkit' | 'battery' | 'ghost_salt') => void;
}

const CRAFT_COSTS: Record<'medkit' | 'battery' | 'ghost_salt', number> = {
  medkit: 20,
  battery: 15,
  ghost_salt: 25,
};

type InventoryCategory = 'all' | 'owned' | string;

export const InventoryModal: React.FC<InventoryModalProps> = ({
  save,
  inRun,
  onClose,
  onUseItem,
  onCraftSupply,
}) => {
  const [filter, setFilter] = useState<InventoryCategory>('all');
  const allItemIds = Object.keys(ITEM_CATALOG) as ItemId[];
  const categories = Array.from(new Set(allItemIds.map((id) => ITEM_CATALOG[id].category)));

  const filteredIds = allItemIds.filter((id) => {
    if (filter === 'all') return true;
    if (filter === 'owned') return (save.inventory[id] ?? 0) > 0;
    return ITEM_CATALOG[id].category === filter;
  });

  return (
    <HorrorModalShell
      ariaLabel="Inventory and Equipment"
      title="Inventory"
      subtitle="Supplies and field gear carried across runs"
      maxWidthClass="max-w-3xl"
      onClose={onClose}
      headerRight={
        <div className="hidden items-center gap-1.5 sm:flex">
          <HorrorCurrencyBadge currency="ghost_cores" amount={save.ghostCores} />
          <HorrorCurrencyBadge currency="diamonds" amount={save.diamondWallet} />
        </div>
      }
    >
      <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-white/10 bg-[#080a0e] px-4 py-2">
        <HorrorTabButton active={filter === 'all'} onClick={() => setFilter('all')}>
          All
        </HorrorTabButton>
        <HorrorTabButton active={filter === 'owned'} onClick={() => setFilter('owned')}>
          Owned
        </HorrorTabButton>
        {categories.map((cat) => (
          <HorrorTabButton key={cat} active={filter === cat} onClick={() => setFilter(cat)}>
            {cat}
          </HorrorTabButton>
        ))}
      </div>

      <div className="horror-scroll flex-1 p-4 sm:p-5">
        {filteredIds.length === 0 ? (
          <HorrorEmptyState
            icon={<Backpack className="h-6 w-6" />}
            title="No items in this category"
            description="Complete matches, loot St. Jude Hospital, or craft supplies using Ghost Cores."
            action={
              <HorrorButton variant="steel" onClick={() => setFilter('all')}>
                View All Items
              </HorrorButton>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {filteredIds.map((id) => {
              const def = ITEM_CATALOG[id];
              const qty = save.inventory[id] ?? 0;
              const isCraftable = id === 'medkit' || id === 'battery' || id === 'ghost_salt';
              const craftCost = isCraftable ? CRAFT_COSTS[id] : 0;

              return (
                <div
                  key={id}
                  className="flex flex-col justify-between border border-white/10 bg-[#0e1218] p-4"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#eceef2]">{def.name}</h3>
                      <span className="font-mono-num text-xs tabular-nums text-[#cbd5e1]">x{qty}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#7c8798] capitalize">
                      {def.category}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#9aa3b2]">{def.description}</p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                    {def.usableInRun && isCraftable && (
                      <HorrorButton
                        variant={inRun && qty > 0 ? 'primary' : 'ghost'}
                        disabled={!inRun || qty <= 0}
                        onClick={() => onUseItem(id)}
                        className="min-h-[34px] px-3 py-1.5 text-[11px]"
                      >
                        {inRun ? 'Use Now' : 'In Run Only'}
                      </HorrorButton>
                    )}

                    {isCraftable && (
                      <HorrorButton
                        variant="steel"
                        disabled={save.ghostCores < craftCost}
                        onClick={() => onCraftSupply(id)}
                        className="min-h-[34px] px-3 py-1.5 font-mono-num text-[11px]"
                      >
                        Buy ({craftCost} Cores)
                      </HorrorButton>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </HorrorModalShell>
  );
};
