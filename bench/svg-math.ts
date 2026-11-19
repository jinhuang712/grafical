// The plane geometry under the separate geometry check (bench/geometry.ts): boxes, outlines and
// segments, with no knowledge of SVG or of what a shape stands for.

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Pt {
  x: number;
  y: number;
}

/** Boxes that touch along an edge are neither inside nor overlapping one another within this many pixels. */
const TOUCH = 0.5;
/** A segment passes through a box only when the part inside is longer than this share of the segment. */
const EMPTY_CLIP = 1e-9;
/** Two parallel segments lie on one line when they are less than this many pixels apart. */
const SAME_LINE = 0.5;
/** A side is slanted when it runs more than this many pixels along both axes. */
const SLANT = 0.5;

/** The smallest box that holds the points. */
export function bounds(points: Pt[]): Box {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Does `a` lie inside `b`, give or take `tol` pixels? */
export const inside = (a: Box, b: Box, tol = TOUCH) =>
  a.x >= b.x - tol &&
  a.y >= b.y - tol &&
  a.x + a.w <= b.x + b.w + tol &&
  a.y + a.h <= b.y + b.h + tol;

/** Do `a` and `b` overlap by more than `tol` pixels? */
export const overlap = (a: Box, b: Box, tol = TOUCH) =>
  a.x < b.x + b.w - tol && a.x + a.w > b.x + tol && a.y < b.y + b.h - tol && a.y + a.h > b.y + tol;

/** The box drawn in by `d` pixels on every side. */
export const shrink = (b: Box, d: number): Box => ({
  x: b.x + d,
  y: b.y + d,
  w: b.w - 2 * d,
  h: b.h - 2 * d,
});

/** A box in words for a finding: its corner, then its size. */
export const at = (b: Box) =>
  `${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}x${Math.round(b.h)}`;

/** Does a closed outline have a slanted side? Boxes, pills and cylinders do not. */
export function slanted(points: Pt[]): boolean {
  return points.some((p, k) => {
    const q = points[(k + 1) % points.length] as Pt;
    return Math.abs(q.x - p.x) > SLANT && Math.abs(q.y - p.y) > SLANT;
  });
}

/** Is p inside the convex outline, by more than `margin` from every side? */
export function insideConvex(p: Pt, poly: Pt[], margin: number): boolean {
  let area = 0;
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k] as Pt;
    const b = poly[(k + 1) % poly.length] as Pt;
    area += a.x * b.y - b.x * a.y;
  }
  const turn = Math.sign(area);
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k] as Pt;
    const b = poly[(k + 1) % poly.length] as Pt;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len === 0) continue;
    const inward = (turn * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x))) / len;
    if (inward <= margin) return false;
  }
  return true;
}

/** Does the segment a-b pass through the inside of r? Segments are axis-parallel or short. */
export function crosses(a: Pt, b: Pt, r: Box): boolean {
  if (r.w <= 0 || r.h <= 0) return false;
  // Liang-Barsky clipping against the open box.
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  for (const [p, q] of [
    [-dx, a.x - r.x],
    [dx, r.x + r.w - a.x],
    [-dy, a.y - r.y],
    [dy, r.y + r.h - a.y],
  ] as const) {
    if (p === 0) {
      if (q <= 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 >= t1) return false;
  }
  return t1 - t0 > EMPTY_CLIP;
}

/** Length that two segments share when they lie on one line. */
export function shared(a: Pt, b: Pt, c: Pt, d: Pt): number {
  if (a.y === b.y && c.y === d.y && Math.abs(a.y - c.y) < SAME_LINE) {
    return (
      Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x)) -
      Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x))
    );
  }
  if (a.x === b.x && c.x === d.x && Math.abs(a.x - c.x) < SAME_LINE) {
    return (
      Math.min(Math.max(a.y, b.y), Math.max(c.y, d.y)) -
      Math.max(Math.min(a.y, b.y), Math.min(c.y, d.y))
    );
  }
  return 0;
}

/** The distance from p to the segment a-b. */
export function toSegment(p: Pt, a: Pt, b: Pt): number {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (len * len);
  const u = Math.min(1, Math.max(0, t));
  return Math.hypot(a.x + u * (b.x - a.x) - p.x, a.y + u * (b.y - a.y) - p.y);
}
