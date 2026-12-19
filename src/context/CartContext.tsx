/**
 * CartContext — Shopify Storefront Cart State & Operations
 * Manages live cart lines, subtotal, totalQuantity, checkoutUrl, and slide-over drawer visibility.
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import {
  bouquetCartItem, CUSTOM_LINES_KEY, readCustomLines, drawingGroups, storeDrawing, type LineAttribute, type BouquetCartLine,
} from '../components/bouquet-bar/services/cartLines';
import { onlineStoreFetch } from '../services/shopify';
import {
  computeItemsSubtotal,
  fetchVariantPriceFromShopify,
  lookupCatalogOriginalPrice,
  lookupCatalogPrice,
  parsePositivePrice,
} from '../utils/priceResolution';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface CartItemDetails {
  lineId: string;
  bouquet?: LineAttribute[];
  variantId: string;
  title: string;
  subtitle?: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  image: string;
  handle?: string;
}

export interface CartCost {
  subtotal: number;
  total: number;
  currencyCode: string;
}

interface CartContextValue {
  cartCount: number;
  cartId: string | null;
  checkoutUrl: string | null;
  items: CartItemDetails[];
  cost: CartCost;
  appliedPromoCode: string | null;
  applyPromoCode: (code: string) => void;
  clearPromoCode: () => void;
  isLoading: boolean;
  isCartOpen: boolean;
  isCheckoutOpen: boolean;
  checkoutItems: CartItemDetails[];
  openCart: () => void;
  closeCart: () => void;
  openCheckout: (customItems?: CartItemDetails[]) => void;
  closeCheckout: () => void;
  addQuickItemToCheckout: (item: Omit<CartItemDetails, 'lineId'>) => Promise<void>;
  clearCart: () => void;
  addToShopifyCart: (variantId: string, quantity: number) => Promise<number>;
  addBouquetToShopifyCart: (
    lines: Array<{
      variantId: string;
      quantity: number;
      attributes?: Array<{ key: string; value: string }>;
    }>
  ) => Promise<number>;
  updateLineQuantity: (lineId: string, quantity: number) => Promise<void>;
  removeLine: (lineId: string) => Promise<void>;
  buyNow: (variantId: string, quantity: number, details?: Partial<CartItemDetails>) => Promise<void>;
  proceedToCheckout: () => void;
  incrementCount: (qty?: number) => void;
}

// ─── GraphQL Snippets ────────────────────────────────────────────────────────

const CART_FIELDS = `
  id
  checkoutUrl
  totalQuantity
  buyerIdentity {
    countryCode
  }
  cost {
    subtotalAmount { amount currencyCode }
    totalAmount { amount currencyCode }
  }
  lines(first: 100) {
    edges {
      node {
        id
        quantity
        attributes { key value }
        cost {
          amountPerQuantity { amount currencyCode }
          totalAmount { amount currencyCode }
        }
        merchandise {
          ... on ProductVariant {
            id
            title
            price { amount currencyCode }
            compareAtPrice { amount currencyCode }
            product {
              id
              title
              handle
              featuredImage { url altText }
            }
          }
        }
      }
    }
  }
`;

const CART_CREATE_MUTATION = `
  mutation cartCreate($lines: [CartLineInput!], $buyerIdentity: CartBuyerIdentityInput) @inContext(country: IN) {
    cartCreate(input: { lines: $lines, buyerIdentity: $buyerIdentity }) {
      cart { ${CART_FIELDS} }
      userErrors { field message }
    }
  }
`;

const CART_LINES_ADD_MUTATION = `
  mutation cartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!) @inContext(country: IN) {
    cartLinesAdd(cartId: $cartId, lines: $lines) {
      cart { ${CART_FIELDS} }
      userErrors { field message }
    }
  }
`;

const CART_LINES_UPDATE_MUTATION = `
  mutation cartLinesUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!) @inContext(country: IN) {
    cartLinesUpdate(cartId: $cartId, lines: $lines) {
      cart { ${CART_FIELDS} }
      userErrors { field message }
    }
  }
`;

const CART_LINES_REMOVE_MUTATION = `
  mutation cartLinesRemove($cartId: ID!, $lineIds: [ID!]!) @inContext(country: IN) {
    cartLinesRemove(cartId: $cartId, lineIds: $lineIds) {
      cart { ${CART_FIELDS} }
      userErrors { field message }
    }
  }
`;

const GET_CART_QUERY = `
  query getCart($id: ID!) @inContext(country: IN) {
    cart(id: $id) {
      ${CART_FIELDS}
    }
  }
`;

// ─── Raw GraphQL Types ───────────────────────────────────────────────────────

interface RawShopifyCart {
  id: string;
  checkoutUrl: string;
  totalQuantity: number;
  buyerIdentity?: {
    countryCode?: string | null;
  } | null;
  cost: {
    subtotalAmount: { amount: string; currencyCode: string };
    totalAmount: { amount: string; currencyCode: string };
  };
  lines: {
    edges: Array<{
      node: {
        id: string;
        quantity: number;
        attributes?: LineAttribute[];
        cost?: {
          amountPerQuantity?: { amount: string; currencyCode: string };
          totalAmount?: { amount: string; currencyCode: string };
        };
        merchandise: {
          id: string;
          title: string;
          price: { amount: string; currencyCode: string };
          compareAtPrice?: { amount: string; currencyCode: string } | null;
          product: {
            id: string;
            title: string;
            handle: string;
            featuredImage?: { url: string; altText?: string | null };
          };
        };
      };
    }>;
  };
}

// ─── LocalStorage Keys ───────────────────────────────────────────────────────

const LS_CART_ID = 'knotsnco_cart_id';
const LS_CART_URL = 'knotsnco_cart_url';
const LS_CART_QTY = 'knotsnco_cart_qty';
const LS_PROMO_CODE = 'knotsnco_promo_code';

// ─── Parser Helper ───────────────────────────────────────────────────────────

function parseShopifyCart(raw: RawShopifyCart): {
  items: CartItemDetails[];
  cost: CartCost;
  totalQuantity: number;
} {
  const items: CartItemDetails[] = (raw.lines?.edges || []).map((edge) => {
    const node = edge.node;
    const merch = node.merchandise;
    const product = merch.product;
    const quantity = Math.max(1, Number(node.quantity) || 1);

    const directPrice = parsePositivePrice(merch?.price?.amount);
    const linePerUnitPrice = parsePositivePrice(node.cost?.amountPerQuantity?.amount);
    const lineDerivedPrice = parsePositivePrice(node.cost?.totalAmount?.amount) / quantity;
    const catalogPrice = lookupCatalogPrice({
      variantId: merch?.id,
      productId: product?.id,
      handle: product?.handle,
    });

    const price =
      directPrice > 0
        ? directPrice
        : linePerUnitPrice > 0
        ? linePerUnitPrice
        : lineDerivedPrice > 0
        ? lineDerivedPrice
        : catalogPrice;

    const selected = bouquetCartItem({ variantId: merch.id, attributes: node.attributes, quantity }, node.id, directPrice);
    if (selected) return selected;

    const shopifyCompareAt = parsePositivePrice(merch?.compareAtPrice?.amount);
    const catalogOrig = lookupCatalogOriginalPrice({
      variantId: merch?.id,
      productId: product?.id,
      handle: product?.handle,
      sellingPrice: price,
    });
    const originalPrice =
      shopifyCompareAt > price
        ? shopifyCompareAt
        : catalogOrig > price
        ? catalogOrig
        : undefined;

    return {
      lineId: node.id,
      variantId: merch.id,
      title: product?.title || 'Crochet Artisan Item',
      subtitle: merch.title && merch.title !== 'Default Title' ? merch.title : undefined,
      price,
      originalPrice,
      quantity,
      image: product?.featuredImage?.url || '',
      handle: product?.handle,
    };
  });

  const computedSubtotal = computeItemsSubtotal(items);
  const rawSubtotal = parsePositivePrice(raw.cost?.subtotalAmount?.amount);
  const rawTotal = parsePositivePrice(raw.cost?.totalAmount?.amount);
  const hasBouquet = items.some(item => item.bouquet);
  const subtotal = !hasBouquet && rawSubtotal > 0 ? rawSubtotal : computedSubtotal;
  const total = !hasBouquet && rawTotal > 0 ? rawTotal : subtotal;

  const cost: CartCost = {
    subtotal,
    total,
    currencyCode: raw.cost?.totalAmount?.currencyCode || 'INR',
  };

  const derivedQty = items.reduce((sum, it) => sum + it.quantity, 0);
  const totalQuantity = raw.totalQuantity > 0 ? raw.totalQuantity : derivedQty;

  return { items, cost, totalQuantity };
}

// ─── Context ─────────────────────────────────────────────────────────────────

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cartId, setCartId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LS_CART_ID);
    } catch {
      return null;
    }
  });

  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LS_CART_URL);
    } catch {
      return null;
    }
  });

  const [cartCount, setCartCount] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem(LS_CART_QTY) || '0', 10) || 0;
    } catch {
      return 0;
    }
  });

  const [shopItems, setItems] = useState<CartItemDetails[]>([]);
  // Storefront carts only accept merchandise GIDs. Keep approved custom stems
  // in the same site cart, isolated from the Shopify mutation queue.
  const [custom, setCustom] = useState<CartItemDetails[]>(readCustomLines);
  useEffect(() => {
    try {
      if (custom.length) localStorage.setItem(CUSTOM_LINES_KEY, JSON.stringify(custom));
      else localStorage.removeItem(CUSTOM_LINES_KEY);
    } catch { /* Private browsing can restrict storage. */ }
  }, [custom]);
  const items = React.useMemo(() => [...shopItems, ...custom], [shopItems, custom]);
  const previousGroups = useRef(new Set<string>());
  useEffect(() => {
    const active = drawingGroups(items);
    for (const group of previousGroups.current) {
      if (!active.has(group)) {
        try { storeDrawing(group, null); } catch { /* Storage is unavailable. */ }
      }
    }
    previousGroups.current = active;
  }, [items]);
  const customTotal = computeItemsSubtotal(custom);
  const customCount = custom.reduce((count, line) => count + line.quantity, 0);
  const changeCustom = useCallback((id: string, quantity: number) => {
    setCustom(lines => lines.flatMap(line =>
      line.lineId !== id ? [line] : quantity > 0 ? [{ ...line, quantity }] : []));
  }, []);
  const [cost, setCost] = useState<CartCost>({ subtotal: 0, total: 0, currencyCode: 'INR' });
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LS_PROMO_CODE);
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState<boolean>(false);
  const [checkoutItems, setCheckoutItems] = useState<CartItemDetails[]>([]);

  const applyPromoCode = useCallback((code: string) => {
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    setAppliedPromoCode(cleaned);
    try {
      localStorage.setItem(LS_PROMO_CODE, cleaned);
    } catch {}
  }, []);

  const clearPromoCode = useCallback(() => {
    setAppliedPromoCode(null);
    try {
      localStorage.removeItem(LS_PROMO_CODE);
    } catch {}
  }, []);

  // Ref keeps latest cartId across queued/rapid mutations; mutex prevents duplicate cartCreate races.
  const cartIdRef = useRef<string | null>(cartId);
  const mutationQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const enqueueCartMutation = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const run = mutationQueueRef.current.then(task, task);
    mutationQueueRef.current = run.catch(() => undefined);
    return run;
  }, []);

  const hydrateItemPrices = useCallback((candidateItems: CartItemDetails[]): CartItemDetails[] => {
    return candidateItems.map((item) => {
      const existingPrice = parsePositivePrice(item.price);
      const price =
        existingPrice > 0
          ? existingPrice
          : lookupCatalogPrice({
              variantId: item.variantId,
              handle: item.handle,
            });
      const existingOrig = parsePositivePrice(item.originalPrice);
      const originalPrice =
        existingOrig > price
          ? existingOrig
          : lookupCatalogOriginalPrice({
              variantId: item.variantId,
              handle: item.handle,
              sellingPrice: price,
            }) || undefined;
      return { ...item, price, originalPrice };
    });
  }, []);

  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);

  const openCheckout = useCallback(
    (customItems?: CartItemDetails[]) => {
      setIsCartOpen(false);
      // Leave checkoutItems empty for cart-backed checkouts so live cart upsells reflect immediately
      if (customItems && customItems.length > 0) {
        setCheckoutItems(hydrateItemPrices(customItems));
      } else {
        setCheckoutItems([]);
      }
      setIsCheckoutOpen(true);
    },
    [hydrateItemPrices]
  );

  const closeCheckout = useCallback(() => {
    setIsCheckoutOpen(false);
    setCheckoutItems([]);
  }, []);

  const saveCartToStorage = useCallback((raw: RawShopifyCart, effectiveTotalQty: number) => {
    try {
      localStorage.setItem(LS_CART_ID, raw.id);
      localStorage.setItem(LS_CART_URL, raw.checkoutUrl);
      localStorage.setItem(LS_CART_QTY, String(effectiveTotalQty));
    } catch {}
  }, []);

  const clearCartFromStorage = useCallback(() => {
    try {
      localStorage.removeItem(LS_CART_ID);
      localStorage.removeItem(LS_CART_URL);
      localStorage.removeItem(LS_CART_QTY);
      localStorage.removeItem(LS_PROMO_CODE);
    } catch {}
    cartIdRef.current = null;
    setCartId(null);
    setCheckoutUrl(null);
    setCartCount(0);
    setItems([]);
    setAppliedPromoCode(null);
    setCost({ subtotal: 0, total: 0, currencyCode: 'INR' });
  }, []);

  const applyCart = useCallback(
    (raw: RawShopifyCart): number => {
      const parsed = parseShopifyCart(raw);
      cartIdRef.current = raw.id;
      setCartId(raw.id);
      setCheckoutUrl(raw.checkoutUrl);
      setCartCount(parsed.totalQuantity);
      saveCartToStorage(raw, parsed.totalQuantity);
      setItems(parsed.items);
      setCost(parsed.cost);
      return parsed.totalQuantity;
    },
    [saveCartToStorage]
  );

  // Recreates a Shopify cart locked to India/INR if an existing persisted cart had a non-IN market (which returns ₹0 subtotal).
  const healNonIndiaCart = useCallback(async (raw: RawShopifyCart): Promise<RawShopifyCart> => {
    const rawCountry = raw.buyerIdentity?.countryCode;
    const rawSubtotal = parsePositivePrice(raw.cost?.subtotalAmount?.amount);
    const lineCount = raw.lines?.edges?.length || 0;
    const needsRebuild =
      lineCount > 0 && ((rawCountry && rawCountry !== 'IN') || rawSubtotal <= 0);

    if (!needsRebuild) return raw;

    const rebuildLines = raw.lines.edges.map((e) => ({
      merchandiseId: e.node.merchandise.id,
      attributes: e.node.attributes,
      quantity: Math.max(1, Number(e.node.quantity) || 1),
    }));

    try {
      const rebuilt = await onlineStoreFetch<{
        cartCreate: { cart: RawShopifyCart | null; userErrors: Array<{ message: string }> };
      }>(CART_CREATE_MUTATION, {
        lines: rebuildLines,
        buyerIdentity: { countryCode: 'IN' },
      });
      if (rebuilt.cartCreate?.cart && !rebuilt.cartCreate.userErrors?.length) {
        return rebuilt.cartCreate.cart;
      }
    } catch {
      // Keep original cart if recreation fails; parseShopifyCart still computes fallback subtotal
    }
    return raw;
  }, []);

  // Hydrate persisted Shopify cart once on initial mount (avoid re-fetching on every cartCreate)
  useEffect(() => {
    const initialCartId = cartIdRef.current;
    if (!initialCartId) return;

    let isMounted = true;
    async function loadCart() {
      try {
        const data = await onlineStoreFetch<{ cart: RawShopifyCart | null }>(GET_CART_QUERY, {
          id: initialCartId,
        });
        if (!isMounted) return;
        if (data.cart) {
          const healthyCart = await healNonIndiaCart(data.cart);
          if (isMounted) applyCart(healthyCart);
        } else {
          // Cart likely expired on Shopify side
          clearCartFromStorage();
        }
      } catch {
        // Network or API error; keep local state for now
      }
    }

    loadCart();
    return () => {
      isMounted = false;
    };
  }, [applyCart, clearCartFromStorage, healNonIndiaCart]);

  /** Shared serialized helper for adding one or more cart lines and self-healing stale/non-IN carts */
  const upsertCartLines = useCallback(
    async (
      lines: Array<{
        merchandiseId: string;
        quantity: number;
        attributes?: Array<{ key: string; value: string }>;
      }>
    ): Promise<number> => {
      return enqueueCartMutation(async () => {
        setIsLoading(true);
        try {
          let activeCart: RawShopifyCart | null = null;
          const existingCartId = cartIdRef.current;

          if (existingCartId) {
            try {
              const res = await onlineStoreFetch<{
                cartLinesAdd: { cart: RawShopifyCart | null; userErrors: Array<{ field?: string[]; message: string }> };
              }>(CART_LINES_ADD_MUTATION, { cartId: existingCartId, lines });

              const errs = res.cartLinesAdd?.userErrors || [];
              const isMissingCartErr = errs.some(
                (e) => e.field?.includes('cartId') || e.message.toLowerCase().includes('cart does not exist')
              );

              if (isMissingCartErr) {
                cartIdRef.current = null;
              } else if (errs.length > 0) {
                throw new Error(errs[0].message);
              } else if (res.cartLinesAdd?.cart) {
                activeCart = res.cartLinesAdd.cart;
              }
            } catch (err: any) {
              // If Shopify explicitly rejected a line/merchandise, propagate instead of retrying with the same bad variant.
              if (err?.message && !err.message.toLowerCase().includes('cart')) {
                throw err;
              }
              cartIdRef.current = null;
            }
          }

          if (!activeCart) {
            const res = await onlineStoreFetch<{
              cartCreate: { cart: RawShopifyCart | null; userErrors: Array<{ message: string }> };
            }>(CART_CREATE_MUTATION, {
              lines,
              buyerIdentity: { countryCode: 'IN' },
            });

            if (res.cartCreate?.userErrors?.length) {
              throw new Error(res.cartCreate.userErrors[0].message);
            }
            activeCart = res.cartCreate?.cart || null;
          }

          if (!activeCart) {
            throw new Error('Failed to update Shopify cart');
          }

          const healthyCart = await healNonIndiaCart(activeCart);
          const nextCount = applyCart(healthyCart);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('knotsnco:cart-added'));
          }
          return nextCount;
        } finally {
          setIsLoading(false);
        }
      });
    },
    [enqueueCartMutation, applyCart, healNonIndiaCart]
  );

  /** Add item to Shopify Cart */
  const addToShopifyCart = useCallback(
    async (variantId: string, quantity: number): Promise<number> => {
      if (!variantId) {
        throw new Error('Missing product variant ID');
      }
      return upsertCartLines([{ merchandiseId: variantId, quantity: Math.max(1, quantity) }]);
    },
    [upsertCartLines]
  );

  /** Add an entire custom bouquet bundle with multiple flower lines and custom attributes */
  const addBouquetToShopifyCart = useCallback(
    async (lines: BouquetCartLine[]): Promise<number> => {
      const local: CartItemDetails[] = [];
      const live = lines.flatMap(line => {
        if (!line.variantId.startsWith('byob:')) {
          return [{ merchandiseId: line.variantId, quantity: line.quantity, attributes: line.attributes ?? [] }];
        }
        const item = bouquetCartItem(line);
        if (!item) throw new Error('Invalid custom bouquet selection.');
        local.push(item);
        return [];
      });
      // Only append local items after any mapped merchandise has been accepted.
      const count = live.length ? await upsertCartLines(live) : cartCount;
      if (local.length) {
        setCustom(prev => [...prev, ...local]);
        if (!live.length) window.dispatchEvent(new CustomEvent('knotsnco:cart-added'));
      }
      return count + customCount + local.reduce((n, item) => n + item.quantity, 0);
    },
    [cartCount, customCount, upsertCartLines]
  );

  /** Update quantity of an existing line item */
  const updateLineQuantity = useCallback(
    async (lineId: string, quantity: number) => {
      if (lineId.startsWith('byob:')) return changeCustom(lineId, quantity);
      return enqueueCartMutation(async () => {
        const currentCartId = cartIdRef.current;
        if (!currentCartId) return;
        setIsLoading(true);
        try {
          if (quantity <= 0) {
            const res = await onlineStoreFetch<{
              cartLinesRemove: { cart: RawShopifyCart | null; userErrors: Array<{ message: string }> };
            }>(CART_LINES_REMOVE_MUTATION, { cartId: currentCartId, lineIds: [lineId] });
            if (res.cartLinesRemove?.cart) {
              const healthyCart = await healNonIndiaCart(res.cartLinesRemove.cart);
              applyCart(healthyCart);
            }
          } else {
            const res = await onlineStoreFetch<{
              cartLinesUpdate: { cart: RawShopifyCart | null; userErrors: Array<{ message: string }> };
            }>(CART_LINES_UPDATE_MUTATION, {
              cartId: currentCartId,
              lines: [{ id: lineId, quantity }],
            });
            if (res.cartLinesUpdate?.cart) {
              const healthyCart = await healNonIndiaCart(res.cartLinesUpdate.cart);
              applyCart(healthyCart);
            }
          }
        } finally {
          setIsLoading(false);
        }
      });
    },
    [enqueueCartMutation, applyCart, healNonIndiaCart, changeCustom]
  );

  /** Remove line item completely */
  const removeLine = useCallback(
    async (lineId: string) => {
      if (lineId.startsWith('byob:')) return changeCustom(lineId, 0);
      return enqueueCartMutation(async () => {
        const currentCartId = cartIdRef.current;
        if (!currentCartId) return;
        setIsLoading(true);
        try {
          const res = await onlineStoreFetch<{
            cartLinesRemove: { cart: RawShopifyCart | null; userErrors: Array<{ message: string }> };
          }>(CART_LINES_REMOVE_MUTATION, { cartId: currentCartId, lineIds: [lineId] });
          if (res.cartLinesRemove?.cart) {
            const healthyCart = await healNonIndiaCart(res.cartLinesRemove.cart);
            applyCart(healthyCart);
          }
        } finally {
          setIsLoading(false);
        }
      });
    },
    [enqueueCartMutation, applyCart, healNonIndiaCart, changeCustom]
  );

  /** Buy Now: resolves verified positive INR price before opening checkout modal */
  const buyNow = useCallback(
    async (variantId: string, quantity: number, details?: Partial<CartItemDetails>) => {
      if (!variantId) {
        throw new Error('This handcrafted item is currently unavailable.');
      }
      setIsLoading(true);
      try {
        let resolvedPrice = parsePositivePrice(details?.price);
        if (resolvedPrice <= 0) {
          resolvedPrice = lookupCatalogPrice({
            variantId,
            handle: details?.handle,
          });
        }
        if (resolvedPrice <= 0) {
          resolvedPrice = await fetchVariantPriceFromShopify(variantId);
        }
        if (resolvedPrice <= 0) {
          throw new Error('Unable to verify item price for checkout. Please try adding to cart.');
        }

        const buyItem: CartItemDetails = {
          lineId: `line_${Date.now()}`,
          variantId,
          title: details?.title || 'Handcrafted Crochet Item',
          subtitle: details?.subtitle,
          price: resolvedPrice,
          originalPrice:
            parsePositivePrice(details?.originalPrice) > resolvedPrice
              ? parsePositivePrice(details?.originalPrice)
              : lookupCatalogOriginalPrice({
                  variantId,
                  handle: details?.handle,
                  sellingPrice: resolvedPrice,
                }) || undefined,
          quantity: Math.max(1, quantity),
          image: details?.image || '',
          handle: details?.handle,
        };
        openCheckout([buyItem]);
      } finally {
        setIsLoading(false);
      }
    },
    [openCheckout]
  );

  /** Open checkout modal for current active cart items */
  const proceedToCheckout = useCallback(() => {
    if (items.length > 0) {
      openCheckout();
    }
  }, [items.length, openCheckout]);

  /** Adds a recommended add-on either directly into live Shopify Cart or Buy Now checkout state */
  const addQuickItemToCheckout = useCallback(
    async (item: Omit<CartItemDetails, 'lineId'>) => {
      if (checkoutItems.length > 0) {
        const resolvedPrice =
          parsePositivePrice(item.price) ||
          lookupCatalogPrice({ variantId: item.variantId, handle: item.handle });
        if (resolvedPrice <= 0) {
          throw new Error('Unable to verify item price.');
        }
        setCheckoutItems((prev) => {
          const idx = prev.findIndex((it) => it.variantId === item.variantId);
          if (idx !== -1) {
            const next = [...prev];
            next[idx] = {
              ...next[idx],
              quantity: next[idx].quantity + Math.max(1, item.quantity),
            };
            return next;
          }
          return [
            ...prev,
            {
              ...item,
              lineId: `checkout_${Date.now()}`,
              price: resolvedPrice,
              quantity: Math.max(1, item.quantity),
            },
          ];
        });
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('knotsnco:cart-added'));
        }
        return;
      }

      await addToShopifyCart(item.variantId, Math.max(1, item.quantity));
    },
    [checkoutItems.length, addToShopifyCart]
  );

  /** Clear entire cart after successful payment */
  const clearCart = useCallback(() => {
    setCustom([]);
    clearCartFromStorage();
  }, [clearCartFromStorage]);

  /** Fallback count increment */
  const incrementCount = useCallback((qty = 1) => {
    setCartCount((prev) => {
      const next = prev + qty;
      try {
        localStorage.setItem(LS_CART_QTY, String(next));
      } catch {}
      return next;
    });
  }, []);

  return (
    <CartContext.Provider
      value={{
        cartCount: cartCount + customCount,
        cartId,
        checkoutUrl: items.some(item => item.bouquet) ? null : checkoutUrl,
        items,
        cost: customTotal ? { ...cost, subtotal: cost.subtotal + customTotal, total: cost.total + customTotal } : cost,
        appliedPromoCode,
        applyPromoCode,
        clearPromoCode,
        isLoading,
        isCartOpen,
        isCheckoutOpen,
        checkoutItems,
        openCart,
        closeCart,
        openCheckout,
        closeCheckout,
        addQuickItemToCheckout,
        clearCart,
        addToShopifyCart,
        addBouquetToShopifyCart,
        updateLineQuantity,
        removeLine,
        buyNow,
        proceedToCheckout,
        incrementCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
