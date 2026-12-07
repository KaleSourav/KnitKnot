export interface DropRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type DragIntent = 'pending' | 'drag' | 'scroll';

/**
 * Disambiguates touch/mouse gestures starting on a horizontally scrollable shelf
 * or countertop ribbon tray.
 * - Mouse pointers enter drag mode quickly on any move beyond a small threshold.
 * - Touch pointers distinguish horizontal shelf swipes ('scroll') from
 *   downward/upward drags toward the bouquet ('drag') or deliberate hold-drag.
 */
export function detectDragIntent(
  dx: number,
  dy: number,
  pointerType: string,
  elapsedMs: number,
  allowHorizontalScroll: boolean
): DragIntent {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  const dist = Math.hypot(dx, dy);

  if (pointerType !== 'touch') {
    return dist >= 7 ? 'drag' : 'pending';
  }

  if (!allowHorizontalScroll) {
    return dist >= 8 ? 'drag' : 'pending';
  }

  // If the user swipes clearly sideways before dragging vertically, yield to native shelf scrolling
  if (absX >= 10 && absX > absY * 1.15 && elapsedMs < 240) {
    return 'scroll';
  }

  // Clear vertical pull out of the shelf immediately lifts the flower
  if (absY >= 10 && absY >= absX * 0.9) {
    return 'drag';
  }

  // Gentle press-and-hold then move in any direction lifts the flower
  if (elapsedMs >= 220 && dist >= 5) {
    return 'drag';
  }

  return 'pending';
}

/**
 * Checks whether pointer coordinates land on (or within magnetic padding of)
 * the bouquet canvas, and returns normalized percentage coordinates matching
 * BouquetCanvas's stem placement coordinate system.
 */
export function computeDropTarget(
  clientX: number,
  clientY: number,
  rect: DropRect | null,
  paddingPx = 36
): { hit: boolean; x: number; y: number } {
  if (!rect || rect.width <= 0 || rect.height <= 0) {
    return { hit: false, x: 0, y: 0 };
  }

  const withinX =
    clientX >= rect.left - paddingPx &&
    clientX <= rect.left + rect.width + paddingPx;
  const withinY =
    clientY >= rect.top - paddingPx &&
    clientY <= rect.top + rect.height + paddingPx;

  if (!withinX || !withinY) {
    return { hit: false, x: 0, y: 0 };
  }

  const rawX = ((clientX - rect.left) / rect.width) * 100 - 50;
  const rawY = ((clientY - rect.top) / rect.height) * 100 - 40;

  // Clamp neatly into realistic bouquet cluster bounds
  const x = Math.max(-36, Math.min(36, Math.round(rawX * 10) / 10));
  const y = Math.max(-30, Math.min(20, Math.round(rawY * 10) / 10));

  return { hit: true, x, y };
}
