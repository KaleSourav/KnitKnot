import { useCallback, useEffect, useRef, useState } from 'react';
import type { CatalogItem, RibbonOption } from '../types/bouquet';
import { computeDropTarget, detectDragIntent } from '../utils/dragMath';

export type StudioDragPayload =
  | { kind: 'item'; item: CatalogItem }
  | { kind: 'ribbon'; ribbon: RibbonOption };

export interface ActiveStudioDrag {
  payload: StudioDragPayload;
  clientX: number;
  clientY: number;
  overBouquet: boolean;
}

interface PendingDragSession {
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  startedAt: number;
  allowHorizontalScroll: boolean;
  payload: StudioDragPayload;
  active: boolean;
}

interface UseStudioDragOptions {
  onDropItem: (item: CatalogItem, coords: { x: number; y: number }) => void;
  onDropRibbon: (ribbonId: string) => void;
}

function getVisibleBouquetRect(): DOMRect | null {
  const candidates = document.querySelectorAll<HTMLElement>('[data-testid="bouquet-canvas"]');
  for (const el of candidates) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 20 && rect.height > 20) {
      return rect;
    }
  }
  return null;
}

/**
 * Unified pointer/touch drag-and-drop controller for both mobile touchscreens
 * and desktop mice. Supports dragging flowers from horizontal shelves (while
 * preserving native horizontal swipe scrolling) and dragging ribbons from the
 * countertop directly onto the live bouquet wrapper.
 */
export function useStudioDrag({ onDropItem, onDropRibbon }: UseStudioDragOptions) {
  const [activeDrag, setActiveDrag] = useState<ActiveStudioDrag | null>(null);
  const sessionRef = useRef<PendingDragSession | null>(null);
  const suppressClickUntilRef = useRef<number>(0);

  const onDropItemRef = useRef(onDropItem);
  const onDropRibbonRef = useRef(onDropRibbon);
  onDropItemRef.current = onDropItem;
  onDropRibbonRef.current = onDropRibbon;

  const startPointerDrag = useCallback(
    (
      e: React.PointerEvent,
      payload: StudioDragPayload,
      options?: { allowHorizontalScroll?: boolean }
    ) => {
      // Only primary mouse button or touch/pen
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      sessionRef.current = {
        pointerId: e.pointerId,
        pointerType: e.pointerType,
        startX: e.clientX,
        startY: e.clientY,
        startedAt: performance.now(),
        allowHorizontalScroll: options?.allowHorizontalScroll ?? true,
        payload,
        active: false,
      };
    },
    []
  );

  const shouldSuppressClick = useCallback(() => {
    return performance.now() < suppressClickUntilRef.current;
  }, []);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const session = sessionRef.current;
      if (!session || session.pointerId !== e.pointerId) return;

      const dx = e.clientX - session.startX;
      const dy = e.clientY - session.startY;

      if (!session.active) {
        const intent = detectDragIntent(
          dx,
          dy,
          session.pointerType,
          performance.now() - session.startedAt,
          session.allowHorizontalScroll
        );

        if (intent === 'scroll') {
          sessionRef.current = null;
          return;
        }
        if (intent === 'pending') return;

        session.active = true;
      }

      const rect = getVisibleBouquetRect();
      const target = computeDropTarget(e.clientX, e.clientY, rect, 40);

      setActiveDrag({
        payload: session.payload,
        clientX: e.clientX,
        clientY: e.clientY,
        overBouquet: target.hit,
      });
    };

    // Prevent vertical page scroll while actively dragging a flower or ribbon on touchscreens
    const handleTouchMove = (e: TouchEvent) => {
      if (sessionRef.current?.active) {
        e.preventDefault();
      }
    };

    const finishDrag = (e: PointerEvent, cancelled: boolean) => {
      const session = sessionRef.current;
      if (!session || session.pointerId !== e.pointerId) return;

      const wasActive = session.active;
      const payload = session.payload;
      sessionRef.current = null;

      if (wasActive) {
        suppressClickUntilRef.current = performance.now() + 260;
        setActiveDrag(null);

        if (!cancelled) {
          const rect = getVisibleBouquetRect();
          const target = computeDropTarget(e.clientX, e.clientY, rect, 44);
          if (target.hit) {
            if (payload.kind === 'item') {
              onDropItemRef.current(payload.item, { x: target.x, y: target.y });
            } else {
              onDropRibbonRef.current(payload.ribbon.id);
            }
          }
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => finishDrag(e, false);
    const handlePointerCancel = (e: PointerEvent) => finishDrag(e, true);

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, []);

  return {
    activeDrag,
    startPointerDrag,
    shouldSuppressClick,
  };
}
