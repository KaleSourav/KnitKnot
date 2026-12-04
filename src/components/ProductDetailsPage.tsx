import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useProducts } from '../context/ProductContext';
import { ShopProduct } from '../data/allProductsData';
import {
  extractBaseAndColor,
  getColorSiblings,
  resolveColorHex,
} from '../utils/colorOptions';
import { ALL_FAQ_ITEMS } from '../data/faqData';
import {
  SparkleIcon,
  GiftBoxIcon,
  DeliveryTruckIcon,
  CheckCircleIcon,
  CheckStrokeIcon,
  CloseXIcon,
  CrochetHeartIcon,
  PenStitchIcon,
} from './ArtisanIcons';

const optimizeShopifyUrl = (url?: string, width = 600) => {
  if (!url) return '';
  if (url.includes('cdn.shopify.com') && !url.includes('&width=')) {
    return `${url}&width=${width}&format=webp`;
  }
  return url;
};

interface ProductDetailsPageProps {
  productId?: string | null;
  productHandle?: string | null;
  onNavigateHome?: () => void;
  onNavigateShop?: (category?: string) => void;
  onNavigateProduct?: (productId: string) => void;
  onNavigatePolicy?: (tab: 'returns' | 'shipping') => void;
  onNavigateFaq?: () => void;
  onAddToCart?: (product: ShopProduct, quantity: number) => void | Promise<void>;
  onBuyNow?: (product: ShopProduct, quantity: number) => void | Promise<void>;
}

// ─── 8 Core Knotsnco Collections Classifier ──────────────────────────────────
// Maps every product to its canonical collection out of the 8 store collections:
// 1. Flowers (87)
// 2. Bouquets (56)
// 3. Plushies (33)
// 4. Bags (21)
// 5. Keychains (57)
// 6. Flower Pots (40)
// 7. Home Decor (32)
// 8. Accessories (28)
const RAW_CATEGORY_TO_COLLECTION: Record<string, string> = {
  flowers: 'Flowers',
  fillers: 'Flowers',
  bouquets: 'Bouquets',
  keychains: 'Keychains',
  'bag charms': 'Keychains',
  'flower pots': 'Flower Pots',
  vases: 'Flower Pots',
  bags: 'Bags',
  plushies: 'Plushies',
  characters: 'Plushies',
  standees: 'Home Decor',
  'fridge magnets': 'Home Decor',
  'home decor': 'Home Decor',
  'hair accessories': 'Accessories',
  earrings: 'Accessories',
  bandanas: 'Accessories',
};

const CATEGORY_NAME_TO_COLLECTION: Record<string, string> = {
  flowers: 'Flowers',
  flower: 'Flowers',
  bouquets: 'Bouquets',
  bouquet: 'Bouquets',
  keychains: 'Keychains',
  keychain: 'Keychains',
  'flower pots': 'Flower Pots',
  'flower pot': 'Flower Pots',
  vases: 'Flower Pots',
  vase: 'Flower Pots',
  bags: 'Bags',
  bag: 'Bags',
  plushies: 'Plushies',
  plushie: 'Plushies',
  characters: 'Plushies',
  character: 'Plushies',
  'home decor': 'Home Decor',
  standees: 'Home Decor',
  standee: 'Home Decor',
  accessories: 'Accessories',
  accessory: 'Accessories',
};

export function getProductCollection(p: { category?: string; rawCategory?: string; name?: string }): string {
  const raw = (p.rawCategory || '').trim().toLowerCase();
  if (raw && RAW_CATEGORY_TO_COLLECTION[raw]) {
    return RAW_CATEGORY_TO_COLLECTION[raw];
  }

  const cat = (p.category || '').trim().toLowerCase();
  if (cat && CATEGORY_NAME_TO_COLLECTION[cat]) {
    return CATEGORY_NAME_TO_COLLECTION[cat];
  }

  // Fallback pattern matching on title/handle
  const title = (p.name || '').toLowerCase();
  if (title.includes('gajra') || title.includes('clip') || title.includes('earring') || title.includes('bandana') || title.includes('hair') || title.includes('scrunchie')) {
    return 'Accessories';
  }
  if (title.includes('keychain') || title.includes('bag charm') || (title.includes('charm') && !title.includes('bouquet'))) {
    return 'Keychains';
  }
  if (title.includes('flower pot') || title.includes('vase') || title.includes(' pot') || title.endsWith('pot')) {
    return 'Flower Pots';
  }
  if (title.includes('standee') || title.includes('magnet') || title.includes('car hanging') || title.includes('coaster') || title.includes('decor')) {
    return 'Home Decor';
  }
  if (title.includes('tote') || title.includes('sling bag') || title.includes('handbag') || (title.includes('bag') && !title.includes('charm'))) {
    return 'Bags';
  }
  if (title.includes('plushie') || title.includes('amigurumi') || title.includes('chenille') || title.includes('kitty') || title.includes('penguin') || title.includes('doll')) {
    return 'Plushies';
  }
  if (title.includes('bouquet')) {
    return 'Bouquets';
  }

  return 'Flowers';
}

/**
 * Deterministically shuffles an array based on a seed string (e.g. product ID or handle).
 * Ensures every individual product page receives its own unique, fresh shuffle
 * of same-category items, while remaining consistent across re-renders.
 */
function seededShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = ((seed << 5) - seed + seedStr.charCodeAt(i)) & 0xffffffff;
  }

  const random = () => {
    seed = (seed + 0x6d2b79f5) & 0xffffffff;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) & 0xffffffff;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296.0;
  };

  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const ProductDetailsPage: React.FC<ProductDetailsPageProps> = ({
  productId,
  productHandle,
  onNavigateHome,
  onNavigateShop,
  onNavigateProduct,
  onNavigatePolicy,
  onNavigateFaq,
  onAddToCart,
  onBuyNow,
}) => {
  const { products, fetchSingleProduct } = useProducts();

  // Find product from live Shopify data with robust matching (ID, shopifyId, handle, title)
  const product: ShopProduct = useMemo(() => {
    const safeDecode = (val?: string | null) => {
      if (!val) return '';
      try {
        return decodeURIComponent(val).trim();
      } catch {
        return val.trim();
      }
    };

    const rawTarget = safeDecode(productId);
    const rawHandle = safeDecode(productHandle);

    if (rawTarget) {
      const found = products.find((p) => {
        if (p.id === rawTarget || p.shopifyId === rawTarget) return true;
        if (p.handle && (p.handle === rawTarget || p.handle.toLowerCase() === rawTarget.toLowerCase())) return true;
        // Handle suffix matching (e.g. 'bouquet-full-of-sunshine' matching 'flowers-bouquet-full-of-sunshine')
        if (p.handle && (p.handle.endsWith(rawTarget) || rawTarget.endsWith(p.handle))) return true;
        if (p.name.toLowerCase() === rawTarget.toLowerCase()) return true;
        return false;
      });
      if (found) return found;
    }

    if (rawHandle) {
      const found = products.find((p) => {
        if (p.handle && (p.handle === rawHandle || p.handle.toLowerCase() === rawHandle.toLowerCase())) return true;
        if (p.handle && (p.handle.endsWith(rawHandle) || rawHandle.endsWith(p.handle))) return true;
        return false;
      });
      if (found) return found;
    }

    // Default fallback: Hero bouquet "Bouquet Full Of Sunshine" (or first bouquet with images)
    const sunshine = products.find((p) => p.handle === 'flowers-bouquet-full-of-sunshine');
    if (sunshine) return sunshine;

    const featured =
      products.find(
        (p) =>
          p.category === 'Bouquets' &&
          p.images &&
          p.images.length > 0 &&
          p.originalPrice
      ) || products[0];
    return featured;
  }, [productId, productHandle, products]);

  // Real-time single-item auto-sync with Shopify Storefront API
  useEffect(() => {
    const target = productId || productHandle;
    if (target) {
      fetchSingleProduct(target);
    }
  }, [productId, productHandle, fetchSingleProduct]);

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);

  const variantsList = useMemo(
    () =>
      (product.variants || []).filter(
        (v) => v.title && v.title.trim().toLowerCase() !== 'default title'
      ),
    [product.variants]
  );

  const activeVariant = useMemo(() => {
    if (!variantsList.length) return null;
    if (selectedVariantId) {
      const matched = variantsList.find((v) => v.id === selectedVariantId);
      if (matched) return matched;
    }
    return (
      variantsList.find((v) => v.id === product.variantId) ||
      variantsList.find((v) => v.availableForSale) ||
      variantsList[0]
    );
  }, [variantsList, selectedVariantId, product.variantId]);

  const variantedProduct = useMemo<ShopProduct>(() => {
    if (!activeVariant) return product;
    const colorOption =
      activeVariant.selectedOptions?.find((o) => /colou?r/i.test(o.name))?.value ||
      activeVariant.title;
    return {
      ...product,
      variantId: activeVariant.id,
      price: activeVariant.price > 0 ? activeVariant.price : product.price,
      originalPrice:
        activeVariant.originalPrice &&
        activeVariant.originalPrice > (activeVariant.price > 0 ? activeVariant.price : product.price)
          ? activeVariant.originalPrice
          : product.originalPrice,
      image: activeVariant.image || product.image,
      inStock: activeVariant.availableForSale,
      color: colorOption || product.color,
    };
  }, [product, activeVariant]);

  const colorSiblings = useMemo(
    () => getColorSiblings(product, products),
    [product, products]
  );

  const extractedColorInfo = useMemo(
    () => extractBaseAndColor(product.name),
    [product.name]
  );

  // Gallery Images from Shopify CDN only (include active variant image if distinct)
  const images = useMemo(() => {
    const base =
      product.images && product.images.length > 0
        ? product.images.filter((img) => typeof img === 'string' && img.trim().length > 0)
        : product.image && product.image.trim().length > 0
          ? [product.image]
          : [];
    if (activeVariant?.image) {
      const normalize = (url: string) => url.split('?')[0];
      const variantBase = normalize(activeVariant.image);
      if (!base.some((u) => normalize(u) === variantBase)) {
        return [activeVariant.image, ...base];
      }
    }
    return base;
  }, [product, activeVariant]);
  const [quantity, setQuantity] = useState<number>(1);
  const [addedToast, setAddedToast] = useState<boolean>(false);
  const [cartActionError, setCartActionError] = useState<string | null>(null);
  const [isAddingToCart, setIsAddingToCart] = useState<boolean>(false);
  const [isBuyingNow, setIsBuyingNow] = useState<boolean>(false);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Safe image index guard in case image count shrinks
  const safeImageIndex = activeImageIndex < images.length ? activeImageIndex : 0;

  // Wishlist state synchronized with localStorage across shop & product pages
  const [isWishlist, setIsWishlist] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('knotsnco_wishlist');
      if (saved) {
        const parsed = JSON.parse(saved);
        return !!parsed[product.id];
      }
    } catch {}
    return false;
  });

  const [wishlistMap, setWishlistMap] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('knotsnco_wishlist');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Keep wishlist in sync with localStorage and product changes
  useEffect(() => {
    const syncWishlist = () => {
      try {
        const saved = localStorage.getItem('knotsnco_wishlist');
        if (saved) {
          const parsed = JSON.parse(saved);
          setIsWishlist(!!parsed[product.id]);
          setWishlistMap(parsed);
        }
      } catch {}
    };

    syncWishlist();
    window.addEventListener('knotsnco_wishlist_updated', syncWishlist);
    return () => window.removeEventListener('knotsnco_wishlist_updated', syncWishlist);
  }, [product.id]);

  const toggleWishlist = () => {
    setIsWishlist((prev) => {
      const next = !prev;
      try {
        const saved = localStorage.getItem('knotsnco_wishlist');
        const parsed = saved ? JSON.parse(saved) : {};
        parsed[product.id] = next;
        localStorage.setItem('knotsnco_wishlist', JSON.stringify(parsed));
        setWishlistMap({ ...parsed });
        window.dispatchEvent(new Event('knotsnco_wishlist_updated'));
      } catch {}
      return next;
    });
  };

  const toggleCardWishlist = (targetId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const saved = localStorage.getItem('knotsnco_wishlist');
      const parsed = saved ? JSON.parse(saved) : {};
      const nextVal = !parsed[targetId];
      parsed[targetId] = nextVal;
      localStorage.setItem('knotsnco_wishlist', JSON.stringify(parsed));
      setWishlistMap({ ...parsed });
      if (targetId === product.id) {
        setIsWishlist(nextVal);
      }
      window.dispatchEvent(new Event('knotsnco_wishlist_updated'));
    } catch {}
  };

  // Canonical collection of the viewed product (one of the 8 store collections)
  const currentCollection = useMemo(() => getProductCollection(product), [product]);

  // Recommendations for "You might also like" - Strictly same category & shuffled per product
  const relatedProducts = useMemo(() => {
    // 1. Filter candidates strictly from the exact same category
    const sameCategoryCandidates = products.filter((p) => {
      // Exclude currently viewed product
      if (p.id === product.id) return false;
      if (p.handle && product.handle && p.handle === product.handle) return false;
      if (p.name && product.name && p.name.toLowerCase() === product.name.toLowerCase()) return false;

      // Must have valid image and price
      const hasImg = !!(p.image || (p.images && p.images.length > 0));
      if (!hasImg) return false;
      if (typeof p.price !== 'number' || p.price <= 0) return false;

      // Strictly match the current product's category
      return getProductCollection(p) === currentCollection;
    });

    // 2. Deterministically shuffle per product using its id/handle so each product page has its own unique, fresh order
    const seed = `${product.id || ''}-${product.handle || ''}-${product.name || ''}`;
    const shuffled = seededShuffle(sameCategoryCandidates, seed);

    // Limit to up to 20 products for a snappy, rich carousel
    return shuffled.slice(0, 20);
  }, [product, products, currentCollection]);

  // Carousel track ref and scroll controls for "You might also like"
  const carouselTrackRef = useRef<HTMLDivElement>(null);
  const [addedRecommendedId, setAddedRecommendedId] = useState<string | null>(null);
  const [recommendedActiveDot, setRecommendedActiveDot] = useState<number>(0);

  const handleRecommendedScroll = () => {
    if (carouselTrackRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = carouselTrackRef.current;
      const maxScroll = scrollWidth - clientWidth;
      if (maxScroll <= 0) return;
      const progress = scrollLeft / maxScroll;
      const dotCount = Math.min(6, relatedProducts.length);
      const dotIndex = Math.min(
        dotCount - 1,
        Math.max(0, Math.round(progress * (dotCount - 1)))
      );
      setRecommendedActiveDot(dotIndex);
    }
  };

  const handleCarouselPrev = () => {
    if (carouselTrackRef.current) {
      const scrollAmount = Math.max(260, Math.round(carouselTrackRef.current.clientWidth * 0.75));
      carouselTrackRef.current.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
    }
  };

  const handleCarouselNext = () => {
    if (carouselTrackRef.current) {
      const scrollAmount = Math.max(260, Math.round(carouselTrackRef.current.clientWidth * 0.75));
      carouselTrackRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  // Reset gallery, selected variant, error state, and quantity when product changes (scroll is managed centrally by App history)
  useEffect(() => {
    setSelectedVariantId(null);
    setActiveImageIndex(0);
    setQuantity(1);
    setCartActionError(null);
  }, [product.id, product.handle]);

  // Keyboard navigation for image carousel (Left & Right arrows)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (images.length <= 1) return;
      if (e.key === 'ArrowLeft') {
        setActiveImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
      } else if (e.key === 'ArrowRight') {
        setActiveImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [images.length]);

  // Accordion open/close states (all collapsed by default for a calm reading flow)
  const [openAccordions, setOpenAccordions] = useState<{
    details: boolean;
    shipping: boolean;
    returns: boolean;
    faq: boolean;
  }>({
    details: false,
    shipping: false,
    returns: false,
    faq: false,
  });

  const toggleAccordion = (section: 'details' | 'shipping' | 'returns' | 'faq') => {
    setOpenAccordions((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const productQuickFaqs = useMemo(
    () =>
      ['customise-product', 'look-like-photo', 'do-flowers-last', 'delivery-timeline']
        .map((faqId) => ALL_FAQ_ITEMS.find((item) => item.id === faqId))
        .filter((item): item is (typeof ALL_FAQ_ITEMS)[number] => Boolean(item)),
    []
  );

  // Live Pincode Estimator State
  const [pincodeInput, setPincodeInput] = useState<string>('');
  const [pincodeStatus, setPincodeStatus] = useState<'idle' | 'checking' | 'success' | 'error'>('idle');
  const [pincodeDetails, setPincodeDetails] = useState<{
    zone: string;
    deliveryDate: string;
  } | null>(null);

  // Complimentary Handwritten Gift Card Personalizer
  const [isGiftNoteOpen, setIsGiftNoteOpen] = useState<boolean>(false);
  const [giftRecipient, setGiftRecipient] = useState<string>('');
  const [giftMessage, setGiftMessage] = useState<string>('');
  const [giftSender, setGiftSender] = useState<string>('');
  const [giftNoteSaved, setGiftNoteSaved] = useState<boolean>(false);

  // Handle Pincode Check
  const handleCheckPincode = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanPin = pincodeInput.trim();
    if (!/^\d{6}$/.test(cleanPin)) {
      setPincodeStatus('error');
      setPincodeDetails(null);
      return;
    }
    setPincodeStatus('checking');
    setTimeout(() => {
      const now = new Date();
      const isInStock = variantedProduct.inStock !== false;
      let daysToAdd = isInStock ? 6 : 9;
      let zoneName = 'Pan-India Delivery';
      if (cleanPin.startsWith('395') || cleanPin.startsWith('394')) {
        zoneName = 'Surat Studio Local';
        daysToAdd = isInStock ? 4 : 8;
      } else if (cleanPin.startsWith('400') || cleanPin.startsWith('411')) {
        zoneName = 'Mumbai / Pune Region';
        daysToAdd = isInStock ? 5 : 8;
      } else if (cleanPin.startsWith('110') || cleanPin.startsWith('122') || cleanPin.startsWith('201')) {
        zoneName = 'Delhi NCR';
        daysToAdd = isInStock ? 5 : 9;
      } else if (cleanPin.startsWith('560')) {
        zoneName = 'Bengaluru';
        daysToAdd = isInStock ? 6 : 9;
      } else if (cleanPin.startsWith('500')) {
        zoneName = 'Hyderabad';
        daysToAdd = isInStock ? 6 : 9;
      }

      const deliveryDateObj = new Date(now.getTime() + daysToAdd * 24 * 60 * 60 * 1000);
      const options: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' };
      const formattedDate = deliveryDateObj.toLocaleDateString('en-IN', options);

      setPincodeDetails({
        zone: zoneName,
        deliveryDate: formattedDate,
      });
      setPincodeStatus('success');
    }, 350);
  };

  const handleSaveGiftNote = () => {
    setGiftNoteSaved(true);
    setTimeout(() => {
      setGiftNoteSaved(false);
    }, 2800);
  };

  const handlePrevImage = () => {
    if (images.length <= 1) return;
    setActiveImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const handleNextImage = () => {
    if (images.length <= 1) return;
    setActiveImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  const handleAddToCartClick = async () => {
    if (isAddingToCart) return;
    setIsAddingToCart(true);
    setCartActionError(null);
    try {
      await onAddToCart?.(variantedProduct, quantity);
      setAddedToast(true);
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = setTimeout(() => setAddedToast(false), 2400);
    } catch (err: any) {
      console.error('Add to cart failed:', err);
      setCartActionError(
        err?.message || 'This handcrafted item could not be added right now. Please try another piece.'
      );
    } finally {
      setIsAddingToCart(false);
    }
  };

  const handleBuyNow = async () => {
    if (isBuyingNow) return;
    setIsBuyingNow(true);
    setCartActionError(null);
    try {
      await onBuyNow?.(variantedProduct, quantity);
    } catch (err: any) {
      console.error('Buy Now failed:', err);
      setCartActionError(
        err?.message || 'Unable to start checkout for this item right now. Please try again.'
      );
    } finally {
      setIsBuyingNow(false);
    }
  };

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  // Pricing & Discount calculation
  const currentPrice = variantedProduct.price;
  const originalPrice = variantedProduct.originalPrice;
  const savings =
    originalPrice && originalPrice > currentPrice
      ? originalPrice - currentPrice
      : 0;
  const savingsPct =
    originalPrice && originalPrice > currentPrice
      ? Math.round((savings / originalPrice) * 100)
      : 0;

  // Extract a crisp 1-2 sentence friendly description for the top area
  const conciseSummary = useMemo(() => {
    let text = (product.description || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/([a-z])\.([A-Z])/g, '$1. $2')
      .replace(/handmade crochet,\s*made with love by our artisans in surat\.?(?:\s*as each piece is crafted by hand,\s*small variations in stitch and shape may occur\.?)?/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!text) {
      return `Lovingly hand-crocheted ${product.name}, crafted with soft cotton yarn.`;
    }

    // 1. Cut at metadata squashes
    const metaPattern = /(?:Product\s*Name\s*[:–-]|Category\s*[:–-]|Material\(s?\)\s*[:–-]|Dimensions\s*(?:\/\s*Size)?\s*[:–-]|Color\s*\/\s*Design|Handmade\s*Features|Craftsmanship\s*[:–-]|Ideal\s*For|Why\s*It(?:’|')?s\s*Special|Care\s*Instructions|Features\s*\/\s*Highlights)/i;
    const match = text.search(metaPattern);
    let hook = text;
    if (match !== -1 && match > 5) {
      hook = text.substring(0, match).trim();
    }

    // 2. If it contains bullets, take the first clear bullet
    if (hook.includes('•')) {
      const parts = hook.split('•').filter((p) => p.trim().length > 0);
      if (parts.length > 0) {
        hook = parts[0].replace(/^[^:]+:\s*/i, '').trim();
      }
    }

    // 3. Keep 1-2 clean sentences
    const sentences = hook.split(/(?<=[.?!])\s+/).filter((s) => s.trim().length > 5);
    if (sentences.length > 2) {
      hook = sentences.slice(0, 2).join(' ');
    } else if (sentences.length > 0) {
      hook = sentences.join(' ');
    }

    hook = hook.replace(/[-–•,\s]+$/, '').trim();
    if (hook.length > 5) {
      hook = hook.charAt(0).toUpperCase() + hook.slice(1);
      if (!hook.endsWith('.')) hook += '.';
    } else {
      hook = `Lovingly hand-crocheted ${product.name}, crafted with soft premium milk-cotton yarn.`;
    }

    return hook;
  }, [product.description, product.name]);

  // Dynamic Design Details Callouts (Displayed in the upper product section)
  const designDetailCards = useMemo(() => {
    const isSunflower =
      product.handle?.includes('sunshine') ||
      product.handle?.includes('sunflower') ||
      product.name.toLowerCase().includes('sunflower') ||
      product.name.toLowerCase().includes('sunshine');

    if (isSunflower) {
      return [
        {
          id: 'sunflower-flowers',
          tag: 'Realistic Flowers',
          description: 'Handcrafted petals with thoughtful detail.',
        },
        {
          id: 'sunflower-vase',
          tag: 'Crochet Vase',
          description: 'A sturdy, textured vase that adds charm.',
        },
        {
          id: 'sunflower-blooms',
          tag: 'Mixed Blooms',
          description: 'A lovely mix of sunflowers and daisies.',
        },
        {
          id: 'sunflower-size',
          tag: 'Perfect Size',
          description: 'Ideal for desks, shelves or gifting.',
        },
      ];
    }

    // Determine category-specific copy
    const cat = (product.category || '').toLowerCase();
    let tags = [
      { tag: 'Handmade with Love', desc: 'Meticulously crocheted stitch by stitch by artisans.' },
      { tag: 'Premium Cotton', desc: 'Soft, durable fibers designed to maintain vivid hue.' },
      { tag: 'Thoughtful Details', desc: 'Carefully finished edges and playful sweet accents.' },
      { tag: 'Timeless Keepsake', desc: 'Everlasting charm made to be cherished for years.' },
    ];

    if (cat.includes('bouquet')) {
      tags = [
        { tag: 'Realistic Petals', desc: 'Handcrafted petals with thoughtful detail.' },
        { tag: 'Crochet Wrap', desc: 'A sturdy, textured base that adds charm.' },
        { tag: 'Mixed Blooms', desc: 'A lovely harmonious mix of forever flowers.' },
        { tag: 'Perfect Size', desc: 'Ideal for desks, shelves or gifting.' },
      ];
    } else if (cat.includes('flower')) {
      tags = [
        { tag: 'Realistic Petals', desc: 'Handcrafted petals with thoughtful detail.' },
        { tag: 'Flexible Stems', desc: 'Sturdy, bendable stems to shape as you like.' },
        { tag: 'Evergreen Blooms', desc: '100% yarn blooms that never wilt or fade.' },
        { tag: 'Perfect Accent', desc: 'Ideal for single vases, bouquets, or gifting.' },
      ];
    } else if (cat.includes('plushie')) {
      tags = [
        { tag: 'Handmade Cuddles', desc: 'Soft premium yarn with careful hand-stitching.' },
        { tag: 'Safe & Sturdy', desc: 'Securely attached details safe for everyday hugs.' },
        { tag: 'Squishy Filling', desc: 'Fluffy high-grade polyfill for maximum softness.' },
        { tag: 'Pocket Buddy', desc: 'Cute compact companion to brighten any space.' },
      ];
    } else if (cat.includes('bag')) {
      tags = [
        { tag: 'Intricate Weave', desc: 'Dense, durable crochet weave for daily carry.' },
        { tag: 'Reinforced Straps', desc: 'Comfortable sturdy handles built to last.' },
        { tag: 'Signature Motifs', desc: 'Hand-stitched patterns with vibrant artisan charm.' },
        { tag: 'Spacious Fit', desc: 'Ample room for your phone, keys, and essentials.' },
      ];
    } else if (cat.includes('keychain')) {
      tags = [
        { tag: 'Sturdy Hardware', desc: 'Anti-tarnish metal clasp and sturdy key ring.' },
        { tag: 'Micro Stitching', desc: 'Delicate miniature crochet work full of personality.' },
        { tag: 'Lightweight Charm', desc: "Featherlight design that won't weigh down your bag." },
        { tag: 'Everyday Cute', desc: 'Adds an instant pop of joy to your keys or backpack.' },
      ];
    } else if (cat.includes('pot')) {
      tags = [
        { tag: 'Textured Pot', desc: 'Sturdy crochet planter base that stands upright.' },
        { tag: 'Evergreen Blooms', desc: 'Sculpted yarn flowers with lush green leaves.' },
        { tag: 'Zero Care', desc: 'No watering needed - blooms vibrant all year round.' },
        { tag: 'Desk Companion', desc: 'Handmade warmth for study tables, desks and shelves.' },
      ];
    } else if (cat.includes('decor')) {
      tags = [
        { tag: 'Cozy Aesthetic', desc: 'Adds handcrafted warmth and color to your home.' },
        { tag: 'Artisan Knits', desc: 'Lovingly crocheted with neat, dense yarn stitches.' },
        { tag: 'Retains Shape', desc: 'Structured form built to retain its charming look.' },
        { tag: 'Unique Gift', desc: 'A one-of-a-kind handmade treasure for loved ones.' },
      ];
    }

    return tags.map((t, idx) => ({
      id: `detail-${idx}`,
      tag: t.tag,
      description: t.desc,
    }));
  }, [product.category, product.handle, product.name]);

  return (
    <article className="relative w-full bg-[#FBF8CF]/90 text-[#2D2424] font-['Fredoka'] pt-4 pb-4 sm:pb-8">
      {/* =========================================================================
          1. BREADCRUMBS NAVIGATION: home / shop all / [category] / [product name]
         ========================================================================= */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mb-6 sm:mb-8">
        <nav className="flex items-center gap-2 text-xs sm:text-sm text-[#641623]/70 font-medium flex-wrap">
          <button
            onClick={onNavigateHome}
            type="button"
            className="hover:text-[#641623] hover:underline transition-colors flex items-center gap-1 cursor-pointer"
          >
            <svg
              className="w-3.5 h-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            </svg>
            <span>home</span>
          </button>
          <span className="text-[#641623]/40">/</span>
          <button
            onClick={() => onNavigateShop?.('all')}
            type="button"
            className="hover:text-[#641623] hover:underline cursor-pointer"
          >
            shop all
          </button>
          <span className="text-[#641623]/40">/</span>
          <button
            onClick={() => onNavigateShop?.(product.category)}
            type="button"
            className="hover:text-[#641623] hover:underline cursor-pointer lowercase"
          >
            {product.category}
          </button>
          <span className="text-[#641623]/40">/</span>
          <span className="text-[#641623] font-bold line-clamp-1 max-w-[220px] sm:max-w-none">
            {product.name}
          </span>
        </nav>
      </div>

      {/* =========================================================================
          2. MAIN PRODUCT SECTION: Left Gallery (50%) + Right Details (50%)
         ========================================================================= */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-7 lg:gap-x-14 lg:gap-y-6 items-start">
          {/* =====================================================================
              A. GALLERY: TOP LEFT (DESKTOP) / 1ST (MOBILE)
             ===================================================================== */}
          <div className="w-full flex flex-col items-center lg:col-start-1 lg:row-start-1">
            {/* Main Image Box */}
            <div className="relative aspect-square max-h-[380px] sm:max-h-none w-full rounded-[24px] sm:rounded-[32px] overflow-hidden bg-white/70 border border-[#641623]/10 shadow-[0_8px_28px_rgba(100,22,35,0.06)] group">
              {/* Overlaid Wishlist Button (Top Right) */}
              <button
                onClick={toggleWishlist}
                type="button"
                aria-label={isWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
                className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 z-20 w-10 h-10 rounded-full bg-white/95 backdrop-blur-sm border border-[#641623]/15 text-[#641623] flex items-center justify-center shadow-xs hover:scale-110 active:scale-95 transition-all cursor-pointer"
              >
                {isWishlist ? (
                  // Solid Maroon Heart
                  <svg
                    className="w-5 h-5 text-[#641623]"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                ) : (
                  // Outline Maroon Heart
                  <svg
                    className="w-5 h-5 text-[#641623]"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                )}
              </button>

              {/* Carousel Left Arrow (Only if more than 1 image) */}
              {images.length > 1 && (
                <button
                  onClick={handlePrevImage}
                  type="button"
                  aria-label="Previous image"
                  className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/95 backdrop-blur-sm border border-[#641623]/15 text-[#641623] flex items-center justify-center shadow-xs hover:scale-110 active:scale-90 transition-all cursor-pointer"
                >
                  <svg
                    className="w-4 h-4 sm:w-5 sm:h-5 -translate-x-[1px]"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                </button>
              )}

              {/* Carousel Right Arrow (Only if more than 1 image) */}
              {images.length > 1 && (
                <button
                  onClick={handleNextImage}
                  type="button"
                  aria-label="Next image"
                  className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/95 backdrop-blur-sm border border-[#641623]/15 text-[#641623] flex items-center justify-center shadow-xs hover:scale-110 active:scale-90 transition-all cursor-pointer"
                >
                  <svg
                    className="w-4 h-4 sm:w-5 sm:h-5 translate-x-[1px]"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              )}

              {/* Main Image Rendering (Strictly Shopify CDN image, or blank if none) */}
              {images.length > 0 && images[safeImageIndex] ? (
                <img
                  src={optimizeShopifyUrl(images[safeImageIndex], 850)}
                  alt={product.name}
                  decoding="async"
                  onError={(e) => {
                    // Gracefully hide broken image
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                  className="w-full h-full object-cover select-none transition-all duration-300"
                />
              ) : (
                <div className="w-full h-full bg-[#FBF8CF] flex items-center justify-center select-none" />
              )}
            </div>

            {/* Thumbnail Row Underneath (Only if > 1 image, matching Reference) */}
            {images.length > 1 && (
              <div className="flex items-center gap-2 sm:gap-3.5 overflow-x-auto max-w-full pb-1 sm:pb-2 pt-2.5 sm:pt-4 no-scrollbar">
                {images.map((imgUrl, idx) => {
                  const isActive = idx === safeImageIndex;
                  return (
                    <button
                      key={idx}
                      onClick={() => setActiveImageIndex(idx)}
                      type="button"
                      aria-label={`View photo ${idx + 1}`}
                      className={`relative w-12 h-12 sm:w-20 sm:h-20 rounded-xl sm:rounded-2xl overflow-hidden cursor-pointer flex-shrink-0 transition-all duration-200 ${
                        isActive
                          ? 'border-[2.5px] border-[#641623] shadow-xs scale-102'
                          : 'border border-[#641623]/15 opacity-70 hover:opacity-100 hover:scale-102'
                      }`}
                    >
                      <img
                        src={optimizeShopifyUrl(imgUrl, 160)}
                        alt={`${product.name} thumbnail ${idx + 1}`}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* =====================================================================
              B. CORE PRODUCT INFO & BUY FLOW: TOP RIGHT (DESKTOP) / 2ND (MOBILE)
             ===================================================================== */}
          <div className="w-full text-left flex flex-col lg:col-start-2 lg:row-start-1">
            {/* Quiet Category & Stock Eyebrow */}
            <div className="flex items-center gap-2 mb-1.5 flex-wrap text-xs font-semibold text-[#811B2B]/80">
              <span className="uppercase tracking-wider">{product.category}</span>
              <span className="text-[#641623]/30">•</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                In stock
              </span>
            </div>

            {/* Clean Title */}
            <h1 className="font-['Fredoka'] font-bold text-2xl sm:text-3xl lg:text-4xl text-[#641623] tracking-tight leading-tight">
              {product.name}
            </h1>

            {/* Price & Savings Badge Row */}
            <div className="flex items-center gap-2.5 sm:gap-3.5 flex-wrap mt-2 sm:mt-2.5">
              {/* Current Price */}
              <span className="font-['Fredoka'] font-black text-2xl sm:text-3xl lg:text-[32px] text-[#641623]">
                ₹{currentPrice.toLocaleString('en-IN')}
              </span>

              {/* Original Compare-At Price (Strikethrough) */}
              {originalPrice && originalPrice > currentPrice && (
                <span className="font-['Fredoka'] font-medium text-lg sm:text-xl text-[#2D2424]/45 line-through">
                  ₹{originalPrice.toLocaleString('en-IN')}
                </span>
              )}

              {/* Discount Pill Badge */}
              {savings > 0 ? (
                <span className="px-3 py-1 rounded-full bg-[#FCE2EB] text-[#811B2B] font-['Fredoka'] font-semibold text-xs sm:text-sm">
                  Save ₹{savings.toLocaleString('en-IN')} ({savingsPct}% off)
                </span>
              ) : product.discount ? (
                <span className="px-3 py-1 rounded-full bg-[#FCE2EB] text-[#811B2B] font-['Fredoka'] font-semibold text-xs sm:text-sm">
                  {product.discount}
                </span>
              ) : null}

              <span className="text-xs text-[#641623]/60 font-medium ml-1">
                (Inclusive of all taxes)
              </span>
            </div>

            {/* Short Readable Description */}
            <p className="mt-3 text-sm sm:text-[15px] text-[#2D2424]/80 leading-relaxed">
              {conciseSummary}
            </p>

            {/* Color Selector (Shown Only When Multiple Shades Exist) */}
            {(() => {
              const hasVariants = variantsList.length > 1;
              const hasSiblings = !hasVariants && colorSiblings.length > 1;
              if (!hasVariants && !hasSiblings) return null;

              const activeVariantLabel =
                activeVariant?.selectedOptions?.find((o) => /colou?r/i.test(o.name))?.value ||
                activeVariant?.title ||
                '';
              const activeSiblingLabel =
                colorSiblings.find((s) => s.isCurrent)?.label || '';
              const selectedColorLabel = hasVariants ? activeVariantLabel : activeSiblingLabel;

              return (
                <div data-testid="pdp-color-options" className="mt-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#641623]/75">
                      Shade: <strong className="text-[#641623]">{selectedColorLabel}</strong>
                    </span>
                    <span className="text-[11px] font-semibold text-[#811B2B]">
                      {hasVariants ? `${variantsList.length} shades` : `${colorSiblings.length} shades`}
                    </span>
                  </div>

                  {hasVariants ? (
                    <div className="flex flex-wrap gap-2">
                      {variantsList.map((variant) => {
                        const isSelected = activeVariant?.id === variant.id;
                        const label =
                          variant.selectedOptions?.find((o) => /colou?r/i.test(o.name))?.value ||
                          variant.title;
                        const hex = resolveColorHex(label, product.colorSwatches?.[0] || '#C96A7D');
                        return (
                          <button
                            key={variant.id}
                            type="button"
                            disabled={!variant.availableForSale}
                            onClick={() => {
                              setSelectedVariantId(variant.id);
                              if (variant.image) {
                                const targetBase = variant.image.split('?')[0];
                                const foundIdx = images.findIndex(
                                  (u) => u.split('?')[0] === targetBase
                                );
                                setActiveImageIndex(foundIdx >= 0 ? foundIdx : 0);
                              }
                            }}
                            aria-pressed={isSelected}
                            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs sm:text-sm font-['Fredoka'] font-semibold border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-[#641623] text-[#FBF8CF] border-[#641623] shadow-xs'
                                : 'bg-[#FFFDF8] text-[#641623] border-[#641623]/20 hover:border-[#641623]/60'
                            } ${!variant.availableForSale ? 'opacity-45 line-through cursor-not-allowed' : ''}`}
                          >
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black/20 flex-shrink-0"
                              style={{ backgroundColor: hex }}
                            />
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {colorSiblings.map((sib) => (
                        <button
                          key={sib.product.id}
                          type="button"
                          onClick={() => {
                            if (!sib.isCurrent) {
                              onNavigateProduct?.(sib.product.handle || sib.product.id);
                            }
                          }}
                          aria-pressed={sib.isCurrent}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs sm:text-sm font-['Fredoka'] font-semibold border transition-all cursor-pointer ${
                            sib.isCurrent
                              ? 'bg-[#641623] text-[#FBF8CF] border-[#641623] shadow-xs'
                              : 'bg-[#FFFDF8] text-[#641623] border-[#641623]/20 hover:border-[#641623]/60'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/20 flex-shrink-0"
                            style={{ backgroundColor: sib.hex }}
                          />
                          <span>{sib.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* QUANTITY Stepper Section */}
            <div className="mt-4 sm:mt-5">
              <p className="font-['Fredoka'] font-bold text-xs uppercase tracking-wider text-[#641623] mb-2">
                QUANTITY
              </p>
              <div className="inline-flex items-center justify-between w-36 h-10 px-3.5 rounded-full border border-[#641623]/30 bg-white shadow-2xs text-[#641623]">
                <button
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  type="button"
                  aria-label="Decrease quantity"
                  className="p-1 hover:opacity-70 font-bold text-lg cursor-pointer"
                >
                  −
                </button>
                <span className="font-bold text-sm select-none">{quantity}</span>
                <button
                  onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                  type="button"
                  aria-label="Increase quantity"
                  className="p-1 hover:opacity-70 font-bold text-lg cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {/* Action Buttons: Add to Cart & Buy Now */}
            <div className="mt-4 sm:mt-5 space-y-2.5">
              {/* 1. Add to Cart Button */}
              <button
                onClick={handleAddToCartClick}
                type="button"
                disabled={isAddingToCart}
                className={`w-full py-3.5 sm:py-4 rounded-full active:scale-[0.99] text-white font-['Fredoka'] font-bold text-base sm:text-lg flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed ${
                  addedToast
                    ? 'bg-[#2E7D32] shadow-[0_4px_16px_rgba(46,125,50,0.28)]'
                    : 'bg-[#641623] hover:bg-[#52121c] shadow-[0_4px_16px_rgba(100,22,35,0.2)]'
                }`}
              >
                {isAddingToCart ? (
                  <>
                    <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                    </svg>
                    <span>Adding...</span>
                  </>
                ) : addedToast ? (
                  <>
                    <svg
                      className="w-5 h-5 text-white"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>Added to Cart!</span>
                  </>
                ) : (
                  <>
                    <svg
                      className="w-5 h-5 text-white"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="9" cy="21" r="1" />
                      <circle cx="20" cy="21" r="1" />
                      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                    </svg>
                    <span>Add to Cart</span>
                  </>
                )}
              </button>

              {/* 2. Buy Now Button — creates cart & redirects to Shopify checkout */}
              <button
                onClick={handleBuyNow}
                type="button"
                disabled={isBuyingNow}
                className="w-full py-3 sm:py-3.5 rounded-full bg-[#FFE9A7] hover:bg-[#FDD874] active:scale-[0.99] text-[#641623] font-['Fredoka'] font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 transition-all border border-[#641623]/15 shadow-2xs cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isBuyingNow ? (
                  <>
                    <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                    </svg>
                    <span>Redirecting...</span>
                  </>
                ) : (
                  <>
                    <svg
                      className="w-4 h-4 text-[#641623]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M5 12h14M12 5l7 7-7 7" />
                    </svg>
                    <span>Buy Now</span>
                  </>
                )}
              </button>

              {cartActionError && (
                <div
                  role="alert"
                  className="px-4 py-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium text-center"
                >
                  {cartActionError}
                </div>
              )}

              {/* 3. Add to Wishlist — subtle text link below */}
              <button
                onClick={toggleWishlist}
                type="button"
                className="w-full py-2 text-[#641623]/65 font-['Fredoka'] font-medium text-sm flex items-center justify-center gap-1.5 hover:text-[#641623] transition-colors cursor-pointer"
              >
                <svg
                  className="w-3.5 h-3.5"
                  viewBox="0 0 24 24"
                  fill={isWishlist ? 'currentColor' : 'none'}
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
                <span>{isWishlist ? 'In Wishlist' : 'Add to Wishlist'}</span>
              </button>
            </div>

            {/* Clean 3-Line Essentials Strip */}
            <div className="mt-5 pt-4 border-t border-[#641623]/12 flex flex-col gap-2 text-xs text-[#641623]/85">
              <div className="flex items-center gap-2.5">
                <DeliveryTruckIcon className="w-4 h-4 flex-shrink-0 text-[#811B2B]" />
                <span>
                  Delivered in <strong>4–7 days</strong> · 8–10 days if out of stock
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <GiftBoxIcon className="w-4 h-4 flex-shrink-0 text-[#811B2B]" />
                <span>
                  <strong>Free shipping</strong> above ₹1,999 · Free handwritten gift note
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <SparkleIcon className="w-4 h-4 flex-shrink-0 text-[#811B2B]" />
                <span>
                  Soft cotton yarn · <strong>24h damaged-item exchange</strong>
                </span>
              </div>
            </div>
          </div>

          {/* =====================================================================
              C. CRAFT HIGHLIGHTS (Light, Unboxed List Below Photo on Desktop)
             ===================================================================== */}
          <section
            data-testid="pdp-design-details"
            className="w-full pt-4 border-t border-[#641623]/12 lg:col-start-1 lg:row-start-2"
          >
            <h2 className="font-['Fredoka'] font-bold text-sm uppercase tracking-wider text-[#641623]/80 mb-3">
              Highlights
            </h2>

            <ul className="space-y-2.5">
              {designDetailCards.map((card) => (
                <li key={card.id} className="flex items-start gap-2.5 text-xs sm:text-[13px] leading-snug">
                  <CheckStrokeIcon className="w-3.5 h-3.5 text-[#811B2B] flex-shrink-0 mt-0.5" />
                  <p className="text-[#2D2424]/80">
                    <span className="font-['Fredoka'] font-semibold text-[#641623]">{card.tag}:</span>{' '}
                    {card.description}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          {/* =====================================================================
              D. GIFT NOTE & CONCISE ACCORDIONS: RIGHT COL ROW 2 (DESKTOP)
             ===================================================================== */}
          <div className="w-full text-left flex flex-col gap-3.5 lg:col-start-2 lg:row-start-2">
            {/* Calm Collapsible Handwritten Gift Note */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-[#FFFDF8] border border-[#641623]/12">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-['Fredoka'] font-semibold text-sm text-[#641623]">
                    Free handwritten gift note
                  </p>
                  <p className="text-xs text-[#641623]/65 mt-0.5">
                    Add a custom card message to your order
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsGiftNoteOpen(!isGiftNoteOpen)}
                  className="px-3 py-1.5 rounded-full bg-[#FFE9A7] hover:bg-[#FDD874] active:scale-95 text-[#641623] font-['Fredoka'] font-semibold text-xs cursor-pointer border border-[#641623]/15 transition-all inline-flex items-center gap-1 whitespace-nowrap flex-shrink-0"
                >
                  {isGiftNoteOpen ? (
                    <>
                      <span>Close</span>
                      <CloseXIcon className="w-3 h-3" />
                    </>
                  ) : giftRecipient || giftMessage ? (
                    <>
                      <span>Edit Note</span>
                      <PenStitchIcon className="w-3 h-3" />
                    </>
                  ) : (
                    '+ Add Note'
                  )}
                </button>
              </div>

              {/* Collapsible Card Creator */}
              {isGiftNoteOpen && (
                <div className="mt-3.5 pt-3 border-t border-[#641623]/10 space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Happy Birthday!',
                      'Forever grateful for you',
                      'Happy Anniversary!',
                      'You make every day brighter',
                    ].map((chip, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setGiftMessage(chip)}
                        className="text-[11px] px-2.5 py-1 rounded-full bg-[#FBF8CF]/70 hover:bg-[#FFE9A7]/70 text-[#641623] border border-[#641623]/15 cursor-pointer transition-all"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-[#641623]/70 mb-1">
                        To
                      </label>
                      <input
                        type="text"
                        placeholder="Recipient name"
                        value={giftRecipient}
                        onChange={(e) => setGiftRecipient(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#641623]/20 text-[#641623] placeholder-[#641623]/40 focus:outline-none focus:ring-1 focus:ring-[#641623]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-[#641623]/70 mb-1">
                        From
                      </label>
                      <input
                        type="text"
                        placeholder="Your name"
                        value={giftSender}
                        onChange={(e) => setGiftSender(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#641623]/20 text-[#641623] placeholder-[#641623]/40 focus:outline-none focus:ring-1 focus:ring-[#641623]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#641623]/70 mb-1">
                      Message
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Write your short personal message..."
                      value={giftMessage}
                      onChange={(e) => setGiftMessage(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#641623]/20 text-[#641623] placeholder-[#641623]/40 focus:outline-none focus:ring-1 focus:ring-[#641623] text-xs resize-none"
                    />
                  </div>

                  {(giftRecipient || giftMessage || giftSender) && (
                    <div className="p-3 rounded-xl bg-[#FAF3E8] border border-dashed border-[#641623]/25 text-left text-xs">
                      <p className="font-semibold text-[#641623]">
                        Dearest {giftRecipient || '[Recipient]'},
                      </p>
                      <p className="text-[#2D2424] my-1.5 italic">
                        "{giftMessage || 'Your handwritten note will appear here...'}"
                      </p>
                      <p className="text-right font-semibold text-[#641623]">
                        — {giftSender || '[Your Name]'}
                      </p>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[#641623]/65">
                      Handwritten on seed paper
                    </span>
                    <button
                      type="button"
                      onClick={handleSaveGiftNote}
                      className="px-4 py-1.5 rounded-full bg-[#641623] hover:bg-[#7D1D2E] text-[#FFFDF9] font-['Fredoka'] font-semibold text-xs cursor-pointer active:scale-95 transition-all inline-flex items-center gap-1.5"
                    >
                      {giftNoteSaved ? (
                        <>
                          <CheckStrokeIcon className="w-3 h-3" />
                          <span>Saved!</span>
                        </>
                      ) : (
                        <>
                          <span>Save Note</span>
                          <CrochetHeartIcon className="w-3 h-3" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Unified Calm Accordions Container */}
            <div className="rounded-2xl bg-[#FFFDF8] border border-[#641623]/12 divide-y divide-[#641623]/10 overflow-hidden">
              {/* 1. Product Details & Care */}
              <div>
                <button
                  onClick={() => toggleAccordion('details')}
                  type="button"
                  aria-expanded={openAccordions.details}
                  className="w-full py-3.5 px-4 sm:px-5 flex items-center justify-between text-[#641623] font-['Fredoka'] font-semibold text-sm sm:text-[15px] cursor-pointer hover:bg-[#FBF8CF]/40 transition-colors"
                >
                  <span>Product Details &amp; Care</span>
                  <svg
                    className={`w-4 h-4 text-[#641623]/70 transition-transform duration-200 ${
                      openAccordions.details ? 'rotate-180' : ''
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
                {openAccordions.details && (
                  <div className="px-4 sm:px-5 pb-4 pt-1 text-xs sm:text-[13px] text-[#2D2424]/80 leading-relaxed space-y-3">
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-1">
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#641623]/60">Material</span>
                        <span>5-ply combed milk cotton</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#641623]/60">Crafted by</span>
                        <span>Home artisans in Surat</span>
                      </div>
                    </div>
                    <ul className="space-y-1 text-xs text-[#2D2424]/80 pt-1 border-t border-[#641623]/8">
                      <li>• Dust gently with a soft brush or cool air — zero water needed.</li>
                      <li>• Spot dab softly if stained; never soak or machine wash.</li>
                      <li>• Ships with protective gift wrapping and a free note card.</li>
                    </ul>
                  </div>
                )}
              </div>

              {/* 2. Delivery & Pincode Check */}
              <div>
                <button
                  onClick={() => toggleAccordion('shipping')}
                  type="button"
                  aria-expanded={openAccordions.shipping}
                  className="w-full py-3.5 px-4 sm:px-5 flex items-center justify-between text-[#641623] font-['Fredoka'] font-semibold text-sm sm:text-[15px] cursor-pointer hover:bg-[#FBF8CF]/40 transition-colors"
                >
                  <span>Delivery &amp; Pincode Check</span>
                  <svg
                    className={`w-4 h-4 text-[#641623]/70 transition-transform duration-200 ${
                      openAccordions.shipping ? 'rotate-180' : ''
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
                {openAccordions.shipping && (
                  <div className="px-4 sm:px-5 pb-4 pt-1 text-xs text-[#2D2424]/80 leading-relaxed space-y-3">
                    <form onSubmit={handleCheckPincode} className="flex gap-2">
                      <input
                        type="text"
                        maxLength={6}
                        placeholder="Enter 6-digit pincode"
                        value={pincodeInput}
                        onChange={(e) => setPincodeInput(e.target.value.replace(/\D/g, ''))}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-white border border-[#641623]/20 text-xs text-[#641623] placeholder-[#641623]/40 focus:outline-none focus:ring-1 focus:ring-[#641623]"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 rounded-lg bg-[#641623] hover:bg-[#7D1D2E] text-white font-['Fredoka'] font-semibold text-xs cursor-pointer transition-all"
                      >
                        {pincodeStatus === 'checking' ? '...' : 'Check'}
                      </button>
                    </form>

                    {pincodeStatus === 'success' && pincodeDetails && (
                      <p className="text-xs text-[#236E38] font-medium flex items-center gap-1.5">
                        <CheckCircleIcon className="w-3.5 h-3.5 flex-shrink-0" />
                        <span>
                          {pincodeDetails.zone}: Est. delivery by <strong>{pincodeDetails.deliveryDate}</strong>
                        </span>
                      </p>
                    )}

                    {pincodeStatus === 'error' && (
                      <p className="text-[11px] text-red-600 font-medium">
                        Please enter a valid 6-digit Indian pincode.
                      </p>
                    )}

                    <ul className="space-y-1">
                      <li>
                        • Delivered in <strong>4–7 days</strong> (or <strong>8–10 days</strong> if crafted fresh when out of stock).
                      </li>
                      <li>• Free pan-India shipping on orders above ₹1,999.</li>
                    </ul>

                    {onNavigatePolicy && (
                      <button
                        type="button"
                        onClick={() => onNavigatePolicy('shipping')}
                        className="text-xs font-semibold text-[#811B2B] hover:underline cursor-pointer"
                      >
                        Shipping policy →
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* 3. 24-Hour Returns */}
              <div>
                <button
                  onClick={() => toggleAccordion('returns')}
                  type="button"
                  aria-expanded={openAccordions.returns}
                  className="w-full py-3.5 px-4 sm:px-5 flex items-center justify-between text-[#641623] font-['Fredoka'] font-semibold text-sm sm:text-[15px] cursor-pointer hover:bg-[#FBF8CF]/40 transition-colors"
                >
                  <span>Returns &amp; Exchanges</span>
                  <svg
                    className={`w-4 h-4 text-[#641623]/70 transition-transform duration-200 ${
                      openAccordions.returns ? 'rotate-180' : ''
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
                {openAccordions.returns && (
                  <div className="px-4 sm:px-5 pb-4 pt-1 text-xs text-[#2D2424]/80 leading-relaxed space-y-2">
                    <p>
                      • Damaged or wrong items can be reported within <strong>24 hours</strong> of delivery at{' '}
                      <strong className="text-[#811B2B]">knotsnco101@gmail.com</strong> with an unbroken parcel unboxing video.
                    </p>
                    <p>
                      • Gentle stitch and size variations are natural in handcrafted crochet pieces.
                    </p>
                    {onNavigatePolicy && (
                      <button
                        type="button"
                        onClick={() => onNavigatePolicy('returns')}
                        className="text-xs font-semibold text-[#811B2B] hover:underline cursor-pointer"
                      >
                        Return &amp; exchange policy →
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* 4. Quick FAQs */}
              <div>
                <button
                  onClick={() => toggleAccordion('faq')}
                  type="button"
                  aria-expanded={openAccordions.faq}
                  className="w-full py-3.5 px-4 sm:px-5 flex items-center justify-between text-[#641623] font-['Fredoka'] font-semibold text-sm sm:text-[15px] cursor-pointer hover:bg-[#FBF8CF]/40 transition-colors"
                >
                  <span>Quick FAQs</span>
                  <svg
                    className={`w-4 h-4 text-[#641623]/70 transition-transform duration-200 ${
                      openAccordions.faq ? 'rotate-180' : ''
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
                {openAccordions.faq && (
                  <div className="px-4 sm:px-5 pb-4 pt-1 text-xs text-[#2D2424]/80 leading-relaxed space-y-2.5">
                    {productQuickFaqs.map((faq) => (
                      <div key={faq.id}>
                        <p className="font-semibold text-[#641623]">{faq.question}</p>
                        <p className="text-[#2D2424]/75 mt-0.5">{faq.answer}</p>
                      </div>
                    ))}
                    {onNavigateFaq && (
                      <button
                        type="button"
                        onClick={onNavigateFaq}
                        className="text-xs font-semibold text-[#811B2B] hover:underline cursor-pointer"
                      >
                        View all FAQs →
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          3. "YOU MIGHT ALSO LIKE" SECTION
         ========================================================================= */}
      <section className="relative w-full max-w-[1340px] mx-auto px-4 sm:px-8 lg:px-10 pt-10 sm:pt-14 pb-12 sm:pb-16 overflow-x-clip">
        <div className="flex items-center justify-center mb-6 sm:mb-8 text-[#641623]">
          <h2 className="font-['Fredoka'] font-bold text-xl sm:text-2xl md:text-3xl tracking-tight text-[#641623]">
            You might also like
          </h2>
        </div>

        <div className="relative w-full">
          <button
            type="button"
            onClick={handleCarouselPrev}
            aria-label="Previous products"
            className="hidden sm:flex absolute -left-2 sm:-left-3 lg:-left-5 top-[38%] -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-[#641623]/25 bg-[#FBF8CF] text-[#641623] items-center justify-center hover:bg-[#641623] hover:text-white transition-all shadow-sm focus:outline-none cursor-pointer"
          >
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          <div
            ref={carouselTrackRef}
            onScroll={handleRecommendedScroll}
            className="w-full flex items-stretch justify-start gap-3.5 sm:gap-4 md:gap-5 overflow-x-auto no-scrollbar py-2 px-1 snap-x snap-mandatory scroll-smooth"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {relatedProducts.map((item) => {
              const isItemWishlist = !!wishlistMap[item.id];

              return (
                <div
                  key={item.id}
                  onClick={() => {
                    if (onNavigateProduct) {
                      onNavigateProduct(item.handle || item.id);
                    } else {
                      window.location.hash = `/product?id=${encodeURIComponent(item.handle || item.id)}`;
                      window.scrollTo({ top: 0, behavior: 'auto' });
                    }
                  }}
                  className="group w-[68vw] max-w-[290px] sm:max-w-none flex-shrink-0 sm:w-[255px] md:w-[270px] lg:w-[calc(25%-15px)] cursor-pointer flex flex-col items-start justify-between snap-start relative z-10"
                >
                  {/* Clean Unobstructed Product Image */}
                  <div className="relative w-full aspect-[5/6] rounded-[18px] sm:rounded-[22px] overflow-hidden border border-[#641623]/15 bg-white shadow-xs transition-all duration-300">
                    <div className="w-full h-full relative transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transform-none">
                      {item.image || (item.images && item.images[0]) ? (
                        <>
                          <img
                            src={optimizeShopifyUrl(item.image || (item.images && item.images[0]), 500)}
                            alt={item.name}
                            className={`w-full h-full object-cover select-none absolute inset-0 block transition-opacity duration-350 ease-in-out ${
                              item.images && item.images.length > 1 && item.images[1] !== (item.image || item.images[0])
                                ? 'group-hover:opacity-0'
                                : ''
                            }`}
                            loading="lazy"
                            decoding="async"
                          />
                          {item.images && item.images.length > 1 && item.images[1] !== (item.image || item.images[0]) && (
                            <img
                              src={optimizeShopifyUrl(item.images[1], 500)}
                              alt={`${item.name} alternate view`}
                              className="w-full h-full object-cover select-none absolute inset-0 block opacity-0 transition-opacity duration-350 ease-in-out group-hover:opacity-100"
                              loading="lazy"
                              decoding="async"
                            />
                          )}
                        </>
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#641623]/40 bg-[#FBF8CF]">
                          <span className="text-xs">No image</span>
                        </div>
                      )}
                    </div>

                    {/* Slide-Up Quick Add on Desktop Hover */}
                    <div className="hidden sm:flex absolute bottom-3 left-0 right-0 z-20 items-center justify-center px-4">
                      <button
                        type="button"
                        onClick={async (e) => {
                          e.stopPropagation();
                          try {
                            await onAddToCart?.(item, 1);
                            setAddedRecommendedId(item.id);
                            setTimeout(() => setAddedRecommendedId(null), 1800);
                          } catch (err) {
                            console.error('Failed to add recommended item:', err);
                          }
                        }}
                        className={`w-full py-2 px-4 font-['Fredoka'] font-semibold text-xs tracking-wider uppercase rounded-full shadow-md transition-all duration-300 ease-out hover:scale-102 active:scale-95 cursor-pointer text-center ${
                          addedRecommendedId === item.id
                            ? 'bg-[#7FE5BD] text-[#2D2424]'
                            : 'bg-[#641623] text-white hover:bg-[#7D1D2E]'
                        } opacity-0 translate-y-3 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto`}
                      >
                        {addedRecommendedId === item.id ? (
                          <span className="inline-flex items-center justify-center gap-1.5">
                            <span>ADDED!</span>
                            <CrochetHeartIcon className="w-3.5 h-3.5" filled />
                          </span>
                        ) : (
                          'ADD TO CART'
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Clean Compact Details Below Photo */}
                  <div className="w-full mt-2.5 px-0.5 flex flex-col items-start text-left">
                    <h3 className="font-['Fredoka'] font-semibold text-[13px] sm:text-sm text-[#641623] leading-snug line-clamp-1">
                      {item.name}
                    </h3>

                    <div className="mt-1 flex items-center justify-between w-full">
                      <span className="font-['Fredoka'] font-bold text-xs sm:text-sm text-[#2D2424]">
                        ₹{item.price.toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => toggleCardWishlist(item.id, e)}
                        className="text-[#641623]/70 hover:text-[#641623] transition-colors focus:outline-none cursor-pointer"
                        aria-label={isItemWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
                      >
                        {isItemWishlist ? (
                          <svg className="w-4 h-4 text-[#641623] fill-current" viewBox="0 0 24 24">
                            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                          </svg>
                        ) : (
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleCarouselNext}
            aria-label="Next products"
            className="hidden sm:flex absolute -right-2 sm:-right-3 lg:-right-5 top-[38%] -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-[#641623]/25 bg-[#FBF8CF] text-[#641623] items-center justify-center hover:bg-[#641623] hover:text-white transition-all shadow-sm focus:outline-none cursor-pointer"
          >
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>

        {/* Mobile Dot Pagination Indicator */}
        <div className="flex sm:hidden items-center justify-center gap-2 mt-4">
          {relatedProducts.slice(0, 6).map((_, idx) => (
            <button
              key={idx}
              onClick={() => {
                if (carouselTrackRef.current) {
                  const target = carouselTrackRef.current.children[idx] as HTMLElement;
                  if (target) {
                    carouselTrackRef.current.scrollTo({
                      left: target.offsetLeft - 16,
                      behavior: 'smooth',
                    });
                  }
                }
              }}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                recommendedActiveDot === idx ? 'w-5 bg-[#641623]' : 'w-1.5 bg-[#641623]/25'
              }`}
              aria-label={`Go to product ${idx + 1}`}
            />
          ))}
        </div>
      </section>
    </article>
  );
};
