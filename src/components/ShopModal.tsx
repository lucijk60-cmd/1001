import React, { useEffect, useState } from 'react';
import { Check, RefreshCw, ShoppingBag } from 'lucide-react';
import type { SaveData } from '../game/types';
import {
  HorrorButton,
  HorrorCurrencyBadge,
  HorrorEmptyState,
  HorrorModalShell,
  HorrorStatusBanner,
} from './ui/HorrorUI';

export interface ShopCatalogItem {
  id: string;
  name: string;
  category: 'supply' | 'outfit' | 'title';
  description: string;
  currency: 'ghost_cores' | 'diamonds';
  price: number;
  rewardKind: 'item' | 'dye' | 'title';
  rewardValue: string;
  rewardQty?: number;
}

interface ShopModalProps {
  save: SaveData;
  onClose: () => void;
  onPurchaseSettled: (receipt: {
    item: ShopCatalogItem;
    newBalance: number;
    currency: 'ghost_cores' | 'diamonds';
  }) => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  save,
  onClose,
  onPurchaseSettled,
}) => {
  const [items, setItems] = useState<ShopCatalogItem[]>([]);
  const [category, setCategory] = useState<'all' | 'supply' | 'outfit' | 'title'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmItem, setConfirmItem] = useState<ShopCatalogItem | null>(null);
  const [buyingId, setBuyingId] = useState<string | null>(null);

  const loadCatalog = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/shop');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { ok: boolean; items?: ShopCatalogItem[] };
      if (!data.ok || !Array.isArray(data.items)) throw new Error('Invalid shop response');
      setItems(data.items);
    } catch {
      setError('Unable to reach the server shop catalog. Check connection and retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCatalog();
  }, []);

  const balanceFor = (currency: 'ghost_cores' | 'diamonds') =>
    currency === 'diamonds' ? save.diamondWallet : save.ghostCores;

  const isOwned = (item: ShopCatalogItem) => {
    if (item.rewardKind === 'title') {
      return (save.freeFireMeta?.unlockedTitles ?? []).includes(item.rewardValue);
    }
    return false;
  };

  const handleConfirmPurchase = async () => {
    if (!confirmItem) return;
    setError(null);
    setNotice(null);
    const bal = balanceFor(confirmItem.currency);
    if (bal < confirmItem.price) {
      setError(
        `Insufficient ${confirmItem.currency === 'diamonds' ? 'Diamonds' : 'Ghost Cores'} — need ${confirmItem.price}, have ${bal}.`
      );
      setConfirmItem(null);
      return;
    }
    setBuyingId(confirmItem.id);
    const purchaseId = `buy_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      const res = await fetch('/api/shop/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: confirmItem.id,
          purchaseId,
          balance: bal,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        item?: ShopCatalogItem;
        newBalance?: number;
        currency?: 'ghost_cores' | 'diamonds';
      };
      if (!res.ok || !data.ok || !data.item || typeof data.newBalance !== 'number' || !data.currency) {
        setError(data.error || 'Purchase rejected by server.');
      } else {
        onPurchaseSettled({
          item: data.item,
          newBalance: data.newBalance,
          currency: data.currency,
        });
        setNotice(`Purchased ${data.item.name} (${data.item.price} ${data.currency === 'diamonds' ? 'Diamonds' : 'Ghost Cores'}).`);
      }
    } catch {
      setError('Network error while validating purchase with server.');
    } finally {
      setBuyingId(null);
      setConfirmItem(null);
    }
  };

  const filtered = category === 'all' ? items : items.filter((i) => i.category === category);

  return (
    <HorrorModalShell
      ariaLabel="Supply and Cosmetic Shop"
      title="Quartermaster Shop"
      subtitle="Server-validated pricing in Diamonds or Ghost Cores."
      maxWidthClass="max-w-3xl"
      onClose={onClose}
      headerRight={
        <div className="hidden items-center gap-1.5 sm:flex">
          <HorrorCurrencyBadge currency="diamonds" amount={save.diamondWallet} />
          <HorrorCurrencyBadge currency="ghost_cores" amount={save.ghostCores} />
        </div>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0b0f16] px-4 py-2.5 sm:px-5">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'supply', 'outfit', 'title'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setCategory(tab)}
              className={`border px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ${
                category === tab
                  ? 'border-[#b82929] bg-[#241010] text-white'
                  : 'border-white/12 bg-[#12161f] text-[#94a3b8] hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void loadCatalog()}
          aria-label="Refresh shop catalog"
          className="flex h-8 w-8 items-center justify-center border border-white/15 bg-[#12161f] text-[#cbd5e1] hover:text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="horror-scroll flex-1 space-y-3 p-4 sm:p-5">
        <div className="flex items-center gap-2 sm:hidden">
          <HorrorCurrencyBadge currency="diamonds" amount={save.diamondWallet} />
          <HorrorCurrencyBadge currency="ghost_cores" amount={save.ghostCores} />
        </div>

        {error && <HorrorStatusBanner kind="error" message={error} onDismiss={() => setError(null)} />}
        {notice && <HorrorStatusBanner kind="success" message={notice} onDismiss={() => setNotice(null)} />}

        {loading ? (
          <div className="py-12 text-center text-xs text-[#94a3b8]">Loading server catalog…</div>
        ) : filtered.length === 0 ? (
          <HorrorEmptyState
            icon={<ShoppingBag className="h-7 w-7" />}
            title="No items in this category"
            description="Switch tabs or retry loading the server catalog."
            action={<HorrorButton onClick={() => setCategory('all')}>Show All</HorrorButton>}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {filtered.map((item) => {
              const owned = isOwned(item);
              const affordable = balanceFor(item.currency) >= item.price;
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between border border-white/12 bg-[#0f131a] p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                          {item.category}
                        </div>
                        <h3 className="mt-0.5 text-sm font-semibold text-white">{item.name}</h3>
                      </div>
                      {item.rewardKind === 'dye' && (
                        <span
                          className="h-7 w-7 shrink-0 border border-white/25"
                          style={{ backgroundColor: item.rewardValue }}
                        />
                      )}
                    </div>
                    <p className="mt-2 text-xs text-[#9aa3b2]">{item.description}</p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                    <HorrorCurrencyBadge currency={item.currency} amount={item.price} />
                    {owned ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
                        <Check className="h-3.5 w-3.5" /> Owned
                      </span>
                    ) : (
                      <HorrorButton
                        variant={affordable ? 'primary' : 'steel'}
                        disabled={!affordable || buyingId !== null}
                        loading={buyingId === item.id}
                        onClick={() => setConfirmItem(item)}
                      >
                        {affordable ? 'Purchase' : 'Need Funds'}
                      </HorrorButton>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Confirmation Overlay */}
      {confirmItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Purchase"
          className="fixed inset-0 flex items-center justify-center bg-black/78 p-4"
          style={{ zIndex: 'var(--z-dialog)' }}
        >
          <div className="w-full max-w-sm border border-[#b82929]/55 bg-[#0b0e13] p-5">
            <h3 className="font-display text-base font-semibold text-white uppercase">
              Confirm Purchase
            </h3>
            <p className="mt-2 text-xs text-[#cbd5e1]">
              Buy <strong className="text-white">{confirmItem.name}</strong> for{' '}
              <strong className="text-white">
                {confirmItem.price} {confirmItem.currency === 'diamonds' ? 'Diamonds' : 'Ghost Cores'}
              </strong>
              ?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <HorrorButton variant="ghost" onClick={() => setConfirmItem(null)}>
                Cancel
              </HorrorButton>
              <HorrorButton
                variant="primary"
                loading={buyingId === confirmItem.id}
                onClick={() => void handleConfirmPurchase()}
              >
                Confirm
              </HorrorButton>
            </div>
          </div>
        </div>
      )}
    </HorrorModalShell>
  );
};
