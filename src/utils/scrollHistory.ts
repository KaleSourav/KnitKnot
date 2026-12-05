/**
 * Deterministic scroll & view-state restoration utility for hash/history SPA navigation.
 * Keeps exact scroll positions across Home <-> Shop <-> Product <-> Dadi Back/Forward transitions.
 */

const SS_SCROLL_PREFIX = 'knotsnco_scroll_y_';
const SS_SHOP_FILTERS_PREFIX = 'knotsnco_shop_filters_';

const memoryScrollMap = new Map<string, number>();

export interface PersistedShopFilters {
  selectedCategories: string[];
  activeCategoryPill: string;
  minPrice?: number;
  maxPrice: number;
  selectedAvailability: string[];
  selectedColors: string[];
  selectedOccasions: string[];
  sortBy: string;
}

const memoryShopFiltersMap = new Map<string, PersistedShopFilters>();

export function createHistoryKey(): string {
  return `k_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function saveScrollY(key: string, y: number, persistSession = false): void {
  if (!key || !Number.isFinite(y)) return;
  const normalized = Math.max(0, Math.round(y));
  memoryScrollMap.set(key, normalized);
  if (persistSession && typeof window !== 'undefined') {
    try {
      sessionStorage.setItem(`${SS_SCROLL_PREFIX}${key}`, String(normalized));
    } catch {}
  }
}

export function getSavedScrollY(
  key: string | null | undefined,
  stateScrollY?: unknown
): number | null {
  if (key && memoryScrollMap.has(key)) {
    return memoryScrollMap.get(key) ?? null;
  }
  if (typeof stateScrollY === 'number' && Number.isFinite(stateScrollY)) {
    return Math.max(0, Math.round(stateScrollY));
  }
  if (key && typeof window !== 'undefined') {
    try {
      const raw = sessionStorage.getItem(`${SS_SCROLL_PREFIX}${key}`);
      if (raw !== null) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) {
          return Math.max(0, Math.round(parsed));
        }
      }
    } catch {}
  }
  return null;
}

export function saveShopFilters(key: string, filters: PersistedShopFilters): void {
  if (!key) return;
  memoryShopFiltersMap.set(key, filters);
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem(`${SS_SHOP_FILTERS_PREFIX}${key}`, JSON.stringify(filters));
    } catch {}
  }
}

export function getSavedShopFilters(key: string): PersistedShopFilters | null {
  if (!key) return null;
  if (memoryShopFiltersMap.has(key)) {
    return memoryShopFiltersMap.get(key) || null;
  }
  if (typeof window !== 'undefined') {
    try {
      const raw = sessionStorage.getItem(`${SS_SHOP_FILTERS_PREFIX}${key}`);
      if (raw) {
        return JSON.parse(raw) as PersistedShopFilters;
      }
    } catch {}
  }
  return null;
}

/**
 * Restores window scroll position to `targetY`, gracefully waiting via ResizeObserver
 * if remounted sections/images take a few frames to reach full layout height.
 * Immediately yields control if the user manually scrolls or interacts.
 */
export function scheduleScrollRestore(
  targetY: number,
  onFinished?: () => void
): () => void {
  const safeTarget = Math.max(0, Math.round(targetY));
  let cancelled = false;
  let settleTimer: ReturnType<typeof setTimeout> | null = null;
  let maxTimer: ReturnType<typeof setTimeout> | null = null;
  let rafId = 0;
  let observer: ResizeObserver | null = null;

  const finish = () => {
    if (cancelled) return;
    cancelled = true;
    cleanupListeners();
    onFinished?.();
  };

  const handleUserIntent = () => finish();

  const cleanupListeners = () => {
    if (rafId) cancelAnimationFrame(rafId);
    if (settleTimer) clearTimeout(settleTimer);
    if (maxTimer) clearTimeout(maxTimer);
    if (observer) observer.disconnect();
    window.removeEventListener('wheel', handleUserIntent);
    window.removeEventListener('touchstart', handleUserIntent);
    window.removeEventListener('pointerdown', handleUserIntent);
    window.removeEventListener('keydown', handleKeyIntent);
  };

  const handleKeyIntent = (e: KeyboardEvent) => {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) {
      finish();
    }
  };

  const applyScroll = () => {
    if (cancelled) return;
    window.scrollTo({ top: safeTarget, behavior: 'auto' });

    const maxReachable = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const hasEnoughHeight = safeTarget === 0 || maxReachable >= safeTarget - 2;
    const isAtTarget = Math.abs(window.scrollY - safeTarget) <= 2;

    if (isAtTarget && hasEnoughHeight) {
      if (settleTimer) clearTimeout(settleTimer);
      // Brief settle tick ensures browser async paint doesn't reset scroll back to 0
      settleTimer = setTimeout(finish, 80);
    }
  };

  window.addEventListener('wheel', handleUserIntent, { passive: true });
  window.addEventListener('touchstart', handleUserIntent, { passive: true });
  window.addEventListener('pointerdown', handleUserIntent, { passive: true });
  window.addEventListener('keydown', handleKeyIntent, { passive: true });

  // Apply synchronously right after React commits, then track layout expansion
  applyScroll();
  rafId = requestAnimationFrame(applyScroll);

  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => applyScroll());
    observer.observe(document.documentElement);
    if (document.body) {
      observer.observe(document.body);
    }
  }

  maxTimer = setTimeout(finish, 850);

  return () => {
    if (cancelled) return;
    cancelled = true;
    cleanupListeners();
  };
}
