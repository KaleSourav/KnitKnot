import React from 'react';
import { Minus, Plus } from 'lucide-react';
import type { CatalogItem, FlowerDesign } from '../types/bouquet';
import { formatINR } from '../utils/bouquetLogic';
import { MiniWovenBasketArt } from './BouquetWrapperArt';
import { CrochetStemArt } from './CrochetStemArt';

interface FlowerProductCardProps {
  design: FlowerDesign;
  item: CatalogItem;
  itemCounts: Record<string, number>;
  onSelect: (item: CatalogItem) => void;
  onAdd: (item: CatalogItem) => void;
  onDecrement: (itemId: string) => void;
  loading: boolean;
  compact?: boolean;
  tiltIndex?: number;
  onPointerDragStart?: (e: React.PointerEvent, item: CatalogItem) => void;
  shouldSuppressClick?: () => boolean;
}

export const FlowerProductCard: React.FC<FlowerProductCardProps> = ({
  design, item, itemCounts, onSelect, onAdd, onDecrement, loading, compact = false,
  tiltIndex = 0, onPointerDragStart, shouldSuppressClick,
}) => {
  const quantity = itemCounts[item.id] ?? 0;
  const count = design.variants.reduce((sum, v) => sum + (itemCounts[v.id] ?? 0), 0);
  const add = () => {
    if (!shouldSuppressClick?.()) onAdd(item);
  };
  const label = item.price != null ? formatINR(item.price)
    : loading && item.shopifyVariantId ? 'Checking…' : 'Preview only';

  return (
    <article aria-label={design.name} className={`relative flex flex-col items-center shrink-0 select-none text-[#621729] ${compact ? 'w-full' : 'w-[156px] lg:w-[178px]'}`}>
      {count > 0 && (
        <span aria-label={`${count} in bouquet`} className="absolute right-2 top-1 z-10 rounded-full bg-[#811B2B] text-white text-xs font-bold px-2 py-1">
          {count}
        </span>
      )}
      <button
        type="button"
        onPointerDown={onPointerDragStart ? e => onPointerDragStart(e, item) : undefined}
        onClick={add}
        aria-label={`Place ${item.name} in bouquet`}
        className={`relative flex justify-center w-full cursor-grab active:cursor-grabbing hover:-translate-y-1 transition-transform ${compact ? 'h-36' : 'h-[108px] lg:h-[136px] touch-pan-x'}`}
      >
        <span className="w-full h-full overflow-hidden">
          <CrochetStemArt item={item} className="drop-shadow-sm origin-top"
            scale={compact || item.section === 'flowers' ? 1 : Math.min(1.48, (item.fringe ? 402 : 344) / item.headWidth)} />
        </span>
        {!compact && (
          <span className="absolute bottom-0 w-[76px] h-[46px] lg:w-[94px] lg:h-[57px] pointer-events-none">
            <MiniWovenBasketArt color={['#F8D9D8', '#FFF5CC', '#D9EEF5', '#C5E7D4', '#F5D76E'][tiltIndex % 5]} tiltIndex={tiltIndex} className="w-full h-full" />
          </span>
        )}
      </button>
      <div className={`w-full rounded-2xl px-2 py-2 border bg-[#fffdf6] text-center shadow-md ${count ? 'border-[#811B2B]' : 'border-[#d9c5ac]'}`}>
        <h3 className="font-rounded font-bold text-[12px] lg:text-[13px] leading-tight min-h-8 flex items-center justify-center">{design.name}</h3>
        {item.colorLabel !== 'Standard' && item.colorLabel !== design.name ? (
          <div role="group" aria-label={`${design.name} options`}>
            <div className="flex justify-center">
              {design.variants.map(v => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelect(v)}
                  aria-label={v.colorLabel}
                  aria-pressed={item.id === v.id}
                  title={v.colorLabel}
                  className="flex justify-center items-center w-10 h-10 rounded-full cursor-pointer"
                >
                  <span className={`w-5 h-5 border border-black/15 rounded-full ${item.id === v.id ? 'ring-2 ring-offset-2 ring-[#811B2B]' : ''}`}
                    style={{ background: v.primaryColor }} />
                </button>
              ))}
            </div>
            <div className="text-xs font-medium" aria-live="polite">{item.colorLabel}</div>
          </div>
        ) : (
          <div className="h-[56px] flex items-center justify-center">
            <span className="text-xs text-[#704952]">{item.colorLabel === 'Standard' ? 'Standard' : '—'}</span>
          </div>
        )}
        <p className="text-xs font-bold tabular-nums my-1" aria-live="polite">{label}</p>
        <div className="flex items-center justify-center gap-1">
          {quantity > 0 && (
            <>
              <button type="button" onClick={() => onDecrement(item.id)} aria-label={`Remove one ${item.name}`}
                className="flex size-10 items-center justify-center bg-[#f8d9d8] rounded-xl cursor-pointer"><Minus size={16} /></button>
              <span className="min-w-5 text-sm font-bold">{quantity}</span>
            </>
          )}
          <button type="button" onClick={add} aria-label={`Add one ${item.name}`}
            className="inline-flex flex-1 h-10 items-center justify-center gap-1 rounded-xl bg-[#811B2B] text-[#fffdf6] text-xs font-bold cursor-pointer hover:bg-[#591223]">
            <Plus size={16} />{!quantity && (item.price == null && (!loading || !item.shopifyVariantId) ? 'Preview' : 'Add')}
          </button>
        </div>
      </div>
    </article>
  );
};
