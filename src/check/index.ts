// Defect checker (specs/decisions, "Defects owned by who can fix them"). Pure: it reads the diagram, the scene and a
// measurer, and returns every mechanical flaw, in a deterministic order.

import { DEFECT_CODES, DEFECT_OWNER, type Defect } from "../errors.ts";
import {
  collinearOverlap,
  inset,
  length,
  pointNearRect,
  rectInside,
  rectsOverlap,
  type Segment,
  segmentCrossesRect,
  segmentsOf,
  toBorder,
  toRect,
  toSegment,
} from "../geometry.ts";
import { bendsOf, layout } from "../layout/index.ts";
import { arrowheads } from "../layout/seat/badge.ts";
import { addedLayer, placeSteps } from "../layout/steps.ts";
import type { Diagram } from "../model/objects/diagram.ts";
import { GROUP_TITLES, type GroupTitle } from "../model/objects/label.ts";
import { laneNodes } from "../model/objects/lane.ts";
import { entryId, legendOf } from "../model/objects/legend.ts";
import { isEmoji, MARK_SLOTS, markText } from "../model/objects/mark.ts";
import { wallAllows } from "../model/objects/wall.ts";
import type { PlacedText, Rect, Scene, SceneEdge } from "../scene.ts";
import type { Measurer } from "../text/types.ts";
import { GROUP, HEADING, NOTE, ROUTE, WALL } from "../theme/geometry.ts";
import { edgeStyle, hasHead, strokeLook } from "../theme/paint.ts";
import { textInside } from "../theme/shapes/index.ts";
import { PAINT, themeOf } from "../theme/themes.ts";
import {
  type Badged,
  type BadgeRoom,
  badgeBox,
  badgeTexts,
  bordersOf,
  crossingTargets,
  headingObstacles,
  type Labelled,
  labelObstacles,
  type Owned,
  otherLines,
  placedLabels,
  regionFrames,
  solidsOf,
} from "./boxes.ts";
import { neighbourEnds, portUse } from "./scene-facts.ts";

/** An edge may graze a node's rect by this much, at its ports. */
export const PORT_TOLERANCE = 4;
/** How far a text's box may reach under a corner mark before the mark covers it (specs/decisions, "Marks of any kind"). */
export const MARK_TEXT_SLACK = 3;
/** Two edges must share at least this much length to count as overlapping. */
export const MIN_SHARED_LENGTH = 8;
export const MAX_LABEL_LINES = 2;
export const MAX_SUBLABEL_LINES = 1;

/** Lines of a text count as one when their baselines agree to a hundredth of a pixel: a position is multiplied by this, rounded, and divided back. */
const LINE_SCALE = 100;

const r2 = (v: number): string => String(Math.round(v * LINE_SCALE) / LINE_SCALE);

function lineCount(t: PlacedText): number {
  return new Set(t.runs.map((r) => r2(r.y))).size;
}

/** What a node's text breaks, if anything: too many lines, or a box that runs out of the node's shape. */
function overflowOf(
  n: Scene["nodes"][number],
  t: PlacedText & { role?: string },
  fact: { label: string; sublabel?: string } | undefined,
): Found | undefined {
  const isSub = t.role === "node-sublabel";
  const max = isSub ? MAX_SUBLABEL_LINES : MAX_LABEL_LINES;
  const lines = lineCount(t);
  const field = isSub ? "sublabel" : "label";
  const found = (isSub ? fact?.sublabel : fact?.label) ?? "";
  if (lines > max)
    return { code: "overflow", elements: [n.id], field, found, facts: { lines, max } };
  if (!textInside(n.kind, n.rect, t.bbox))
    return { code: "overflow", elements: [n.id], field, found, facts: { lines } };
  return undefined;
}

function checkOverflow(diagram: Diagram, scene: Scene, out: Found[]): void {
  const texts = new Map<string, { label: string; sublabel?: string }>();
  for (const layer of diagram.layers) for (const n of layer.nodes) texts.set(n.id, n);
  for (const n of scene.nodes) {
    for (const t of n.texts) {
      const found = overflowOf(n, t, texts.get(n.id));
      if (found !== undefined) out.push(found);
    }
  }
}

/** A lane's label stays inside its header (specs/decisions, "Lanes run one way"). Layer lane headers are narrow, so a long label can run out below. */
function checkLaneLabels(scene: Scene, out: Found[]): void {
  for (const x of scene.lanes ?? []) {
    if (rectInside(x.label.bbox, x.head)) continue;
    out.push({
      code: "overflow",
      elements: [x.id],
      field: "label",
      found: x.label.runs.map((r) => r.text).join(" "),
      facts: {},
    });
  }
}

function checkNodeOverlap(scene: Scene, out: Found[]): void {
  const nodes = solidsOf(scene);
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i] as (typeof nodes)[number];
      const b = nodes[j] as (typeof nodes)[number];
      if (rectsOverlap(a.rect, b.rect)) {
        out.push({
          code: "node-overlap",
          elements: [a.id, b.id].sort(),
          facts: {},
        });
      }
    }
  }
}

/**
 * A mark must not cover text or another node (specs/decisions, "Marks of any kind"). A corner mark sticks out of its
 * node, so a long label or a close neighbour can meet it.
 */
function checkMarkCovers(scene: Scene, out: Found[]): void {
  for (const n of scene.nodes) {
    for (const mark of n.marks ?? []) {
      // A text's box is taller and wider than its ink, so a few pixels of it may meet a mark.
      if (n.texts.some((t) => rectsOverlap(inset(t.bbox, MARK_TEXT_SLACK), mark.rect))) {
        out.push({
          code: "mark-covers",
          elements: [n.id],
          field: "mark",
          found: mark.slot,
          facts: { is: "label" },
        });
      }
      for (const other of scene.nodes) {
        if (other.id === n.id || !rectsOverlap(other.rect, mark.rect)) continue;
        // The node with the mark first, then the node it covers.
        out.push({
          code: "mark-covers",
          elements: [n.id, other.id],
          field: "mark",
          found: mark.slot,
          facts: { is: "node" },
        });
      }
    }
  }
}

function checkEdgeThroughNode(scene: Scene, out: Found[]): void {
  for (const e of scene.edges) {
    const segs = segmentsOf(e.points);
    for (const n of solidsOf(scene)) {
      if (n.id === e.from || n.id === e.to) continue;
      const core = inset(n.rect, PORT_TOLERANCE);
      if (segs.some((s) => segmentCrossesRect(s, core))) {
        out.push({
          code: "edge-through-node",
          elements: [e.id, n.id],
          facts: {},
        });
      }
    }
  }
}

/** What one placed label lies on: a node, a text or a bar, or another edge's run. */
function checkLabelOn(scene: Scene, e: Labelled, solids: Owned[], out: Found[]): void {
  const box = e.label.bbox;
  for (const o of solids) {
    if (rectsOverlap(box, o.rect))
      out.push({ code: "label-collision", elements: [e.id, o.id], facts: { is: o.is } });
  }
  for (const o of scene.edges) {
    if (o.id !== e.id && segmentsOf(o.points).some((s) => segmentCrossesRect(s, box)))
      out.push({ code: "label-collision", elements: [e.id, o.id], facts: { is: "edge" } });
  }
}

function checkLabelCollision(scene: Scene, out: Found[]): void {
  // A label no gutter could hold is the agent's: label-blocked.
  const labelled = placedLabels(scene);
  const solids = labelObstacles(scene);
  for (const e of labelled) checkLabelOn(scene, e, solids, out);
  checkHeadingCollision(scene, out);
  for (let i = 0; i < labelled.length; i++) {
    for (let j = i + 1; j < labelled.length; j++) {
      const a = labelled[i] as Labelled;
      const b = labelled[j] as Labelled;
      if (rectsOverlap(a.label.bbox, b.label.bbox)) {
        out.push({
          code: "label-collision",
          elements: [a.id, b.id].sort(),
          facts: { is: "label" },
        });
      }
    }
  }
}

/**
 * A column's heading lies on no node, no other text, no note's card or badge and no lane's head
 * (specs/decisions, "Columns beside layers"). The layout keeps every text it seats later clear of
 * headings, so one that lies on another is the engine's. Edges near a heading are title-blocked.
 */
function checkHeadingCollision(scene: Scene, out: Found[]): void {
  const headings = scene.headings ?? [];
  if (headings.length === 0) return;
  const others = headingObstacles(scene);
  headings.forEach((h, i) => {
    for (const o of others) {
      if (rectsOverlap(h.label.bbox, o.rect)) {
        out.push({ code: "label-collision", elements: [h.id, o.id], facts: { is: "heading" } });
      }
    }
    for (const k of headings.slice(i + 1)) {
      if (rectsOverlap(h.label.bbox, k.label.bbox)) {
        out.push({
          code: "label-collision",
          elements: [h.id, k.id].sort(),
          facts: { is: "heading" },
        });
      }
    }
  });
}

/** How near a step's badge may come to anything else before it touches it (specs/decisions, "Step badges ride the edge"). */
export const STEP_CLEAR = 1;

/** The other edges a badge touches, by a run or by their own badge. */
function badgeOnEdges(scene: Scene, e: Badged, hit: (id: string, is: string) => void): void {
  const b = e.step;
  const c = { x: b.x, y: b.y };
  const near = b.r + STEP_CLEAR;
  for (const o of scene.edges) {
    if (o.id === e.id) continue;
    if (segmentsOf(o.points).some((s) => toSegment(c, s) < near)) hit(o.id, "edge");
    if (o.step && Math.hypot(o.step.x - b.x, o.step.y - b.y) < b.r + o.step.r + STEP_CLEAR) {
      hit(o.id, "step");
    }
  }
}

/** True when a badge touches its own edge's arrowheads: from the tip of each back along the edge. */
function badgeOnArrow(e: Badged, P: typeof PAINT): boolean {
  const b = e.step;
  const head = strokeLook(e.width, P).arrow.length;
  const heads = { start: e.both === true ? head : 0, end: hasHead(e.kind) ? head : 0 };
  return arrowheads(e.points, heads).some((s) => toSegment(b, s) < b.r + STEP_CLEAR);
}

/** Each element a badge touches, once for each sort it touches it as, with that sort. */
function badgeHits(scene: Scene, e: Badged, room: BadgeRoom, P: typeof PAINT): [string, string][] {
  const b = e.step;
  const c = { x: b.x, y: b.y };
  const near = b.r + STEP_CLEAR;
  const found = new Map<string, [string, string]>();
  const hit = (id: string, is: string) => {
    if (!found.has(`${id}\u0000${is}`)) found.set(`${id}\u0000${is}`, [id, is]);
  };
  for (const n of scene.nodes) if (toRect(c, n.rect) < near) hit(n.id, "node");
  badgeOnEdges(scene, e, hit);
  badgeInRoom(e, room, hit);
  if (badgeOnArrow(e, P)) hit(e.id, "arrow");
  return [...found.values()];
}

/** The texts, the lines that are not edges and the frames a badge touches. */
function badgeInRoom(e: Badged, room: BadgeRoom, hit: (id: string, is: string) => void): void {
  const b = e.step;
  const near = b.r + STEP_CLEAR;
  for (const t of room.texts) if (toRect(b, t.rect) < near) hit(t.id, t.is);
  for (const o of room.lines) if (toSegment(b, o.s) < near) hit(o.id, o.is);
  // An edge that ends at a group or a band meets its border there.
  for (const x of room.frames) {
    if (x.id !== e.from && x.id !== e.to && toBorder(b, x.rect) < near) hit(x.id, x.is);
  }
}

/**
 * A step's badge sits on its own edge, clear of every node, every other edge and its
 * hops, every text, every other badge, and the borders of groups and bands, as a label
 * keeps clear of them (specs/decisions, "Step badges ride the edge"). It never covers an arrowhead of its own edge. A lane's
 * divider may run under it, as under a label.
 */
function checkSteps(scene: Scene, out: Found[]): void {
  const P = scene.paint ?? PAINT;
  // A badge or label no gutter could hold is the agent's: label-blocked.
  const badges = scene.edges.filter((e): e is Badged => !!e.step && e.blocked === undefined);
  if (badges.length === 0) return;
  const room = { texts: badgeTexts(scene), lines: otherLines(scene), frames: regionFrames(scene) };
  for (const e of badges) {
    for (const [id, is] of badgeHits(scene, e, room, P)) {
      out.push({ code: "step-collision", elements: [e.id, id], facts: { is } });
    }
  }
}

/** An edge may graze a text box by this much before it counts as crossing it. */
export const TEXT_TOLERANCE = 2;

/** The four sides of a frame, as runs. */
function frameSides(r: Rect): Segment[] {
  const { x, y, w, h } = r;
  return segmentsOf([
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
    { x, y },
  ]);
}

/**
 * No edge run crosses any text: node labels, other edges' labels, group
 * labels, subtitle, note, title or legend. An edge's own label is exempt,
 * because its runs run next to it by design.
 */
function checkTextCrossing(scene: Scene, out: Found[]): void {
  const targets = crossingTargets(scene);
  for (const e of scene.edges) {
    const segs = segmentsOf(e.points);
    for (const t of targets) {
      if (t.owner === e.id) continue;
      const box = inset(t.text.bbox, TEXT_TOLERANCE);
      if (segs.some((s) => segmentCrossesRect(s, box))) {
        out.push({
          code: "text-crossing",
          elements: [e.id, t.id],
          facts: { is: t.is },
        });
      }
    }
  }
  checkLabelsOnBorders(scene, out);
}

/** The border of a group, a band or a lane is an edge too: no edge's placed label lies across it. */
function checkLabelsOnBorders(scene: Scene, out: Found[]): void {
  for (const g of bordersOf(scene)) {
    const sides = frameSides(g.rect);
    for (const e of scene.edges) {
      if (!e.label || e.blocked !== undefined) continue;
      const box = inset(e.label.bbox, TEXT_TOLERANCE);
      if (sides.some((s) => segmentCrossesRect(s, box))) {
        out.push({ code: "text-crossing", elements: [g.id, e.id], facts: { is: "edge" } });
      }
    }
  }
}

/** The edges other than `own` that pass through r. */
function edgesThrough(scene: Scene, r: Rect, own?: string): string[] {
  return scene.edges
    .filter((o) => o.id !== own && segmentsOf(o.points).some((s) => segmentCrossesRect(s, r)))
    .map((o) => o.id);
}

/** What lies across a blocked edge's label or badge: the other edges, then the borders of groups, bands and lanes. */
function acrossBlocked(scene: Scene, e: SceneEdge): string[] {
  const rect = e.label?.bbox ?? (e.step === undefined ? undefined : badgeBox(e.step));
  if (rect === undefined) return [];
  const box = inset(rect, TEXT_TOLERANCE);
  const borders = bordersOf(scene)
    .filter((g) => frameSides(g.rect).some((s) => segmentCrossesRect(s, box)))
    .map((g) => g.id);
  return [...edgesThrough(scene, box, e.id), ...borders];
}

/** An edge's label, or its step's badge, that no gutter of its path could hold clear of the other edges. */
function checkBlockedEdgeLabels(scene: Scene, out: Found[]): void {
  for (const e of scene.edges) {
    if (e.blocked === undefined) continue;
    out.push({
      code: "label-blocked",
      elements: [e.id, ...acrossBlocked(scene, e)],
      facts: { is: "edge", gutters: e.blocked },
    });
  }
}

/** A stated side the router could not take: it never takes another in its place. */
function checkUnmetSides(scene: Scene, out: Found[]): void {
  for (const e of scene.edges) {
    for (const u of e.unmet ?? []) {
      out.push({
        code: "side-blocked",
        elements: [e.id],
        facts: { place: `${u.end} ${u.stated}`, drawn: u.drawn },
      });
    }
  }
}

/** A fact stated to steer an edge that could not hold (specs/decisions, "An edge is steered by facts and never by coordinates"). */
function checkRefusedSteers(scene: Scene, out: Found[]): void {
  for (const e of scene.edges) {
    for (const code of e.refused ?? []) out.push({ code, elements: [e.id], facts: {} });
  }
}

/** A note's card with no place beside its target, at the first place anyway: the edges and nodes in its way there. */
function checkBlockedNotes(scene: Scene, out: Found[]): void {
  for (const x of scene.notes ?? []) {
    if (x.blocked !== true || x.card === undefined) continue;
    const box = inset(x.card, -NOTE.clear);
    const nodesIn = scene.nodes
      .filter((n) => n.id !== x.on && rectsOverlap(n.rect, box))
      .map((n) => n.id);
    out.push({
      code: "label-blocked",
      elements: [x.on, ...edgesThrough(scene, box, x.on), ...nodesIn],
      facts: { is: "note" },
    });
  }
}

/** A bar's label with no clear place: the edges across it. */
function checkBlockedBars(scene: Scene, out: Found[]): void {
  for (const b of scene.bands ?? []) {
    if (b.blocked !== true || b.label === undefined) continue;
    const box = inset(b.label.bbox, -GROUP.clear);
    out.push({
      code: "label-blocked",
      elements: [b.id, ...edgesThrough(scene, box)],
      facts: { is: "layer" },
    });
  }
}

/** A wall's label keeps its clearance from edges and nodes as the engine places it: those in its way when it cannot. */
function checkBlockedWalls(scene: Scene, out: Found[]): void {
  for (const w of scene.walls ?? []) {
    if (w.blocked !== true || w.label === undefined) continue;
    const box = inset(w.label.bbox, -WALL.labelClear);
    const nodesIn = scene.nodes.filter((n) => rectsOverlap(n.rect, box)).map((n) => n.id);
    out.push({
      code: "label-blocked",
      elements: [w.id, ...edgesThrough(scene, box), ...nodesIn],
      facts: { is: "wall" },
    });
  }
}

/**
 * An edge's label, or its step's badge, that no gutter of its path could hold clear of the
 * other edges, a wall's label that no place along its wall holds clear of the edges across
 * it, and a note's card with no place beside its target: no edge moves for it, so it lies
 * across them (specs/decisions, "Unreadable is refused and costly is reported"). The agent shortens or drops the text,
 * widens a node, changes layers, or makes the note a footnote; the engine never widens a node for
 * its edges (decided by the owner on 2026-10-17). The elements name the edge, the wall or the
 * note's target, then what lies across the text: edges, and for an edge's label the borders of
 * groups, bands and lanes, for a wall's label or a card nodes; the facts name the gutters a
 * edge's label tried.
 */
function checkLabelRoom(scene: Scene, out: Found[]): void {
  checkBlockedEdgeLabels(scene, out);
  checkUnmetSides(scene, out);
  checkRefusedSteers(scene, out);
  checkBlockedNotes(scene, out);
  checkBlockedBars(scene, out);
  checkBlockedWalls(scene, out);
}

/** A node that is not a member lies inside a group's border (specs/decisions, "Layers unseen, groups as systems"). */
function checkGroupIntruder(scene: Scene, out: Found[]): void {
  for (const g of scene.groups ?? []) {
    const members = new Set(g.members);
    for (const n of solidsOf(scene)) {
      if (members.has(n.id) || !rectsOverlap(n.rect, g.rect)) continue;
      out.push({
        code: "group-intruder",
        elements: [g.id, n.id],
        facts: {},
      });
    }
  }
}

/** Every node of a lane lies inside it, and no other node does (specs/decisions, "Lanes run one way"). */
function checkLaneStray(diagram: Diagram, scene: Scene, out: Found[]): void {
  for (const x of scene.lanes ?? []) {
    const members = new Set(laneNodes(diagram, x.id));
    for (const n of scene.nodes) {
      const member = members.has(n.id);
      if (member ? rectInside(n.rect, x.rect) : !rectsOverlap(n.rect, x.rect)) continue;
      out.push({
        code: "lane-stray",
        elements: [x.id, n.id],
        facts: { lane: member ? x.id : "none" },
      });
    }
  }
}

/** A note takes at most four lines at its width (specs/decisions, "Notes as callouts or footnotes"); the agent shortens it. */
function checkNotes(diagram: Diagram, measurer: Measurer, out: Found[]): void {
  const style = themeOf(diagram).type.note;
  for (const x of diagram.notes ?? []) {
    const lines = measurer.wrap(x.text, style, NOTE.wrap).length;
    if (lines <= NOTE.maxLines) continue;
    out.push({
      code: "overflow",
      elements: [x.on],
      field: "note",
      found: x.text,
      facts: { lines, max: NOTE.maxLines },
    });
  }
}

/**
 * No edge passes through a wall's space unless the wall allows it (specs/decisions, "Walls as space"). An edge
 * between the two sides is refused before layout; this finds the others.
 */
function checkWalls(diagram: Diagram, scene: Scene, out: Found[]): void {
  const edges = new Map(diagram.edges.map((e) => [e.id, e]));
  for (const sw of scene.walls ?? []) {
    const wall = diagram.walls?.find((w) => w.id === sw.id);
    if (wall === undefined) continue;
    for (const e of scene.edges) {
      const fact = edges.get(e.id);
      if (fact === undefined || wallAllows(diagram, wall, fact)) continue;
      if (!segmentsOf(e.points).some((s) => segmentCrossesRect(s, sw.rect))) continue;
      out.push({
        code: "wall-crossed",
        elements: [e.id, sw.id],
        facts: {},
      });
    }
  }
}

function sharedEndpoints(a: SceneEdge, b: SceneEdge): string[] {
  return [a.from, a.to].filter((id) => id === b.from || id === b.to);
}

/**
 * The router draws a fan-out of unlabelled edges in one edge style from one node as a
 * bundle: one trunk that branches (specs/decisions, "Our own gap router"). Its members share runs on purpose, and
 * a reader loses nothing, since they carry no label and look the same.
 */
function isBus(a: SceneEdge, b: SceneEdge): boolean {
  return a.from === b.from && edgeStyle(a.kind) === edgeStyle(b.kind) && !a.label && !b.label;
}

/** The longest run two edges share, of at least MIN_SHARED_LENGTH, that does not end near a node they share. */
function worstShared(a: SceneEdge, b: SceneEdge, shared: Rect[]): Segment | undefined {
  let worst: Segment | undefined;
  for (const s of segmentsOf(a.points)) {
    for (const t of segmentsOf(b.points)) {
      const o = collinearOverlap(s, t);
      if (!o || length(o) < MIN_SHARED_LENGTH) continue;
      const nearShared = shared.some(
        (r) => pointNearRect(o.a, r, PORT_TOLERANCE) || pointNearRect(o.b, r, PORT_TOLERANCE),
      );
      if (!nearShared && (!worst || length(o) > length(worst))) worst = o;
    }
  }
  return worst;
}

function checkEdgeOverlap(scene: Scene, out: Found[]): void {
  const rects = new Map(scene.nodes.map((n) => [n.id, n.rect]));
  const edges = scene.edges;
  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      const a = edges[i] as SceneEdge;
      const b = edges[j] as SceneEdge;
      if (isBus(a, b)) continue;
      const shared = sharedEndpoints(a, b)
        .map((id) => rects.get(id))
        .filter((r): r is Rect => !!r);
      const worst = worstShared(a, b, shared);
      if (worst) {
        out.push({
          code: "edge-overlap",
          elements: [a.id, b.id].sort(),
          facts: { shared: Math.round(length(worst)) },
        });
      }
    }
  }
}

/**
 * An edge between nodes in neighbouring layers, from the upper one's bottom into the lower
 * one's top, that bends although each of its ports lies within the other node's side:
 * one x would have served both ends (specs/decisions, "Who chose is punished"). The edges of a bundle share a port and bend
 * where they part, by design.
 */
function checkNeedlessBend(scene: Scene, out: Found[]): void {
  const layerAt = new Map(scene.layers.map((l, i) => [l.id, i]));
  const nodes = new Map(scene.nodes.map((n) => [n.id, n]));
  const shared = portUse(scene);
  const inset = ROUTE.portMin / 2 + 2;
  const within = (x: number, r: Rect) => x >= r.x + inset - 1 && x <= r.x + r.w - inset + 1;
  for (const e of scene.edges) {
    const ends = neighbourEnds(e, nodes, layerAt, shared);
    if (ends === undefined) continue;
    const [up, low] = ends;
    const upRect = up.node.rect;
    const lowRect = low.node.rect;
    if (Math.abs(up.port.y - (upRect.y + upRect.h)) > 2 || Math.abs(low.port.y - lowRect.y) > 2)
      continue;
    if (!within(up.port.x, lowRect) || !within(low.port.x, upRect)) continue;
    const bends = bendsOf(e.points);
    if (bends === 0) continue;
    out.push({ code: "needless-bend", elements: [e.id], facts: { count: bends } });
  }
}

/** A text the diagram states, with its element and field, and whether it wraps, which keeps a stated break. */
interface Stated {
  id: string;
  field: string;
  text: string | undefined;
  wraps?: true;
}

/** The texts of the layers and their nodes: each layer's label, each node's label and sublabel, and each plain-text mark. */
function layerTexts(diagram: Diagram): Stated[] {
  const out: Stated[] = [];
  for (const layer of diagram.layers) {
    if (!addedLayer(layer.id)) out.push({ id: layer.id, field: "label", text: layer.label });
    for (const n of layer.nodes) {
      out.push({ id: n.id, field: "label", text: n.label, wraps: true });
      out.push({ id: n.id, field: "sublabel", text: n.sublabel, wraps: true });
      for (const slot of MARK_SLOTS) {
        const mark = n.marks?.[slot];
        // An emoji is drawn as a picture, so only plain text needs the fonts.
        const text = mark === undefined ? undefined : markText(mark);
        if (text !== undefined && !isEmoji(text)) out.push({ id: n.id, field: "mark", text });
      }
    }
  }
  return out;
}

/** The texts of the regions: each group's label and sublabel, and each lane's label. */
function regionTexts(diagram: Diagram): Stated[] {
  return [
    ...(diagram.groups ?? []).flatMap((g) => [
      { id: g.id, field: "label", text: g.label },
      { id: g.id, field: "sublabel", text: g.sublabel },
    ]),
    ...(diagram.lanes ?? []).map(
      (x): Stated => ({ id: x.id, field: "label", text: x.label, wraps: true }),
    ),
  ];
}

/**
 * Every text the diagram states that the picture draws: its title, subtitle and caption, the regions' labels, the
 * legend's words, the layers and nodes, the edges' labels, the walls' labels (specs/decisions, "Walls as space"), the
 * notes (specs/decisions, "Notes as callouts or footnotes") and the texts.
 */
function statedTexts(diagram: Diagram): Stated[] {
  return [
    { id: "title", field: "title", text: diagram.title },
    { id: "subtitle", field: "subtitle", text: diagram.subtitle, wraps: true },
    { id: "caption", field: "caption", text: diagram.caption, wraps: true },
    ...regionTexts(diagram),
    ...legendOf(diagram.legend).map((e) => ({
      id: `legend-${entryId(e.sort, e.id)}`,
      field: "text",
      text: e.text,
    })),
    ...layerTexts(diagram),
    ...diagram.edges.map((e): Stated => ({ id: e.id, field: "label", text: e.label, wraps: true })),
    ...(diagram.walls ?? []).map((w) => ({ id: w.id, field: "label", text: w.label })),
    ...(diagram.notes ?? []).map(
      (x): Stated => ({ id: x.on, field: "note", text: x.text, wraps: true }),
    ),
    ...(diagram.texts ?? []).map(
      (x): Stated => ({ id: x.id, field: "text", text: x.text, wraps: true }),
    ),
  ];
}

function checkMissingGlyphs(diagram: Diagram, m: Measurer, out: Found[]): void {
  for (const { id, field, text, wraps } of statedTexts(diagram)) {
    if (!text) continue;
    // A text that wraps keeps a stated break (specs/decisions, "An agent sets a label's breaks and its alignment").
    const missing = m.missingGlyphs(wraps ? text.replaceAll("\n", "") : text);
    if (missing.length === 0) continue;
    out.push({
      code: "missing-glyph",
      elements: [id],
      field,
      found: text,
      facts: { chars: missing },
    });
  }
}

/** The edges that pass a group's label or its sublabel nearer than the engine keeps its own edges, by id. */
export function acrossTitle(scene: Scene, id: string): string[] {
  const g = scene.groups?.find((x) => x.id === id);
  if (g === undefined) return [];
  const boxes = [g.label, ...(g.sublabel ? [g.sublabel] : [])].map((t) =>
    inset(t.bbox, -GROUP.labelClear),
  );
  return scene.edges
    .filter((e) => segmentsOf(e.points).some((s) => boxes.some((b) => segmentCrossesRect(s, b))))
    .map((e) => e.id);
}

/** The edges within HEADING.clear of a column's heading, by id (specs/decisions, "Columns beside layers"). */
export function acrossHeading(scene: Scene, id: string): string[] {
  const h = scene.headings?.find((x) => x.id === id);
  if (h === undefined) return [];
  const box = inset(h.label.bbox, -HEADING.clear);
  return scene.edges
    .filter((e) => segmentsOf(e.points).some((s) => segmentCrossesRect(s, box)))
    .map((e) => e.id);
}

/** How a check runs: `places: false` leaves out the places clear of edges that a blocked title lists, each of which takes a layout. */
export interface CheckOptions {
  places?: boolean;
}

/**
 * A label at a place the agent stated moves no edge and no node, so an edge across it is the
 * agent's to fix: another place, or none (specs/decisions, "A region's label sits at a fraction of a side").
 * The facts name the places where no edge would come near it.
 */
function checkTitles(
  facts: Diagram,
  scene: Scene,
  measurer: Measurer,
  options: CheckOptions,
  out: Found[],
): void {
  // A column's heading moves no edge either: the agent moves a node, removes the edge, or sets the heading elsewhere.
  for (const column of facts.columns ?? []) {
    const acrossEdges = acrossHeading(scene, column.id);
    if (acrossEdges.length === 0) continue;
    out.push({ code: "title-blocked", elements: [column.id, ...acrossEdges], facts: {} });
  }
  for (const group of facts.groups ?? []) {
    const place = group.titleAt;
    const acrossEdges = acrossTitle(scene, group.id);
    if (acrossEdges.length === 0) continue;
    // Each place is a layout of its own.
    const clear = options.places === false ? undefined : clearTitles(facts, group.id, measurer);
    out.push({
      code: "title-blocked",
      elements: [group.id, ...acrossEdges],
      facts: {
        ...(place === undefined ? {} : { place: titleWords(place) }),
        ...(clear === undefined ? {} : { clear }),
      },
    });
  }
}

/** A group's title place in words: `<at> <side> <place>`. */
function titleWords(p: GroupTitle): string {
  return `${p.at} ${p.side} ${p.place}`;
}

/** The places for a group's title, other than its own, where no edge would come near it: each a layout of its own. */
function clearTitles(facts: Diagram, id: string, measurer: Measurer): string[] {
  const place = facts.groups?.find((g) => g.id === id)?.titleAt;
  const at = (p: GroupTitle): Diagram => ({
    ...facts,
    groups: (facts.groups ?? []).map((g) => (g.id === id ? { ...g, titleAt: p } : g)),
  });
  return GROUP_TITLES.filter(
    (p) =>
      (place === undefined || titleWords(p) !== titleWords(place)) &&
      acrossTitle(layout(at(p), measurer), id).length === 0,
  ).map(titleWords);
}

/**
 * A bar runs over the groups it crosses, and covers no title: a group's title in a side strip runs the whole height of
 * the group, so a bar between its layers can meet it, and no title moves for a bar. The agent places the title elsewhere
 * or moves the layer (specs/decisions, "A layer with no node as one bar").
 */
function checkBarsAcross(scene: Scene, out: Found[]): void {
  for (const b of scene.bands ?? []) {
    if (b.bar !== true) continue;
    for (const g of scene.groups ?? []) {
      const titles = [g.label, ...(g.sublabel ? [g.sublabel] : [])];
      if (!titles.some((t) => rectsOverlap(t.bbox, b.rect))) continue;
      out.push({
        code: "bar-in-group",
        elements: [b.id, g.id],
        facts: { layer: b.id, group: g.id },
      });
    }
  }
}

/** The order of two strings: -1, 0 or 1. */
function compare(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/** A defect before its owner is filled in from its code. */
type Found = Omit<Defect, "owner">;

/**
 * Every defect, agent-owned and engine-owned, in a deterministic order (specs/decisions, "Defects owned by who can fix them").
 * With `places: false`, a blocked title does not list the places clear of edges, each of which takes a layout: for the
 * write path, which only asks which defects a diagram has while it finds where one comes from.
 */
export function check(
  facts: Diagram,
  scene: Scene,
  measurer: Measurer,
  options: CheckOptions = {},
): Defect[] {
  // Nodes placed by steps are checked in the layers they are drawn in (specs/decisions, "Steps from another node").
  const diagram = placeSteps(facts).d;
  const out: Found[] = [];
  checkOverflow(diagram, scene, out);
  checkLaneLabels(scene, out);
  checkNodeOverlap(scene, out);
  checkMarkCovers(scene, out);
  checkEdgeThroughNode(scene, out);
  checkLabelCollision(scene, out);
  checkSteps(scene, out);
  checkEdgeOverlap(scene, out);
  checkNeedlessBend(scene, out);
  checkTextCrossing(scene, out);
  checkLabelRoom(scene, out);
  checkGroupIntruder(scene, out);
  checkLaneStray(diagram, scene, out);
  checkWalls(diagram, scene, out);
  checkTitles(facts, scene, measurer, options, out);
  checkBarsAcross(scene, out);
  checkNotes(diagram, measurer, out);
  checkMissingGlyphs(diagram, measurer, out);
  const order = (d: Found): number => DEFECT_CODES.indexOf(d.code);
  return out
    .sort(
      (a, b) =>
        order(a) - order(b) ||
        compare(a.elements.join("\u0000"), b.elements.join("\u0000")) ||
        compare(
          `${a.field ?? ""}\u0000${a.found ?? ""}`,
          `${b.field ?? ""}\u0000${b.found ?? ""}`,
        ) ||
        compare(JSON.stringify(a.facts), JSON.stringify(b.facts)),
    )
    .map((d) => ({
      code: d.code,
      owner: DEFECT_OWNER[d.code],
      elements: d.elements,
      ...(d.field !== undefined ? { field: d.field } : {}),
      ...(d.found !== undefined ? { found: d.found } : {}),
      facts: d.facts,
    }));
}
