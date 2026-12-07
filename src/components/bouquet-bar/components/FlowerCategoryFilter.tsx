import React from 'react';
import { ArrowLeft, Search, ShoppingBag, X } from 'lucide-react';
import { FLOWER_CATEGORIES } from '../data/catalog';
import type { CatalogSection, FlowerCategory } from '../types/bouquet';

interface FlowerCategoryFilterProps {
  activeSection: CatalogSection;
  onSectionChange: (section: CatalogSection) => void;
  activeCategory: 'All Flowers' | FlowerCategory;
  onCategoryChange: (category: 'All Flowers' | FlowerCategory) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sectionCounts: {
    flowers: number;
    fillers: number;
    characters: number;
  };
  cartCount?: number;
  onOpenCart?: () => void;
  onBackHome?: () => void;
}

export const FlowerCategoryFilter: React.FC<FlowerCategoryFilterProps> = ({
  activeSection,
  onSectionChange,
  activeCategory,
  onCategoryChange,
  searchQuery,
  onSearchChange,
  sectionCounts,
  cartCount = 0,
  onOpenCart,
  onBackHome,
}) => {
  return (
    <div className="bg-[#FFFEF8]/95 backdrop-blur-sm border-b border-[#811B2B]/15 px-2.5 sm:px-5 py-1.5">
      <div className="max-w-[1400px] mx-auto flex flex-col gap-1.5">
        {/* Top Row: Back + Section Tabs (Flowers / Fillers / Companions) + Search + Cart */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center justify-between sm:justify-start gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto no-scrollbar">
              {onBackHome && (
                <button
                  type="button"
                  onClick={onBackHome}
                  aria-label="Back to start"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#FFF5CC] text-[#811B2B] border border-[#811B2B]/15 hover:bg-[#F5D76E] transition-colors shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}

              <div
                role="tablist"
                aria-label="Bouquet catalogue sections"
                className="inline-flex items-center gap-0.5 sm:gap-1 p-0.5 bg-[#FFF5CC] rounded-xl border border-[#811B2B]/12 overflow-x-auto max-w-full no-scrollbar"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSection === 'flowers'}
                  onClick={() => onSectionChange('flowers')}
                  className={`px-2.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-display font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    activeSection === 'flowers'
                      ? 'bg-[#811B2B] text-[#FFFEF8] shadow-sm'
                      : 'text-[#5E3841] hover:text-[#811B2B]'
                  }`}
                >
                  Flowers (61)
                  {sectionCounts.flowers > 0 && (
                    <span className="ml-1 font-mono text-[10.5px] opacity-90">
                      · {sectionCounts.flowers}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSection === 'fillers'}
                  onClick={() => onSectionChange('fillers')}
                  className={`px-2.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-display font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    activeSection === 'fillers'
                      ? 'bg-[#811B2B] text-[#FFFEF8] shadow-sm'
                      : 'text-[#5E3841] hover:text-[#811B2B]'
                  }`}
                >
                  <span className="sm:hidden">Extras (22)</span>
                  <span className="hidden sm:inline">Add a Little Extra (22)</span>
                  {sectionCounts.fillers > 0 && (
                    <span className="ml-1 font-mono text-[10.5px] opacity-90">
                      · {sectionCounts.fillers}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSection === 'characters'}
                  onClick={() => onSectionChange('characters')}
                  className={`px-2.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-display font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    activeSection === 'characters'
                      ? 'bg-[#811B2B] text-[#FFFEF8] shadow-sm'
                      : 'text-[#5E3841] hover:text-[#811B2B]'
                  }`}
                >
                  <span className="sm:hidden">Companions (9)</span>
                  <span className="hidden sm:inline">Cute Companions (9)</span>
                  {sectionCounts.characters > 0 && (
                    <span className="ml-1 font-mono text-[10.5px] opacity-90">
                      · {sectionCounts.characters}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {onOpenCart && (
              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`Open shopping cart with ${cartCount} ${
                  cartCount === 1 ? 'bouquet' : 'bouquets'
                }`}
                className="sm:hidden inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#FFF5CC] text-[#811B2B] border border-[#811B2B]/18 hover:bg-[#F5D76E] transition-colors text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" strokeWidth={2.2} />
                <span
                  data-testid="header-cart-count"
                  className="font-mono tabular-nums text-[11px] font-bold min-w-[18px] h-[18px] px-1 rounded-full bg-[#811B2B] text-[#FFFEF8] inline-flex items-center justify-center"
                >
                  {cartCount}
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto sm:flex-1 sm:justify-end">
            {/* Search input */}
            <div className="relative flex-1 sm:min-w-[180px] sm:max-w-xs">
              <Search className="w-3.5 h-3.5 text-[#704952] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={
                  activeSection === 'flowers'
                    ? 'Search roses, lotus, tulip...'
                    : activeSection === 'fillers'
                    ? 'Search baby breath, leaf...'
                    : 'Search bunny, chick, bee...'
                }
                aria-label="Search bouquet items"
                className="w-full pl-8 pr-7 py-1 sm:py-1.5 text-xs sm:text-sm rounded-xl bg-[#FFFEF8] border border-[#811B2B]/20 text-[#3B1820] placeholder:text-[#9A7A82] focus:outline-none focus:border-[#811B2B]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#704952] hover:text-[#811B2B] p-0.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {onOpenCart && (
              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`Open shopping cart with ${cartCount} ${
                  cartCount === 1 ? 'bouquet' : 'bouquets'
                }`}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF5CC] text-[#811B2B] border border-[#811B2B]/18 hover:bg-[#F5D76E] transition-colors text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" strokeWidth={2.2} />
                <span>Cart</span>
                <span
                  data-testid="header-cart-count"
                  className="font-mono tabular-nums text-[11px] font-bold min-w-[18px] h-[18px] px-1 rounded-full bg-[#811B2B] text-[#FFFEF8] inline-flex items-center justify-center"
                >
                  {cartCount}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Second Row: 8 Flower Category Filters when viewing Flowers */}
        {activeSection === 'flowers' && (
          <div
            role="group"
            aria-label="Filter flowers by category"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
          >
            {FLOWER_CATEGORIES.map((category) => {
              const isActive = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => onCategoryChange(category)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#F8D9D8] text-[#811B2B] border border-[#811B2B]/35'
                      : 'bg-transparent text-[#5E3841] hover:bg-[#FFF5CC]/80 hover:text-[#811B2B] border border-transparent'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
