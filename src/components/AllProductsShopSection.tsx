import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ShopProduct } from '../data/allProductsData';
import { useProducts } from '../context/ProductContext';
import { normalizeCategory, getShopifyCollection, SHOPIFY_COLLECTION_COUNTS } from '../data/categories';
import { ProductCard } from './ProductCard';
import { CloseXIcon } from './ArtisanIcons';
import { getSavedShopFilters, saveShopFilters } from '../utils/scrollHistory';

interface AllProductsShopSectionProps {
  initialCategory?: string;
  persistenceKey?: string;
  onProductClick?: (productId: string) => void;
  onAddToCart?: (product: ShopProduct) => void;
  onNavigateHome?: () => void;
}

const CATEGORIES = [
  { id: 'all', label: 'all products' },
  { id: 'Flowers', label: 'flowers' },
  { id: 'Bouquets', label: 'bouquets' },
  { id: 'Plushies', label: 'plushies' },
  { id: 'Bags', label: 'bags' },
  { id: 'Keychains', label: 'keychains' },
  { id: 'Flower Pots', label: 'flower pots' },
  { id: 'Home Decor', label: 'home decor' },
  { id: 'Accessories', label: 'accessories' },
];

const OCCASIONS = [
  'Birthdays',
  'Anniversaries',
  'Thank You',
  'Just Because',
  'Festive Gifting',
];

const COLOR_SWATCHES = [
  { name: 'Maroon', hex: '#641623' },
  { name: 'Yellow', hex: '#F7BE44' },
  { name: 'Soft Yellow', hex: '#FFF2A3' },
  { name: 'Pastel Lilac', hex: '#E0BBE4' },
  { name: 'Sky Blue', hex: '#BAE6FD' },
  { name: 'White', hex: '#FFFFFF', hasBorder: true },
];

export const AllProductsShopSection: React.FC<AllProductsShopSectionProps> = ({
  initialCategory = 'all',
  persistenceKey,
  onProductClick,
  onAddToCart,
  onNavigateHome,
}) => {
  const initialRestoredFiltersRef = useRef(
    persistenceKey ? getSavedShopFilters(persistenceKey) : null
  );
  const skipInitialCategorySyncRef = useRef<boolean>(!!initialRestoredFiltersRef.current);

  // Filter States (restored seamlessly on Back/Forward navigation)
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() => {
    if (initialRestoredFiltersRef.current) {
      return initialRestoredFiltersRef.current.selectedCategories;
    }
    return initialCategory && initialCategory !== 'all' ? [initialCategory] : [];
  });
  const [activeCategoryPill, setActiveCategoryPill] = useState<string>(
    () => initialRestoredFiltersRef.current?.activeCategoryPill ?? (initialCategory || 'all')
  );
  const [minPrice, setMinPrice] = useState<number>(
    () => initialRestoredFiltersRef.current?.minPrice ?? 0
  );
  const [maxPrice, setMaxPrice] = useState<number>(
    () => initialRestoredFiltersRef.current?.maxPrice ?? 5000
  );
  const [selectedAvailability, setSelectedAvailability] = useState<string[]>(
    () => initialRestoredFiltersRef.current?.selectedAvailability ?? []
  );
  const [selectedColors, setSelectedColors] = useState<string[]>(
    () => initialRestoredFiltersRef.current?.selectedColors ?? []
  );
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>(
    () => initialRestoredFiltersRef.current?.selectedOccasions ?? []
  );
  const [sortBy, setSortBy] = useState<string>(
    () => initialRestoredFiltersRef.current?.sortBy ?? 'featured'
  );

  // Save filter selections against the active history entry so Back restores exact view
  useEffect(() => {
    if (!persistenceKey) return;
    saveShopFilters(persistenceKey, {
      selectedCategories,
      activeCategoryPill,
      minPrice,
      maxPrice,
      selectedAvailability,
      selectedColors,
      selectedOccasions,
      sortBy,
    });
  }, [
    persistenceKey,
    selectedCategories,
    activeCategoryPill,
    minPrice,
    maxPrice,
    selectedAvailability,
    selectedColors,
    selectedOccasions,
    sortBy,
  ]);

  // Live products automatically synced from Shopify Storefront API
  const { products, isSyncing, refreshProducts } = useProducts();

  // Dynamic counts derived from real Shopify products matching Shopify Collections
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products) {
      const col = getShopifyCollection(p);
      if (col) {
        counts[col] = (counts[col] || 0) + 1;
      }
    }
    return counts;
  }, [products]);

  const BUDGET_TIERS = useMemo(
    () => [
      { id: 'under-499', min: 0, max: 499, label: 'Under ₹499', bg: 'bg-[#FFF5CC]/85' },
      { id: 'under-999', min: 0, max: 999, label: 'Under ₹999', bg: 'bg-[#FCEEF3]/85' },
      { id: 'under-1499', min: 0, max: 1499, label: 'Under ₹1,499', bg: 'bg-[#E9F5EC]/85' },
      { id: 'above-1499', min: 1499, max: 5000, label: '₹1,499+', bg: 'bg-[#F3EEFC]/85' },
    ],
    []
  );

  const budgetCounts = useMemo(
    () => ({
      'under-499': products.filter((p) => p.price <= 499).length,
      'under-999': products.filter((p) => p.price <= 999).length,
      'under-1499': products.filter((p) => p.price <= 1499).length,
      'above-1499': products.filter((p) => p.price >= 1499).length,
    }),
    [products]
  );

  const inStockCount = useMemo(() => products.filter((p) => p.inStock).length, [products]);
  const outOfStockCount = useMemo(() => products.filter((p) => !p.inStock).length, [products]);

  // Sync when initialCategory prop changes from outside (e.g. navbar click)
  useEffect(() => {
    if (skipInitialCategorySyncRef.current) {
      skipInitialCategorySyncRef.current = false;
      return;
    }
    if (initialCategory && initialCategory !== 'all') {
      setSelectedCategories([initialCategory]);
      setActiveCategoryPill(initialCategory);
    } else {
      setSelectedCategories([]);
      setActiveCategoryPill('all');
    }
  }, [initialCategory]);

  // Unified Filter Drawer State (Mobile bottom sheet / Desktop side panel)
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState<boolean>(false);

  // Shop by Budget collapse state (collapsed by default; open when a budget is active)
  const [isBudgetOpen, setIsBudgetOpen] = useState<boolean>(false);

  // Lock body scroll and handle Escape key when filter drawer is open
  useEffect(() => {
    if (!isFilterDrawerOpen) {
      document.body.style.overflow = '';
      return;
    }
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFilterDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFilterDrawerOpen]);

  // Wishlist state synchronized with localStorage
  const [wishlist, setWishlist] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('knotsnco_wishlist');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Listen for external wishlist changes (e.g. toggled on ProductDetailsPage)
  useEffect(() => {
    const handleWishlistSync = () => {
      try {
        const saved = localStorage.getItem('knotsnco_wishlist');
        if (saved) {
          setWishlist(JSON.parse(saved));
        }
      } catch {}
    };
    window.addEventListener('knotsnco_wishlist_updated', handleWishlistSync);
    return () => window.removeEventListener('knotsnco_wishlist_updated', handleWishlistSync);
  }, []);

  const toggleWishlist = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setWishlist((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem('knotsnco_wishlist', JSON.stringify(next));
        window.dispatchEvent(new Event('knotsnco_wishlist_updated'));
      } catch {}
      return next;
    });
  };

  const handleCategoryPillClick = (catId: string) => {
    if (catId === 'all') {
      setActiveCategoryPill('all');
      setSelectedCategories([]);
      return;
    }

    const isSoleSelected =
      selectedCategories.length === 1 &&
      normalizeCategory(selectedCategories[0]) === normalizeCategory(catId);

    if (isSoleSelected) {
      setActiveCategoryPill('all');
      setSelectedCategories([]);
    } else {
      setActiveCategoryPill(catId);
      setSelectedCategories([catId]);
    }
  };

  const resetPriceFilter = () => {
    setMinPrice(0);
    setMaxPrice(5000);
  };

  const handleBudgetSelect = (min: number, max: number) => {
    const isAlreadyActive = minPrice === min && maxPrice === max;
    if (isAlreadyActive) {
      resetPriceFilter();
    } else {
      setMinPrice(min);
      setMaxPrice(max);
    }
  };

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) => {
      const isAlready = prev.some((c) => normalizeCategory(c) === normalizeCategory(cat));
      const next = isAlready
        ? prev.filter((c) => normalizeCategory(c) !== normalizeCategory(cat))
        : [...prev, cat];
      setActiveCategoryPill(next.length === 1 ? next[0] : next.length === 0 ? 'all' : 'multi');
      return next;
    });
  };

  const toggleAvailability = (status: string) => {
    setSelectedAvailability((prev) =>
      prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status]
    );
  };

  const toggleColor = (color: string) => {
    setSelectedColors((prev) =>
      prev.includes(color) ? prev.filter((c) => c !== color) : [...prev, color]
    );
  };

  const toggleOccasion = (occ: string) => {
    setSelectedOccasions((prev) =>
      prev.includes(occ) ? prev.filter((o) => o !== occ) : [...prev, occ]
    );
  };

  const clearAllFilters = () => {
    setSelectedCategories([]);
    setActiveCategoryPill('all');
    resetPriceFilter();
    setSelectedAvailability([]);
    setSelectedColors([]);
    setSelectedOccasions([]);
    setSortBy('featured');
  };

  // Filter & Sort Logic
  const filteredProducts = useMemo(() => {
    let result = [...products];

    // Category filter with exact Shopify Collection comparison
    if (selectedCategories.length > 0) {
      const normalizedTargets = selectedCategories.map(normalizeCategory);
      result = result.filter((p) => {
        const col = getShopifyCollection(p);
        return col ? normalizedTargets.includes(col) : false;
      });
    }

    // Price filter
    result = result.filter((p) => {
      if (p.price < minPrice) return false;
      if (maxPrice < 5000 && p.price > maxPrice) return false;
      return true;
    });

    // Availability filter
    if (selectedAvailability.length > 0) {
      const wantInStock = selectedAvailability.includes('in-stock');
      const wantOutOfStock = selectedAvailability.includes('out-of-stock');
      if (wantInStock && !wantOutOfStock) {
        result = result.filter((p) => p.inStock);
      } else if (!wantInStock && wantOutOfStock) {
        result = result.filter((p) => !p.inStock);
      }
    }

    // Color filter (matches primary color OR swatch hex)
    if (selectedColors.length > 0) {
      const activeHexes = COLOR_SWATCHES.filter((s) => selectedColors.includes(s.name)).map((s) =>
        s.hex.toLowerCase()
      );
      result = result.filter((p) => {
        if (selectedColors.includes(p.color)) return true;
        if (p.colorSwatches && p.colorSwatches.some((hex) => activeHexes.includes(hex.toLowerCase()))) {
          return true;
        }
        return false;
      });
    }

    // Occasion filter
    if (selectedOccasions.length > 0) {
      result = result.filter((p) =>
        p.occasions && p.occasions.some((occ) => selectedOccasions.includes(occ))
      );
    }

    // Sorting
    if (sortBy === 'price-low') {
      result.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-high') {
      result.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'newest') {
      result.sort((a, b) => (b.badge === 'NEW' ? 1 : 0) - (a.badge === 'NEW' ? 1 : 0));
    } else if (sortBy === 'best-selling') {
      result.sort((a, b) => {
        const scoreA = (a.discount ? 2 : 0) + (a.badge ? 1 : 0) + (a.originalPrice ? 1 : 0);
        const scoreB = (b.discount ? 2 : 0) + (b.badge ? 1 : 0) + (b.originalPrice ? 1 : 0);
        return scoreB - scoreA;
      });
    }

    return result;
  }, [
    products,
    selectedCategories,
    minPrice,
    maxPrice,
    selectedAvailability,
    selectedColors,
    selectedOccasions,
    sortBy,
  ]);

  const isPriceFiltered = minPrice > 0 || maxPrice < 5000;

  // Auto-expand the budget panel whenever a price filter is active
  useEffect(() => {
    if (isPriceFiltered) setIsBudgetOpen(true);
  }, [isPriceFiltered]);

  const activePriceLabel =
    minPrice > 0 && maxPrice >= 5000
      ? `₹${minPrice.toLocaleString('en-IN')}+`
      : minPrice > 0
        ? `₹${minPrice.toLocaleString('en-IN')} – ₹${maxPrice.toLocaleString('en-IN')}`
        : `Under ₹${maxPrice.toLocaleString('en-IN')}`;

  const activeFilterCount =
    selectedCategories.length +
    (isPriceFiltered ? 1 : 0) +
    selectedAvailability.length +
    selectedColors.length +
    selectedOccasions.length;

  const hasActiveFilters = activeFilterCount > 0;

  return (
    <section id="all-products-shop" className="relative w-full bg-[#FBF8CF]/90 text-[#2D2424] font-['Fredoka'] pt-6 pb-12 sm:pb-16">
      {/* =========================================================================
          1. BREADCRUMB NAVIGATION ("home / shop all products")
         ========================================================================= */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-3 sm:mb-5">
        <nav className="flex items-center gap-2 text-xs sm:text-sm text-[#641623]/70 font-medium flex-wrap">
          <button
            onClick={onNavigateHome}
            type="button"
            className="hover:text-[#641623] hover:underline transition-colors flex items-center gap-1 cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            </svg>
            <span>home</span>
          </button>
          <span className="text-[#641623]/40">/</span>
          <button
            onClick={clearAllFilters}
            type="button"
            className={`cursor-pointer transition-colors ${
              selectedCategories.length === 0
                ? "text-[#641623] font-bold"
                : "hover:text-[#641623] hover:underline"
            }`}
          >
            shop all products
          </button>
          {selectedCategories.length === 1 && (
            <>
              <span className="text-[#641623]/40">/</span>
              <span className="text-[#641623] font-bold lowercase">
                {selectedCategories[0]}
              </span>
            </>
          )}
        </nav>
      </div>

      {/* =========================================================================
          2. SECTION TITLE: Cute Flowers + "all products"
         ========================================================================= */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-5 sm:mb-8 text-center">
        {/* Heading Row with Smiling Flowers on Sides & Sparks */}
        <div className="relative inline-flex items-center justify-center gap-4 sm:gap-6 w-full sm:w-auto">
          {/* Left Smiling Flower Doodle (Desktop only) */}
          <div className="hidden sm:flex items-center justify-center text-[#F7BE44]">
            <svg className="w-10 h-10 md:w-12 md:h-12" viewBox="0 0 48 48" fill="none">
              <circle cx="24" cy="9" r="7" fill="#FFE485" stroke="#641623" strokeWidth="2.2" />
              <circle cx="38" cy="20" r="7" fill="#FFE485" stroke="#641623" strokeWidth="2.2" />
              <circle cx="33" cy="35" r="7" fill="#FFE485" stroke="#641623" strokeWidth="2.2" />
              <circle cx="15" cy="35" r="7" fill="#FFE485" stroke="#641623" strokeWidth="2.2" />
              <circle cx="10" cy="20" r="7" fill="#FFE485" stroke="#641623" strokeWidth="2.2" />
              <circle cx="24" cy="24" r="8" fill="#F7BE44" stroke="#641623" strokeWidth="2.2" />
              <circle cx="21" cy="23" r="1.2" fill="#641623" />
              <circle cx="27" cy="23" r="1.2" fill="#641623" />
              <path d="M22 26 Q24 28 26 26" stroke="#641623" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </div>

          {/* Heading with Radiating Rays */}
          <div className="flex items-center justify-between w-full sm:w-auto gap-2 sm:gap-4">
            {/* Left Rays */}
            <div className="hidden sm:flex flex-col gap-1 text-[#641623]">
              <span className="w-3 h-0.5 bg-[#641623] rotate-[-25deg] rounded-full" />
              <span className="w-4 h-0.5 bg-[#641623] rounded-full" />
              <span className="w-3 h-0.5 bg-[#641623] rotate-[25deg] rounded-full" />
            </div>

            {/* Desktop / Mobile Title */}
            <div className="w-full sm:w-auto text-center">
              <h2 className="hidden sm:block text-3xl sm:text-4xl md:text-5xl font-bold text-[#641623] tracking-tight lowercase">
                all products
              </h2>
              <h2 className="sm:hidden text-2xl font-bold text-[#641623] tracking-tight">
                Shop all products
              </h2>
              <p className="sm:hidden text-xs text-[#2D2424]/70 font-normal mt-0.5">
                Explore all the little things, handmade with love.
              </p>
            </div>

            {/* Right Rays */}
            <div className="hidden sm:flex flex-col gap-1 text-[#641623]">
              <span className="w-3 h-0.5 bg-[#641623] rotate-[25deg] rounded-full" />
              <span className="w-4 h-0.5 bg-[#641623] rounded-full" />
              <span className="w-3 h-0.5 bg-[#641623] rotate-[-25deg] rounded-full" />
            </div>
          </div>

          {/* Right Smiling Flower Doodle (Desktop only) */}
          <div className="hidden sm:flex items-center justify-center text-[#F7BE44]">
            <svg className="w-10 h-10 md:w-12 md:h-12" viewBox="0 0 48 48" fill="none">
              <circle cx="24" cy="9" r="7" fill="#FFE485" stroke="#641623" strokeWidth="2.2" />
              <circle cx="38" cy="20" r="7" fill="#FFE485" stroke="#641623" strokeWidth="2.2" />
              <circle cx="33" cy="35" r="7" fill="#FFE485" stroke="#641623" strokeWidth="2.2" />
              <circle cx="15" cy="35" r="7" fill="#FFE485" stroke="#641623" strokeWidth="2.2" />
              <circle cx="10" cy="20" r="7" fill="#FFE485" stroke="#641623" strokeWidth="2.2" />
              <circle cx="24" cy="24" r="8" fill="#F7BE44" stroke="#641623" strokeWidth="2.2" />
              <circle cx="21" cy="23" r="1.2" fill="#641623" />
              <circle cx="27" cy="23" r="1.2" fill="#641623" />
              <path d="M22 26 Q24 28 26 26" stroke="#641623" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        {/* Desktop Subtitle */}
        <p className="hidden sm:block text-base sm:text-lg text-[#2D2424]/75 font-normal mt-2 lowercase">
          explore our complete collection of handmade crochet goodies.
        </p>
      </div>

      {/* =========================================================================
          3. SMOOTH 1-TAP CATEGORY BAR + SHOP BY BUDGET SECTION + PRODUCT GRID
         ========================================================================= */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 sm:space-y-6">
        {/* A. Instant 1-Tap Category Pills Strip */}
        <div
          data-testid="category-pill-strip"
          className="flex items-center sm:justify-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {CATEGORIES.map((cat) => {
            const isAll = cat.id === 'all';
            const isActive = isAll
              ? selectedCategories.length === 0
              : selectedCategories.some(
                  (sc) => normalizeCategory(sc) === normalizeCategory(cat.id)
                );
            const count = isAll
              ? products.length
              : categoryCounts[normalizeCategory(cat.id)] ??
                SHOPIFY_COLLECTION_COUNTS[normalizeCategory(cat.id)] ??
                0;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryPillClick(cat.id)}
                aria-pressed={isActive}
                className={`flex-shrink-0 inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-semibold border transition-all duration-200 cursor-pointer active:scale-95 ${
                  isActive
                    ? 'bg-[#641623] text-[#FBF8CF] border-[#641623] shadow-xs'
                    : 'bg-[#FFFDF8] text-[#641623] border-[#641623]/18 hover:border-[#641623]/55 hover:bg-white'
                }`}
              >
                <span className="capitalize whitespace-nowrap">{cat.label}</span>
                <span
                  className={`text-[11px] font-medium ${
                    isActive ? 'text-[#FBF8CF]/80' : 'text-[#641623]/50'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* B. Shop by Budget Section: Collapsed by default, expands on click */}
        <section aria-label="Shop by budget" data-testid="budget-section" className="w-full">
          <button
            type="button"
            onClick={() => setIsBudgetOpen((open) => !open)}
            aria-expanded={isBudgetOpen}
            aria-controls="budget-tiers-panel"
            className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-[#FFFDF8] border border-[#641623]/15 hover:border-[#641623]/40 transition-all duration-200 cursor-pointer active:scale-[0.99] shadow-sm"
          >
            <div className="flex items-center gap-2.5 sm:gap-3">
              <span className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-[#F7BE44] to-[#811B2B] text-[#FBF8CF] shadow-sm flex-shrink-0">
                <svg className="w-4 h-4 sm:w-5 sm:h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 1v22" />
                  <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
              </span>
              <div className="flex flex-col items-start leading-tight">
                <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#641623]">
                  Shop by Budget
                </span>
                <span className="text-[11px] sm:text-xs font-medium text-[#641623]/60">
                  {isPriceFiltered ? activePriceLabel : 'Tap to pick a budget'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isPriceFiltered && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    resetPriceFilter();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.stopPropagation();
                      e.preventDefault();
                      resetPriceFilter();
                    }
                  }}
                  className="text-[11px] font-semibold text-[#811B2B] hover:underline cursor-pointer"
                >
                  Clear
                </span>
              )}
              <span
                className={`w-7 h-7 rounded-full bg-[#641623]/5 flex items-center justify-center transition-transform duration-300 ${
                  isBudgetOpen ? 'rotate-180' : 'rotate-0'
                }`}
              >
                <svg className="w-4 h-4 text-[#641623]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </span>
            </div>
          </button>

          <div
            id="budget-tiers-panel"
            className={`grid transition-all duration-300 ease-out ${
              isBudgetOpen
                ? 'grid-rows-[1fr] opacity-100 mt-3'
                : 'grid-rows-[0fr] opacity-0 mt-0 pointer-events-none'
            }`}
          >
            <div className="overflow-hidden">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
                {BUDGET_TIERS.map((tier) => {
                  const isSelected = minPrice === tier.min && maxPrice === tier.max;
                  const tierCount = budgetCounts[tier.id as keyof typeof budgetCounts] ?? 0;

                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => handleBudgetSelect(tier.min, tier.max)}
                      aria-pressed={isSelected}
                      className={`rounded-2xl py-3 px-3.5 sm:p-4 border transition-all duration-200 cursor-pointer active:scale-[0.98] flex items-center justify-center sm:justify-between gap-2 ${
                        isSelected
                          ? 'bg-[#641623] text-[#FBF8CF] border-[#641623] shadow-sm'
                          : `${tier.bg} text-[#641623] border-[#641623]/15 hover:border-[#641623]/45`
                      }`}
                    >
                      <span className="font-bold text-sm sm:text-base lg:text-lg leading-tight whitespace-nowrap">
                        {tier.label}
                      </span>
                      <span
                        className={`hidden sm:inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${
                          isSelected
                            ? 'bg-[#FBF8CF]/20 text-[#FBF8CF]'
                            : 'bg-white/80 text-[#641623]/80'
                        }`}
                      >
                        {tierCount} items
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* C. Unified Utility Bar (Count + Filters Drawer Trigger + Sort + Active Chips) */}
        <main className="w-full">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <p className="text-sm sm:text-base font-bold text-[#641623]">
                {filteredProducts.length} {filteredProducts.length === 1 ? 'product' : 'products'}
              </p>
              {hasActiveFilters && (
                <button
                  onClick={clearAllFilters}
                  type="button"
                  className="text-xs font-semibold text-[#811B2B] hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 sm:gap-3 ml-auto">
              <button
                onClick={() => setIsFilterDrawerOpen(true)}
                type="button"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#641623]/25 bg-[#FFFDF8] hover:border-[#641623] text-[#641623] text-xs sm:text-sm font-semibold shadow-2xs transition-all cursor-pointer active:scale-95"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
                  <line x1="4" y1="7" x2="20" y2="7" />
                  <line x1="4" y1="17" x2="20" y2="17" />
                  <circle cx="8" cy="7" r="2.2" fill="#FFFDF8" stroke="#641623" strokeWidth="2" />
                  <circle cx="16" cy="17" r="2.2" fill="#FFFDF8" stroke="#641623" strokeWidth="2" />
                </svg>
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#641623] text-[#FBF8CF] text-[10px] font-bold">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-xs text-[#2D2424]/70">Sort:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="rounded-full border border-[#641623]/25 bg-[#FFFDF8] px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#641623] focus:outline-none focus:ring-1 focus:ring-[#641623] cursor-pointer shadow-2xs"
                >
                  <option value="featured">Featured</option>
                  <option value="best-selling">Best Selling</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                  <option value="newest">Newest</option>
                </select>
              </div>
            </div>
          </div>

          {/* 1-Tap Dismissible Active Filter Chips */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-1.5 mb-5">
              {selectedCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FCE2EB]/80 text-[#641623] text-xs font-semibold border border-[#641623]/15 hover:bg-[#FCE2EB] cursor-pointer"
                >
                  <span className="capitalize">{cat}</span>
                  <span aria-hidden="true">×</span>
                </button>
              ))}
              {isPriceFiltered && (
                <button
                  type="button"
                  onClick={resetPriceFilter}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFE9A7] text-[#641623] text-xs font-semibold border border-[#641623]/15 hover:bg-[#FDD874] cursor-pointer"
                >
                  <span>{activePriceLabel}</span>
                  <span aria-hidden="true">×</span>
                </button>
              )}
              {selectedAvailability.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => toggleAvailability(st)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-[#641623] text-xs font-semibold border border-[#641623]/15 hover:bg-[#FFF8FA] cursor-pointer"
                >
                  <span>{st === 'in-stock' ? 'In stock' : 'Out of stock'}</span>
                  <span aria-hidden="true">×</span>
                </button>
              ))}
              {selectedColors.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => toggleColor(col)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-[#641623] text-xs font-semibold border border-[#641623]/15 hover:bg-[#FFF8FA] cursor-pointer"
                >
                  <span>{col}</span>
                  <span aria-hidden="true">×</span>
                </button>
              ))}
              {selectedOccasions.map((occ) => (
                <button
                  key={occ}
                  type="button"
                  onClick={() => toggleOccasion(occ)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-[#641623] text-xs font-semibold border border-[#641623]/15 hover:bg-[#FFF8FA] cursor-pointer"
                >
                  <span>{occ}</span>
                  <span aria-hidden="true">×</span>
                </button>
              ))}
            </div>
          )}

          {/* Empty State when 0 products match */}
          {filteredProducts.length === 0 ? (
            <div className="w-full py-16 px-4 text-center rounded-[24px] bg-white/70 border border-[#641623]/10 flex flex-col items-center justify-center">
              <div className="text-[#F7BE44] mb-4">
                <svg className="w-16 h-16 sm:w-20 sm:h-20" viewBox="0 0 48 48" fill="none">
                  <circle cx="24" cy="9" r="7" fill="#FFE485" stroke="#641623" strokeWidth="2.2" />
                  <circle cx="38" cy="20" r="7" fill="#FFE485" stroke="#641623" strokeWidth="2.2" />
                  <circle cx="33" cy="35" r="7" fill="#FFE485" stroke="#641623" strokeWidth="2.2" />
                  <circle cx="15" cy="35" r="7" fill="#FFE485" stroke="#641623" strokeWidth="2.2" />
                  <circle cx="10" cy="20" r="7" fill="#FFE485" stroke="#641623" strokeWidth="2.2" />
                  <circle cx="24" cy="24" r="8" fill="#F7BE44" stroke="#641623" strokeWidth="2.2" />
                  <circle cx="21" cy="23" r="1.2" fill="#641623" />
                  <circle cx="27" cy="23" r="1.2" fill="#641623" />
                  <path d="M22 27 Q24 25 26 27" stroke="#641623" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </div>
              <h3 className="font-['Fredoka'] font-bold text-xl sm:text-2xl text-[#641623]">
                No crochet goodies found
              </h3>
              <p className="text-sm text-[#2D2424]/70 max-w-md mt-2">
                We couldn&apos;t find any items matching your selected filters. Try broadening your price range or resetting filters.
              </p>
              <button
                onClick={clearAllFilters}
                type="button"
                className="mt-6 px-6 py-2.5 rounded-full bg-[#641623] hover:bg-[#52121c] text-white font-['Fredoka'] font-bold text-sm transition-all shadow-xs cursor-pointer active:scale-95"
              >
                Reset all filters
              </button>
            </div>
          ) : (
            /* Full-Width Product Cards Grid: 2 cols Mobile, 3 cols Tablet, 4 cols Desktop */
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5 lg:gap-6">
              {filteredProducts.map((product) => {
                const isLiked = wishlist[product.id] ?? false;

                return (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isLiked={isLiked}
                    onProductClick={onProductClick}
                    onAddToCart={onAddToCart}
                    onToggleWishlist={toggleWishlist}
                  />
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* =========================================================================
          4. UNIFIED SLIDE-OVER FILTER DRAWER (Portaled above cart bar & mascot)
         ========================================================================= */}
      {isFilterDrawerOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-testid="filter-drawer-root"
            className="fixed inset-0 z-[70] flex items-end sm:items-stretch sm:justify-end font-['Fredoka']"
          >
            {/* Backdrop */}
            <div
              onClick={() => setIsFilterDrawerOpen(false)}
              className="fixed inset-0 bg-black/45 backdrop-blur-xs transition-opacity cursor-pointer"
            />

            {/* Drawer Container with Pinned Top Header + Scrollable Options + Pinned Apply Footer */}
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Filter products"
              data-testid="filter-drawer"
              className="relative w-full sm:max-w-sm bg-[#FBF8CF] text-[#2D2424] rounded-t-3xl sm:rounded-none sm:rounded-l-3xl max-h-[85dvh] sm:max-h-screen sm:h-full overflow-hidden z-10 shadow-2xl text-left border-t sm:border-t-0 sm:border-l border-[#641623]/20 flex flex-col"
            >
              {/* Pinned Header (Always accessible without scrolling) */}
              <div className="flex-shrink-0 flex items-center justify-between px-5 sm:px-6 pt-4 sm:pt-5 pb-3 border-b border-[#641623]/15 bg-[#FBF8CF]">
                <div className="flex items-center gap-2">
                  <span className="text-xl font-bold text-[#641623] lowercase">all filters</span>
                  {activeFilterCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#641623] text-[#FBF8CF] text-[11px] font-bold leading-none">
                      {activeFilterCount}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setIsFilterDrawerOpen(false)}
                  type="button"
                  data-testid="close-filters-btn"
                  aria-label="Close filters"
                  className="w-9 h-9 rounded-full bg-white/90 border border-[#641623]/20 flex items-center justify-center text-[#641623] cursor-pointer hover:bg-white active:scale-95 transition-all"
                >
                  <CloseXIcon className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Filter Content Only */}
              <div
                data-testid="filter-drawer-scroll"
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-6 py-4 space-y-5"
              >
                {/* Category (Multi-Select Pills inside Drawer) */}
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#641623]/75 mb-2">
                    Category
                  </p>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {CATEGORIES.filter((c) => c.id !== 'all').map((cat) => {
                      const isChecked = selectedCategories.some(
                        (sc) => normalizeCategory(sc) === normalizeCategory(cat.id)
                      );
                      const count =
                        categoryCounts[normalizeCategory(cat.id)] ??
                        SHOPIFY_COLLECTION_COUNTS[normalizeCategory(cat.id)] ??
                        0;

                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => toggleCategory(cat.id)}
                          aria-pressed={isChecked}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-all cursor-pointer ${
                            isChecked
                              ? 'bg-[#641623] text-[#FBF8CF] border-[#641623]'
                              : 'bg-white text-[#641623] border-[#641623]/15 hover:border-[#641623]/45'
                          }`}
                        >
                          <span className="capitalize">{cat.label}</span>
                          <span className="opacity-70 text-[10px]">({count})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Budget Quick Picks + Custom Max Slider */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#641623]/75">
                      Price Budget
                    </p>
                    <span className="text-xs font-bold text-[#641623]">
                      {isPriceFiltered ? activePriceLabel : 'Any price'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {BUDGET_TIERS.map((tier) => {
                      const active = minPrice === tier.min && maxPrice === tier.max;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => handleBudgetSelect(tier.min, tier.max)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#641623] text-[#FBF8CF] border-[#641623]'
                              : 'bg-white text-[#641623] border-[#641623]/15 hover:border-[#641623]/45'
                          }`}
                        >
                          {tier.label}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={resetPriceFilter}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                        !isPriceFiltered
                          ? 'bg-[#641623] text-[#FBF8CF] border-[#641623]'
                          : 'bg-white text-[#641623] border-[#641623]/15 hover:border-[#641623]/45'
                      }`}
                    >
                      Any price
                    </button>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={5000}
                    step={50}
                    value={maxPrice}
                    onChange={(e) => {
                      setMinPrice(0);
                      setMaxPrice(Number(e.target.value));
                    }}
                    className="w-full accent-[#641623] cursor-pointer"
                  />
                </div>

                {/* Availability */}
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#641623]/75 mb-2">
                    Availability
                  </p>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => toggleAvailability('in-stock')}
                      aria-pressed={selectedAvailability.includes('in-stock')}
                      className={`flex-1 py-2 px-3 rounded-xl border font-semibold cursor-pointer transition-all ${
                        selectedAvailability.includes('in-stock')
                          ? 'bg-[#641623] text-[#FBF8CF] border-[#641623]'
                          : 'bg-white text-[#641623] border-[#641623]/15'
                      }`}
                    >
                      In stock ({inStockCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleAvailability('out-of-stock')}
                      aria-pressed={selectedAvailability.includes('out-of-stock')}
                      className={`flex-1 py-2 px-3 rounded-xl border font-semibold cursor-pointer transition-all ${
                        selectedAvailability.includes('out-of-stock')
                          ? 'bg-[#641623] text-[#FBF8CF] border-[#641623]'
                          : 'bg-white text-[#641623] border-[#641623]/15'
                      }`}
                    >
                      Out of stock ({outOfStockCount})
                    </button>
                  </div>
                </div>

                {/* Colour */}
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#641623]/75 mb-2">
                    Colour
                  </p>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {COLOR_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.name}
                        onClick={() => toggleColor(swatch.name)}
                        type="button"
                        aria-label={`Filter by ${swatch.name}`}
                        className={`w-7 h-7 rounded-full border cursor-pointer transition-transform ${
                          swatch.hasBorder ? 'border-[#641623]/25' : 'border-transparent'
                        } ${
                          selectedColors.includes(swatch.name)
                            ? 'ring-2 ring-[#641623] ring-offset-2 scale-105'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      />
                    ))}
                  </div>
                </div>

                {/* Occasion */}
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#641623]/75 mb-2">
                    Occasion
                  </p>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {OCCASIONS.map((occ) => {
                      const active = selectedOccasions.includes(occ);
                      return (
                        <button
                          key={occ}
                          type="button"
                          onClick={() => toggleOccasion(occ)}
                          aria-pressed={active}
                          className={`px-3 py-1.5 rounded-full border cursor-pointer transition-all ${
                            active
                              ? 'bg-[#641623] text-[#FBF8CF] border-[#641623]'
                              : 'bg-white text-[#641623] border-[#641623]/15 hover:border-[#641623]/45'
                          }`}
                        >
                          {occ}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Pinned Bottom Action Footer (Always visible above cart bar & mascot) */}
              <div className="flex-shrink-0 px-5 sm:px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-6 border-t border-[#641623]/15 bg-[#FBF8CF] shadow-[0_-4px_16px_rgba(100,22,35,0.06)] flex items-center gap-3">
                <button
                  onClick={clearAllFilters}
                  type="button"
                  data-testid="clear-filters-btn"
                  className="flex-1 py-2.5 rounded-full border border-[#641623] text-[#641623] font-semibold text-xs cursor-pointer hover:bg-[#641623]/5 active:scale-[0.98] transition-all"
                >
                  Clear all
                </button>
                <button
                  onClick={() => setIsFilterDrawerOpen(false)}
                  type="button"
                  data-testid="apply-filters-btn"
                  className="flex-[2] py-2.5 rounded-full bg-[#641623] text-white font-semibold text-xs shadow-md cursor-pointer hover:bg-[#52121c] active:scale-[0.98] transition-all"
                >
                  Apply ({filteredProducts.length} items)
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* =========================================================================
          5. BOTTOM RIBBON BOW DIVIDER (matching Reference)
         ========================================================================= */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12 sm:mt-16">
        <div className="relative flex items-center justify-center">
          <div className="flex-1 border-t-2 border-dashed border-[#641623]/30" />
          <div className="px-4 flex items-center justify-center text-[#641623]">
            <svg
              className="w-10 h-7 sm:w-12 sm:h-8"
              viewBox="0 0 64 40"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M30 18 C20 6, 8 10, 10 20 C12 28, 26 24, 30 20" />
              <path d="M34 18 C44 6, 56 10, 54 20 C52 28, 38 24, 34 20" />
              <ellipse cx="32" cy="19" rx="3.5" ry="3.5" fill="currentColor" />
              <path d="M29 22 C25 28, 20 34, 18 36" />
              <path d="M35 22 C39 28, 44 34, 46 36" />
            </svg>
          </div>
          <div className="flex-1 border-t-2 border-dashed border-[#641623]/30" />
        </div>
      </div>
    </section>
  );
};
