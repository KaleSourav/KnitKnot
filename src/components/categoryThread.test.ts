import { describe, expect, it } from 'vitest';
import { categoryThread } from './categoryThread';

describe('category thread', () => {
  it.each([[390, 234], [768, 268], [1440, 288], [1920, 288]])(
    'keeps the pin on the drawn curve across a %ipx viewport',
    (width, step) => {
      const { path, pinAt } = categoryThread(width, step);
      const [start, ...segments] = path.split(' C');
      let [x, y] = start.slice(1).split(' ').map(Number);
      expect(x).toBeLessThanOrEqual(0);
      for (const segment of segments) {
        const [x1, y1, x2, y2, endX, endY] = segment.split(' ').map(Number);
        expect(endX - x).toBeGreaterThan(step);
        expect(pinAt(x).tilt).toBeCloseTo(0);
        for (const t of [0, 0.17, 0.5, 0.79, 1]) {
          // Evaluate the SVG's actual control points independently of the scroll code.
          const cubic = (a: number, b: number, c: number, d: number) =>
            a * (1-t)**3 + 3 * b * t * (1-t)**2 + 3 * c * t**2 * (1-t) + d * t**3;
          const pin = pinAt(cubic(x, x1, x2, endX));
          expect(pin.y).toBeCloseTo(cubic(y, y1, y2, endY));
          expect(Math.abs(pin.tilt)).toBeLessThan(2);
        }
        x = endX;
        y = endY;
      }
      expect(x).toBeGreaterThanOrEqual(width);
    },
  );
});
