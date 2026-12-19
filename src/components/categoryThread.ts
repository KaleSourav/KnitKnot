// One cubic per half-wave. The control points are spaced evenly along x,
// so the card's horizontal position gives the exact Bézier parameter.
export function categoryThread(width: number, cardStep: number) {
  const span = cardStep * (width < 640 ? 1.25 : 1.55);
  const rise = Math.min(46, span * 0.105);
  const crest = 18;
  const center = width / 2;
  const side = Math.ceil(center / span);
  const height = (i: number) => crest + (i % 2 === 0 ? 0 : rise);

  let path = `M${center - side * span} ${height(-side)}`;
  for (let i = -side; i < side; i++) {
    const x = center + i * span;
    path += ` C${x + span / 3} ${height(i)} ${x + 2 * span / 3} ${height(i + 1)} ${x + span} ${height(i + 1)}`;
  }

  function pinAt(x: number) {
    const position = (x - center) / span;
    const i = Math.floor(position);
    const t = position - i;
    const delta = height(i + 1) - height(i);
    const y = height(i) + delta * t * t * (3 - 2 * t);
    const slope = delta * 6 * t * (1 - t) / span;
    // Let gravity keep the photos nearly upright even on the steepest part.
    return { y, tilt: slope * 10 };
  }

  return { path, pinAt };
}
