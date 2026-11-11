import { ROUTE } from "../../theme/geometry.ts";

export function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export const clamp = (x: number, lo: number, hi: number) => Math.min(Math.max(x, lo), hi);
export const dist = (x: number, lo: number, hi: number) => (x < lo ? lo - x : x > hi ? x - hi : 0);
export const snap = (x: number) => Math.round(x / 4) * 4;

/**
 * x brought into [lo, hi]. An edge that must step sideways steps at least
 * ROUTE.minJog, so that the step reads as meant and not as a glitch.
 */
export function step(x: number, lo: number, hi: number): number {
  const c = clamp(x, lo, hi);
  const d = c - x;
  if (d === 0 || Math.abs(d) >= ROUTE.minJog) return c;
  return clamp(x + Math.sign(d) * ROUTE.minJog, lo, hi);
}
