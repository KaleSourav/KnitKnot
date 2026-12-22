import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  applySeoMetaToDocument,
  buildRouteUrl,
  getRouteSeoMeta,
  yarnRoute,
  parseRouteFromUrl,
  type PageId,
} from './utils/routes';
import { isKnotsnclubHost } from './utils/storefrontHost';
import {
  createHistoryKey,
  getSavedScrollY,
  saveScrollY,
  scheduleScrollRestore,
} from './utils/scrollHistory';
import { ProductProvider, useProducts } from './context/ProductContext';
import { CartProvider, useCart } from './context/CartContext';
import { CustomerAuthProvider } from './context/CustomerAuthContext';
import { AccountPage } from './components/AccountPage';
import { CartDrawer } from './components/CartDrawer';
import { AnnouncementBar } from './components/AnnouncementBar';
import { YarnCollection } from './components/YarnCollection';
import { Header } from './components/Header';
import { KnotsnclubHeader } from './components/KnotsnclubHeader';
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

function readInitialRoute() {
  if (typeof window === 'undefined') {
    return {
      page: 'home' as PageId,
      category: 'all',
      productId: null as string | null,
      policyTab: 'returns' as 'returns' | 'shipping',
      isLegacyHashRoute: false,
    };
  }
  return parseRouteFromUrl(window.location.pathname, window.location.search, window.location.hash);
}

function getLocationRouteToken(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

function AppInner() {
  const isKnotsnclub = isKnotsnclubHost();
  const { cartCount, addToShopifyCart, buyNow, openCart, isCartOpen, isCheckoutOpen, closeCheckout } = useCart();
  const { products } = useProducts();

  const [initialRoute] = useState(readInitialRoute);

  // Client-side page routing: 'home' | 'shop' | 'product' | 'artisans' | 'bouquet-builder' | 'knotty-dash' | 'custom-orders' | 'b2b' | 'policy' | 'faq' | 'checkout' | 'order-confirmation'
  const [currentPage, setCurrentPage] = useState<PageId>(initialRoute.page);
  const [knottyDashAutoStart, setKnottyDashAutoStart] = useState<boolean>(false);
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [bouquetSeedItemIds, setBouquetSeedItemIds] = useState<string[] | undefined>(undefined);

  const [policyTab, setPolicyTab] = useState<'returns' | 'shipping'>(initialRoute.policyTab);

  const [selectedProductId, setSelectedProductId] = useState<string | null>(initialRoute.productId);

  const [selectedCategory, setSelectedCategory] = useState<string>(initialRoute.category);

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
    const parsed = parseRouteFromUrl(window.location.pathname, window.location.search, window.location.hash);
    if (parsed.isLegacyHashRoute && parsed.page !== 'order-confirmation') {
      const cleanParam =
        parsed.page === 'shop'
          ? parsed.category
          : parsed.page === 'product'
            ? parsed.productId || ''
            : parsed.page === 'policy'
              ? parsed.policyTab
              : 'all';
      const cleanUrl = buildRouteUrl(parsed.page, cleanParam);
      window.history.replaceState(
        { ...curState, __scrollKey: currentHistoryKeyRef.current },
        '',
        cleanUrl
      );
    } else if (curState.__scrollKey !== currentHistoryKeyRef.current) {
      window.history.replaceState(
        { ...curState, __scrollKey: currentHistoryKeyRef.current },
        ''
      );
    }
    lastHandledMarkerRef.current = `${getLocationRouteToken()}::${currentHistoryKeyRef.current}`;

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

  // Sync with browser Back/Forward (popstate) and clean URL / legacy hash URL changes
  useEffect(() => {
    const applyRouteState = () => {
      const next = parseRouteFromUrl(
        window.location.pathname,
        window.location.search,
        window.location.hash
      );
      if (next.page === 'knotty-dash') {
        setKnottyDashAutoStart(false);
      }
      setCurrentPage(next.page);
      setSelectedCategory(next.category);
      setSelectedProductId(next.productId);
      setPolicyTab(next.policyTab);
    };

    const handleHistoryOrHashChange = (event: PopStateEvent | HashChangeEvent) => {
      const stateObj =
        'state' in event && event.state !== undefined ? event.state : window.history.state;
      const incomingKey =
        stateObj && typeof stateObj.__scrollKey === 'string'
          ? stateObj.__scrollKey
          : null;
      const token = getLocationRouteToken();
      const marker = `${token}::${incomingKey || 'no-key'}`;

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
        lastHandledMarkerRef.current = `${token}::${incomingKey}`;
        pendingNavScrollRef.current = { mode: 'restore', targetY: savedY };
      } else {
        // Fresh external navigation without prior state
        saveScrollY(currentHistoryKeyRef.current, window.scrollY, true);
        const freshKey = createHistoryKey();
        isRestoringScrollRef.current = false;
        currentHistoryKeyRef.current = freshKey;
        setHistoryEntryKey(freshKey);
        window.history.replaceState(
          { ...(window.history.state || {}), __scrollKey: freshKey, __scrollY: 0 },
          ''
        );
        lastHandledMarkerRef.current = `${token}::${freshKey}`;
        pendingNavScrollRef.current = { mode: 'push', targetY: 0 };
      }

      applyRouteState();
    };

    window.addEventListener('popstate', handleHistoryOrHashChange);
    window.addEventListener('hashchange', handleHistoryOrHashChange);
    return () => {
      window.removeEventListener('popstate', handleHistoryOrHashChange);
      window.removeEventListener('hashchange', handleHistoryOrHashChange);
      cancelRestoreRef.current?.();
    };
  }, []);

  // Keep document title, meta description, canonical URL & OpenGraph synced with active route
  useEffect(() => {
    const meta = getRouteSeoMeta(currentPage, selectedCategory, policyTab, selectedProductId);
    if (currentPage === 'product' && selectedProductId && products.length > 0) {
      const targetLower = selectedProductId.toLowerCase();
      const matched = products.find(
        (p) =>
          p.id === selectedProductId ||
          p.shopifyId === selectedProductId ||
          p.handle?.toLowerCase() === targetLower ||
          p.name?.toLowerCase() === targetLower
      );
      if (matched?.name) {
        meta.title = `${matched.name} | Knotsnco`;
        if (matched.category) {
          meta.description = `Shop handmade crochet ${matched.name} in ${matched.category} from Knotsnco. Crocheted with love in India.`;
        }
        if (matched.handle) {
          meta.canonicalPath = `/products/${encodeURIComponent(matched.handle)}`;
        }
      }
    }
    applySeoMetaToDocument(meta);
  }, [currentPage, selectedCategory, policyTab, selectedProductId, products]);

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
  const navigateTo = (requestedPage: PageId, param: string = 'all') => {
    // On the Knotsnclub subdomain, "home" and "shop all" resolve to the Knotsnclub Yarn homepage
    const page: PageId =
      isKnotsnclub && requestedPage === 'home' ? 'shop' : requestedPage;
    const effectiveParam =
      isKnotsnclub && requestedPage === 'home'
        ? 'Yarn'
        : isKnotsnclub && requestedPage === 'shop' && (!param || param === 'all')
        ? 'Yarn'
        : param;

    setKnottyDashAutoStart(page === 'knotty-dash' && effectiveParam === 'play');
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

    if (page === 'home') {
      setSelectedCategory('all');
      setSelectedProductId(null);
    } else if (page === 'shop') {
      setSelectedCategory(effectiveParam || 'all');
      setSelectedProductId(null);
    } else if (page === 'product') {
      setSelectedProductId(effectiveParam);
    } else if (page === 'policy') {
      setSelectedProductId(null);
      setPolicyTab(effectiveParam === 'shipping' ? 'shipping' : 'returns');
    } else {
      setSelectedProductId(null);
    }

    const nextUrl = buildRouteUrl(page, effectiveParam);
    const currentFullUrl = getLocationRouteToken();
    if (nextUrl !== currentFullUrl) {
      const nextKey = createHistoryKey();
      window.history.pushState({ __scrollKey: nextKey, __scrollY: 0 }, '', nextUrl);
      currentHistoryKeyRef.current = nextKey;
      setHistoryEntryKey(nextKey);
      lastHandledMarkerRef.current = `${getLocationRouteToken()}::${nextKey}`;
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

  const activeYarn = currentPage === 'shop' ? yarnRoute(selectedCategory) : undefined;
  const isYarnPage = isKnotsnclub || Boolean(activeYarn);

  return (
    <div className="min-h-screen w-full bg-[#FBF8CF] text-[#2D2424] antialiased flex flex-col font-body">
      {/* 1. Top Announcement Bar (hidden in full-screen bouquet builder & Knotty Dash) */}
      {currentPage !== 'bouquet-builder' && currentPage !== 'knotty-dash' && <AnnouncementBar />}

      {/* 2. Striped Header with Brand Logo, Actions, and Category Pill Nav (hidden on full-screen modes & checkout) */}
      {currentPage !== 'bouquet-builder' && currentPage !== 'knotty-dash' && currentPage !== 'checkout' && (
        isKnotsnclub ? (
          <KnotsnclubHeader
            currentPage={currentPage}
            activeCategory={selectedCategory}
            cartCount={cartCount}
            onNavigate={navigateTo}
            onSearchClick={handleSearchClick}
            onCartClick={handleCartClick}
          />
        ) : (
          <Header
            currentPage={currentPage}
            activeCategory={selectedCategory}
            onNavigate={navigateTo}
            onSearchClick={handleSearchClick}
            onCartClick={handleCartClick}
            cartCount={cartCount}
          />
        )
      )}

      {/* Christmas Snowflake Flurry (plays on site entry and cart add only) */}
      {!isYarnPage && <DynamicScrollBackground />}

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
        ) : activeYarn ? (
          <YarnCollection key={activeYarn.slug} route={activeYarn}
            isKnotsnclub={isKnotsnclub}
            onCategoryClick={category => navigateTo('shop', category)}
            onProductClick={id => navigateTo('product', id)} />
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
        ) : currentPage === 'account' ? (
          /* =========================================================================
             DEDICATED SHOPIFY CUSTOMER ACCOUNT & MY ORDERS PAGE
             ========================================================================= */
          <AccountPage
            onNavigateHome={() => navigateTo('home')}
            onNavigateShop={(cat) => navigateTo('shop', cat || 'all')}
            onNavigateOrder={(orderRef) => navigateTo('order-confirmation', orderRef)}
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
            <Footer onNavigate={navigateTo} isKnotsnclub={isKnotsnclub} />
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
      {!isYarnPage && (
        <ScrollMascot
          currentPage={currentPage}
          onNavigateShop={() => navigateTo('shop', 'all')}
        />
      )}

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
          isYarnPage ||
          isSearchOpen ||
          isCartOpen ||
          isCheckoutOpen ||
          currentPage === 'account' ||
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
      <CustomerAuthProvider>
        <CartProvider>
          <AppInner />
        </CartProvider>
      </CustomerAuthProvider>
    </ProductProvider>
  );
}
