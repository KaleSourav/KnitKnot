import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  ArrowRight,
  Sparkles,
  Tag,
  ShoppingBag,
  Check,
  SlidersHorizontal,
  ImageOff,
} from 'lucide-react';
import type { ShopProduct } from '../data/allProductsData';
import { optimizeShopifyImageUrl } from '../utils/priceResolution';
import {
  COLLECTION_SEARCH_CONFIGS,
  buildProductSearchIndex,
  formatInrPrice,
  runProductSearch,
} from '../utils/productSearch';

interface SearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  products: ShopProduct[];
  onProductClick: (productId: string) => void;
  onCategorySelect: (shopCategory: string) => void;
  onAddToCart: (product: ShopProduct) => Promise<void>;
}

type SortMode = 'relevance' | 'price-asc' | 'price-desc';

const QUICK_SEARCH_CHIPS = [
  'Bouquets',
  'Key chains',
  'Sunflower',
  'Under ₹500',
  '₹999',
  'Flower Pots',
  'Pink Lotus',
  'Plushies',
];

const INITIAL_RESULTS_LIMIT = 24;

export const SearchOverlay: React.FC<SearchOverlayProps> = ({
  isOpen,
  onClose,
  products,
  onProductClick,
  onCategorySelect,
  onAddToCart,
}) => {
  const [query, setQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('relevance');
  const [showAllResults, setShowAllResults] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [addingIds, setAddingIds] = useState<Record<string, boolean>>({});
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const lastFocusedElementRef = useRef<HTMLElement | null>(null);

  const searchIndex = useMemo(() => buildProductSearchIndex(products), [products]);

  const searchResponse = useMemo(
    () => runProductSearch(searchIndex, query),
    [searchIndex, query]
  );

  const sortedResults = useMemo(() => {
    const base = [...searchResponse.results];
    if (sortMode === 'price-asc') {
      base.sort((a, b) => a.product.price - b.product.price || b.score - a.score);
    } else if (sortMode === 'price-desc') {
      base.sort((a, b) => b.product.price - a.product.price || b.score - a.score);
    }
    return base;
  }, [searchResponse.results, sortMode]);

  const visibleResults = useMemo(
    () =>
      showAllResults
        ? sortedResults
        : sortedResults.slice(0, INITIAL_RESULTS_LIMIT),
    [sortedResults, showAllResults]
  );

  const popularDefaults = useMemo(() => {
    const featured = products.filter(
      (p) => p.inStock && p.price >= 150 && (p.badge || p.rawCategory === 'Bouquets' || p.rawCategory === 'Flower Pots')
    );
    return (featured.length >= 6 ? featured : products).slice(0, 6);
  }, [products]);

  // Manage body scroll lock, Escape handler, and focus restoration
  useEffect(() => {
    if (!isOpen) return;

    lastFocusedElementRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      if (lastFocusedElementRef.current && typeof lastFocusedElementRef.current.focus === 'function') {
        lastFocusedElementRef.current.focus();
      }
    };
  }, [isOpen, onClose]);

  const handleQueryChange = (nextValue: string) => {
    setQuery(nextValue);
    setShowAllResults(false);
    setHighlightedIndex(-1);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  };

  const handleSelectProduct = (productId: string) => {
    onClose();
    onProductClick(productId);
  };

  const handleSelectCategory = (shopCategory: string) => {
    onClose();
    onCategorySelect(shopCategory);
  };

  const handleQuickAdd = async (
    e: React.MouseEvent,
    product: ShopProduct
  ) => {
    e.stopPropagation();
    if (!product.variantId || !product.inStock || addingIds[product.id]) return;

    setAddingIds((prev) => ({ ...prev, [product.id]: true }));
    try {
      await onAddToCart(product);
      setAddedIds((prev) => ({ ...prev, [product.id]: true }));
      window.setTimeout(() => {
        setAddedIds((prev) => ({ ...prev, [product.id]: false }));
      }, 1600);
    } catch {
      // Silently recover; user can open product details if variant needs attention
    } finally {
      setAddingIds((prev) => ({ ...prev, [product.id]: false }));
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (visibleResults.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev < visibleResults.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : visibleResults.length - 1
      );
    } else if (e.key === 'Enter') {
      const targetIndex = highlightedIndex >= 0 ? highlightedIndex : 0;
      const targetMatch = visibleResults[targetIndex];
      if (targetMatch) {
        e.preventDefault();
        handleSelectProduct(targetMatch.product.id);
      }
    }
  };

  if (!isOpen) return null;

  const hasQuery = query.trim().length > 0;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center bg-[#2D2424]/55 backdrop-blur-sm p-0 sm:p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Search Knotsnco crafts"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="w-full max-w-4xl h-dvh sm:h-auto sm:max-h-[88vh] bg-[#FFFDF8] sm:rounded-3xl border-b sm:border-2 border-[#641623]/20 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Sticky Search Input Bar */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 bg-[#FBF8CF]/75 border-b border-[#641623]/12 flex items-center gap-2.5 sm:gap-3">
          <div className="flex-1 relative flex items-center bg-[#FFFDF8] border-2 border-[#641623]/25 focus-within:border-[#641623] rounded-full px-3.5 py-2 sm:px-4 sm:py-2.5 shadow-sm transition-colors">
            <Search className="w-4 h-4 sm:w-5 sm:h-5 text-[#641623]/75 shrink-0 mr-2.5" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Search bouquets, key chains, pink lotus, ₹999, under 500..."
              aria-label="Search handmade crochet crafts, categories, or prices"
              className="w-full bg-transparent text-[#2D2424] placeholder:text-[#2D2424]/45 text-sm sm:text-base focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {hasQuery && (
              <button
                type="button"
                onClick={() => {
                  handleQueryChange('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search query"
                className="ml-1.5 p-1 rounded-full text-[#641623]/60 hover:text-[#641623] hover:bg-[#641623]/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="h-10 w-10 sm:h-11 sm:w-11 shrink-0 rounded-full flex items-center justify-center border border-[#641623]/20 bg-[#FFFDF8] text-[#641623] hover:bg-[#641623] hover:text-[#FFFDF8] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-5"
        >
          {!hasQuery ? (
            <>
              {/* Popular Search Chips */}
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#811B2B]/75 mb-2.5 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Try Searching
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_SEARCH_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        handleQueryChange(chip);
                        inputRef.current?.focus();
                      }}
                      className="px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium bg-[#FBF8CF] text-[#641623] border border-[#641623]/20 hover:bg-[#641623] hover:text-[#FFFDF8] transition-colors cursor-pointer"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              {/* Category Shortcuts */}
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#811B2B]/75 mb-2.5 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5" />
                  Browse Collections
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {COLLECTION_SEARCH_CONFIGS.map((cfg) => {
                    const count = searchIndex.categoryTotals.get(cfg.collectionKey) || 0;
                    return (
                      <button
                        key={cfg.collectionKey}
                        type="button"
                        onClick={() => handleSelectCategory(cfg.shopCategory)}
                        className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-white border border-[#641623]/15 hover:border-[#641623] hover:bg-[#FBF8CF]/50 text-left transition-all cursor-pointer group"
                      >
                        <span className="text-xs sm:text-sm font-medium text-[#2D2424] group-hover:text-[#641623] truncate pr-1">
                          {cfg.label}
                        </span>
                        <span className="text-[11px] font-semibold text-[#641623]/70 shrink-0">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Popular Gifts Grid */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#811B2B]/75">
                    Handcrafted Favorites
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSelectCategory('all')}
                    className="text-xs font-medium text-[#641623] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    Shop All ({products.length})
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3">
                  {popularDefaults.map((product) => (
                    <div
                      key={product.id}
                      onClick={() => handleSelectProduct(product.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectProduct(product.id);
                        }
                      }}
                      className="flex items-center gap-3 p-2.5 rounded-2xl bg-white border border-[#641623]/12 hover:border-[#641623]/45 hover:shadow-sm transition-all cursor-pointer group"
                    >
                      {product.image ? <img
                        src={optimizeShopifyImageUrl(product.image, 200)}
                        alt={product.name}
                        loading="eager"
                        decoding="async"
                        className="w-16 h-16 rounded-xl object-cover bg-[#FBF8CF] shrink-0"
                      /> : <ImageOff className="w-16 h-16 p-5 bg-[#fff6e4] rounded-xl shrink-0" aria-label="Photo unavailable" />}
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] uppercase tracking-wider text-[#811B2B]/75 truncate">
                          {product.category}
                        </p>
                        <p className="text-sm font-medium text-[#2D2424] group-hover:text-[#641623] line-clamp-1">
                          {product.name}
                        </p>
                        <p className="text-sm font-semibold text-[#641623] mt-0.5">
                          {formatInrPrice(product.price)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Query Interpretation + Sort Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#641623]/10">
                <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                  <span className="font-semibold text-[#641623]">
                    {sortedResults.length}{' '}
                    {sortedResults.length === 1 ? 'result' : 'results'}
                  </span>
                  {searchResponse.correctedQuery && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FBF8CF] border border-[#641623]/20 text-[#641623] text-xs font-medium">
                      Showing results for &ldquo;{searchResponse.correctedQuery}&rdquo;
                    </span>
                  )}
                  {searchResponse.priceIntent.priceSummary && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#641623]/10 text-[#641623] text-xs font-medium">
                      {searchResponse.isFallbackNearPrice
                        ? `Closest around ${formatInrPrice(searchResponse.priceIntent.exactPrice!)}`
                        : searchResponse.priceIntent.priceSummary}
                    </span>
                  )}
                </div>

                {sortedResults.length > 1 && (
                  <div className="flex items-center gap-1.5 text-xs">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#641623]/70" />
                    <select
                      value={sortMode}
                      onChange={(e) => setSortMode(e.target.value as SortMode)}
                      aria-label="Sort search results"
                      className="bg-[#FFFDF8] border border-[#641623]/20 rounded-full px-2.5 py-1 text-xs font-medium text-[#641623] focus:outline-none focus:border-[#641623] cursor-pointer"
                    >
                      <option value="relevance">Best Match</option>
                      <option value="price-asc">Price: Low to High</option>
                      <option value="price-desc">Price: High to Low</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Matched Category Quick Jump Pills */}
              {searchResponse.matchedCategories.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {searchResponse.matchedCategories.map((cat) => (
                    <button
                      key={cat.collectionKey}
                      type="button"
                      onClick={() => handleSelectCategory(cat.shopCategory)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#641623] text-[#FFFDF8] text-xs sm:text-sm font-medium hover:bg-[#811B2B] transition-colors cursor-pointer"
                    >
                      <span>
                        Open {cat.label} ({cat.totalInCategory})
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              )}

              {/* Results Grid or Empty State */}
              {sortedResults.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                    {visibleResults.map((match, idx) => {
                      const { product, exactPriceMatch } = match;
                      const isHighlighted = idx === highlightedIndex;
                      const isAdding = !!addingIds[product.id];
                      const isAdded = !!addedIds[product.id];
                      const canQuickAdd = Boolean(product.variantId && product.inStock);

                      return (
                        <div
                          key={product.id}
                          onClick={() => handleSelectProduct(product.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectProduct(product.id);
                            }
                          }}
                          className={`flex items-center gap-3 p-2.5 sm:p-3 rounded-2xl bg-white border transition-all cursor-pointer group ${
                            isHighlighted
                              ? 'border-[#641623] ring-2 ring-[#641623]/20 shadow-sm'
                              : 'border-[#641623]/12 hover:border-[#641623]/50 hover:shadow-sm'
                          }`}
                        >
                          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-[#FBF8CF] shrink-0">
                            {product.image ? <img
                              src={optimizeShopifyImageUrl(product.image, 240)}
                              alt={product.name}
                              loading="eager"
                              decoding="async"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            /> : <ImageOff className="w-full h-full p-7 bg-[#fff6e4]" aria-label="Photo unavailable" />}
                            {!product.inStock && (
                              <span className="absolute inset-x-0 bottom-0 bg-[#2D2424]/75 text-white text-[10px] text-center py-0.5 font-medium">
                                Sold out
                              </span>
                            )}
                          </div>

                          <div className="min-w-0 flex-1 flex flex-col justify-between self-stretch py-0.5">
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] sm:text-[11px] uppercase tracking-wider font-semibold text-[#811B2B]/80 truncate">
                                  {product.category}
                                </span>
                                {exactPriceMatch && searchResponse.priceIntent.exactPrice !== null && (
                                  <span className="px-1.5 py-0.5 rounded-full bg-[#FBF8CF] border border-[#641623]/25 text-[10px] font-semibold text-[#641623]">
                                    Exact Price
                                  </span>
                                )}
                              </div>
                              <h3 className="font-handwritten font-semibold text-[clamp(1.1875rem,1.05rem+0.45vw,1.4375rem)] text-[#2D2424] group-hover:text-[#641623] line-clamp-2 leading-[1.15] pb-0.5 mt-0.5">
                                {product.name}
                              </h3>
                            </div>

                            <div className="flex items-center justify-between gap-2 mt-1.5">
                              <div className="flex items-baseline gap-1.5">
                                <span className="text-sm sm:text-base font-semibold text-[#641623]">
                                  {formatInrPrice(product.price)}
                                </span>
                                {product.originalPrice && product.originalPrice > product.price && (
                                  <span className="text-xs text-[#2D2424]/45 line-through">
                                    {formatInrPrice(product.originalPrice)}
                                  </span>
                                )}
                              </div>

                              {canQuickAdd && (
                                <button
                                  type="button"
                                  onClick={(e) => handleQuickAdd(e, product)}
                                  disabled={isAdding}
                                  aria-label={`Add ${product.name} to cart`}
                                  className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full font-ui text-xs font-semibold uppercase tracking-[0.05em] transition-all cursor-pointer ${
                                    isAdded
                                      ? 'bg-emerald-700 text-white'
                                      : 'bg-[#FBF8CF] text-[#641623] border border-[#641623]/25 hover:bg-[#641623] hover:text-[#FFFDF8]'
                                  }`}
                                >
                                  {isAdded ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" />
                                      <span>Added</span>
                                    </>
                                  ) : (
                                    <>
                                      <ShoppingBag className="w-3 h-3" />
                                      <span>{isAdding ? '...' : 'Add'}</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {!showAllResults && sortedResults.length > INITIAL_RESULTS_LIMIT && (
                    <div className="pt-2 flex justify-center">
                      <button
                        type="button"
                        onClick={() => setShowAllResults(true)}
                        className="px-5 py-2 rounded-full bg-[#FBF8CF] border border-[#641623]/25 text-xs sm:text-sm font-semibold text-[#641623] hover:bg-[#641623] hover:text-[#FFFDF8] transition-colors cursor-pointer"
                      >
                        Show all {sortedResults.length} matching crafts
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="py-10 px-4 text-center space-y-4">
                  <div className="w-12 h-12 rounded-full bg-[#FBF8CF] border border-[#641623]/20 flex items-center justify-center mx-auto text-[#641623]">
                    <Search className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-base sm:text-lg font-semibold text-[#641623]">
                      No matches found for &ldquo;{query.trim()}&rdquo;
                    </p>
                    <p className="text-xs sm:text-sm text-[#2D2424]/70 mt-1 max-w-md mx-auto">
                      Try searching by category (bouquets, key chains, plushies), flower name, or a price like &ldquo;999&rdquo; or &ldquo;under 500&rdquo;.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    {['Bouquets', 'Key chains', 'Under ₹500', 'Flower Pots'].map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => {
                          handleQueryChange(suggestion);
                          inputRef.current?.focus();
                        }}
                        className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#FBF8CF] text-[#641623] border border-[#641623]/20 hover:bg-[#641623] hover:text-[#FFFDF8] transition-colors cursor-pointer"
                      >
                        {suggestion}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleSelectCategory('all')}
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#641623] text-[#FFFDF8] hover:bg-[#811B2B] transition-colors cursor-pointer"
                    >
                      Browse All Crafts &rarr;
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
