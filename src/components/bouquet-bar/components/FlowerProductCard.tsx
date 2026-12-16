import React from 'react';
import { Minus, Plus } from 'lucide-react';
import type { CatalogItem } from '../types/bouquet';
import { formatINR } from '../utils/bouquetLogic';
import { MiniFloristCrateArt } from './BouquetWrapperArt';
import { CrochetStemArt } from './CrochetStemArt';

interface FlowerProductCardProps {
  item: CatalogItem;
  quantity: number;
  onAdd: (item: CatalogItem) => void;
  onDecrement: (itemId: string) => void;
  compact?: boolean;
  studioShelf?: boolean;
  tiltIndex?: number;
  onPointerDragStart?: (e: React.PointerEvent, item: CatalogItem) => void;
  shouldSuppressClick?: () => boolean;
}

export const FlowerProductCard: React.FC<FlowerProductCardProps> = ({
  item,
  quantity,
  onAdd,
  onDecrement,
  compact = false,
  studioShelf = false,
  tiltIndex = 0,
  onPointerDragStart,
  shouldSuppressClick,
}) => {
  const handleDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    if (onPointerDragStart) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('application/knotsnco-item-id', item.id);
    e.dataTransfer.setData('text/plain', item.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleClickAdd = () => {
    if (shouldSuppressClick?.()) return;
    onAdd(item);
  };

  // Subtle organic florist tag angle (-1.6deg to +1.6deg) just like hand-pinned shelf tags
  const tagTilt =
    studioShelf && !compact
      ? tiltIndex % 3 === 0
        ? '-rotate-[1.6deg]'
        : tiltIndex % 3 === 1
        ? 'rotate-[1.4deg]'
        : '-rotate-[0.8deg]'
      : '';

  if (studioShelf && !compact) {
    return (
      <div
        draggable={!onPointerDragStart}
        onDragStart={handleDragStart}
        onPointerDown={(e) => onPointerDragStart?.(e, item)}
        style={{ touchAction: 'pan-x' }}
        className="group relative flex flex-col items-center shrink-0 select-none w-[112px] sm:w-[126px] lg:w-[148px] xl:w-[162px]"
      >
        {/* Minimal Dark Circular Selected Count Badge + Quick-Remove Button */}
        {quantity > 0 && (
          <div className="absolute top-0.5 right-1 lg:right-3 z-30 flex items-center gap-1">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onDecrement(item.id);
              }}
              aria-label={`Remove one ${item.name}`}
              title={`Remove one ${item.name}`}
              className="w-[22px] h-[22px] lg:w-[20px] lg:h-[20px] rounded-full bg-[#FFFEF8]/95 text-[#811B2B] border border-[#811B2B]/30 shadow-md flex items-center justify-center lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 transition-opacity hover:bg-[#F8D9D8] cursor-pointer"
            >
              <Minus className="w-2.5 h-2.5" strokeWidth={3} />
            </button>
            <span
              aria-label={`${quantity} of ${item.name} in bouquet`}
              className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#241117] text-[#FFFEF8] font-mono text-[11px] font-bold flex items-center justify-center shadow-[0_3px_8px_rgba(0,0,0,0.42)] ring-1 ring-[#FFFEF8]/50"
            >
              {quantity}
            </span>
          </div>
        )}

        {/* Neatly Fanned 5-Stem Crochet Bunch Seated Cleanly Inside Galvanized Silver Bucket + Slatted Crate */}
        <button
          type="button"
          onClick={handleClickAdd}
          aria-label={`Add ${item.name} (${formatINR(item.price)}) to bouquet`}
          className="relative w-full flex flex-col items-center cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFE23B] rounded-xl"
        >
          {/* Tidy symmetrical 5-stem bouquet — every stem pivots about the single
              bucket-mouth point and is seated base-down so the bunch reads as one
              neat arrangement tucked into the bucket instead of splaying apart. */}
          <div className="relative h-[74px] w-[104px] sm:h-[82px] sm:w-[116px] lg:h-[94px] lg:w-[134px] xl:h-[106px] xl:w-[146px] overflow-hidden flex items-end justify-center transition-transform duration-200 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.03] group-active:scale-95">
            {/* Far-left stem */}
            <div className="absolute inset-0 flex items-end justify-center origin-bottom -rotate-[24deg] z-[6] pointer-events-none">
              <div className="w-[44px] h-[58px] sm:w-[50px] sm:h-[64px] lg:w-[56px] lg:h-[72px] xl:w-[62px] xl:h-[80px]">
                <CrochetStemArt item={item} className="w-full h-full object-bottom" />
              </div>
            </div>
            {/* Far-right stem */}
            <div className="absolute inset-0 flex items-end justify-center origin-bottom rotate-[24deg] z-[6] pointer-events-none">
              <div className="w-[44px] h-[58px] sm:w-[50px] sm:h-[64px] lg:w-[56px] lg:h-[72px] xl:w-[62px] xl:h-[80px]">
                <CrochetStemArt item={item} className="w-full h-full object-bottom" />
              </div>
            </div>
            {/* Left stem */}
            <div className="absolute inset-0 flex items-end justify-center origin-bottom -rotate-[12deg] z-[8] pointer-events-none">
              <div className="w-[50px] h-[64px] sm:w-[56px] sm:h-[72px] lg:w-[62px] lg:h-[80px] xl:w-[70px] xl:h-[90px]">
                <CrochetStemArt item={item} className="w-full h-full object-bottom" />
              </div>
            </div>
            {/* Right stem */}
            <div className="absolute inset-0 flex items-end justify-center origin-bottom rotate-[12deg] z-[8] pointer-events-none">
              <div className="w-[50px] h-[64px] sm:w-[56px] sm:h-[72px] lg:w-[62px] lg:h-[80px] xl:w-[70px] xl:h-[90px]">
                <CrochetStemArt item={item} className="w-full h-full object-bottom" />
              </div>
            </div>
            {/* Centre hero stem */}
            <div className="absolute inset-0 flex items-end justify-center z-10 pointer-events-none">
              <div className="w-[56px] h-[70px] sm:w-[64px] sm:h-[80px] lg:w-[72px] lg:h-[90px] xl:w-[80px] xl:h-[100px]">
                <CrochetStemArt item={item} className="w-full h-full object-bottom" />
              </div>
            </div>
          </div>

          {/* Pop-Coloured Slatted Plastic Milk Crate + Galvanized Silver Zinc Bucket Seated on Pink Shelf */}
          <div className="relative z-20 -mt-[20px] sm:-mt-[22px] lg:-mt-[26px] xl:-mt-[30px] w-[76px] h-[50px] sm:w-[84px] sm:h-[56px] lg:w-[96px] lg:h-[64px] xl:w-[106px] xl:h-[70px] flex items-end justify-center pointer-events-none">
            <MiniFloristCrateArt
              color={item.crateColor}
              tiltIndex={tiltIndex}
              className="w-full h-full"
            />
          </div>
        </button>

        {/* Tactile Hand-Pinned 2-Line Cotton-Cardstock Florist Price Tag Hanging Over Glossy Butter-Yellow Tiles */}
        <button
          type="button"
          onClick={handleClickAdd}
          className={`relative z-20 mt-1 lg:mt-1.5 w-[100px] sm:w-[108px] lg:w-[118px] xl:w-[128px] bg-gradient-to-b from-[#FFFEF9] via-[#FDF9F1] to-[#F5ECDE] px-2 lg:px-2.5 pt-2 pb-1.5 rounded-[3px] shadow-[0_8px_16px_rgba(12,4,8,0.48),inset_0_1px_0_rgba(255,255,255,0.9)] border border-[#D8CBB7] text-center cursor-pointer transition-transform duration-200 group-hover:scale-[1.04] focus-visible:outline-2 focus-visible:outline-[#FFE23B] ${tagTilt}`}
        >
          {/* Tiny realistic brushed-silver florist pin dot */}
          <span
            aria-hidden="true"
            className="absolute top-[3px] left-1/2 -translate-x-1/2 w-[5px] h-[5px] rounded-full bg-gradient-to-br from-[#FFFFFF] via-[#B8B8B8] to-[#565656] shadow-[0_1px_1px_rgba(0,0,0,0.48)]"
          />
          <p className="font-ui font-bold text-[9.5px] sm:text-[10px] lg:text-[10.5px] xl:text-[11px] leading-[1.18] text-[#1E0A10] line-clamp-2">
            {item.name}
          </p>
          <p className="font-mono tabular-nums text-[10px] lg:text-[10.5px] xl:text-[11px] font-bold text-[#7A0A22] mt-0.5">
            {formatINR(item.price)}
          </p>
        </button>
      </div>
    );
  }

  // Compact / Mobile / Expanded View-All Grid Card
  return (
    <div
      draggable
      onDragStart={handleDragStart}
      className={`group relative flex flex-col items-center shrink-0 select-none ${
        compact ? 'w-[128px]' : 'w-[138px] sm:w-[148px]'
      }`}
    >
      {quantity > 0 && (
        <span
          aria-label={`${quantity} of ${item.name} in bouquet`}
          className="absolute top-1 right-2 z-20 min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#2B141A] text-[#FFF5CC] font-mono text-[11px] font-bold flex items-center justify-center shadow-md"
        >
          {quantity}
        </span>
      )}

      <button
        type="button"
        onClick={() => onAdd(item)}
        aria-label={`Add ${item.name} (${formatINR(item.price)}) to bouquet`}
        className="relative w-full flex flex-col items-center pt-1 pb-0.5 cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#811B2B] rounded-xl"
      >
        {/* Tidy 3-stem cluster — stems pivot about the bucket mouth and seat base-down so they nest neatly in the crate */}
        <div className="relative h-[88px] w-[104px] flex items-end justify-center transition-transform duration-200 ease-out group-hover:-translate-y-1 group-active:scale-95">
          <div className="absolute inset-0 flex items-end justify-center origin-bottom -rotate-[16deg] opacity-95 z-[8] pointer-events-none">
            <div className="w-[56px] h-[72px]">
              <CrochetStemArt item={item} className="w-full h-full object-bottom" />
            </div>
          </div>
          <div className="absolute inset-0 flex items-end justify-center origin-bottom rotate-[16deg] opacity-95 z-[8] pointer-events-none">
            <div className="w-[56px] h-[72px]">
              <CrochetStemArt item={item} className="w-full h-full object-bottom" />
            </div>
          </div>
          <div className="absolute inset-0 flex items-end justify-center z-10 pointer-events-none">
            <div className="w-[68px] h-[88px]">
              <CrochetStemArt item={item} className="w-full h-full object-bottom" />
            </div>
          </div>
        </div>

        <div className="relative z-10 -mt-6 w-[84px] h-[46px]">
          <MiniFloristCrateArt color={item.crateColor} className="w-full h-full" />
        </div>
      </button>

      <div className="relative z-10 mt-1 w-full bg-[#FFFEF8] rounded-lg border border-[#811B2B]/16 shadow-[0_4px_10px_rgba(45,18,24,0.14)] px-2.5 py-1.5 flex flex-col justify-between min-h-[76px]">
        <div>
          <p className="font-rounded font-semibold text-[11.5px] leading-tight text-[#3B1820] line-clamp-2">
            {item.name}
          </p>
          <p className="text-[10px] text-[#704952] mt-0.5 truncate">
            {item.colorLabel}
          </p>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-1">
          <span className="font-mono tabular-nums text-xs font-bold text-[#811B2B]">
            {formatINR(item.price)}
          </span>

          <div className="inline-flex items-center gap-1">
            {quantity > 0 && (
              <button
                type="button"
                onClick={() => onDecrement(item.id)}
                aria-label={`Remove one ${item.name}`}
                className="w-6 h-6 rounded-lg bg-[#F8D9D8] text-[#811B2B] hover:bg-[#ebb5b4] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Minus className="w-3 h-3" strokeWidth={2.8} />
              </button>
            )}
            <button
              type="button"
              onClick={() => onAdd(item)}
              aria-label={`Add one ${item.name}`}
              className="w-6 h-6 rounded-lg bg-[#811B2B] text-[#FFFEF8] hover:bg-[#631320] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2.8} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
