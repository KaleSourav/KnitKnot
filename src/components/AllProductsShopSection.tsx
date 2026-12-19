import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ShopProduct } from '../data/allProductsData';
import { useProducts } from '../context/ProductContext';
import {
  compareProductsNewestFirst,
  computeCategoryCounts,
  formatCategoryDisplayName,
  isFlowerFillerOrStick,
  normalizeCategory,
  productBelongsToCollection,
  SHOPIFY_COLLECTION_COUNTS,
} from '../data/categories';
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

  // Live products & authoritative collections synced from Shopify
  const {
    products,
    collectionsMeta,
    isSyncing,
    refreshProducts,
    fetchCollectionProducts,
  } = useProducts();

  // Deduplicated base catalog (stable Shopify product ID as unique identifier)
  const dedupedProducts = useMemo(() => {
    const seen = new Set<string>();
    const unique: ShopProduct[] = [];
    for (const p of products) {
      if (!p?.id || seen.has(p.id)) continue;
      seen.add(p.id);
      unique.push(p);
    }
    return unique;
  }, [products]);

  // Dynamic counts derived from real Shopify collections & exclusions
  const categoryCounts = useMemo(
    () => computeCategoryCounts(dedupedProducts, collectionsMeta),
    [dedupedProducts, collectionsMeta]
  );

  // Core 8 category tabs + any newly published live Shopify collections with products
  const availableCategories = useMemo(() => {
    const knownKeys = new Set(
      CATEGORIES.filter((c) => c.id !== 'all').map((c) => normalizeCategory(c.id))
    );
    const extras: Array<{ id: string; label: string }> = [];

    for (const col of collectionsMeta) {
      const key = normalizeCategory(col.handle || col.title);
      if (!key || knownKeys.has(key) || key === 'all' || key === 'frontpage') continue;
      if ((categoryCounts[key] || 0) <= 0) continue;
      knownKeys.add(key);
      extras.push({
        id: formatCategoryDisplayName(col.handle || col.title),
        label: (col.title || col.handle).toLowerCase(),
      });
    }

    for (const [key, count] of Object.entries(categoryCounts)) {
      if (!key || knownKeys.has(key) || key === 'all' || count <= 0) continue;
      knownKeys.add(key);
      const label = formatCategoryDisplayName(key);
      extras.push({ id: label, label: label.toLowerCase() });
    }

    return [...CATEGORIES, ...extras];
  }, [collectionsMeta, categoryCounts]);

  // Active single-collection live fetch state with stale-response race protection
  const activeSingleCategory = selectedCategories.length === 1 ? selectedCategories[0] : null;
  const activeSingleCategoryKey = activeSingleCategory ? normalizeCategory(activeSingleCategory) : null;
  const collectionRequestSeqRef = useRef<number>(0);
  const [collectionFetchState, setCollectionFetchState] = useState<{
    key: string | null;
    items: ShopProduct[];
    loading: boolean;
    error: string | null;
  }>({ key: null, items: [], loading: false, error: null });

  const loadSelectedCollection = React.useCallback(
    async (categoryId: string, forceRefresh = false) => {
      const targetKey = normalizeCategory(categoryId);
      const reqId = ++collectionRequestSeqRef.current;
      setCollectionFetchState((prev) => ({
        key: targetKey,
        items: prev.key === targetKey ? prev.items : [],
        loading: true,
        error: null,
      }));
      try {
        const items = await fetchCollectionProducts(categoryId, { forceRefresh });
        if (collectionRequestSeqRef.current !== reqId) return;
        const deduped = Array.from(new Map(items.map((item) => [item.id, item])).values());
        setCollectionFetchState({
          key: targetKey,
          items: deduped,
          loading: false,
          error: null,
        });
      } catch (err: any) {
        if (collectionRequestSeqRef.current !== reqId) return;
        setCollectionFetchState({
          key: targetKey,
          items: [],
          loading: false,
          error: err?.message || 'Unable to load collection from Shopify',
        });
      }
    },
    [fetchCollectionProducts]
  );

  useEffect(() => {
    if (!activeSingleCategory) {
      collectionRequestSeqRef.current++;
      setCollectionFetchState({ key: null, items: [], loading: false, error: null });
      return;
    }
    loadSelectedCollection(activeSingleCategory);
  }, [activeSingleCategory, dedupedProducts, loadSelectedCollection]);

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
      'under-499': dedupedProducts.filter((p) => p.price <= 499).length,
      'under-999': dedupedProducts.filter((p) => p.price <= 999).length,
      'under-1499': dedupedProducts.filter((p) => p.price <= 1499).length,
      'above-1499': dedupedProducts.filter((p) => p.price >= 1499).length,
    }),
    [dedupedProducts]
  );

  const inStockCount = useMemo(() => dedupedProducts.filter((p) => p.inStock).length, [dedupedProducts]);
  const outOfStockCount = useMemo(() => dedupedProducts.filter((p) => !p.inStock).length, [dedupedProducts]);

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

  // Sort by dropdown panel state (combines sort options + budget tiers)
  const [isSortPanelOpen, setIsSortPanelOpen] = useState<boolean>(false);
  const sortPanelRef = useRef<HTMLDivElement>(null);

  // Close sort panel on outside click
  useEffect(() => {
    if (!isSortPanelOpen) return;
    const onClick = (e: MouseEvent) => {
      if (sortPanelRef.current && !sortPanelRef.current.contains(e.target as Node)) {
        setIsSortPanelOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [isSortPanelOpen]);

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

  // Filter & Sort Logic (immutable; never mutates original Shopify catalog arrays)
  const filteredProducts = useMemo(() => {
    let sourceList: ShopProduct[];

    if (selectedCategories.length === 1) {
      const targetCat = selectedCategories[0];
      const targetKey = normalizeCategory(targetCat);
      const hasFetchedForActive =
        collectionFetchState.key === targetKey && collectionFetchState.items.length > 0;
      const basePool = hasFetchedForActive ? collectionFetchState.items : dedupedProducts;
      sourceList = basePool.filter((p) => productBelongsToCollection(p, targetCat));
    } else if (selectedCategories.length > 1) {
      sourceList = dedupedProducts.filter((p) =>
        selectedCategories.some((cat) => productBelongsToCollection(p, cat))
      );
    } else {
      sourceList = [...dedupedProducts];
    }

    // Ensure unique products by stable Shopify ID
    const uniqueById = new Map<string, ShopProduct>();
    for (const item of sourceList) {
      if (item?.id && !uniqueById.has(item.id)) {
        uniqueById.set(item.id, item);
      }
    }
    let result = Array.from(uniqueById.values());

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

    // Sorting: newly added Shopify products appear at the top by default and under "newest"
    if (sortBy === 'price-low') {
      result.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-high') {
      result.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'best-selling') {
      result.sort((a, b) => {
        const scoreA = (a.discount ? 2 : 0) + (a.badge ? 1 : 0) + (a.originalPrice ? 1 : 0);
        const scoreB = (b.discount ? 2 : 0) + (b.badge ? 1 : 0) + (b.originalPrice ? 1 : 0);
        if (scoreB !== scoreA) return scoreB - scoreA;
        return compareProductsNewestFirst(a, b);
      });
    } else {
      // 'featured' & 'newest': surface newest additions on the upper side of every category
      result.sort(compareProductsNewestFirst);
    }

    return result;
  }, [
    dedupedProducts,
    collectionFetchState.key,
    collectionFetchState.items,
    selectedCategories,
    minPrice,
    maxPrice,
    selectedAvailability,
    selectedColors,
    selectedOccasions,
    sortBy,
  ]);

  const isPriceFiltered = minPrice > 0 || maxPrice < 5000;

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
    <section id="all-products-shop" className="relative w-full bg-[#FBF8CF]/90 text-[#2D2424] font-ui pt-6 pb-12 sm:pb-16">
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
              <h1 className="font-heading-playful text-[clamp(1.5rem,2.5vw,1.875rem)] font-bold text-[#6E122B] leading-[1.1] lowercase">
                {selectedCategories.length === 1
                  ? selectedCategories[0].toLowerCase()
                  : 'all products'}
              </h1>
              <p className="sm:hidden font-body text-xs text-[#2D2424]/70 font-normal mt-0.5">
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
          {availableCategories.map((cat) => {
            const isAll = cat.id === 'all';
            const isActive = isAll
              ? selectedCategories.length === 0
              : selectedCategories.some(
                  (sc) => normalizeCategory(sc) === normalizeCategory(cat.id)
                );
            const count = isAll
              ? dedupedProducts.length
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

        {/* B. Shop by Budget moved into the Sort by dropdown (see utility bar) */}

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

              {/* Sort by dropdown button (sort options + budget tiers) */}
              <div className="relative" ref={sortPanelRef}>
                <button
                  type="button"
                  onClick={() => setIsSortPanelOpen((open) => !open)}
                  aria-expanded={isSortPanelOpen}
                  aria-haspopup="listbox"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#641623]/25 bg-[#FFFDF8] hover:border-[#641623] text-[#641623] text-xs sm:text-sm font-semibold shadow-2xs transition-all cursor-pointer active:scale-95"
                >
                  {/* Unique steady icon: stacked cards with up/down sort arrows */}
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="13" height="5" rx="1.2" />
                    <rect x="3" y="10.5" width="13" height="5" rx="1.2" />
                    <rect x="3" y="17" width="13" height="4" rx="1.2" />
                    <path d="M19 5l1.8 1.8L22.6 5" />
                    <path d="M20.8 6.8v10.4" />
                    <path d="M19 17.6l1.8-1.8 1.8 1.8" />
                  </svg>
                  <span>Sort by</span>
                  {(isPriceFiltered || sortBy !== 'featured') && (
                    <span className="px-1.5 py-0.2 rounded-full bg-[#641623] text-[#FBF8CF] text-[10px] font-bold">
                      {(isPriceFiltered ? 1 : 0) + (sortBy !== 'featured' ? 1 : 0)}
                    </span>
                  )}
                  <svg
                    className={`w-3 h-3 transition-transform duration-200 ${isSortPanelOpen ? 'rotate-180' : ''}`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {isSortPanelOpen && (
                  <div className="absolute right-0 mt-2 w-64 sm:w-72 rounded-2xl bg-[#FFFDF8] border border-[#641623]/15 shadow-[0_16px_40px_rgba(100,22,35,0.18)] z-30 overflow-hidden">
                    {/* Sort options */}
                    <div className="px-3.5 pt-3 pb-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#641623]/55 mb-1.5">
                        Sort by
                      </p>
                      <div className="flex flex-col">
                        {[
                          { value: 'featured', label: 'Featured' },
                          { value: 'best-selling', label: 'Best Selling' },
                          { value: 'price-low', label: 'Price: Low to High' },
                          { value: 'price-high', label: 'Price: High to Low' },
                          { value: 'newest', label: 'Newest' },
                        ].map((opt) => {
                          const active = sortBy === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => {
                                setSortBy(opt.value);
                                setIsSortPanelOpen(false);
                              }}
                              className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                                active ? 'bg-[#641623]/10 text-[#641623]' : 'text-[#2D2424]/80 hover:bg-[#641623]/5'
                              }`}
                            >
                              <span>{opt.label}</span>
                              {active && (
                                <svg className="w-4 h-4 text-[#641623]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Budget tiers */}
                    <div className="px-3.5 pt-2 pb-3 border-t border-[#641623]/10">
                      <div className="flex items-center justify-between mb-1.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#641623]/55">
                          Budget
                        </p>
                        {isPriceFiltered && (
                          <button
                            type="button"
                            onClick={resetPriceFilter}
                            className="text-[10px] font-semibold text-[#811B2B] hover:underline cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {BUDGET_TIERS.map((tier) => {
                          const active = minPrice === tier.min && maxPrice === tier.max;
                          const tierCount = budgetCounts[tier.id as keyof typeof budgetCounts] ?? 0;
                          return (
                            <button
                              key={tier.id}
                              type="button"
                              onClick={() => handleBudgetSelect(tier.min, tier.max)}
                              aria-pressed={active}
                              className={`flex flex-col items-start px-2.5 py-2 rounded-lg border text-left transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#641623] text-[#FBF8CF] border-[#641623]'
                                  : 'bg-white text-[#641623] border-[#641623]/15 hover:border-[#641623]/45'
                              }`}
                            >
                              <span className="text-xs font-semibold leading-tight">{tier.label}</span>
                              <span className={`text-[10px] font-medium mt-0.5 ${active ? 'text-[#FBF8CF]/80' : 'text-[#641623]/50'}`}>
                                {tierCount} items
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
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

          {/* Loading / Error / Empty / Product Grid States */}
          {activeSingleCategoryKey &&
          collectionFetchState.key === activeSingleCategoryKey &&
          collectionFetchState.loading &&
          filteredProducts.length === 0 ? (
            <div className="w-full py-16 px-4 text-center rounded-[24px] bg-white/70 border border-[#641623]/10 flex flex-col items-center justify-center">
              <div className="w-9 h-9 rounded-full border-3 border-[#641623]/20 border-t-[#641623] animate-spin mb-3" />
              <p className="font-ui font-semibold text-base text-[#641623]">
                Loading Shopify collection...
              </p>
            </div>
          ) : activeSingleCategoryKey &&
            collectionFetchState.key === activeSingleCategoryKey &&
            collectionFetchState.error &&
            filteredProducts.length === 0 ? (
            <div className="w-full py-16 px-4 text-center rounded-[24px] bg-white/70 border border-[#641623]/15 flex flex-col items-center justify-center">
              <h3 className="font-handwritten font-semibold text-[23px] text-[#641623]">
                Could not sync this collection
              </h3>
              <p className="font-body text-sm text-[#2D2424]/70 max-w-md mt-2">
                {collectionFetchState.error}
              </p>
              <button
                onClick={() => activeSingleCategory && loadSelectedCollection(activeSingleCategory, true)}
                type="button"
                className="mt-5 px-6 py-2.5 rounded-full bg-[#641623] hover:bg-[#52121c] text-white font-ui font-semibold text-sm transition-all shadow-xs cursor-pointer active:scale-95"
              >
                Retry collection fetch
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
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
              <h3 className="font-handwritten font-semibold text-[23px] sm:text-[26px] text-[#641623]">
                No crochet goodies found
              </h3>
              <p className="font-body text-sm text-[#2D2424]/70 max-w-md mt-2">
                We couldn&apos;t find any items matching your selected filters. Try broadening your price range or resetting filters.
              </p>
              <button
                onClick={clearAllFilters}
                type="button"
                className="mt-6 px-6 py-2.5 rounded-full bg-[#641623] hover:bg-[#52121c] text-white font-ui font-semibold text-sm transition-all shadow-xs cursor-pointer active:scale-95"
              >
                Reset all filters
              </button>
            </div>
          ) : activeSingleCategoryKey === 'flowers' ? (
            /* Flowers Collection: Section A (Crochet Flowers) first, Section B (Sticks & Fillers) below */
            (() => {
              const mainFlowers = filteredProducts.filter((p) => !isFlowerFillerOrStick(p));
              const sticksAndFillers = filteredProducts.filter((p) => isFlowerFillerOrStick(p));

              return (
                <div className="space-y-10 sm:space-y-12" data-testid="flowers-split-view">
                  {mainFlowers.length > 0 && (
                    <section aria-labelledby="section-crochet-flowers" data-testid="flowers-main-section">
                      <div className="flex items-end justify-between gap-3 border-b-2 border-[#641623]/12 pb-3 mb-5">
                        <div>
                          <span className="font-label text-[10px] sm:text-xs font-semibold uppercase tracking-[0.12em] text-[#811B2B]/75">
                            Section A
                          </span>
                          <h2
                            id="section-crochet-flowers"
                            className="font-heading-playful text-xl sm:text-2xl font-bold text-[#6E122B] leading-tight"
                          >
                            Crochet Flowers
                          </h2>
                        </div>
                        <span className="font-ui text-xs sm:text-sm font-semibold text-[#641623]/70 bg-[#FFF5CC] border border-[#641623]/15 px-3 py-1 rounded-full shrink-0">
                          {mainFlowers.length} {mainFlowers.length === 1 ? 'bloom' : 'blooms'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5 lg:gap-6">
                        {mainFlowers.map((product) => (
                          <ProductCard
                            key={product.id}
                            product={product}
                            isLiked={wishlist[product.id] ?? false}
                            onProductClick={onProductClick}
                            onAddToCart={onAddToCart}
                            onToggleWishlist={toggleWishlist}
                          />
                        ))}
                      </div>
                    </section>
                  )}

                  {sticksAndFillers.length > 0 && (
                    <section aria-labelledby="section-sticks-fillers" data-testid="flowers-sticks-section">
                      <div className="flex items-end justify-between gap-3 border-b-2 border-[#641623]/12 pb-3 mb-5">
                        <div>
                          <span className="font-label text-[10px] sm:text-xs font-semibold uppercase tracking-[0.12em] text-[#811B2B]/75">
                            Section B
                          </span>
                          <h2
                            id="section-sticks-fillers"
                            className="font-heading-playful text-xl sm:text-2xl font-bold text-[#6E122B] leading-tight"
                          >
                            Sticks &amp; Fillers
                          </h2>
                          <p className="font-body text-xs sm:text-sm text-[#641623]/70 mt-0.5">
                            Leaves, baby&apos;s breath, decorative stems &amp; character sticks to pair with your blooms.
                          </p>
                        </div>
                        <span className="font-ui text-xs sm:text-sm font-semibold text-[#641623]/70 bg-[#DEEEF5] border border-[#641623]/15 px-3 py-1 rounded-full shrink-0">
                          {sticksAndFillers.length} {sticksAndFillers.length === 1 ? 'item' : 'items'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5 lg:gap-6">
                        {sticksAndFillers.map((product) => (
                          <ProductCard
                            key={product.id}
                            product={product}
                            isLiked={wishlist[product.id] ?? false}
                            onProductClick={onProductClick}
                            onAddToCart={onAddToCart}
                            onToggleWishlist={toggleWishlist}
                          />
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              );
            })()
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
            className="fixed inset-0 z-[70] flex items-end sm:items-stretch sm:justify-end font-ui"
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
                    {availableCategories.filter((c) => c.id !== 'all').map((cat) => {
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
