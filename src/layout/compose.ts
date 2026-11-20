import type { Diagram } from "../model/objects/diagram.ts";
import type { Look } from "../model/objects/style.ts";
import type { PlacedText, Point, Rect, Scene, SceneBadge, SceneEdge } from "../scene.ts";
import type { Measurer } from "../text/types.ts";
import { ROUTE } from "../theme/geometry.ts";
import type { TypeRamp } from "../theme/themes.ts";
import { ON_CLEAR } from "./gutter-boxes.ts";
import { type AssembledLabel, type LabelForm, round2 } from "./route/index.ts";
import { type Looking, lookOf, type Spacing } from "./space.ts";

export function lookPart(
  d: Diagram,
  o: Looking | undefined,
  among: readonly Looking[] = [],
): { look?: Look } {
  const look = lookOf(d, o, among);
  return look === undefined ? {} : { look };
}

export const cmpIds = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export const ceil4 = (x: number) => Math.ceil(x / 4 - 1e-9) * 4;

export const ceil8 = (x: number) => Math.ceil(x / 8 - 1e-9) * 8;

/**
 * An edge label on two and on three lines, each at the least width that wraps it
 * onto that many, for a label that finds no clear slot on one line. A label that
 * cannot break, or gets no narrower, has none.
 */
export function narrower(text: string, width: number, m: Measurer, T: TypeRamp): LabelForm[] {
  const style = T["edge-label"];
  const mt = m.metrics(style);
  const out: LabelForm[] = [];
  let widest = width;
  for (const k of [2, 3]) {
    let lo = width / k - 1;
    let hi = width;
    for (let i = 0; i < 8; i++) {
      const mid = (lo + hi) / 2;
      if (m.wrap(text, style, mid).length <= k) hi = mid;
      else lo = mid;
    }
    const lines = m.wrap(text, style, hi);
    const w = Math.max(...lines.map((l) => l.width));
    if (lines.length < 2 || w >= widest - 1) continue;
    out.push({
      w,
      h: (lines.length - 1) * mt.lineHeight + mt.ascent + mt.descent,
      lines: lines.length,
      maxWidth: hi,
    });
    widest = w;
  }
  return out;
}

/** How far a gutter's first track lies below its top, and its last track above its bottom. */
export function trackLead(sp: Spacing): number {
  return Math.max(ROUTE.endRun, sp.trackPitch);
}

/** The smallest gutter step that holds this many tracks, growing past the last step by its last increment. */
export function gutterHeight(rows: number, sp: Spacing): number {
  const need = (rows - 1) * sp.trackPitch + 2 * trackLead(sp);
  for (const h of sp.gutterSteps) if (h >= need) return h;
  const last = sp.gutterSteps[sp.gutterSteps.length - 1] ?? need;
  const prev = sp.gutterSteps[sp.gutterSteps.length - 2] ?? 0;
  const inc = Math.max(4, last - prev);
  let h = last;
  while (h < need) h += inc;
  return h;
}

export const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Does the axis-parallel run a-b pass through the inside of r? */
export function segmentHits(a: Point, b: Point, r: Rect): boolean {
  if (a.y === b.y) {
    return (
      a.y > r.y && a.y < r.y + r.h && Math.max(a.x, b.x) > r.x && Math.min(a.x, b.x) < r.x + r.w
    );
  }
  return a.x > r.x && a.x < r.x + r.w && Math.max(a.y, b.y) > r.y && Math.min(a.y, b.y) < r.y + r.h;
}

/**
 * A label stays where the router put it while it still lies beside its edge, clear. A
 * route cut at a container (specs/decisions, "Edges that end at containers") can lose the part the label sat on, or leave
 * the label across the container's border: the label then moves beside a part
 * that remains, the longest first, above or below it, or right or left of it,
 * at its middle or one of its ends, stepping away from it while other edges
 * crowd it: the first place `free` accepts, clear of the border. `drawn` gives
 * the text in a place, which a step's badge may push out of it (specs/decisions, "Step
 * badges ride the edge"): the text too must be clear. Failing every place, no edge
 * moves for the label: it takes the first place `free` accepts across the border,
 * or else the first place, and is not clear (specs/decisions, "A label moves no node and no edge").
 */
export function besideRoute(
  points: Point[],
  at: AssembledLabel,
  boxes: Rect[],
  free: (r: Rect) => boolean,
  drawn: (r: Rect) => Rect,
): { at: AssembledLabel; clear: boolean } {
  const near = ROUTE.labelGap + 4;
  const across = (r: Rect) =>
    boxes.some(
      (b) =>
        overlaps(r, b) &&
        !(r.x >= b.x && r.x + r.w <= b.x + b.w && r.y >= b.y && r.y + r.h <= b.y + b.h),
    );
  const fits = (r: Rect) => {
    const t = drawn(r);
    return free(r) && (t === r || free(t));
  };
  const clear = (r: Rect) => !across(r) && !across(drawn(r)) && fits(r);
  const parts: [Point, Point][] = [];
  const keep = clear(at);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    const dx = Math.max(0, at.x - Math.max(a.x, b.x), Math.min(a.x, b.x) - (at.x + at.w));
    const dy = Math.max(0, at.y - Math.max(a.y, b.y), Math.min(a.y, b.y) - (at.y + at.h));
    if (keep && Math.max(dx, dy) <= near) return { at, clear: true };
    parts.push([a, b]);
  }
  const span = ([a, b]: [Point, Point]) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  parts.sort((p, q) => span(q) - span(p));
  // Right beside each part first; then, where other edges crowd it, stepping away
  // from it, up to twice the label's size, past the edges in the way.
  const besides = (away: number) =>
    parts.flatMap(([a, b]) => {
      const gap = ROUTE.labelGap + away;
      if (a.y === b.y) {
        const lo = Math.min(a.x, b.x);
        const hi = Math.max(a.x, b.x);
        const xs = [(lo + hi) / 2 - at.w / 2, lo + ROUTE.labelGap, hi - ROUTE.labelGap - at.w];
        return [a.y - gap - at.h, a.y + gap].flatMap((y) => xs.map((x) => ({ x, y })));
      }
      const lo = Math.min(a.y, b.y);
      const hi = Math.max(a.y, b.y);
      const ys = [(lo + hi) / 2 - at.h / 2, lo + ROUTE.labelGap, hi - ROUTE.labelGap - at.h];
      return [a.x + gap, a.x - gap - at.w].flatMap((x) => ys.map((y) => ({ x, y })));
    });
  const reach = 2 * Math.max(at.w, at.h);
  const places = [];
  for (let away = 0; away <= reach; away += 4) places.push(...besides(away));
  // Last, past an end of the route, beside where the edge would go on: a part too short for
  // the label, cut at a border, leaves it room only outside the border.
  const past = (p: Point, q: Point) => {
    const gap = ROUTE.labelGap;
    if (p.x === q.x) {
      const y = q.y > p.y ? p.y - gap - at.h : p.y + gap;
      return [p.x + gap, p.x - gap - at.w].map((x) => ({ x, y }));
    }
    const x = q.x > p.x ? p.x - gap - at.w : p.x + gap;
    return [p.y - gap - at.h, p.y + gap].map((y) => ({ x, y }));
  };
  const [p0, p1] = [points[0], points[1]];
  const [pn, pm] = [points[points.length - 1], points[points.length - 2]];
  if (p0 !== undefined && p1 !== undefined) places.push(...past(p0, p1));
  if (pn !== undefined && pm !== undefined) places.push(...past(pn, pm));
  const rects = places.map((p) => ({ x: p.x, y: p.y, w: at.w, h: at.h }));
  const place = rects.find(clear);
  if (place !== undefined) return { at: { ...at, ...place }, clear: true };
  const first = rects.find(fits) ?? rects[0];
  return { at: first === undefined ? at : { ...at, ...first }, clear: false };
}

/**
 * A label on a vertical run of its edge sits at the run's middle, or as near it as `free`
 * allows, on its way back to where the gutter seated it (specs/decisions, "An edge's label
 * sits on its edge"). It keeps off the run's ends, which may carry a corner or an arrowhead.
 */
export function centred(
  points: Point[],
  at: AssembledLabel,
  free: (r: Rect) => boolean,
): AssembledLabel {
  const cx = at.x + at.w / 2;
  const cy = at.y + at.h / 2;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    const y0 = Math.min(a.y, b.y);
    const y1 = Math.max(a.y, b.y);
    if (a.x !== b.x || Math.abs(a.x - cx) > 1 || cy < y0 || cy > y1) continue;
    const lo = y0 + ROUTE.onArrow;
    const hi = y1 - ROUTE.onArrow - at.h;
    if (hi < lo) return at;
    const mid = (lo + hi) / 2;
    const way = at.y < mid ? -4 : 4;
    for (let y = mid; way < 0 ? y > at.y : y < at.y; y += way) {
      if (y >= lo && y <= hi && free({ ...at, y })) return { ...at, y };
    }
    return at;
  }
  return at;
}

/**
 * A label the gutter seated off its edge goes onto its edge where `free` finds room: the gutter
 * counts every edge in its height, though a run may leave the label's own height clear. Longest
 * run first, nearest the run's middle first (specs/decisions, "An edge's label sits on its edge").
 */
export function ontoEdge(
  points: Point[],
  at: AssembledLabel,
  free: (r: Rect) => boolean,
): AssembledLabel {
  const runs = points.slice(1).flatMap((b, i) => {
    const a = points[i] as Point;
    return a.x === b.x || a.y === b.y
      ? [{ a, b, len: Math.abs(a.x - b.x) + Math.abs(a.y - b.y) }]
      : [];
  });
  const through = runs.some(({ a, b }) =>
    a.x === b.x
      ? a.x >= at.x &&
        a.x <= at.x + at.w &&
        Math.min(a.y, b.y) < at.y + at.h &&
        Math.max(a.y, b.y) > at.y
      : a.y >= at.y &&
        a.y <= at.y + at.h &&
        Math.min(a.x, b.x) < at.x + at.w &&
        Math.max(a.x, b.x) > at.x,
  );
  if (through) return at;
  for (const { a, b } of [...runs].sort((p, q) => q.len - p.len)) {
    const down = a.x === b.x;
    const pad = down ? ROUTE.onArrow : ON_CLEAR;
    const size = down ? at.h : at.w;
    const lo = Math.min(down ? a.y : a.x, down ? b.y : b.x) + pad;
    const hi = Math.max(down ? a.y : a.x, down ? b.y : b.x) - pad - size;
    if (hi < lo) continue;
    const others = runs.filter((o) => o.a !== a);
    const found = nearestAlong(lo, hi, (lo + hi) / 2, (p) => {
      const r = down ? { ...at, x: a.x - at.w / 2, y: p } : { ...at, x: p, y: a.y - at.h / 2 };
      return others.every((o) => !segmentHits(o.a, o.b, r)) && free(r) ? r : undefined;
    });
    if (found !== undefined) return found;
  }
  return at;
}

/**
 * The first place `take` accepts along lo..hi, from `from` outward in 4 px steps, the
 * nearer side first: where a label moves along its run.
 */
export function nearestAlong<T>(
  lo: number,
  hi: number,
  from: number,
  take: (p: number) => T | undefined,
): T | undefined {
  for (let d = 0; d <= Math.max(from - lo, hi - from) + 1e-9; d += 4) {
    for (const p of d > 0 ? [from - d, from + d] : [from]) {
      if (p < lo - 1e-9 || p > hi + 1e-9) continue;
      const got = take(p);
      if (got !== undefined) return got;
    }
  }
  return undefined;
}

/**
 * The places along the run an edge's label sits on, clear of the run's ends as `ontoEdge`
 * keeps them, nearest first, the first `free` accepts; undefined for a label off its edge.
 */
export function alongRun(points: Point[], at: Rect, free: (r: Rect) => boolean): Rect | undefined {
  const cx = at.x + at.w / 2;
  const cy = at.y + at.h / 2;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    const down = a.x === b.x;
    if (!down && a.y !== b.y) continue;
    const [c, along] = down ? [cx, cy] : [cy, cx];
    const [p, q] = down ? [a.y, b.y] : [a.x, b.x];
    if (Math.abs((down ? a.x : a.y) - c) > 1 || along < Math.min(p, q) || along > Math.max(p, q))
      continue;
    const pad = down ? ROUTE.onArrow : ON_CLEAR;
    const size = down ? at.h : at.w;
    const lo = Math.min(p, q) + pad;
    const hi = Math.max(p, q) - pad - size;
    if (hi < lo) return undefined;
    return nearestAlong(lo, hi, down ? at.y : at.x, (v) => {
      const r = down ? { ...at, y: v } : { ...at, x: v };
      return free(r) ? r : undefined;
    });
  }
  return undefined;
}

export const empty = (role: PlacedText["role"], x: number, y: number): PlacedText => ({
  role,
  runs: [],
  bbox: { x, y, w: 0, h: 0 },
});

export function roundRect(r: Rect): Rect {
  return { x: round2(r.x), y: round2(r.y), w: round2(r.w), h: round2(r.h) };
}

export function roundText(t: PlacedText): PlacedText {
  return {
    role: t.role,
    runs: t.runs.map((r) => ({ ...r, x: round2(r.x), y: round2(r.y) })),
    bbox: roundRect(t.bbox),
  };
}

export function roundBadge(b: SceneBadge): SceneBadge {
  return { x: round2(b.x), y: round2(b.y), r: b.r, label: roundText(b.label) };
}

/** Every coordinate in the scene, rounded to 2 decimals (DESIGNS.md, "The same file gives the same picture on any machine"). */
export function roundScene(s: Scene): Scene {
  const out: Scene = {
    width: round2(s.width),
    height: round2(s.height),
    title: roundText(s.title),
    layers: s.layers.map((l) => ({ id: l.id, band: roundRect(l.band), label: roundText(l.label) })),
    nodes: s.nodes.map((n) => ({ ...n, rect: roundRect(n.rect), texts: n.texts.map(roundText) })),
    edges: s.edges.map((e) => {
      const out: SceneEdge = {
        id: e.id,
        from: e.from,
        to: e.to,
        kind: e.kind,
        points: e.points.map((p) => ({ x: round2(p.x), y: round2(p.y) })),
      };
      if (e.label !== undefined) out.label = roundText(e.label);
      if (e.look !== undefined) out.look = e.look;
      if (e.labelLook !== undefined) out.labelLook = e.labelLook;
      if (e.both === true) out.both = true;
      if (e.width !== undefined) out.width = e.width;
      if (e.step !== undefined) out.step = roundBadge(e.step);
      if (e.blocked !== undefined) out.blocked = e.blocked;
      if (e.unmet !== undefined) out.unmet = e.unmet;
      if (e.refused !== undefined) out.refused = e.refused;
      return out;
    }),
  };
  if (s.paint !== undefined) out.paint = s.paint;
  if (s.lines !== undefined) out.lines = s.lines;
  if (s.subtitle !== undefined) out.subtitle = roundText(s.subtitle);
  if (s.note !== undefined) out.note = roundText(s.note);
  if (s.legendFrame !== undefined) out.legendFrame = roundRect(s.legendFrame);
  if (s.legend !== undefined) {
    out.legend = s.legend.map((it) => ({
      id: it.id,
      rect: roundRect(it.rect),
      sample: it.sample,
      label: roundText(it.label),
    }));
  }
  if (s.groups !== undefined) {
    out.groups = s.groups.map((g) => ({
      id: g.id,
      rect: roundRect(g.rect),
      label: roundText(g.label),
      members: [...g.members],
      ...(g.sublabel === undefined ? {} : { sublabel: roundText(g.sublabel) }),
      ...(g.depth === undefined ? {} : { depth: g.depth }),
      ...(g.look === undefined ? {} : { look: g.look }),
      ...(g.kind === undefined ? {} : { kind: g.kind }),
    }));
  }
  if (s.bands !== undefined) {
    out.bands = s.bands.map((b) => ({
      id: b.id,
      rect: roundRect(b.rect),
      ...(b.label === undefined ? {} : { label: roundText(b.label) }),
      ...(b.bar === true ? { bar: true as const } : {}),
      ...(b.box === true ? { box: true as const } : {}),
      ...(b.look === undefined ? {} : { look: b.look }),
      ...(b.blocked === true ? { blocked: true as const } : {}),
    }));
  }
  if (s.lanes !== undefined) {
    out.lanes = s.lanes.map((x) => ({
      id: x.id,
      run: x.run,
      rect: roundRect(x.rect),
      head: roundRect(x.head),
      label: roundText(x.label),
      ...(x.look === undefined ? {} : { look: x.look }),
    }));
  }
  if (s.headings !== undefined) {
    out.headings = s.headings.map((h) => ({ id: h.id, label: roundText(h.label) }));
  }
  if (s.notes !== undefined) {
    const pt = (p: Point) => ({ x: round2(p.x), y: round2(p.y) });
    out.notes = s.notes.map((x) => ({
      on: x.on,
      as: x.as,
      text: roundText(x.text),
      ...(x.card === undefined ? {} : { card: roundRect(x.card) }),
      ...(x.link === undefined ? {} : { link: { a: pt(x.link.a), b: pt(x.link.b) } }),
      ...(x.number === undefined ? {} : { number: x.number }),
      ...(x.mark === undefined ? {} : { mark: roundBadge(x.mark) }),
      ...(x.key === undefined ? {} : { key: roundBadge(x.key) }),
      ...(x.blocked === true ? { blocked: true as const } : {}),
    }));
  }
  if (s.texts !== undefined) {
    out.texts = s.texts.map((x) => ({
      id: x.id,
      place: x.place,
      rect: roundRect(x.rect),
      text: roundText(x.text),
      ...(x.look === undefined ? {} : { look: x.look }),
      ...(x.boxed === true ? { boxed: true as const } : {}),
    }));
  }
  if (s.walls !== undefined) {
    const pt = (p: Point) => ({ x: round2(p.x), y: round2(p.y) });
    out.walls = s.walls.map((w) => ({
      id: w.id,
      run: w.run,
      rect: roundRect(w.rect),
      ...(w.line === undefined
        ? {}
        : {
            line: {
              a: pt(w.line.a),
              b: pt(w.line.b),
              ...(w.line.gaps === undefined
                ? {}
                : {
                    gaps: w.line.gaps.map(([p, q]): [number, number] => [round2(p), round2(q)]),
                  }),
            },
          }),
      ...(w.label === undefined ? {} : { label: roundText(w.label) }),
      ...(w.blocked === true ? { blocked: true as const } : {}),
    }));
  }
  return out;
}
