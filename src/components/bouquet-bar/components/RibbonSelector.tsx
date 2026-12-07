import React from 'react';
import { Check } from 'lucide-react';
import { RIBBON_OPTIONS } from '../data/catalog';
import type { RibbonOption } from '../types/bouquet';
import { RibbonBowArt } from './BouquetWrapperArt';

interface RibbonSelectorProps {
  selectedRibbonId: string | null;
  onSelect: (ribbonId: string | null) => void;
  studioCounter?: boolean;
  onPointerDragStart?: (e: React.PointerEvent, ribbon: RibbonOption) => void;
  shouldSuppressClick?: () => boolean;
}

export const RibbonSelector: React.FC<RibbonSelectorProps> = ({
  selectedRibbonId,
  onSelect,
  studioCounter = false,
  onPointerDragStart,
  shouldSuppressClick,
}) => {
  if (studioCounter) {
    return (
      <div className="w-full flex flex-col items-center">
        {/* Glossy Liquid-Satin Bows Sitting Directly on the Sunlit Pink Countertop (3x2 on mobile for generous touch targets, single 6-row on lg+) */}
        <div className="grid grid-cols-3 lg:grid-cols-6 gap-x-1 gap-y-0.5 lg:gap-0.5 w-full">
          {RIBBON_OPTIONS.map((ribbon) => {
            const isSelected = ribbon.id === selectedRibbonId;
            return (
              <button
                key={ribbon.id}
                type="button"
                draggable={!onPointerDragStart}
                onDragStart={(e) => {
                  if (onPointerDragStart) {
                    e.preventDefault();
                    return;
                  }
                  e.dataTransfer.setData('application/knotsnco-ribbon-id', ribbon.id);
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                onPointerDown={(e) => onPointerDragStart?.(e, ribbon)}
                onClick={() => {
                  if (shouldSuppressClick?.()) return;
                  onSelect(ribbon.id);
                }}
                style={{ touchAction: 'none' }}
                aria-pressed={isSelected}
                aria-label={`Tie ${ribbon.name}`}
                className={`group relative flex flex-col items-center py-0.5 px-0.5 rounded-xl transition-all cursor-grab active:cursor-grabbing text-center select-none ${
                  isSelected
                    ? 'scale-108'
                    : 'hover:-translate-y-1'
                }`}
              >
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0.5 top-0 bottom-3 rounded-full bg-[#FFE23B]/60 blur-md pointer-events-none"
                  />
                )}
                {isSelected && (
                  <span className="absolute -top-0.5 right-0.5 z-20 w-3.5 h-3.5 rounded-full bg-[#811B2B] text-[#FFFEF8] flex items-center justify-center shadow-sm ring-1 ring-[#FFFEF8]">
                    <Check className="w-2.5 h-2.5" strokeWidth={3} />
                  </span>
                )}

                <div className="relative z-10 h-[38px] w-[46px] lg:h-[50px] lg:w-[58px] xl:h-[58px] xl:w-[66px] flex items-center justify-center transition-transform group-hover:scale-110 pointer-events-none">
                  <RibbonBowArt ribbon={ribbon} className="w-full h-full" />
                </div>

                <span
                  className={`relative z-10 text-[9px] xl:text-[9.5px] font-sans leading-tight truncate max-w-full ${
                    isSelected
                      ? 'font-bold text-[#6E1022]'
                      : 'font-semibold text-[#4E1B28]'
                  }`}
                >
                  {ribbon.shortName}
                </span>
              </button>
            );
          })}
        </div>

        {selectedRibbonId && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="mt-0.5 text-[10.5px] font-semibold text-[#811B2B] underline decoration-[#811B2B]/50 underline-offset-2 hover:decoration-[#811B2B] cursor-pointer"
          >
            Untie ribbon
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <h3 className="font-display text-lg font-bold text-[#811B2B]">
            The Finishing Touch
          </h3>
          <p className="text-xs text-[#5E3841]">
            Click or drag a ribbon onto your bouquet · Complimentary
          </p>
        </div>
        {selectedRibbonId && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="text-[11px] font-semibold text-[#811B2B] hover:underline whitespace-nowrap cursor-pointer"
          >
            Untie
          </button>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {RIBBON_OPTIONS.map((ribbon) => {
          const isSelected = ribbon.id === selectedRibbonId;
          return (
            <button
              key={ribbon.id}
              type="button"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/knotsnco-ribbon-id', ribbon.id);
                e.dataTransfer.effectAllowed = 'copy';
              }}
              onClick={() => onSelect(ribbon.id)}
              aria-pressed={isSelected}
              aria-label={`Tie ${ribbon.name}`}
              className={`group relative flex flex-col items-center p-2.5 rounded-2xl border-2 transition-all cursor-grab active:cursor-grabbing text-center ${
                isSelected
                  ? 'bg-[#FFFEF8] border-[#811B2B] shadow-[0_6px_14px_rgba(129,27,43,0.16)] -translate-y-0.5'
                  : 'bg-[#FFFEF8]/82 border-[#811B2B]/14 hover:bg-[#FFFEF8] hover:border-[#811B2B]/40'
              }`}
            >
              {isSelected && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#811B2B] text-[#FFFEF8] flex items-center justify-center">
                  <Check className="w-2.5 h-2.5" strokeWidth={3} />
                </span>
              )}

              <div className="h-14 flex items-center justify-center transition-transform group-hover:scale-105">
                <RibbonBowArt ribbon={ribbon} className="w-16 h-14" />
              </div>

              <span className="mt-1 text-[11px] font-display font-semibold text-[#3B1820] leading-tight">
                {ribbon.shortName}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
