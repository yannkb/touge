/**
 * Normalised lateral grip (−1..1) vs slip angle (rad).
 * Rises to 1 at the peak slip angle, then fades smoothly to `slideRatio`.
 * That post-peak drop is what makes a drift possible AND holdable.
 */
export function tireCurve(alpha: number, peak: number, slideEnd: number, slideRatio: number): number {
  const a = Math.abs(alpha);
  let f: number;
  if (a <= peak) {
    const x = a / peak;
    f = x * (2 - x); // slope 2/peak at 0, flat at the peak
  } else if (a < slideEnd) {
    const t = (a - peak) / (slideEnd - peak);
    f = 1 - (1 - slideRatio) * t * t * (3 - 2 * t);
  } else {
    f = slideRatio;
  }
  return Math.sign(alpha) * f;
}
