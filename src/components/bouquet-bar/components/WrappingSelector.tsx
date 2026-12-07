import React from 'react';
import { Check } from 'lucide-react';
import { WRAPPING_OPTIONS } from '../data/catalog';
import type { WrappingOption } from '../types/bouquet';
import { MiniWrappingConeArt } from './BouquetWrapperArt';

interface WrappingSelectorProps {
  selectedWrappingId: string;
  onSelect: (wrappingId: string) => void;
  studioCounter?: boolean;
}

export const WrappingSelector: React.FC<WrappingSelectorProps> = ({
  selectedWrappingId,
  onSelect,
  studioCounter = false,
}) => {
  if (studioCounter) {
    return (
      <div className="w-full flex flex-col items-center">
        {/* Crinkled Wrapping Cones Sitting Directly on the Sunlit Pink Countertop */}
        <div className="grid grid-cols-3 lg:grid-cols-6 gap-x-1 gap-y-0.5 lg:gap-0.5 w-full">
          {WRAPPING_OPTIONS.map((wrap: WrappingOption) => {
            const isSelected = wrap.id === selectedWrappingId;
            return (
              <button
                key={wrap.id}
                type="button"
                onClick={() => onSelect(wrap.id)}
                aria-pressed={isSelected}
                aria-label={`Select ${wrap.name}`}
                className={`group relative flex flex-col items-center py-0.5 px-0.5 rounded-xl transition-all cursor-pointer text-center ${
                  isSelected ? 'scale-108' : 'hover:-translate-y-1'
                }`}
              >
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1 top-0 bottom-3 rounded-full bg-[#FFE23B]/60 blur-md pointer-events-none"
                  />
                )}
                {isSelected && (
                  <span className="absolute -top-0.5 right-0.5 z-20 w-3.5 h-3.5 rounded-full bg-[#811B2B] text-[#FFFEF8] flex items-center justify-center shadow-sm ring-1 ring-[#FFFEF8]">
                    <Check className="w-2.5 h-2.5" strokeWidth={3} />
                  </span>
                )}

                <div className="relative z-10 h-[44px] w-[44px] lg:h-[50px] lg:w-[50px] xl:h-[56px] xl:w-[56px] flex items-center justify-center transition-transform group-hover:scale-108">
                  <MiniWrappingConeArt wrapping={wrap} className="w-full h-full" />
                </div>

                <span
                  className={`relative z-10 text-[9px] xl:text-[9.5px] font-sans leading-tight truncate max-w-full ${
                    isSelected
                      ? 'font-bold text-[#6E1022]'
                      : 'font-semibold text-[#4E1B28]'
                  }`}
                >
                  {wrap.shortName}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="mb-3">
        <h3 className="font-display text-lg font-bold text-[#811B2B]">
          Let&apos;s Dress It Up!
        </h3>
        <p className="text-xs text-[#5E3841]">
          Choose your wrapping paper · Complimentary with your bouquet
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {WRAPPING_OPTIONS.map((wrap: WrappingOption) => {
          const isSelected = wrap.id === selectedWrappingId;
          return (
            <button
              key={wrap.id}
              type="button"
              onClick={() => onSelect(wrap.id)}
              aria-pressed={isSelected}
              aria-label={`Select ${wrap.name}`}
              className={`group relative flex flex-col items-center p-2.5 rounded-2xl border-2 transition-all cursor-pointer text-center ${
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

              <div className="h-14 w-12 flex items-center justify-center mb-1 transition-transform group-hover:scale-105">
                <MiniWrappingConeArt wrapping={wrap} className="w-full h-full" />
              </div>

              <span className="text-[11px] font-display font-semibold text-[#3B1820] leading-tight">
                {wrap.shortName}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
