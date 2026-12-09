import { GRID } from "../../core/geometry.ts";
import { ROUTE } from "../base/sizes.ts";

/** Orders two strings by their code units, the same on every machine and in every locale. */
export function cmp(a: string, b: string): number {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

/** x held inside [lo, hi]. */
export const clamp = (x: number, lo: number, hi: number) => Math.min(Math.max(x, lo), hi);

/** How far x lies outside [lo, hi]: 0 inside it. */
export function dist(x: number, lo: number, hi: number): number {
  if (x < lo) return lo - x;
  return x > hi ? x - hi : 0;
}

/** x moved to the nearest point of the grid. */
export const snap = (x: number) => Math.round(x / GRID) * GRID;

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

/** The least distance from a node's corner to a port on a crowded side: half the room of an arrowhead, and 2 px more. */
export const PORT_EDGE = ROUTE.portMin / 2 + 2;
