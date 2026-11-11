// The SVG writer (DESIGNS.md, "The same file gives the same picture on any machine", specs/decisions, "Our own SVG writer"). Fixed element and attribute order, no
// timestamps, numbers with at most 2 decimals. Pure: no Node APIs.
//
// Draw order: background, bands, groups, bars, edges and their labels, the dots where edges
// merge, nodes and their texts, title, subtitle, legend, footnote. Layer layers are
// not drawn (specs/decisions, "Layers unseen, groups as systems").
// Nodes come after edges so that ports look clean.

import { badgeRect } from "../layout/badges.ts";
import type { NodeKind } from "../model/types.ts";
import type {
  PlacedText,
  Point,
  Rect,
  Scene,
  SceneBadge,
  SceneBand,
  SceneEdge,
  SceneGroup,
  SceneLegendItem,
  SceneNode,
} from "../scene.ts";
import { FONT_FAMILY } from "../text/faces.ts";
import { FRAME, TEXT } from "../theme/geometry.ts";
import { hasHead, type Paint, strokeLook } from "../theme/paint.ts";
import { meetOutline } from "../theme/shapes.ts";
import { PAINT } from "../theme/themes.ts";
import { markShape } from "./marks.ts";

/** At most 2 decimals, no trailing zeros, never "-0". */
export function num(v: number): string {
  const r = Math.round(v * 100) / 100;
  return r === 0 ? "0" : String(r);
}

// biome-ignore lint/suspicious/noControlCharactersInRegex: strips characters XML cannot hold
const XML_ILLEGAL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g;

export function escapeXml(s: string): string {
  return s
    .replace(XML_ILLEGAL, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function plain(t: PlacedText): string {
  return t.runs.map((r) => r.text).join("");
}

function texts(t: PlacedText, fill: string): string[] {
  return t.runs.map((r) => {
    const f = FONT_FAMILY[r.face];
    return (
      `<text x="${num(r.x)}" y="${num(r.y)}" font-family="${f.family}" font-size="${num(r.size)}" ` +
      `font-weight="${f.weight}" fill="${fill}" xml:space="preserve">${escapeXml(r.text)}</text>`
    );
  });
}

function rectAttrs(r: Rect): string {
  return `x="${num(r.x)}" y="${num(r.y)}" width="${num(r.w)}" height="${num(r.h)}"`;
}

function dashAttr(dash: string | undefined): string {
  return dash ? ` stroke-dasharray="${dash}"` : "";
}

function nodeShape(n: SceneNode, P: Paint): string[] {
  const p = P.node;
  const kind: { fill: string; stroke: string; dash?: string } = p.kinds[n.kind];
  const stroke = n.look?.border ?? kind.stroke;
  const fill = n.look?.fill ?? kind.fill;
  const sw = n.look?.borderWidth ?? p.strokeWidth;
  if (n.kind === "store") return cylinder(n.rect, fill, stroke, sw);
  if (n.kind === "initial" || n.kind === "final") {
    // A start is a filled dot; an end is a ring around a smaller dot.
    const rad = n.rect.w / 2;
    const cx = num(n.rect.x + rad);
    const cy = num(n.rect.y + rad);
    const out = [
      `<circle cx="${cx}" cy="${cy}" r="${num(rad)}" fill="${fill}" stroke="${stroke}" stroke-width="${num(sw)}"/>`,
    ];
    if (n.kind === "final") {
      out.push(`<circle cx="${cx}" cy="${cy}" r="${num(rad - 5)}" fill="${stroke}"/>`);
    }
    return out;
  }
  if (n.kind === "decision" || n.kind === "choice") {
    const r = n.rect;
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const d = `M${num(cx)} ${num(r.y)}L${num(r.x + r.w)} ${num(cy)}L${num(cx)} ${num(r.y + r.h)}L${num(r.x)} ${num(cy)}Z`;
    return [
      `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${num(sw)}"${dashAttr(kind.dash)}/>`,
    ];
  }
  // An actor and a terminal are pills; a state is rounder than a node (specs/decisions, "Every layered diagram type").
  const pill = n.kind === "actor" || n.kind === "terminal";
  const rx = pill ? n.rect.h / 2 : n.kind === "state" ? p.stateRadius : p.radius;
  return [
    `<rect ${rectAttrs(n.rect)} rx="${num(rx)}" fill="${fill}" stroke="${stroke}" stroke-width="${num(sw)}"${dashAttr(kind.dash)}/>`,
  ];
}

/**
 * A store is a cylinder inside its node: straight sides, an elliptical lid seen
 * from a little above, and the curved front of its bottom. The lid's back edge
 * touches the node top and the bottom's front edge the node bottom, so edges meet
 * the shape where they meet the node at its middle.
 */
function cylinder(
  r: Rect,
  fill: string,
  stroke: string,
  sw: number,
  ry: number = FRAME.storeLid,
): string[] {
  const hw = r.w / 2;
  const x0 = r.x;
  const x1 = r.x + r.w;
  const top = r.y + ry;
  const bottom = r.y + r.h - ry;
  const arc = (x: number, y: number, sweep: 0 | 1) =>
    `A${num(hw)} ${num(ry)} 0 0 ${sweep} ${num(x)} ${num(y)}`;
  const body =
    `M${num(x0)} ${num(top)}${arc(x1, top, 1)}L${num(x1)} ${num(bottom)}` +
    `${arc(x0, bottom, 1)}Z`;
  const lid = `M${num(x0)} ${num(top)}${arc(x1, top, 0)}`;
  return [
    `<path d="${body}" fill="${fill}" stroke="${stroke}" stroke-width="${num(sw)}"/>`,
    `<path d="${lid}" fill="none" stroke="${stroke}" stroke-width="${num(sw)}"/>`,
  ];
}

/** The head is a small filled triangle with its tip at `tip`, pointing along `dir`. */
function arrowHead(
  tip: Point,
  from: Point,
  fill: string,
  size: { length: number; halfWidth: number },
): { d: string; base: Point } | undefined {
  const dx = tip.x - from.x;
  const dy = tip.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return undefined;
  const ux = dx / len;
  const uy = dy / len;
  const l = Math.min(size.length, len);
  const bx = tip.x - ux * l;
  const by = tip.y - uy * l;
  const h = size.halfWidth;
  return {
    d:
      `<path d="M${num(tip.x)} ${num(tip.y)}L${num(bx - uy * h)} ${num(by + ux * h)}` +
      `L${num(bx + uy * h)} ${num(by - ux * h)}Z" fill="${fill}"/>`,
    base: { x: bx, y: by },
  };
}

/** Drops repeated points and points in the middle of a straight run. */
function simplify(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && last.x === p.x && last.y === p.y) continue;
    out.push({ x: p.x, y: p.y });
  }
  for (let i = out.length - 2; i > 0; i--) {
    const a = out[i - 1] as Point;
    const b = out[i] as Point;
    const c = out[i + 1] as Point;
    if ((a.x === b.x && b.x === c.x) || (a.y === b.y && b.y === c.y)) out.splice(i, 1);
  }
  return out;
}

/** Radius of the hop an edge makes over another where the two cross (specs/decisions, "Edges meet any side"). */
const HOP = 4;

/** The x where one horizontal stretch of an edge, at y, crosses another edge's vertical stretch. */
interface Hop {
  y: number;
  xs: number[];
}

/**
 * Where each edge's horizontal stretches cross another edge's vertical one (specs/decisions, "Edges meet any side").
 * The horizontal edge hops there, so that a crossing never reads as a join.
 */
function hopsOf(edges: SceneEdge[]): Map<string, Hop[]> {
  const across: { id: string; y: number; lo: number; hi: number }[] = [];
  const down: { id: string; x: number; lo: number; hi: number }[] = [];
  for (const e of edges) {
    const pts = simplify(e.points);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1] as Point;
      const b = pts[i] as Point;
      if (a.x === b.x)
        down.push({ id: e.id, x: a.x, lo: Math.min(a.y, b.y), hi: Math.max(a.y, b.y) });
      else if (a.y === b.y)
        across.push({ id: e.id, y: a.y, lo: Math.min(a.x, b.x), hi: Math.max(a.x, b.x) });
    }
  }
  const out = new Map<string, Hop[]>();
  for (const h of across) {
    const xs = down
      .filter((v) => v.id !== h.id && v.x > h.lo && v.x < h.hi && h.y > v.lo && h.y < v.hi)
      .map((v) => v.x);
    if (xs.length === 0) continue;
    const list = out.get(h.id) ?? [];
    list.push({ y: h.y, xs: [...new Set(xs)].sort((a, b) => a - b) });
    out.set(h.id, list);
  }
  return out;
}

/**
 * A straight run of a route, hopping over the crossings on it. Crossings closer
 * than a hop share one wider hop, and a crossing too near the run's ends for a
 * hop is drawn plain.
 */
function straight(from: Point, to: Point, hops: Hop[]): string {
  const end = `L${num(to.x)} ${num(to.y)}`;
  const on = from.y === to.y ? hops.find((h) => h.y === from.y) : undefined;
  if (on === undefined) return end;
  const dir = Math.sign(to.x - from.x);
  const xs = on.xs
    .filter((x) => (x - from.x) * dir > HOP + 1 && (to.x - x) * dir > HOP + 1)
    .sort((a, b) => (a - b) * dir);
  let d = "";
  for (let k = 0; k < xs.length; ) {
    let last = k;
    while (
      last + 1 < xs.length &&
      Math.abs((xs[last + 1] as number) - (xs[last] as number)) < 2 * HOP + 2
    )
      last++;
    const a = (xs[k] as number) - dir * HOP;
    const b = (xs[last] as number) + dir * HOP;
    // Over the top: clockwise when running right, anticlockwise when running left.
    d += `L${num(a)} ${num(from.y)}A${num(Math.abs(b - a) / 2)} ${num(HOP)} 0 0 ${dir > 0 ? 1 : 0} ${num(b)} ${num(from.y)}`;
    k = last + 1;
  }
  return d + end;
}

/** What a curved corner keeps clear of: nodes and labels, and every edge. */
interface Room {
  boxes: Rect[];
  edges: { id: string; a: Point; b: Point }[];
}

/** Least distance a curved corner keeps from a node, a label or another edge (specs/decisions, "Edges meet any side"). */
const CURVE_CLEAR = 4;

/** Whether the stretch a-b runs along the stretch c-d for some length. */
function sameStretch(a: Point, b: Point, c: Point, d: Point): boolean {
  if (a.x === b.x && c.x === d.x && a.x === c.x)
    return (
      Math.min(Math.max(a.y, b.y), Math.max(c.y, d.y)) -
        Math.max(Math.min(a.y, b.y), Math.min(c.y, d.y)) >
      0.5
    );
  if (a.y === b.y && c.y === d.y && a.y === c.y)
    return (
      Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x)) -
        Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x)) >
      0.5
    );
  return false;
}

/**
 * Whether the corner at p, rounded from a to b, keeps clear of every node, label and
 * edge, except the edges that run along its own two stretches, such as a trunk's.
 */
function clearCorner(
  id: string,
  prev: Point,
  p: Point,
  next: Point,
  a: Point,
  b: Point,
  room: Room,
): boolean {
  for (const t of [0.25, 0.5, 0.75]) {
    const u = 1 - t;
    const q = {
      x: u * u * a.x + 2 * u * t * p.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * p.y + t * t * b.y,
    };
    for (const r of room.boxes) {
      if (
        q.x > r.x - CURVE_CLEAR &&
        q.x < r.x + r.w + CURVE_CLEAR &&
        q.y > r.y - CURVE_CLEAR &&
        q.y < r.y + r.h + CURVE_CLEAR
      )
        return false;
    }
    for (const l of room.edges) {
      if (l.id === id || sameStretch(l.a, l.b, prev, p) || sameStretch(l.a, l.b, p, next)) continue;
      const x = Math.min(Math.max(q.x, Math.min(l.a.x, l.b.x)), Math.max(l.a.x, l.b.x));
      const y = Math.min(Math.max(q.y, Math.min(l.a.y, l.b.y)), Math.max(l.a.y, l.b.y));
      if (Math.hypot(q.x - x, q.y - y) < CURVE_CLEAR) return false;
    }
  }
  return true;
}

/**
 * A route as a path with corners rounded by a quadratic curve, hopping over
 * crossings. In the curved style a corner is as round as half of each of its two
 * stretches, halved while it would come near a node, a label or another edge, and
 * never less round than the orthogonal style (specs/decisions, "Edges meet any side").
 */
function roundedPath(pts: Point[], P: Paint, hops: Hop[] = [], room?: Room, id = ""): string {
  const first = pts[0] as Point;
  let d = `M${num(first.x)} ${num(first.y)}`;
  let at = first;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i] as Point;
    const prev = pts[i - 1] as Point;
    const next = pts[i + 1];
    if (!next) {
      d += straight(at, p, hops);
      break;
    }
    const inLen = Math.hypot(p.x - prev.x, p.y - prev.y);
    const outLen = Math.hypot(next.x - p.x, next.y - p.y);
    const ends = (r: number): [Point, Point] => [
      { x: p.x - ((p.x - prev.x) / inLen) * r, y: p.y - ((p.y - prev.y) / inLen) * r },
      { x: p.x + ((next.x - p.x) / outLen) * r, y: p.y + ((next.y - p.y) / outLen) * r },
    ];
    let r = Math.min(P.edge.cornerRadius, inLen / 2, outLen / 2);
    if (room !== undefined) {
      let round = Math.min(inLen / 2, outLen / 2);
      while (round > r && !clearCorner(id, prev, p, next, ...ends(round), room)) round /= 2;
      if (round > r) r = round;
    }
    const [{ x: ax, y: ay }, { x: bx, y: by }] = ends(r);
    d += `${straight(at, { x: ax, y: ay }, hops)}Q${num(p.x)} ${num(p.y)} ${num(bx)} ${num(by)}`;
    at = { x: bx, y: by };
  }
  return d;
}

/** Whether p lies on the route. */
function onRoute(pts: Point[], p: Point): boolean {
  return pts.some((a, i) => {
    const b = pts[i + 1];
    if (b === undefined) return false;
    if (a.x === b.x) return p.x === a.x && p.y >= Math.min(a.y, b.y) && p.y <= Math.max(a.y, b.y);
    return p.y === a.y && p.x >= Math.min(a.x, b.x) && p.x <= Math.max(a.x, b.x);
  });
}

/** Whether the straight stretch s-t runs along the route for some length. */
function alongRoute(pts: Point[], s: Point, t: Point): boolean {
  return pts.some((a, i) => {
    const b = pts[i + 1];
    if (b === undefined) return false;
    if (s.x === t.x && a.x === b.x && a.x === s.x)
      return (
        Math.min(Math.max(a.y, b.y), Math.max(s.y, t.y)) -
          Math.max(Math.min(a.y, b.y), Math.min(s.y, t.y)) >
        0.5
      );
    if (s.y === t.y && a.y === b.y && a.y === s.y)
      return (
        Math.min(Math.max(a.x, b.x), Math.max(s.x, t.x)) -
          Math.max(Math.min(a.x, b.x), Math.min(s.x, t.x)) >
        0.5
      );
    return false;
  });
}

/**
 * Where an edge leaves another it ran along, or joins one: a merge on purpose,
 * such as the branch of a trunk, which a dot marks (specs/decisions, "Edges meet any side").
 */
function joinsOf(edges: SceneEdge[]): { at: Point; edge: SceneEdge }[] {
  const routes = edges.map((e) => ({ e, pts: simplify(e.points) }));
  const out = new Map<string, { at: Point; edge: SceneEdge }>();
  for (const b of routes) {
    for (let i = 1; i < b.pts.length - 1; i++) {
      const p = b.pts[i] as Point;
      const before = b.pts[i - 1] as Point;
      const after = b.pts[i + 1] as Point;
      for (const a of routes) {
        if (a === b || !onRoute(a.pts, p)) continue;
        if (alongRoute(a.pts, before, p) !== alongRoute(a.pts, p, after))
          out.set(`${p.x},${p.y}`, { at: p, edge: b.e });
      }
    }
  }
  return [...out.values()];
}

/** Moves a route's end from its node's side onto the drawn outline (specs/decisions, "Every layered diagram type"). */
function ontoOutline(end: Point, next: Point, n: SceneNode | undefined): Point {
  return n === undefined ? end : meetOutline(n.kind, n.rect, end, next);
}

/** The edge stops at the arrowhead's base, if its kind has one (DESIGNS.md, "Looks are free, while shape and dash follow the type", specs/decisions, "Edges meet any side"). */
function edgeShapes(
  e: SceneEdge,
  nodes: Map<string, SceneNode>,
  P: Paint,
  hops: Hop[] = [],
  room?: Room,
): string[] {
  const paint = P.edge;
  const base: { stroke: string; dash?: string } = paint.kinds[e.kind];
  const kind = e.look?.color === undefined ? base : { ...base, stroke: e.look.color };
  const look = strokeLook(e.width, P);
  const pts = simplify(e.points);
  if (pts.length < 2) return [];
  pts[0] = ontoOutline(pts[0] as Point, pts[1] as Point, nodes.get(e.from));
  const last = pts.length - 1;
  pts[last] = ontoOutline(pts[last] as Point, pts[last - 1] as Point, nodes.get(e.to));
  const tip = pts[pts.length - 1] as Point;
  const head = hasHead(e.kind)
    ? arrowHead(tip, pts[pts.length - 2] as Point, kind.stroke, look.arrow)
    : undefined;
  if (head) pts[pts.length - 1] = head.base;
  // A two-way edge gets a second head at its start (specs/decisions, "Edges meet any side").
  const tail =
    e.both === true && hasHead(e.kind)
      ? arrowHead(pts[0] as Point, pts[1] as Point, kind.stroke, look.arrow)
      : undefined;
  if (tail) pts[0] = tail.base;
  const out = [
    `<path d="${roundedPath(pts, P, hops, room, e.id)}" fill="none" stroke="${kind.stroke}" stroke-width="${num(look.strokeWidth)}"${dashAttr(kind.dash)}/>`,
  ];
  if (head) out.push(head.d);
  if (tail) out.push(tail.d);
  return out;
}

/**
 * The outline of a node's shape in the small room of a legend sample (specs/decisions, "A legend sample is a small
 * swatch beside the agent's words"): the shape the kind draws on a node, as a box, a rounder box, a pill, a cylinder,
 * a diamond, a small diamond, a dot or a ring.
 */
function shapeSample(
  kind: NodeKind,
  r: Rect,
  fill: string,
  stroke: string,
  sw: number,
  dash: string | undefined,
): string[] {
  const paint = `fill="${fill}" stroke="${stroke}" stroke-width="${num(sw)}"`;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  if (kind === "store") return cylinder(r, fill, stroke, sw, FRAME.legendLid);
  if (kind === "initial" || kind === "final") {
    const rad = r.h / 2 - sw / 2;
    const out = [`<circle cx="${num(cx)}" cy="${num(cy)}" r="${num(rad)}" ${paint}/>`];
    if (kind === "final") {
      out.push(`<circle cx="${num(cx)}" cy="${num(cy)}" r="${num(rad / 2)}" fill="${stroke}"/>`);
    }
    return out;
  }
  if (kind === "decision" || kind === "choice") {
    // A choice is a small diamond: as wide as it is high.
    const hw = (kind === "choice" ? r.h : r.w) / 2;
    const d = `M${num(cx)} ${num(r.y)}L${num(cx + hw)} ${num(cy)}L${num(cx)} ${num(r.y + r.h)}L${num(cx - hw)} ${num(cy)}Z`;
    return [`<path d="${d}" ${paint}${dashAttr(dash)}/>`];
  }
  const rx = kind === "actor" || kind === "terminal" ? r.h / 2 : FRAME.legendRadius;
  return [`<rect ${rectAttrs(r)} rx="${num(rx)}" ${paint}${dashAttr(dash)}/>`];
}

function legendSample(item: SceneLegendItem, P: Paint): string[] {
  const { sample, rect } = item;
  if (sample.kind === "mark") return markShape({ mark: sample.mark, rect });
  if (sample.kind === "shape") {
    return shapeSample(
      sample.shape,
      rect,
      sample.fill,
      sample.stroke,
      sample.strokeWidth,
      sample.dash,
    );
  }
  if (sample.kind === "edge") {
    const y = rect.y + rect.h / 2;
    const x1 = rect.x;
    const x2 = rect.x + rect.w;
    const look = strokeLook(sample.width, P);
    const head = sample.head
      ? arrowHead({ x: x2, y }, { x: x1, y }, sample.stroke, look.arrow)
      : undefined;
    const end = head ? head.base.x : x2;
    const out = [
      `<path d="M${num(x1)} ${num(y)}L${num(end)} ${num(y)}" fill="none" stroke="${sample.stroke}" stroke-width="${num(look.strokeWidth)}"${dashAttr(sample.dash)}/>`,
    ];
    if (head) out.push(head.d);
    return out;
  }
  const dash = sample.kind === "frame" ? dashAttr(sample.dash) : "";
  return [
    `<rect ${rectAttrs(rect)} rx="${num(FRAME.legendRadius)}" fill="${sample.fill}" stroke="${sample.stroke}" stroke-width="${num(sample.strokeWidth)}"${dash}/>`,
  ];
}

function legendShapes(scene: Scene, P: Paint): string[] {
  const out: string[] = [];
  const f = scene.legendFrame;
  if (f !== undefined) {
    out.push(
      `<rect ${rectAttrs(f)} rx="${num(FRAME.legendFrameRadius)}" fill="${P.legend.fill}" stroke="${P.legend.stroke}" stroke-width="1"/>`,
    );
  }
  for (const item of scene.legend ?? []) {
    out.push(...legendSample(item, P), ...texts(item.label, P.text.legend));
  }
  return out;
}

/** A colour a share of the way from one #rrggbb colour to another. */
function mix(from: string, to: string, share: number): string {
  const channel = (c: string, k: number) => Number.parseInt(c.slice(1 + 2 * k, 3 + 2 * k), 16);
  const hex = [0, 1, 2].map((k) => {
    const v = Math.round(channel(from, k) + (channel(to, k) - channel(from, k)) * share);
    return v.toString(16).padStart(2, "0");
  });
  return `#${hex.join("")}`;
}

/**
 * A node inside a node is told apart by its fill (specs/decisions, "Every layered diagram type"): the group fill and the
 * background take turns by depth, or each level is a third of the way nearer the
 * border colour.
 */
function groupFill(g: SceneGroup, P: Paint): string {
  const depth = g.depth ?? 1;
  if (P.nesting === "shade") return mix(P.group.fill, P.group.stroke, (depth - 1) / 3);
  return depth % 2 === 0 ? P.background : P.group.fill;
}

function groupShapes(g: SceneGroup, P: Paint): string[] {
  const p = P.group;
  // A boundary's frame is dashed by its type, as an edge's line is (specs/decisions, "A group takes a type, and
  // `boundary` draws a dashed frame").
  const dash = dashAttr(g.kind === "boundary" ? P.boundary.dash : undefined);
  const out = [
    `<rect ${rectAttrs(g.rect)} rx="${num(p.radius)}" fill="${g.look?.fill ?? groupFill(g, P)}" stroke="${g.look?.border ?? p.stroke}" stroke-width="${num(g.look?.borderWidth ?? p.strokeWidth)}"${dash}/>`,
  ];
  // A group's ink, where it has one, is every text of its title (specs/decisions, "Every attribute of a style may be
  // set on the object itself"); the quieter parts stay quieter by their face.
  const ink = g.look?.color;
  for (const r of g.label.runs) {
    const light = FONT_FAMILY[r.face].weight < 600;
    out.push(
      ...texts(
        { ...g.label, runs: [r] },
        ink ?? (light ? P.text.groupLabelMuted : P.text.groupLabel),
      ),
    );
  }
  if (g.sublabel) out.push(...texts(g.sublabel, ink ?? P.text.groupLabelMuted));
  return out;
}

export function renderSvg(scene: Scene): string {
  // The scene carries its theme's paint (specs/decisions, "Themes and stylesheets"); a scene without one is the default theme.
  const P = scene.paint ?? PAINT;
  const w = num(scene.width);
  const h = num(scene.height);
  const out: string[] = [];
  const title = plain(scene.title) || "Diagram";
  const groups = scene.groups ?? [];
  const groupNames = groups.map((g) => g.label.runs[0]?.text ?? g.id).join(", ");
  const nodeWord = scene.nodes.length === 1 ? "node" : "nodes";
  const edgeWord = scene.edges.length === 1 ? "edge" : "edges";
  const lanes = scene.lanes ?? [];
  const laneNames = lanes.map((x) => plain(x.label) || x.id).join(", ");
  const desc =
    (lanes.length > 0 ? `Lanes: ${laneNames}. ` : "") +
    `Groups: ${groupNames || "none"}. ` +
    `${scene.nodes.length} ${nodeWord}, ${scene.edges.length} ${edgeWord}.`;

  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">`,
    `<title>${escapeXml(title)}</title>`,
    `<desc>${escapeXml(desc)}</desc>`,
    `<rect width="${w}" height="${h}" fill="${P.background}"/>`,
  );

  // Lanes lie behind everything else (specs/decisions, "Lanes run one way"); lanes side by side share a border.
  const lp = P.lane;
  for (const x of lanes) {
    const lane = `stroke="${x.look?.border ?? lp.stroke}" stroke-width="${num(x.look?.borderWidth ?? lp.strokeWidth)}"`;
    out.push(
      `<rect ${rectAttrs(x.rect)} rx="${num(lp.radius)}" fill="${x.look?.fill ?? lp.fill}" ${lane}/>`,
      `<rect ${rectAttrs(x.head)} rx="${num(lp.radius)}" fill="${lp.headFill}" ${lane}/>`,
      ...texts(x.label, x.look?.color ?? P.text.laneLabel),
    );
  }
  // A column's heading is text alone, in a lane's label colour (specs/decisions, "A column may carry a heading").
  for (const h of scene.headings ?? []) out.push(...texts(h.label, P.text.laneLabel));
  const bp = P.band;
  // A layer in a node's look takes a service node's paint and a node's label colour (specs/decisions, "A layer with no node as one bar").
  // A band with nodes lies behind the groups. A bar runs over them, with its name, so that it is whole across the picture
  // and a group's frame shows above and below it (specs/decisions, "A bar may cross a group").
  const bandShapes = (b: SceneBand): string[] => {
    const box = b.box === true ? P.node.kinds.service : undefined;
    return [
      `<rect${b.bar === true ? ' class="bar"' : ""} ${rectAttrs(b.rect)} rx="${num(box ? P.node.radius : bp.radius)}" fill="${box?.fill ?? bp.fill}" stroke="${box?.stroke ?? bp.stroke}" stroke-width="${num(box ? P.node.strokeWidth : bp.strokeWidth)}"/>`,
      ...(b.label === undefined
        ? []
        : texts(b.label, box ? P.text.nodeLabel : P.text.groupLabelMuted)),
    ];
  };
  for (const b of scene.bands ?? []) if (b.bar !== true) out.push(...bandShapes(b));
  for (const g of groups) out.push(...groupShapes(g, P));
  for (const b of scene.bands ?? []) if (b.bar === true) out.push(...bandShapes(b));
  // A wall is space (specs/decisions, "Walls as space"); a labelled one draws a dashed edge over the groups, under the edges.
  for (const wl of scene.walls ?? []) {
    if (wl.line !== undefined) {
      const { a, b } = wl.line;
      const across = a.y === b.y;
      // The pieces between the gaps it leaves around text.
      const pieces: [number, number][] = [];
      let from = across ? a.x : a.y;
      for (const [p, q] of wl.line.gaps ?? []) {
        if (p > from) pieces.push([from, p]);
        from = Math.max(from, q);
      }
      const to = across ? b.x : b.y;
      if (to > from) pieces.push([from, to]);
      for (const [p, q] of pieces) {
        const [x1, y1, x2, y2] = across ? [p, a.y, q, a.y] : [a.x, p, a.x, q];
        out.push(
          `<line x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}" stroke="${P.text.groupLabelMuted}" stroke-width="1" stroke-dasharray="6 4"/>`,
        );
      }
    }
    if (wl.label !== undefined) out.push(...texts(wl.label, P.text.groupLabelMuted));
  }

  const lb = P.edge.labelBackground;
  const byId = new Map(scene.nodes.map((n) => [n.id, n]));
  const hops = hopsOf(scene.edges);
  const room: Room | undefined =
    scene.lines === "round"
      ? {
          boxes: [
            ...scene.nodes.map((n) => n.rect),
            ...scene.edges.flatMap((e) => (e.label ? [e.label.bbox] : [])),
            ...scene.edges.flatMap((e) => (e.step ? [badgeRect(e.step)] : [])),
          ],
          edges: scene.edges.flatMap((e) => {
            const pts = simplify(e.points);
            return pts.slice(1).map((b, i) => ({ id: e.id, a: pts[i] as Point, b }));
          }),
        }
      : undefined;
  // What lies behind a point, for a label's patch and a badge's fill: the innermost node it
  // sits in, as nodes come outer first, or the page, each in the fill it is drawn with.
  const behindAt = (cx: number, cy: number): string => {
    const inGroup = groups.findLast(
      (g) =>
        cx >= g.rect.x && cx <= g.rect.x + g.rect.w && cy >= g.rect.y && cy <= g.rect.y + g.rect.h,
    );
    const onBand = (b: SceneBand) =>
      cx >= b.rect.x && cx <= b.rect.x + b.rect.w && cy >= b.rect.y && cy <= b.rect.y + b.rect.h;
    // A bar is drawn over the groups, so it is what lies behind a point on it.
    const onBar = (scene.bands ?? []).find((b) => b.bar === true && onBand(b));
    const inBand = onBar ?? (scene.bands ?? []).find(onBand);
    const inLane = lanes.findLast(
      (x) =>
        cx >= x.rect.x && cx <= x.rect.x + x.rect.w && cy >= x.rect.y && cy <= x.rect.y + x.rect.h,
    );
    return inGroup && onBar === undefined
      ? (inGroup.look?.fill ?? groupFill(inGroup, P))
      : inBand
        ? inBand.box === true
          ? P.node.kinds.service.fill
          : P.band.fill
        : inLane
          ? (inLane.look?.fill ?? P.lane.fill)
          : lb.fill;
  };
  for (const e of scene.edges) {
    out.push(...edgeShapes(e, byId, P, hops.get(e.id), room));
    if (e.label) {
      const b = e.label.bbox;
      const bg: Rect = {
        x: b.x - lb.padX,
        y: b.y - lb.padY,
        w: b.w + 2 * lb.padX,
        h: b.h + 2 * lb.padY,
      };
      const behind = behindAt(b.x + b.w / 2, b.y + b.h / 2);
      const line = e.labelLook;
      const border =
        line?.border === undefined
          ? ""
          : ` stroke="${line.border}" stroke-width="${num(line.borderWidth ?? P.edge.strokeWidth)}"`;
      out.push(
        `<rect ${rectAttrs(bg)} rx="${num(lb.radius)}" fill="${e.labelLook?.fill ?? behind}"${border}/>`,
        ...texts(e.label, e.labelLook?.color ?? P.text.edgeLabel),
      );
    }
  }

  // Steps (specs/decisions, "Step badges ride the edge"): a ring in the edge's colour, centred on the edge, that hides
  // the edge inside it, and the number in the labels' colour.
  for (const e of scene.edges) {
    if (e.step === undefined) continue;
    const b = e.step;
    out.push(
      `<circle cx="${num(b.x)}" cy="${num(b.y)}" r="${num(b.r)}" fill="${behindAt(b.x, b.y)}" stroke="${P.edge.kinds[e.kind].stroke}" stroke-width="${num(P.edge.strokeWidth)}"/>`,
      ...texts(b.label, P.text.edgeLabel),
    );
  }

  for (const j of joinsOf(scene.edges)) {
    const r = strokeLook(j.edge.width, P).strokeWidth + 1.5;
    out.push(
      `<circle cx="${num(j.at.x)}" cy="${num(j.at.y)}" r="${num(r)}" fill="${P.edge.kinds[j.edge.kind].stroke}"/>`,
    );
  }

  for (const n of scene.nodes) {
    out.push(...nodeShape(n, P));
    // A node's ink, where it has one, is its label and its sublabel alike (specs/decisions, "Every attribute of a
    // style may be set on the object itself"), so that a dark fill can take light text; the sublabel stays quieter by
    // its smaller and lighter face.
    for (const t of n.texts) {
      const quiet = t.role === "node-sublabel";
      out.push(...texts(t, n.look?.color ?? (quiet ? P.text.nodeSublabel : P.text.nodeLabel)));
    }
    for (const m of n.marks ?? []) out.push(...markShape(m));
  }

  // Texts (specs/decisions, "A text is the picture's own words, and a note is words about one object"): words alone, or in a box when a fill or a border of
  // their own draws one.
  for (const x of scene.texts ?? []) {
    if (x.boxed === true) {
      const l = x.look;
      const stroke =
        (l?.border !== undefined || (l?.borderWidth ?? 0) > 0) && l?.borderWidth !== 0
          ? ` stroke="${l?.border ?? P.band.stroke}" stroke-width="${num(l?.borderWidth ?? 1)}"`
          : "";
      out.push(
        `<rect ${rectAttrs(x.rect)} rx="${num(TEXT.radius)}" fill="${l?.fill ?? "none"}"${stroke}/>`,
      );
    }
    out.push(...texts(x.text, x.look?.color ?? P.text.text));
  }

  // Notes (specs/decisions, "Notes as callouts or footnotes"): a card and its dotted line, or a footnote's numbers; over the nodes,
  // so that a number on a node's corner shows.
  const muted = P.text.groupLabelMuted;
  const circle = (b: SceneBadge) => [
    `<circle cx="${num(b.x)}" cy="${num(b.y)}" r="${num(b.r)}" fill="${muted}"/>`,
    ...texts(b.label, P.background),
  ];
  for (const x of scene.notes ?? []) {
    if (x.link !== undefined) {
      const { a, b } = x.link;
      out.push(
        `<line x1="${num(a.x)}" y1="${num(a.y)}" x2="${num(b.x)}" y2="${num(b.y)}" stroke="${muted}" stroke-width="1" stroke-dasharray="2 3"/>`,
      );
    }
    if (x.card !== undefined) {
      out.push(
        `<rect ${rectAttrs(x.card)} rx="4" fill="${P.background}" stroke="${P.band.stroke}" stroke-width="1"/>`,
      );
    }
    if (x.mark !== undefined) out.push(...circle(x.mark));
    if (x.key !== undefined) out.push(...circle(x.key));
    out.push(...texts(x.text, P.text.note));
  }

  out.push(...texts(scene.title, P.text.title));
  if (scene.subtitle) out.push(...texts(scene.subtitle, P.text.subtitle));
  out.push(...legendShapes(scene, P));
  if (scene.note) out.push(...texts(scene.note, P.text.note));
  out.push("</svg>");
  return `${out.join("\n")}\n`;
}
