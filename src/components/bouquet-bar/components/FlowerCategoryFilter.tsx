import React from 'react';
import { ArrowLeft, Search, ShoppingBag, X } from 'lucide-react';
import { FLOWER_CATEGORIES } from '../data/catalog';
import type { FlowerCategory } from '../types/bouquet';

interface FlowerCategoryFilterProps {
  activeCategory: 'All Flowers' | FlowerCategory;
  onCategoryChange: (category: 'All Flowers' | FlowerCategory) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  total: string;
  onReceipt: () => void;
  cartCount?: number;
  onOpenCart?: () => void;
  onBackHome?: () => void;
}

export const FlowerCategoryFilter: React.FC<FlowerCategoryFilterProps> = ({
  activeCategory,
  onCategoryChange,
  searchQuery,
  onSearchChange,
  total, onReceipt,
  cartCount = 0,
  onOpenCart,
  onBackHome,
}) => {
  return (
    <div className="sticky top-0 z-50 [@media(max-height:500px)]:static bg-[#FFFEF8]/95 backdrop-blur-sm border-b border-[#811B2B]/15 px-2.5 sm:px-5 py-1.5">
      <div className="max-w-[1400px] mx-auto flex flex-col gap-1.5">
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

              <div>
                <h1 className="font-rounded text-base sm:text-xl font-bold text-[#811B2B]">Choose Your Blooms</h1>
                <p className="text-[11px] sm:text-xs leading-tight text-[#704952]">Pick your favourite crochet flowers and create a bouquet that's completely yours.</p>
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
            <button type="button" onClick={onReceipt} aria-live="polite" className="shrink-0 rounded-xl bg-[#811B2B] px-3 py-2 font-bold text-xs text-white cursor-pointer">
              Receipt · {total}
            </button>
            <div className="relative min-w-0 flex-1 sm:min-w-[180px] sm:max-w-xs">
              <Search className="w-3.5 h-3.5 text-[#704952] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search blooms…"
                aria-label="Search bouquet items"
                className="w-full pl-8 pr-7 py-1 sm:py-1.5 text-base lg:text-sm rounded-xl bg-[#FFFEF8] border border-[#811B2B]/20 text-[#3B1820] placeholder:text-[#9A7A82] focus:outline-none focus:border-[#811B2B]"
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
                  aria-pressed={isActive}
                  onClick={() => onCategoryChange(category)}
                  className={`px-3 min-h-8 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
      </div>
    </div>
  );
};
