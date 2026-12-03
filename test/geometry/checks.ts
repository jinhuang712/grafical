// Geometry checks on a scene, written as test helpers. The real checker (specs/decisions, "Defects owned by who can fix them") is
// another module's job; these only keep the layout honest.

import type { Point, Rect } from "../../src/core/geometry.ts";
import type { Scene, SceneEdge } from "../../src/layout/scene.ts";
import { lineOf } from "../../src/theme/paint.ts";
import { PAINT } from "../../src/theme/themes.ts";

export interface Seg {
  a: Point;
  b: Point;
}

export function segments(points: Point[]): Seg[] {
  const out: Seg[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a !== undefined && b !== undefined) out.push({ a, b });
  }
  return out;
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function inflate(r: Rect, d: number): Rect {
  return { x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d };
}

/** Does an axis-parallel run pass through the open interior of a rectangle? */
export function segmentHitsRect(s: Seg, r: Rect): boolean {
  if (s.a.x === s.b.x) {
    const x = s.a.x;
    if (!(x > r.x && x < r.x + r.w)) return false;
    const lo = Math.min(s.a.y, s.b.y);
    const hi = Math.max(s.a.y, s.b.y);
    return Math.min(hi, r.y + r.h) - Math.max(lo, r.y) > 1e-9;
  }
  const y = s.a.y;
  if (!(y > r.y && y < r.y + r.h)) return false;
  const lo = Math.min(s.a.x, s.b.x);
  const hi = Math.max(s.a.x, s.b.x);
  return Math.min(hi, r.x + r.w) - Math.max(lo, r.x) > 1e-9;
}

/** Edges that share a source node and an edge style may run together as a bundle (specs/decisions, "Our own gap router"). */
export function sameBundle(a: SceneEdge, b: SceneEdge): boolean {
  return a.from === b.from && lineOf(PAINT, undefined, a.type) === lineOf(PAINT, undefined, b.type);
}

/** Unlabelled edges in one edge style into one node may arrive through one port. */
export function sameFanIn(a: SceneEdge, b: SceneEdge): boolean {
  return (
    a.to === b.to &&
    lineOf(PAINT, undefined, a.type) === lineOf(PAINT, undefined, b.type) &&
    a.label === undefined &&
    b.label === undefined
  );
}

function near(p: Point, r: Rect, d: number): boolean {
  return p.x >= r.x - d && p.x <= r.x + r.w + d && p.y >= r.y - d && p.y <= r.y + r.h + d;
}

export interface Defects {
  notOrthogonal: string[];
  edgeThroughNode: string[];
  nodeOverlap: string[];
  labelCollisions: string[];
  /** Two unrelated edges drawn on top of each other. */
  edgeOverlap: string[];
  /** Two parallel runs of different edges closer than 4 px along some stretch. */
  closeParallel: string[];
  /** Two route ends on one node side closer than 12 px. */
  closePorts: string[];
  /** Text that leaves its box, or takes more lines than allowed. */
  overflow: string[];
}

export function defects(s: Scene): Defects {
  const out: Defects = {
    notOrthogonal: [],
    edgeThroughNode: [],
    nodeOverlap: [],
    labelCollisions: [],
    edgeOverlap: [],
    closeParallel: [],
    closePorts: [],
    overflow: [],
  };
  edgeShapeDefects(s, out);
  nodeOverlaps(s, out);
  labelDefects(s, out);
  edgeContactDefects(s, out);
  portDefects(s, out);
  overflowDefects(s, out);
  return out;
}

/** Edges that bend off the grid, and edges that run through a node. */
function edgeShapeDefects(s: Scene, out: Defects): void {
  for (const e of s.edges) {
    if (segments(e.points).some((g) => g.a.x !== g.b.x && g.a.y !== g.b.y)) {
      out.notOrthogonal.push(e.id);
    }
    for (const g of segments(e.points)) {
      for (const n of s.nodes)
        if (segmentHitsRect(g, n.rect)) out.edgeThroughNode.push(`${e.id} x ${n.id}`);
    }
  }
}

/** Pairs of nodes whose boxes overlap. */
function nodeOverlaps(s: Scene, out: Defects): void {
  s.nodes.forEach((a, i) => {
    for (const b of s.nodes.slice(i + 1)) {
      if (rectsOverlap(a.rect, b.rect)) out.nodeOverlap.push(`${a.id} x ${b.id}`);
    }
  });
}

/**
 * Does edge `o` run through the box of the label of edge `e`? A label on its own edge sits across it
 * on purpose, its patch breaking the line.
 */
function runsThroughLabel(o: SceneEdge, e: SceneEdge, box: Rect): boolean {
  const grow = o.id === e.id ? 1 : 2;
  const centre = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  const through = (g: Seg) =>
    o.id === e.id &&
    ((g.a.x === g.b.x && Math.abs(g.a.x - centre.x) <= 1) ||
      (g.a.y === g.b.y && Math.abs(g.a.y - centre.y) <= 1));
  return segments(o.points).some((g) => !through(g) && segmentHitsRect(g, inflate(box, grow)));
}

/**
 * Labels: clear of nodes, other text, other edges, and their own line. Layers are not drawn
 * (specs/decisions, "Layers unseen, groups as systems"), so their labels do not count.
 */
function labelDefects(s: Scene, out: Defects): void {
  const texts = [
    { id: "title", box: s.title.bbox },
    ...(s.groups ?? []).map((g) => ({ id: `group ${g.id}`, box: g.label.bbox })),
    ...s.nodes.flatMap((n) => n.texts.map((t, i) => ({ id: `node ${n.id}#${i}`, box: t.bbox }))),
  ];
  const labelled = s.edges.filter((e) => e.label !== undefined);
  labelled.forEach((e, i) => {
    const box = e.label?.bbox;
    if (box === undefined) return;
    for (const n of s.nodes)
      if (rectsOverlap(box, n.rect)) out.labelCollisions.push(`${e.id} label x node ${n.id}`);
    for (const t of texts)
      if (rectsOverlap(box, t.box)) out.labelCollisions.push(`${e.id} label x ${t.id}`);
    for (const o of labelled.slice(i + 1)) {
      const ob = o.label?.bbox;
      if (ob !== undefined && rectsOverlap(inflate(box, 1), ob)) {
        out.labelCollisions.push(`${e.id} label x ${o.id} label`);
      }
    }
    for (const o of s.edges) {
      if (runsThroughLabel(o, e, box)) {
        out.labelCollisions.push(`${e.id} label x ${o.id === e.id ? "its own line" : o.id}`);
      }
    }
  });
}

/** A run of an edge, with the edge it belongs to. */
interface EdgeRun {
  e: SceneEdge;
  g: Seg;
}

/** Two parallel runs of different edges that touch or nearly touch, or `undefined` when they do not. */
function contactOf(
  p: EdgeRun,
  q: EdgeRun,
  rects: Map<string, Rect>,
): "overlap" | "close" | undefined {
  const pv = p.g.a.x === p.g.b.x;
  const qv = q.g.a.x === q.g.b.x;
  if (pv !== qv) return undefined;
  const d = pv ? Math.abs(p.g.a.x - q.g.a.x) : Math.abs(p.g.a.y - q.g.a.y);
  if (d >= 4) return undefined;
  const [p0, p1] = pv ? sorted(p.g.a.y, p.g.b.y) : sorted(p.g.a.x, p.g.b.x);
  const [q0, q1] = pv ? sorted(q.g.a.y, q.g.b.y) : sorted(q.g.a.x, q.g.b.x);
  const overlap = Math.min(p1, q1) - Math.max(p0, q0);
  if (overlap <= 1) return undefined;
  if (sameBundle(p.e, q.e)) return undefined;
  // A fan-in's edges share the last stretch into their node, as the checker
  // allows for any stretch that ends at a shared node.
  if (d === 0 && sameFanIn(p.e, q.e)) {
    const r = rects.get(p.e.to);
    const lo = Math.max(p0, q0);
    const hi = Math.min(p1, q1);
    const a = pv ? { x: p.g.a.x, y: lo } : { x: lo, y: p.g.a.y };
    const b = pv ? { x: p.g.a.x, y: hi } : { x: hi, y: p.g.a.y };
    if (r !== undefined && (near(a, r, 4) || near(b, r, 4))) return undefined;
  }
  return d === 0 ? "overlap" : "close";
}

/** Edge on edge, and edges that nearly touch. */
function edgeContactDefects(s: Scene, out: Defects): void {
  const rects = new Map(s.nodes.map((n) => [n.id, n.rect]));
  const all = s.edges.flatMap((e) => segments(e.points).map((g) => ({ e, g })));
  for (let i = 0; i < all.length; i++) {
    const p = all[i];
    if (p === undefined) continue;
    for (let k = i + 1; k < all.length; k++) {
      const q = all[k];
      if (q === undefined || q.e.id === p.e.id) continue;
      const contact = contactOf(p, q, rects);
      if (contact === undefined) continue;
      const pair = `${p.e.id} = ${q.e.id}`;
      const list = contact === "overlap" ? out.edgeOverlap : out.closeParallel;
      if (!list.includes(pair)) list.push(pair);
    }
  }
}

/** Where a route ends: the node, the side of its box, the place along that side and the edge. */
interface RouteEnd {
  node: string;
  side: string;
  at: number;
  id: string;
}

/** The side of the box `r` that the point `p` lies on, or "none". */
function sideOf(p: Point, r: Rect): string {
  if (p.y === r.y) return "top";
  if (p.y === r.y + r.h) return "bottom";
  if (p.x === r.x) return "left";
  if (p.x === r.x + r.w) return "right";
  return "none";
}

/** Both ends of every route; an end that is on no side of its node is a defect of its own. */
function routeEnds(s: Scene, out: Defects): RouteEnd[] {
  const ends: RouteEnd[] = [];
  const nodes = new Map(s.nodes.map((n) => [n.id, n.rect]));
  for (const e of s.edges) {
    const first = e.points[0];
    const last = e.points[e.points.length - 1];
    for (const [p, id] of [
      [first, e.from],
      [last, e.to],
    ] as const) {
      const r = nodes.get(id);
      if (p === undefined || r === undefined) continue;
      const side = sideOf(p, r);
      if (side === "none") out.edgeThroughNode.push(`${e.id} does not end on ${id}`);
      ends.push({ node: id, side, at: side === "top" || side === "bottom" ? p.x : p.y, id: e.id });
    }
  }
  return ends;
}

/** Route ends on one node side. */
function portDefects(s: Scene, out: Defects): void {
  const ends = routeEnds(s, out);
  ends.forEach((a, i) => {
    for (const b of ends.slice(i + 1)) {
      if (a.node !== b.node || a.side !== b.side || a.id === b.id) continue;
      const shared = s.edges.find((x) => x.id === a.id);
      const other = s.edges.find((x) => x.id === b.id);
      // Bundle members share their source port by design, fan-in members their target port.
      if (shared && other && sameBundle(shared, other) && a.at === b.at && shared.from === a.node)
        continue;
      if (shared && other && sameFanIn(shared, other) && a.at === b.at && shared.to === a.node)
        continue;
      if (Math.abs(a.at - b.at) < 12)
        out.closePorts.push(`${a.id} ~ ${b.id} on ${a.node} ${a.side}`);
    }
  });
}

/** Text that leaves its node's box, or takes more lines than it may. */
function overflowDefects(s: Scene, out: Defects): void {
  for (const n of s.nodes) {
    const inner = { x: n.rect.x + 4, y: n.rect.y + 2, w: n.rect.w - 8, h: n.rect.h - 4 };
    n.texts.forEach((t, i) => {
      const b = t.bbox;
      const inside =
        b.x >= inner.x - 1e-6 &&
        b.y >= inner.y - 1e-6 &&
        b.x + b.w <= inner.x + inner.w + 1e-6 &&
        b.y + b.h <= inner.y + inner.h + 1e-6;
      if (!inside) out.overflow.push(`${n.id} text ${i} leaves its box`);
      const lines = new Set(t.runs.map((r) => r.y)).size;
      if (lines > (i === 0 ? 2 : 1)) out.overflow.push(`${n.id} text ${i} takes ${lines} lines`);
    });
  }
}

function sorted(a: number, b: number): [number, number] {
  return a < b ? [a, b] : [b, a];
}

/** Every defect the specs/decisions, "Defects owned by who can fix them" list names, flattened, for assertions. */
export function mechanical(d: Defects): string[] {
  return [
    ...d.notOrthogonal.map((x) => `not orthogonal: ${x}`),
    ...d.edgeThroughNode.map((x) => `edge through node: ${x}`),
    ...d.nodeOverlap.map((x) => `node overlap: ${x}`),
    ...d.labelCollisions.map((x) => `label collision: ${x}`),
    ...d.edgeOverlap.map((x) => `edge overlap: ${x}`),
    ...d.closeParallel.map((x) => `close parallel: ${x}`),
    ...d.closePorts.map((x) => `close ports: ${x}`),
    ...d.overflow.map((x) => `overflow: ${x}`),
  ];
}

/**
 * Edges that cross text (specs/decisions, "Defects owned by who can fix them"): a run through the box of a node's
 * text, another edge's label, a group's label, the title, subtitle, footnote or a
 * legend label. Like the checker, a line may graze a text box by 2 px.
 */
export function textCrossings(s: Scene): string[] {
  // A group's label and an edge's label no gutter could hold are the agent's: title-blocked and
  // label-blocked (specs/decisions, "A text the engine seats moves no node and no edge").
  const texts: { id: string; box: Rect; owner?: string }[] = [
    { id: "title", box: s.title.bbox },
    ...s.nodes.flatMap((n) => n.texts.map((t, i) => ({ id: `node ${n.id}#${i}`, box: t.bbox }))),
    ...(s.legend ?? []).map((it, i) => ({ id: `legend ${i}`, box: it.label.bbox })),
    ...(s.texts ?? []).map((t) => ({ id: `text ${t.id}`, box: t.rect })),
  ];
  if (s.subtitle) texts.push({ id: "subtitle", box: s.subtitle.bbox });
  if (s.note) texts.push({ id: "note", box: s.note.bbox });
  for (const e of s.edges) {
    if (e.label && e.blocked === undefined) {
      texts.push({ id: `label of ${e.id}`, box: e.label.bbox, owner: e.id });
    }
  }
  const out: string[] = [];
  for (const e of s.edges) {
    for (const t of texts) {
      if (t.owner === e.id) continue;
      const box = inflate(t.box, -2);
      if (box.w <= 0 || box.h <= 0) continue;
      if (segments(e.points).some((g) => segmentHitsRect(g, box))) out.push(`${e.id} x ${t.id}`);
    }
  }
  return out;
}

/** Nodes inside a group's frame that are not its members (specs/decisions, "Layers unseen, groups as systems", "Defects owned by who can fix them"). */
export function groupIntruders(s: Scene): string[] {
  const out: string[] = [];
  for (const g of s.groups ?? []) {
    for (const n of s.nodes) {
      if (!g.members.includes(n.id) && rectsOverlap(n.rect, g.rect)) out.push(`${n.id} in ${g.id}`);
    }
    for (const t of s.texts ?? []) {
      if (rectsOverlap(t.rect, g.rect)) out.push(`${t.id} in ${g.id}`);
    }
  }
  return out;
}

/** Every defect the engine owns, from the layout's own checks. */
export const engineOwned = (s: Scene) => [
  ...mechanical(defects(s)).filter((x) => !x.startsWith("overflow")),
  ...textCrossings(s).map((x) => `text crossing: ${x}`),
  ...groupIntruders(s).map((x) => `group intruder: ${x}`),
];
