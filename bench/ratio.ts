// A share that is zero, not NaN, when there is nothing to divide by.

/** n ÷ d, or 0 when d is 0. */
export function ratio(n: number, d: number): number {
  return d === 0 ? 0 : n / d;
}
