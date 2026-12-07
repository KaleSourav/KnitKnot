import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Grid2x2, Rows3 } from 'lucide-react';
import type { CatalogItem, CatalogSection } from '../types/bouquet';
import { FlowerProductCard } from './FlowerProductCard';

interface FlowerShelfProps {
  items: CatalogItem[];
  section: CatalogSection;
  itemCounts: Record<string, number>;
  onAdd: (item: CatalogItem) => void;
  onDecrement: (itemId: string) => void;
}

const SECTION_HEADING: Record<CatalogSection, { title: string; subtitle: string }> = {
  flowers: {
    title: 'THE BOUQUET BAR',
    subtitle: 'Click or drag any crochet bloom into your bouquet',
  },
  fillers: {
    title: 'ADD A LITTLE EXTRA',
    subtitle: 'Optional crochet leaves, baby’s breath, and heart sticks',
  },
  characters: {
    title: 'ADD A CUTE LITTLE COMPANION',
    subtitle: 'Optional handmade crochet amigurumi friends for your bouquet',
  },
};

export const FlowerShelf: React.FC<FlowerShelfProps> = ({
  items,
  section,
  itemCounts,
  onAdd,
  onDecrement,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [expandedGrid, setExpandedGrid] = useState(false);

  const scrollShelf = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = Math.max(320, el.clientWidth * 0.72);
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  const info = SECTION_HEADING[section];

  return (
    <section
      aria-label="Florist flower display shelf"
      className="relative knots-checker-wall border-b-4 border-[#811B2B]/25 pt-3 pb-3.5 overflow-hidden"
    >
      {/* Subtle warm scrim vignette so wall looks sunlit and cozy */}
      <div
        className="absolute inset-0 bg-gradient-to-b from-[#FFFEF8]/18 via-transparent to-[#3B1820]/18 pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-[1440px] mx-auto px-3 sm:px-6">
        {/* Framed Wooden / Cream Studio Sign Centered on the Checkerboard Wall */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="hidden md:flex items-center gap-2 bg-[#FFFEF8]/95 border border-[#811B2B]/20 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#5E3841] shadow-sm">
            <span>Showing {items.length} handmade designs</span>
          </div>

          <div className="mx-auto bg-[#FFFEF8] border-[3px] border-[#811B2B] rounded-2xl px-5 py-1.5 shadow-[0_8px_20px_rgba(59,24,32,0.22)] text-center">
            <p className="font-display font-bold text-base sm:text-lg tracking-wide text-[#811B2B] leading-tight">
              {info.title}
            </p>
            <p className="text-[11px] font-semibold text-[#704952]">
              {info.subtitle}
            </p>
          </div>

          {/* Shelf View Controls */}
          <div className="flex items-center gap-1.5 ml-auto md:ml-0">
            <button
              type="button"
              onClick={() => setExpandedGrid((prev) => !prev)}
              aria-label={expandedGrid ? 'Switch to studio shelf row' : 'Expand all items grid'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFEF8] text-[#811B2B] border border-[#811B2B]/25 hover:bg-[#FFF5CC] text-xs font-semibold shadow-sm cursor-pointer whitespace-nowrap"
            >
              {expandedGrid ? (
                <>
                  <Rows3 className="w-3.5 h-3.5" />
                  <span>Shelf Row</span>
                </>
              ) : (
                <>
                  <Grid2x2 className="w-3.5 h-3.5" />
                  <span>View All ({items.length})</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Flower Crates on the Pink Studio Display Shelf */}
        {items.length === 0 ? (
          <div className="bg-[#FFFEF8]/95 rounded-2xl border border-[#811B2B]/20 p-6 text-center max-w-md mx-auto my-4">
            <p className="font-display font-semibold text-[#811B2B]">
              No matching crochet stems found
            </p>
            <p className="text-xs text-[#704952] mt-1">
              Try clearing your search or choosing another flower category.
            </p>
          </div>
        ) : expandedGrid ? (
          <div className="bg-[#FFFEF8]/92 backdrop-blur-xs rounded-2xl border-2 border-[#811B2B]/20 p-4 max-h-[340px] overflow-y-auto shadow-inner">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-3 justify-items-center">
              {items.map((item) => (
                <FlowerProductCard
                  key={item.id}
                  item={item}
                  quantity={itemCounts[item.id] ?? 0}
                  onAdd={onAdd}
                  onDecrement={onDecrement}
                  compact
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="relative">
            {/* Pink Horizontal Display Shelf Ledge behind the crates */}
            <div
              className="absolute left-0 right-0 top-[82px] h-8 rounded-lg bg-gradient-to-b from-[#F8D9D8] to-[#E6B2B2] border-y-2 border-[#811B2B]/20 shadow-[0_8px_16px_rgba(59,24,32,0.22)] pointer-events-none"
              aria-hidden="true"
            />

            {/* Left / Right Scroll Arrows */}
            <button
              type="button"
              onClick={() => scrollShelf('left')}
              aria-label="Scroll shelf left"
              className="hidden sm:flex absolute left-1 top-[72px] z-20 w-9 h-9 rounded-full bg-[#FFFEF8] border-2 border-[#811B2B]/25 text-[#811B2B] items-center justify-center shadow-md hover:bg-[#FFF5CC] cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => scrollShelf('right')}
              aria-label="Scroll shelf right"
              className="hidden sm:flex absolute right-1 top-[72px] z-20 w-9 h-9 rounded-full bg-[#FFFEF8] border-2 border-[#811B2B]/25 text-[#811B2B] items-center justify-center shadow-md hover:bg-[#FFF5CC] cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div
              ref={scrollRef}
              data-testid="flower-shelf-track"
              className="relative z-10 flex items-start gap-3 sm:gap-4 overflow-x-auto no-scrollbar px-2 sm:px-11 pb-1 pt-1"
            >
              {items.map((item) => (
                <FlowerProductCard
                  key={item.id}
                  item={item}
                  quantity={itemCounts[item.id] ?? 0}
                  onAdd={onAdd}
                  onDecrement={onDecrement}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
