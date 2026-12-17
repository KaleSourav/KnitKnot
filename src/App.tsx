import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  createHistoryKey,
  getSavedScrollY,
  saveScrollY,
  scheduleScrollRestore,
} from './utils/scrollHistory';
import { ProductProvider, useProducts } from './context/ProductContext';
import { CartProvider, useCart } from './context/CartContext';
import { CartDrawer } from './components/CartDrawer';
import { AnnouncementBar } from './components/AnnouncementBar';
import { Header } from './components/Header';
import { HeroBanner } from './components/HeroBanner';
import { CategoriesSection } from './components/CategoriesSection';
import { BestsellersSection } from './components/BestsellersSection';
import { OurStorySection } from './components/OurStorySection';
import { BehindTheStitchesPage } from './components/BehindTheStitchesPage';
import { ReelsSection } from './components/ReelsSection';
import { WhyChooseSection } from './components/WhyChooseSection';
import { CorporateGiftingPage } from './components/CorporateGiftingPage';
import { CustomOrdersPage } from './components/CustomOrdersPage';
import { PolicyPage } from './components/PolicyPage';
import { FaqSection } from './components/FaqSection';
import { FaqPage } from './components/FaqPage';
import { LoveClubReviewsSection } from './components/LoveClubReviewsSection';
import { BouquetBarSection } from './components/bouquet-bar/components/BouquetBarSection';
import { BouquetBarPage } from './components/bouquet-bar/components/BouquetBarPage';
import { KnottyDashSection } from './components/knotty-dash/components/KnottyDashSection';
import { KnottyDashPage } from './components/knotty-dash/components/KnottyDashPage';
import { AllProductsShopSection } from './components/AllProductsShopSection';
import { ProductDetailsPage } from './components/ProductDetailsPage';
import { CheckoutPage } from './components/CheckoutPage';
import { FloatingCartBar } from './components/FloatingCartBar';
import { OrderConfirmationPage } from './components/OrderConfirmationPage';
import { Footer } from './components/Footer';
import { DynamicScrollBackground } from './components/DynamicScrollBackground';
import { ScrollReveal } from './components/ScrollReveal';
import { ScrollMascot } from './components/ScrollMascot';
import { SearchOverlay } from './components/SearchOverlay';
import { FirstOrderDiscountModal } from './components/FirstOrderDiscountModal';

// Mapping from landing page category IDs and Shopify handles to Shop category names
const CATEGORY_MAP: Record<string, string> = {
  'flowers': 'Flowers',
  'bouquets': 'Bouquets',
  'bouquet': 'Bouquets',
  'plushies': 'Plushies',
  'bags': 'Bags',
  'keychains': 'Keychains',
  'keychains-bag-charms': 'Keychains',
  'keychains-and-bag-charms': 'Keychains',
  'flower-pots': 'Flower Pots',
  'home-decor': 'Home Decor',
  'accessories': 'Accessories',
};

function AppInner() {
  const { cartCount, addToShopifyCart, buyNow, openCart, isCartOpen, isCheckoutOpen, closeCheckout } = useCart();
  const { products } = useProducts();

  // Client-side page routing: 'home' | 'shop' | 'product' | 'artisans' | 'bouquet-builder' | 'knotty-dash' | 'custom-orders' | 'b2b' | 'policy' | 'faq' | 'checkout' | 'order-confirmation'
  const [currentPage, setCurrentPage] = useState<'home' | 'shop' | 'product' | 'artisans' | 'bouquet-builder' | 'knotty-dash' | 'custom-orders' | 'b2b' | 'policy' | 'faq' | 'checkout' | 'order-confirmation'>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.toLowerCase();
      const path = window.location.pathname.toLowerCase();
      if (hash.startsWith('#order-confirmation') || hash.startsWith('#/order-confirmation')) return 'order-confirmation';
      if (hash.startsWith('#checkout') || hash.startsWith('#/checkout')) return 'checkout';
      if (hash.startsWith('#product') || hash.startsWith('#/product')) return 'product';
      if (hash.startsWith('#shop') || hash.startsWith('#/shop')) return 'shop';
      if (hash.startsWith('#dadi') || hash.startsWith('#/dadi') || hash.startsWith('#meet-dadi') || hash.startsWith('#/meet-dadi') || hash.startsWith('#nani') || hash.startsWith('#/nani') || hash.startsWith('#meet-nani') || hash.startsWith('#/meet-nani') || hash.startsWith('#behind-the-stitches') || hash.startsWith('#/behind-the-stitches') || hash.startsWith('#artisans') || hash.startsWith('#/artisans')) return 'artisans';
      if (hash.startsWith('#custom') || hash.startsWith('#/custom')) return 'custom-orders';
      if (hash.startsWith('#b2b') || hash.startsWith('#/b2b') || hash.startsWith('#corporate-gifting') || hash.startsWith('#/corporate-gifting')) return 'b2b';
      if (hash.startsWith('#faq') || hash.startsWith('#/faq')) return 'faq';
      if (hash.startsWith('#shipping') || hash.startsWith('#/shipping') || hash.startsWith('#return') || hash.startsWith('#/return') || hash.startsWith('#policy') || hash.startsWith('#/policy')) return 'policy';
      if (hash.startsWith('#build-your-bouquet') || hash.startsWith('#/build-your-bouquet') || hash.startsWith('#bouquet-builder') || path.includes('build-your-bouquet') || path.includes('bouquet-builder')) return 'bouquet-builder';
      if (hash.startsWith('#knotty-dash') || hash.startsWith('#/knotty-dash') || path.includes('knotty-dash')) return 'knotty-dash';
      return 'home';
    }
    return 'home';
  });
  const [knottyDashAutoStart, setKnottyDashAutoStart] = useState<boolean>(false);
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [bouquetSeedItemIds, setBouquetSeedItemIds] = useState<string[] | undefined>(undefined);

  const [policyTab, setPolicyTab] = useState<'returns' | 'shipping'>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.toLowerCase();
      if (hash.startsWith('#shipping') || hash.startsWith('#/shipping')) return 'shipping';
    }
    return 'returns';
  });

  const [selectedProductId, setSelectedProductId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.toLowerCase();
      if (hash.startsWith('#product') || hash.startsWith('#/product')) {
        const qIndex = window.location.hash.indexOf('?');
        if (qIndex !== -1) {
          const params = new URLSearchParams(window.location.hash.substring(qIndex));
          return params.get('id') || params.get('handle') || null;
        }
        const parts = window.location.hash.split('/');
        if (parts.length >= 3 && parts[2]) {
          return decodeURIComponent(parts[2]);
        }
      }
    }
    return null;
  });

  const [selectedCategory, setSelectedCategory] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash;
      const qIndex = hash.indexOf('?');
      if (qIndex !== -1) {
        const params = new URLSearchParams(hash.substring(qIndex));
        return params.get('category') || 'all';
      }
    }
    return 'all';
  });

  // ─── Deterministic Scroll Restoration across Forward & Back Navigation ───
  const [historyEntryKey, setHistoryEntryKey] = useState<string>(() => {
    if (
      typeof window !== 'undefined' &&
      window.history.state &&
      typeof window.history.state.__scrollKey === 'string'
    ) {
      return window.history.state.__scrollKey;
    }
    return createHistoryKey();
  });
  const currentHistoryKeyRef = useRef<string>(historyEntryKey);
  const isRestoringScrollRef = useRef<boolean>(false);
  const cancelRestoreRef = useRef<(() => void) | null>(null);
  const pendingNavScrollRef = useRef<{ mode: 'push' | 'restore'; targetY: number } | null>(null);
  const lastHandledMarkerRef = useRef<string>('');

  // Disable racing browser auto-restoration and anchor initial history entry key
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    const curState = window.history.state || {};
    if (curState.__scrollKey !== currentHistoryKeyRef.current) {
      window.history.replaceState(
        { ...curState, __scrollKey: currentHistoryKeyRef.current },
        ''
      );
    }
    lastHandledMarkerRef.current = `${window.location.hash}::${currentHistoryKeyRef.current}`;

    const handleScroll = () => {
      if (isRestoringScrollRef.current) return;
      saveScrollY(currentHistoryKeyRef.current, window.scrollY, false);
    };

    const handlePageHide = () => {
      if (isRestoringScrollRef.current) return;
      saveScrollY(currentHistoryKeyRef.current, window.scrollY, true);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, []);

  // Sync with browser Back/Forward (popstate) and hash URL changes
  useEffect(() => {
    const applyHashRouteState = () => {
      const hash = window.location.hash.toLowerCase();
      if (hash.startsWith('#product') || hash.startsWith('#/product')) {
        setCurrentPage('product');
        const qIndex = window.location.hash.indexOf('?');
        if (qIndex !== -1) {
          const params = new URLSearchParams(window.location.hash.substring(qIndex));
          setSelectedProductId(params.get('id') || params.get('handle') || null);
        } else {
          const parts = window.location.hash.split('/');
          if (parts.length >= 3 && parts[2]) {
            setSelectedProductId(decodeURIComponent(parts[2]));
          }
        }
      } else if (hash.startsWith('#shop') || hash.startsWith('#/shop')) {
        setCurrentPage('shop');
        setSelectedProductId(null);
        const qIndex = window.location.hash.indexOf('?');
        if (qIndex !== -1) {
          const params = new URLSearchParams(window.location.hash.substring(qIndex));
          setSelectedCategory(params.get('category') || 'all');
        } else {
          setSelectedCategory('all');
        }
      } else if (hash.startsWith('#dadi') || hash.startsWith('#/dadi') || hash.startsWith('#meet-dadi') || hash.startsWith('#/meet-dadi') || hash.startsWith('#nani') || hash.startsWith('#/nani') || hash.startsWith('#meet-nani') || hash.startsWith('#/meet-nani') || hash.startsWith('#behind-the-stitches') || hash.startsWith('#/behind-the-stitches') || hash.startsWith('#artisans') || hash.startsWith('#/artisans')) {
        setCurrentPage('artisans');
        setSelectedProductId(null);
      } else if (hash.startsWith('#custom') || hash.startsWith('#/custom')) {
        setCurrentPage('custom-orders');
        setSelectedProductId(null);
      } else if (hash.startsWith('#b2b') || hash.startsWith('#/b2b') || hash.startsWith('#corporate-gifting') || hash.startsWith('#/corporate-gifting')) {
        setCurrentPage('b2b');
        setSelectedProductId(null);
      } else if (hash.startsWith('#faq') || hash.startsWith('#/faq')) {
        setCurrentPage('faq');
        setSelectedProductId(null);
      } else if (hash.startsWith('#shipping') || hash.startsWith('#/shipping') || hash.startsWith('#shipping-policy')) {
        setCurrentPage('policy');
        setPolicyTab('shipping');
        setSelectedProductId(null);
      } else if (hash.startsWith('#return') || hash.startsWith('#/return') || hash.startsWith('#returns') || hash.startsWith('#refund') || hash.startsWith('#policy') || hash.startsWith('#/policy')) {
        setCurrentPage('policy');
        setPolicyTab('returns');
        setSelectedProductId(null);
      } else if (hash.startsWith('#build-your-bouquet') || hash.startsWith('#/build-your-bouquet') || hash.startsWith('#bouquet-builder') || hash.startsWith('#/bouquet-builder')) {
        setCurrentPage('bouquet-builder');
        setSelectedProductId(null);
      } else if (hash.startsWith('#knotty-dash') || hash.startsWith('#/knotty-dash')) {
        setKnottyDashAutoStart(false);
        setCurrentPage('knotty-dash');
        setSelectedProductId(null);
      } else if (hash.startsWith('#order-confirmation') || hash.startsWith('#/order-confirmation')) {
        setCurrentPage('order-confirmation');
        setSelectedProductId(null);
      } else if (hash.startsWith('#checkout') || hash.startsWith('#/checkout')) {
        setCurrentPage('checkout');
        setSelectedProductId(null);
      } else {
        setCurrentPage('home');
        setSelectedProductId(null);
      }
    };

    const handleHistoryOrHashChange = (event: PopStateEvent | HashChangeEvent) => {
      const stateObj =
        'state' in event && event.state !== undefined ? event.state : window.history.state;
      const incomingKey =
        stateObj && typeof stateObj.__scrollKey === 'string'
          ? stateObj.__scrollKey
          : null;
      const marker = `${window.location.hash}::${incomingKey || 'no-key'}`;

      // Deduplicate paired popstate + hashchange firing for the exact same history step
      if (marker === lastHandledMarkerRef.current) {
        return;
      }

      cancelRestoreRef.current?.();
      cancelRestoreRef.current = null;

      if (incomingKey) {
        const savedY = getSavedScrollY(incomingKey, stateObj?.__scrollY) ?? 0;
        isRestoringScrollRef.current = true;
        currentHistoryKeyRef.current = incomingKey;
        setHistoryEntryKey(incomingKey);
        lastHandledMarkerRef.current = `${window.location.hash}::${incomingKey}`;
        pendingNavScrollRef.current = { mode: 'restore', targetY: savedY };
      } else {
        // Fresh external hash navigation without prior state
        saveScrollY(currentHistoryKeyRef.current, window.scrollY, true);
        const freshKey = createHistoryKey();
        isRestoringScrollRef.current = false;
        currentHistoryKeyRef.current = freshKey;
        setHistoryEntryKey(freshKey);
        window.history.replaceState(
          { ...(window.history.state || {}), __scrollKey: freshKey, __scrollY: 0 },
          ''
        );
        lastHandledMarkerRef.current = `${window.location.hash}::${freshKey}`;
        pendingNavScrollRef.current = { mode: 'push', targetY: 0 };
      }

      applyHashRouteState();
    };

    window.addEventListener('popstate', handleHistoryOrHashChange);
    window.addEventListener('hashchange', handleHistoryOrHashChange);
    return () => {
      window.removeEventListener('popstate', handleHistoryOrHashChange);
      window.removeEventListener('hashchange', handleHistoryOrHashChange);
      cancelRestoreRef.current?.();
    };
  }, []);

  // Keep document title synchronized with the active page view
  useEffect(() => {
    const titles: Record<typeof currentPage, string> = {
      home: 'Knotsnco - Everything Crochet',
      shop: 'Shop Collection | Knotsnco',
      product: 'Product Details | Knotsnco',
      artisans: 'Meet Dadi — Artisan Story | Knotsnco',
      'bouquet-builder': 'Build Your Bouquet | Knotsnco',
      'knotty-dash': 'Knotty Dash – The Bloom Run | Knotsnco',
      'custom-orders': 'Custom Orders | Knotsnco',
      b2b: 'B2B & Corporate Gifting | Knotsnco',
      policy: 'Shipping & Return Policy | Knotsnco',
      faq: 'Frequently Asked Questions | Knotsnco',
      checkout: 'Secure Checkout | Knotsnco',
      'order-confirmation': 'Order Confirmed | Knotsnco',
    };
    document.title = titles[currentPage] || 'Knotsnco - Everything Crochet';
  }, [currentPage]);

  // Deterministic sync between CartContext checkout trigger and dedicated #/checkout route
  const prevIsCheckoutOpenRef = useRef<boolean>(isCheckoutOpen);
  const prevPageRef = useRef<typeof currentPage>(currentPage);
  const pushedCheckoutFromAppRef = useRef<boolean>(false);

  useEffect(() => {
    const wasCheckoutOpen = prevIsCheckoutOpenRef.current;
    const prevPage = prevPageRef.current;
    prevIsCheckoutOpenRef.current = isCheckoutOpen;
    prevPageRef.current = currentPage;

    if (!wasCheckoutOpen && isCheckoutOpen && currentPage !== 'checkout') {
      pushedCheckoutFromAppRef.current = true;
      navigateTo('checkout');
      return;
    }

    if (prevPage === 'checkout' && currentPage !== 'checkout') {
      pushedCheckoutFromAppRef.current = false;
      if (isCheckoutOpen) {
        closeCheckout();
      }
    }
  }, [isCheckoutOpen, currentPage, closeCheckout]);

  // Apply scroll restoration or reset synchronously after React commits the view
  useLayoutEffect(() => {
    const pending = pendingNavScrollRef.current;
    if (!pending) return;
    pendingNavScrollRef.current = null;

    cancelRestoreRef.current?.();
    cancelRestoreRef.current = null;

    if (pending.mode === 'push') {
      isRestoringScrollRef.current = false;
      window.scrollTo({ top: pending.targetY, behavior: 'auto' });
      return;
    }

    isRestoringScrollRef.current = true;
    cancelRestoreRef.current = scheduleScrollRestore(pending.targetY, () => {
      isRestoringScrollRef.current = false;
      cancelRestoreRef.current = null;
    });
  }, [currentPage, selectedProductId, selectedCategory, policyTab, historyEntryKey]);

  // Central page navigator
  const navigateTo = (page: 'home' | 'shop' | 'product' | 'artisans' | 'bouquet-builder' | 'knotty-dash' | 'custom-orders' | 'b2b' | 'policy' | 'faq' | 'checkout' | 'order-confirmation', param: string = 'all') => {
    setKnottyDashAutoStart(page === 'knotty-dash' && param === 'play');
    cancelRestoreRef.current?.();
    cancelRestoreRef.current = null;
    isRestoringScrollRef.current = false;

    // Persist departing page's exact scroll before changing route
    const departingKey = currentHistoryKeyRef.current;
    const departingY = window.scrollY;
    saveScrollY(departingKey, departingY, true);
    window.history.replaceState(
      { ...(window.history.state || {}), __scrollKey: departingKey, __scrollY: departingY },
      ''
    );

    let nextHash = '';
    if (page === 'home') {
      setSelectedCategory('all');
      setSelectedProductId(null);
      nextHash = '';
    } else if (page === 'order-confirmation') {
      nextHash = param ? `#/order-confirmation?orderRef=${encodeURIComponent(param)}` : '#/order-confirmation';
    } else if (page === 'shop') {
      setSelectedCategory(param || 'all');
      setSelectedProductId(null);
      nextHash = param && param !== 'all' ? `#/shop?category=${encodeURIComponent(param)}` : '#/shop';
    } else if (page === 'product') {
      setSelectedProductId(param);
      nextHash = `#/product?id=${encodeURIComponent(param)}`;
    } else if (page === 'artisans') {
      setSelectedProductId(null);
      nextHash = '#/dadi';
    } else if (page === 'custom-orders') {
      setSelectedProductId(null);
      nextHash = '#/custom-orders';
    } else if (page === 'b2b') {
      setSelectedProductId(null);
      nextHash = '#/b2b';
    } else if (page === 'policy') {
      setSelectedProductId(null);
      const tab = param === 'shipping' ? 'shipping' : 'returns';
      setPolicyTab(tab);
      nextHash = tab === 'shipping' ? '#/shipping-policy' : '#/return-policy';
    } else if (page === 'faq') {
      setSelectedProductId(null);
      nextHash = '#/faq';
    } else if (page === 'bouquet-builder') {
      setSelectedProductId(null);
      nextHash = '#/build-your-bouquet';
    } else if (page === 'knotty-dash') {
      setSelectedProductId(null);
      nextHash = '#/knotty-dash';
    } else if (page === 'checkout') {
      setSelectedProductId(null);
      nextHash = '#/checkout';
    }

    const currentNormalizedHash = window.location.hash || '';
    if (nextHash !== currentNormalizedHash) {
      const nextKey = createHistoryKey();
      const targetUrl = `${window.location.pathname}${window.location.search}${nextHash}`;
      window.history.pushState({ __scrollKey: nextKey, __scrollY: 0 }, '', targetUrl);
      currentHistoryKeyRef.current = nextKey;
      setHistoryEntryKey(nextKey);
      lastHandledMarkerRef.current = `${window.location.hash}::${nextKey}`;
      saveScrollY(nextKey, 0, true);
      pendingNavScrollRef.current = { mode: 'push', targetY: 0 };
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    setCurrentPage(page);
  };

  const handleSearchClick = () => {
    setIsSearchOpen(true);
  };

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  const handleCartClick = () => {
    openCart();
  };

  return (
    <div className="min-h-screen w-full bg-[#FBF8CF] text-[#2D2424] antialiased flex flex-col font-body">
      {/* 1. Top Announcement Bar (hidden in full-screen bouquet builder & Knotty Dash) */}
      {currentPage !== 'bouquet-builder' && currentPage !== 'knotty-dash' && <AnnouncementBar />}

      {/* 2. Striped Header with Brand Logo, Actions, and Category Pill Nav (hidden on full-screen modes & checkout) */}
      {currentPage !== 'bouquet-builder' && currentPage !== 'knotty-dash' && currentPage !== 'checkout' && (
        <Header
          currentPage={currentPage}
          activeCategory={selectedCategory}
          onNavigate={navigateTo}
          onSearchClick={handleSearchClick}
          onCartClick={handleCartClick}
          cartCount={cartCount}
        />
      )}

      {/* Christmas Snowflake Flurry (plays on site entry and cart add only) */}
      <DynamicScrollBackground />

      {/* 3. Main Content: Dedicated Page Routing */}
      <main className="relative z-10 flex-1">
        {currentPage === 'home' ? (
          /* =========================================================================
             LANDING PAGE VIEW (Home)
             ========================================================================= */
          <div className="relative w-full">
            {/* Hero Landing Banner (Flush with announcement bar, instant LCP render) */}
            <div id="section-hero">
              <HeroBanner
                onShopClick={(cat) => navigateTo('shop', cat || 'all')}
                onProductClick={(id) => navigateTo('product', id)}
              />
            </div>

            {/* Shop by Category (Scalloped Cloud Container, 3 Top, 3 Below) */}
            <ScrollReveal id="section-categories" yOffset={24} duration={0.45}>
              <CategoriesSection
                onCategorySelect={(id) => {
                  const targetCat = CATEGORY_MAP[id] || id;
                  navigateTo('shop', targetCat);
                }}
                onOccasionSelect={() => navigateTo('shop', 'all')}
              />
            </ScrollReveal>

            {/* Bestsellers Section (Yarn Ball Divider, 4-Point Sparkle Stars, Carousel) */}
            <ScrollReveal id="section-bestsellers" yOffset={24} duration={0.45}>
              <BestsellersSection
                onProductClick={(id) => navigateTo('product', id)}
                onShopAllClick={() => navigateTo('shop', 'all')}
                onAddToCart={async (productId) => {
                  const p = products.find((item) => item.id === productId || item.shopifyId === productId);
                  if (!p?.variantId) {
                    throw new Error('This handcrafted item is currently unavailable.');
                  }
                  await addToShopifyCart(p.variantId, 1);
                }}
              />
            </ScrollReveal>

            {/* Interactive "The Bouquet Bar" Custom Bouquet Showcase */}
            <ScrollReveal id="section-make-your-bouquet" yOffset={24} duration={0.45}>
              <BouquetBarSection
                onEnterBouquetBar={(_category, seedItemIds) => {
                  setBouquetSeedItemIds(seedItemIds);
                  navigateTo('bouquet-builder');
                }}
              />
            </ScrollReveal>

            {/* Knotty Dash – The Bloom Run */}
            <ScrollReveal id="section-knotty-dash" yOffset={24} duration={0.45}>
              <KnottyDashSection
                onEnterGame={(autoStart) =>
                  navigateTo('knotty-dash', autoStart ? 'play' : 'title')
                }
              />
            </ScrollReveal>

            {/* Storytelling Section: Handmade, by sweet dadis */}
            <ScrollReveal id="section-story" yOffset={24} duration={0.45}>
              <OurStorySection onStoryClick={() => navigateTo('artisans')} />
            </ScrollReveal>

            {/* Reels / Community Section ("from our community ♡" + Instagram Link + Autoplaying 9:16 Video Cards) */}
            <ScrollReveal id="section-reels" yOffset={24} duration={0.45}>
              <ReelsSection
                onProductClick={(id) => navigateTo('product', id)}
                onCategorySelect={(cat) => navigateTo('shop', cat)}
              />
            </ScrollReveal>

            {/* Why Choose Knotsnco Section (Interactive Blue & Yellow Cards, Tilting & 3D Flip) */}
            <ScrollReveal id="section-why-choose" yOffset={24} duration={0.45}>
              <WhyChooseSection />
            </ScrollReveal>

            {/* Frequently Asked Questions Showcase */}
            <ScrollReveal id="section-faq" yOffset={24} duration={0.45}>
              <FaqSection
                onViewAllFaq={() => navigateTo('faq')}
                onNavigatePolicy={(tab) => navigateTo('policy', tab)}
                onNavigateB2B={() => navigateTo('b2b')}
                onNavigateShop={(cat) => navigateTo('shop', cat || 'all')}
              />
            </ScrollReveal>

            {/* The Knotsnco Love Club — Customer Reviews Before Stay-in-the-Loop & Footer */}
            <ScrollReveal id="section-love-club-wrap" yOffset={24} duration={0.45}>
              <LoveClubReviewsSection />
            </ScrollReveal>
          </div>
        ) : currentPage === 'custom-orders' ? (
          /* =========================================================================
             DEDICATED CUSTOM ORDERS PAGE VIEW (#/custom-orders)
             Personalised crochet requests, bespoke colours, & custom bouquet builder
             ========================================================================= */
          <CustomOrdersPage
            onNavigateHome={() => navigateTo('home')}
            onNavigateShop={(cat) => navigateTo('shop', cat || 'all')}
            onNavigateBouquetBuilder={() => navigateTo('bouquet-builder')}
            onNavigateB2B={() => navigateTo('b2b')}
          />
        ) : currentPage === 'b2b' ? (
          /* =========================================================================
             DEDICATED B2B & CORPORATE GIFTING PAGE VIEW
             Interactive Occasions, Bulk Tiers & Quote Request Form
             ========================================================================= */
          <CorporateGiftingPage
            onNavigateHome={() => navigateTo('home')}
            onNavigateShop={(cat) => navigateTo('shop', cat || 'all')}
            onNavigateFaq={() => navigateTo('faq')}
          />
        ) : currentPage === 'faq' ? (
          /* =========================================================================
             DEDICATED FREQUENTLY ASKED QUESTIONS PAGE VIEW (#/faq)
             Searchable 6-Category Storefront FAQ Hub
             ========================================================================= */
          <FaqPage
            onNavigateHome={() => navigateTo('home')}
            onNavigateShop={(cat) => navigateTo('shop', cat || 'all')}
            onNavigatePolicy={(tab) => navigateTo('policy', tab)}
            onNavigateB2B={() => navigateTo('b2b')}
          />
        ) : currentPage === 'policy' ? (
          /* =========================================================================
             DEDICATED POLICY PAGE VIEW (Shipping & Delivery, Return & Exchange)
             ========================================================================= */
          <PolicyPage
            initialTab={policyTab}
            onNavigateHome={() => navigateTo('home')}
            onNavigateShop={(cat) => navigateTo('shop', cat || 'all')}
            onNavigateFaq={() => navigateTo('faq')}
          />
        ) : currentPage === 'shop' ? (
          /* =========================================================================
             DEDICATED SHOP PAGE VIEW (All Products Shop)
             Exact Match to Reference: 3-Col Desktop with Filters & 2-Col Mobile with Drawer
             ========================================================================= */
          <AllProductsShopSection
            key={historyEntryKey}
            persistenceKey={historyEntryKey}
            initialCategory={selectedCategory}
            onProductClick={(id) => navigateTo('product', id)}
            onAddToCart={async (product) => {
              if (!product.variantId) {
                throw new Error('This handcrafted item is currently unavailable.');
              }
              await addToShopifyCart(product.variantId, 1);
            }}
            onNavigateHome={() => navigateTo('home')}
          />
        ) : currentPage === 'artisans' ? (
          /* =========================================================================
             DEDICATED DADI PAGE VIEW
             Celebrating Daadis, Nanis, Aunties & Artisans ("Every stitch has a story.")
             ========================================================================= */
          <BehindTheStitchesPage
            onNavigateHome={() => navigateTo('home')}
            onNavigateShop={(cat) => navigateTo('shop', cat || 'all')}
            onNavigateProduct={(id) => navigateTo('product', id)}
            onNavigateFaq={() => navigateTo('faq')}
          />
        ) : currentPage === 'order-confirmation' ? (
          /* =========================================================================
             DEDICATED ORDER CONFIRMATION VIEW
             Displays verified Razorpay payment, Shopify order number, & item breakdown
             ========================================================================= */
          <OrderConfirmationPage
            onNavigateHome={() => navigateTo('home')}
            onNavigateShop={() => navigateTo('shop', 'all')}
          />
        ) : currentPage === 'checkout' ? (
          /* =========================================================================
             DEDICATED CHECKOUT PAGE VIEW (#/checkout)
             Steady, structured desktop 2-column & mobile full-page flow before Razorpay
             ========================================================================= */
          <CheckoutPage
            onBack={() => {
              closeCheckout();
              if (pushedCheckoutFromAppRef.current) {
                pushedCheckoutFromAppRef.current = false;
                window.history.back();
              } else {
                navigateTo('shop', 'all');
              }
            }}
            onEditBag={() => {
              closeCheckout();
              if (pushedCheckoutFromAppRef.current) {
                pushedCheckoutFromAppRef.current = false;
                window.history.back();
              } else {
                navigateTo('shop', 'all');
              }
              setTimeout(() => openCart(), 90);
            }}
            onNavigateHome={() => {
              closeCheckout();
              navigateTo('home');
            }}
            onNavigateShop={() => {
              closeCheckout();
              navigateTo('shop', 'all');
            }}
            onOrderComplete={(orderRef) => {
              navigateTo('order-confirmation', orderRef);
            }}
          />
        ) : currentPage === 'bouquet-builder' ? (
          /* =========================================================================
             DEDICATED BOUQUET BUILDER EXPERIENCE VIEW
             "Make Your Own Bouquet" Retro Flower Boutique Experience
             ========================================================================= */
          <BouquetBarPage
            initialSeedItemIds={bouquetSeedItemIds}
            onNavigateHome={() => navigateTo('home')}
          />
        ) : currentPage === 'knotty-dash' ? (
          /* =========================================================================
             DEDICATED KNOTTY DASH FULLSCREEN GAME VIEW
             Knotty Dash – The Bloom Run 3D Crochet Endless Runner
             ========================================================================= */
          <KnottyDashPage
            autoStart={knottyDashAutoStart}
            onBackHome={() => navigateTo('home')}
          />
        ) : (
          /* =========================================================================
             DEDICATED PRODUCT DETAILS PAGE VIEW
             Exact Match to Reference: Gallery with Arrows & Wishlist, Stepper, Actions & Accordions
             Followed by Reels Section & Why Choose Knotsnco cards right above Footer.
             ========================================================================= */
          <div className="relative w-full">
            <ProductDetailsPage
              productId={selectedProductId}
              onNavigateHome={() => navigateTo('home')}
              onNavigateShop={(cat) => navigateTo('shop', cat || 'all')}
              onNavigateProduct={(id) => navigateTo('product', id)}
              onNavigatePolicy={(tab) => navigateTo('policy', tab)}
              onNavigateFaq={() => navigateTo('faq')}
              onAddToCart={async (product, qty) => {
                if (!product.variantId) {
                  throw new Error('This handcrafted item is currently unavailable.');
                }
                await addToShopifyCart(product.variantId, qty);
              }}
              onBuyNow={async (product, qty) => {
                if (product.variantId) {
                  await buyNow(product.variantId, qty, {
                    title: product.name,
                    subtitle: product.category,
                    price: product.price,
                    originalPrice: product.originalPrice ?? undefined,
                    image: product.image,
                    handle: product.handle,
                  });
                } else {
                  // Fallback: open Shopify store in new tab if no variantId
                  window.open('https://knotsnco.myshopify.com', '_blank', 'noopener');
                }
              }}
            />

            {/* Reels / Community Section ("from our community ♡" + Instagram Link + Autoplaying 9:16 Video Cards) */}
            <ScrollReveal id="section-product-reels" yOffset={24} duration={0.45}>
              <ReelsSection
                onProductClick={(id) => navigateTo('product', id)}
                onCategorySelect={(cat) => navigateTo('shop', cat)}
              />
            </ScrollReveal>

            {/* Why Choose Knotsnco Section (Interactive Blue & Yellow Cards, Tilting & 3D Flip) */}
            <ScrollReveal id="section-product-why-choose" yOffset={24} duration={0.45}>
              <WhyChooseSection />
            </ScrollReveal>
          </div>
        )}
      </main>

      {/* 4. Footer Section (hidden in full-screen bouquet builder, Knotty Dash & checkout) */}
      {currentPage !== 'bouquet-builder' && currentPage !== 'knotty-dash' && currentPage !== 'checkout' && (
        <ScrollReveal yOffset={32}>
          <div className={cartCount > 0 && currentPage !== 'order-confirmation' ? 'pb-20 sm:pb-24' : ''}>
            <Footer onNavigate={navigateTo} />
          </div>
        </ScrollReveal>
      )}

      {/* 5. Floating Bottom Cart Bar (visible when items exist and cart/checkout closed) */}
      <FloatingCartBar
        hidden={
          isSearchOpen ||
          currentPage === 'bouquet-builder' ||
          currentPage === 'knotty-dash' ||
          currentPage === 'checkout' ||
          currentPage === 'order-confirmation'
        }
      />

      {/* 5b. Scroll-Reactive Brand Mascot Companion (clears FloatingCartBar automatically) */}
      <ScrollMascot
        currentPage={currentPage}
        onNavigateShop={() => navigateTo('shop', 'all')}
      />

      {/* 6. Intelligent Storefront Search Overlay (fuzzy, price & keyword aware) */}
      <SearchOverlay
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        products={products}
        onProductClick={(id) => navigateTo('product', id)}
        onCategorySelect={(cat) => navigateTo('shop', cat)}
        onAddToCart={async (product) => {
          if (!product.variantId) {
            throw new Error('This handcrafted item is currently unavailable.');
          }
          await addToShopifyCart(product.variantId, 1);
        }}
      />

      {/* 7. Slide-Over Shopify Cart Drawer */}
      <CartDrawer
        onNavigateShop={(cat) => navigateTo('shop', cat || 'all')}
        onNavigateProduct={(productId) => navigateTo('product', productId)}
      />

      {/* 8. First-Order 10% Discount Welcome Popup */}
      <FirstOrderDiscountModal
        blocked={
          isSearchOpen ||
          isCartOpen ||
          isCheckoutOpen ||
          currentPage === 'checkout' ||
          currentPage === 'order-confirmation' ||
          currentPage === 'knotty-dash'
        }
      />
    </div>
  );
}

export default function App() {
  return (
    <ProductProvider>
      <CartProvider>
        <AppInner />
      </CartProvider>
    </ProductProvider>
  );
}
