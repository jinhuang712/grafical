// Defect checker (specs/decisions, "Defects owned by who can fix them"). Pure: it reads the diagram, the scene and a
// measurer, and returns every mechanical flaw, in a deterministic order.

import { DEFECT_CODES, DEFECT_OWNER, type Defect } from "../errors.ts";
import { bendsOf, layout } from "../layout/index.ts";
import { arrowheads } from "../layout/seat/badge.ts";
import { addedLayer, placeSteps } from "../layout/steps.ts";

import type { Diagram } from "../model/objects/diagram.ts";
import { GROUP_TITLES, type GroupTitle } from "../model/objects/label.ts";
import { laneNodes } from "../model/objects/lane.ts";
import { entryId, legendOf } from "../model/objects/legend.ts";
import { MARK_SLOTS, markText } from "../model/objects/mark.ts";
import { wallAllows } from "../model/objects/wall.ts";
import { isEmoji } from "../render/mark.ts";
import type { PlacedText, Rect, Scene, SceneBadge, SceneEdge } from "../scene.ts";
import type { Measurer } from "../text/types.ts";
import { GROUP, HEADING, NOTE, ROUTE, WALL } from "../theme/geometry.ts";
import { edgeStyle, hasHead, strokeLook } from "../theme/paint.ts";
import { textInside } from "../theme/shapes/index.ts";
import { PAINT, themeOf } from "../theme/themes.ts";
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
} from "./geometry.ts";

/** Text must stay this far inside its node's rect, left and right. */
export const NODE_PADDING = 8;
/**
 * Text must stay this far inside its node's rect, top and bottom. It is smaller
 * than the side padding because a text bbox is an edge node: it already includes
 * the fonts' ascent and descent, which reach well beyond the visible letters.
 */
export const NODE_PADDING_Y = 4;
/** An edge may graze a node's rect by this much, at its ports. */
export const PORT_TOLERANCE = 4;
/** How far a text's node may reach under a corner mark before the mark covers it (specs/decisions, "Marks of any kind"). */
export const MARK_TEXT_SLACK = 3;
/** Two edges must share at least this much length to count as overlapping. */
export const MIN_SHARED_LENGTH = 8;
export const MAX_LABEL_LINES = 2;
export const MAX_SUBLABEL_LINES = 1;

const r2 = (v: number): string => String(Math.round(v * 100) / 100);

function lineCount(t: PlacedText): number {
  return new Set(t.runs.map((r) => r2(r.y))).size;
}

function checkOverflow(diagram: Diagram, scene: Scene, out: Found[]): void {
  const texts = new Map<string, { label: string; sublabel?: string }>();
  for (const layer of diagram.layers) for (const n of layer.nodes) texts.set(n.id, n);
  for (const n of scene.nodes) {
    for (const t of n.texts) {
      const isSub = t.role === "node-sublabel";
      const max = isSub ? MAX_SUBLABEL_LINES : MAX_LABEL_LINES;
      const lines = lineCount(t);
      const field = isSub ? "sublabel" : "label";
      const found = (isSub ? texts.get(n.id)?.sublabel : texts.get(n.id)?.label) ?? "";
      if (lines > max) {
        out.push({ code: "overflow", elements: [n.id], field, found, facts: { lines, max } });
      } else if (!textInside(n.kind, n.rect, t.bbox)) {
        out.push({ code: "overflow", elements: [n.id], field, found, facts: { lines } });
      }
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

/** What takes room in the drawing as a node does: the nodes, and the texts (specs/decisions, "A text is the picture's own words, and a note is words about one object"). */
function solidsOf(scene: Scene): { id: string; rect: Rect }[] {
  return [
    ...scene.nodes.map((n) => ({ id: n.id, rect: n.rect })),
    ...(scene.texts ?? []).map((t) => ({ id: t.id, rect: t.rect })),
  ];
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
      // A text's node is taller and wider than its ink, so a few pixels of it may meet a mark.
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

function checkLabelCollision(scene: Scene, out: Found[]): void {
  // A label no gutter could hold is the agent's: label-blocked.
  const labelled = scene.edges.filter(
    (e): e is SceneEdge & { label: PlacedText } => !!e.label && e.blocked === undefined,
  );
  for (const e of labelled) {
    const box = e.label.bbox;
    for (const n of scene.nodes) {
      if (rectsOverlap(box, n.rect)) {
        out.push({
          code: "label-collision",
          elements: [e.id, n.id],
          facts: { is: "node" },
        });
      }
    }
    for (const x of scene.texts ?? []) {
      if (rectsOverlap(box, x.rect)) {
        out.push({ code: "label-collision", elements: [e.id, x.id], facts: { is: "text" } });
      }
    }
    for (const o of scene.edges) {
      if (o.id === e.id) continue;
      if (segmentsOf(o.points).some((s) => segmentCrossesRect(s, box))) {
        out.push({
          code: "label-collision",
          elements: [e.id, o.id],
          facts: { is: "edge" },
        });
      }
    }
  }
  checkHeadingCollision(scene, out);
  for (let i = 0; i < labelled.length; i++) {
    for (let j = i + 1; j < labelled.length; j++) {
      const a = labelled[i] as SceneEdge & { label: PlacedText };
      const b = labelled[j] as SceneEdge & { label: PlacedText };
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
 * (specs/decisions, "A column may carry a heading"). The layout keeps every text it seats later clear of
 * headings, so one that lies on another is the engine's. Edges near a heading are title-blocked.
 */
function checkHeadingCollision(scene: Scene, out: Found[]): void {
  const headings = scene.headings ?? [];
  if (headings.length === 0) return;
  const others: { id: string; rect: Rect }[] = solidsOf(scene);
  for (const e of scene.edges) {
    if (e.label && e.blocked === undefined) others.push({ id: e.id, rect: e.label.bbox });
    if (e.step) {
      const b = e.step;
      others.push({ id: e.id, rect: { x: b.x - b.r, y: b.y - b.r, w: 2 * b.r, h: 2 * b.r } });
    }
  }
  for (const g of scene.groups ?? []) {
    others.push({ id: g.id, rect: g.label.bbox });
    if (g.sublabel) others.push({ id: g.id, rect: g.sublabel.bbox });
  }
  for (const b of scene.bands ?? []) if (b.label) others.push({ id: b.id, rect: b.label.bbox });
  for (const x of scene.lanes ?? []) others.push({ id: x.id, rect: x.head });
  for (const w of scene.walls ?? [])
    if (w.label && w.blocked !== true) others.push({ id: w.id, rect: w.label.bbox });
  for (const x of scene.notes ?? []) {
    others.push({ id: x.on, rect: x.card ?? x.text.bbox });
    for (const b of [x.mark, x.key])
      if (b)
        others.push({ id: x.on, rect: { x: b.x - b.r, y: b.y - b.r, w: 2 * b.r, h: 2 * b.r } });
  }
  for (const [id, t] of [
    ["subtitle", scene.subtitle],
    ["note", scene.note],
    ["title", scene.title],
  ] as const)
    if (t) others.push({ id, rect: t.bbox });
  for (const [i, item] of (scene.legend ?? []).entries())
    others.push({ id: `legend-${i}`, rect: item.label.bbox });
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

/**
 * A step's badge sits on its own edge, clear of every node, every other edge and its
 * hops, every text, every other badge, and the borders of groups and bands, as a label
 * keeps clear of them (specs/decisions, "Step badges ride the edge"). It never covers an arrowhead of its own edge. A lane's
 * divider may run under it, as under a label.
 */
function checkSteps(scene: Scene, out: Found[]): void {
  const P = scene.paint ?? PAINT;
  // A badge or label no gutter could hold is the agent's: label-blocked.
  const badges = scene.edges.filter(
    (e): e is SceneEdge & { step: SceneBadge } => !!e.step && e.blocked === undefined,
  );
  if (badges.length === 0) return;
  // Each text, with the element it belongs to and what that element is.
  const texts: { id: string; is: string; rect: Rect }[] = [];
  for (const n of scene.nodes) {
    for (const t of n.texts) texts.push({ id: n.id, is: "node", rect: t.bbox });
    for (const mk of n.marks ?? []) texts.push({ id: n.id, is: "mark", rect: mk.rect });
  }
  for (const e of scene.edges)
    if (e.label && e.blocked === undefined)
      texts.push({ id: e.id, is: "label", rect: e.label.bbox });
  for (const x of scene.texts ?? []) texts.push({ id: x.id, is: "text", rect: x.rect });
  for (const g of scene.groups ?? []) {
    texts.push({ id: g.id, is: "group", rect: g.label.bbox });
    if (g.sublabel) texts.push({ id: g.id, is: "group", rect: g.sublabel.bbox });
  }
  for (const b of scene.bands ?? [])
    if (b.label) texts.push({ id: b.id, is: "layer", rect: b.label.bbox });
  for (const x of scene.lanes ?? []) texts.push({ id: x.id, is: "lane", rect: x.head });
  for (const w of scene.walls ?? [])
    if (w.label && w.blocked !== true) texts.push({ id: w.id, is: "wall", rect: w.label.bbox });
  for (const x of scene.notes ?? []) {
    if (x.blocked === true) continue;
    texts.push({ id: x.on, is: "note", rect: x.card ?? x.text.bbox });
    for (const b of [x.mark, x.key]) {
      if (b)
        texts.push({
          id: x.on,
          is: "note",
          rect: { x: b.x - b.r, y: b.y - b.r, w: 2 * b.r, h: 2 * b.r },
        });
    }
  }
  const named: [string, PlacedText | undefined][] = [
    ["subtitle", scene.subtitle],
    ["note", scene.note],
    ["title", scene.title],
  ];
  for (const [id, t] of named) if (t) texts.push({ id, is: id, rect: t.bbox });
  for (const [i, item] of (scene.legend ?? []).entries()) {
    texts.push({ id: `legend-${i}`, is: "legend", rect: item.label.bbox });
  }
  // Lines that are not edges: a labelled wall's divider and a callout's dotted line.
  const others: { id: string; is: string; s: Segment }[] = [];
  for (const w of scene.walls ?? []) if (w.line) others.push({ id: w.id, is: "wall", s: w.line });
  for (const x of scene.notes ?? []) {
    if (x.link && x.blocked !== true) others.push({ id: x.on, is: "note", s: x.link });
  }
  const borders = [
    ...(scene.groups ?? []).map((g) => ({ id: g.id, is: "group", rect: g.rect })),
    ...(scene.bands ?? []).map((b) => ({ id: b.id, is: "layer", rect: b.rect })),
  ];

  for (const e of badges) {
    const b = e.step;
    const c = { x: b.x, y: b.y };
    const near = b.r + STEP_CLEAR;
    const found = new Map<string, string>();
    const hit = (id: string, is: string) => {
      if (!found.has(`${id}\u0000${is}`)) found.set(`${id}\u0000${is}`, is);
    };
    for (const n of scene.nodes) if (toRect(c, n.rect) < near) hit(n.id, "node");
    for (const o of scene.edges) {
      if (o.id === e.id) continue;
      if (segmentsOf(o.points).some((s) => toSegment(c, s) < near)) hit(o.id, "edge");
      if (o.step && Math.hypot(o.step.x - b.x, o.step.y - b.y) < b.r + o.step.r + STEP_CLEAR) {
        hit(o.id, "step");
      }
    }
    for (const t of texts) if (toRect(c, t.rect) < near) hit(t.id, t.is);
    for (const o of others) if (toSegment(c, o.s) < near) hit(o.id, o.is);
    // An edge that ends at a group or a band meets its border there.
    for (const x of borders) {
      if (x.id !== e.from && x.id !== e.to && toBorder(c, x.rect) < near) hit(x.id, x.is);
    }
    // Its own arrowheads: from the tip of each back along the edge.
    const head = strokeLook(e.width, P).arrow.length;
    const heads = { start: e.both === true ? head : 0, end: hasHead(e.kind) ? head : 0 };
    if (arrowheads(e.points, heads).some((s) => toSegment(c, s) < near)) hit(e.id, "arrow");
    for (const [key, is] of found) {
      const id = key.split("\u0000")[0] as string;
      out.push({ code: "step-collision", elements: [e.id, id], facts: { is } });
    }
  }
}

/** An edge may graze a text box by this much before it counts as crossing it. */
export const TEXT_TOLERANCE = 2;

/**
 * No edge run crosses any text: node labels, other edges' labels, group
 * labels, subtitle, note, title or legend. An edge's own label is exempt,
 * because its runs run next to it by design.
 */
function checkTextCrossing(scene: Scene, out: Found[]): void {
  // Each text, with the element it belongs to and what that element is.
  const targets: { id: string; is: string; text: PlacedText; owner?: string }[] = [];
  for (const n of scene.nodes) {
    for (const t of n.texts) targets.push({ id: n.id, is: "node", text: t });
  }
  for (const x of scene.texts ?? []) targets.push({ id: x.id, is: "text", text: x.text });
  // A label no gutter could hold is the agent's: label-blocked.
  for (const e of scene.edges) {
    if (e.label && e.blocked === undefined) {
      targets.push({ id: e.id, is: "edge", text: e.label, owner: e.id });
    }
  }
  // A group's label is the agent's: an edge across it is title-blocked.
  for (const b of scene.bands ?? [])
    if (b.label) targets.push({ id: b.id, is: "layer", text: b.label });
  for (const x of scene.lanes ?? []) targets.push({ id: x.id, is: "lane", text: x.label });
  // A column's heading is the agent's too: an edge near it is title-blocked (checkTitles), so it is no target here.
  // A wall's label with no place along its wall is the agent's: label-blocked.
  for (const w of scene.walls ?? []) {
    if (w.label && w.blocked !== true) targets.push({ id: w.id, is: "wall", text: w.label });
  }
  // A card with no place beside its target is the agent's: label-blocked.
  for (const x of scene.notes ?? []) {
    if (x.blocked === true) continue;
    targets.push({ id: x.on, is: "note", text: x.text });
    for (const b of [x.mark, x.key]) if (b) targets.push({ id: x.on, is: "note", text: b.label });
  }
  const named: [string, PlacedText | undefined][] = [
    ["subtitle", scene.subtitle],
    ["note", scene.note],
    ["title", scene.title],
  ];
  for (const [id, t] of named) if (t) targets.push({ id, is: id, text: t });
  for (const [i, item] of (scene.legend ?? []).entries()) {
    targets.push({ id: `legend-${i}`, is: "legend", text: item.label });
  }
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
  // The border of a group, a band or a lane is an edge too: no edge's label lies across it.
  for (const g of [...(scene.groups ?? []), ...(scene.bands ?? []), ...(scene.lanes ?? [])]) {
    const { x, y, w, h } = g.rect;
    const sides = segmentsOf([
      { x, y },
      { x: x + w, y },
      { x: x + w, y: y + h },
      { x, y: y + h },
      { x, y },
    ]);
    for (const e of scene.edges) {
      if (!e.label || e.blocked !== undefined) continue;
      const box = inset(e.label.bbox, TEXT_TOLERANCE);
      if (sides.some((s) => segmentCrossesRect(s, box))) {
        out.push({ code: "text-crossing", elements: [g.id, e.id], facts: { is: "edge" } });
      }
    }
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
  const borders = [...(scene.groups ?? []), ...(scene.bands ?? []), ...(scene.lanes ?? [])];
  /** The edges other than `own` that pass through r. */
  const edgesThrough = (r: Rect, own?: string) =>
    scene.edges
      .filter((o) => o.id !== own && segmentsOf(o.points).some((s) => segmentCrossesRect(s, r)))
      .map((o) => o.id);
  for (const e of scene.edges) {
    if (e.blocked === undefined) continue;
    const b = e.step;
    const rect =
      e.label?.bbox ??
      (b === undefined ? undefined : { x: b.x - b.r, y: b.y - b.r, w: 2 * b.r, h: 2 * b.r });
    const across: string[] = [];
    if (rect !== undefined) {
      const box = inset(rect, TEXT_TOLERANCE);
      across.push(...edgesThrough(box, e.id));
      for (const g of borders) {
        const { x, y, w, h } = g.rect;
        const sides = segmentsOf([
          { x, y },
          { x: x + w, y },
          { x: x + w, y: y + h },
          { x, y: y + h },
          { x, y },
        ]);
        if (sides.some((s) => segmentCrossesRect(s, box))) across.push(g.id);
      }
    }
    out.push({
      code: "label-blocked",
      elements: [e.id, ...across],
      facts: { is: "edge", gutters: e.blocked },
    });
  }
  // A stated side the router could not take: it never takes another in its place.
  for (const e of scene.edges) {
    for (const u of e.unmet ?? []) {
      out.push({
        code: "side-blocked",
        elements: [e.id],
        facts: { place: `${u.end} ${u.stated}`, drawn: u.drawn },
      });
    }
  }
  // A fact stated to steer an edge that could not hold (specs/decisions, "An edge is steered by facts and never by coordinates").
  for (const e of scene.edges) {
    for (const code of e.refused ?? []) out.push({ code, elements: [e.id], facts: {} });
  }
  // A note's card with no place beside its target, at the first place anyway: the edges and
  // nodes in its way there.
  for (const x of scene.notes ?? []) {
    if (x.blocked !== true || x.card === undefined) continue;
    const box = inset(x.card, -NOTE.clear);
    const nodesIn = scene.nodes
      .filter((n) => n.id !== x.on && rectsOverlap(n.rect, box))
      .map((n) => n.id);
    out.push({
      code: "label-blocked",
      elements: [x.on, ...edgesThrough(box, x.on), ...nodesIn],
      facts: { is: "note" },
    });
  }
  for (const b of scene.bands ?? []) {
    if (b.blocked !== true || b.label === undefined) continue;
    const box = inset(b.label.bbox, -GROUP.clear);
    out.push({
      code: "label-blocked",
      elements: [b.id, ...edgesThrough(box)],
      facts: { is: "layer" },
    });
  }
  // A wall's label keeps its clearance from edges and nodes as the engine places it.
  for (const w of scene.walls ?? []) {
    if (w.blocked !== true || w.label === undefined) continue;
    const box = inset(w.label.bbox, -WALL.labelClear);
    const nodesIn = scene.nodes.filter((n) => rectsOverlap(n.rect, box)).map((n) => n.id);
    out.push({
      code: "label-blocked",
      elements: [w.id, ...edgesThrough(box), ...nodesIn],
      facts: { is: "wall" },
    });
  }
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

/** A note takes at most four edges at its width (specs/decisions, "Notes as callouts or footnotes"); the agent shortens it. */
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
      let worst: Segment | undefined;
      for (const s of segmentsOf(a.points)) {
        for (const t of segmentsOf(b.points)) {
          const o = collinearOverlap(s, t);
          if (!o || length(o) < MIN_SHARED_LENGTH) continue;
          const nearShared = shared.some(
            (r) => pointNearRect(o.a, r, PORT_TOLERANCE) || pointNearRect(o.b, r, PORT_TOLERANCE),
          );
          if (nearShared) continue;
          if (!worst || length(o) > length(worst)) worst = o;
        }
      }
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
  const key = (id: string, p: { x: number; y: number }) => `${id}@${p.x},${p.y}`;
  const shared = new Map<string, number>();
  for (const e of scene.edges) {
    for (const [id, p] of [
      [e.from, e.points[0]],
      [e.to, e.points.at(-1)],
    ] as const) {
      if (p !== undefined) shared.set(key(id, p), (shared.get(key(id, p)) ?? 0) + 1);
    }
  }
  const inset = ROUTE.portMin / 2 + 2;
  const within = (x: number, r: Rect) => x >= r.x + inset - 1 && x <= r.x + r.w - inset + 1;
  for (const e of scene.edges) {
    const a = nodes.get(e.from);
    const b = nodes.get(e.to);
    const p = e.points[0];
    const q = e.points.at(-1);
    if (a === undefined || b === undefined || p === undefined || q === undefined) continue;
    const ra = layerAt.get(a.layer);
    const rb = layerAt.get(b.layer);
    if (ra === undefined || rb === undefined || Math.abs(ra - rb) !== 1) continue;
    if ((shared.get(key(e.from, p)) ?? 0) > 1 || (shared.get(key(e.to, q)) ?? 0) > 1) continue;
    const [up, upPort, low, lowPort] = ra < rb ? [a, p, b, q] : [b, q, a, p];
    if (Math.abs(upPort.y - (up.rect.y + up.rect.h)) > 2 || Math.abs(lowPort.y - low.rect.y) > 2) {
      continue;
    }
    if (!within(upPort.x, low.rect) || !within(lowPort.x, up.rect)) continue;
    const bends = bendsOf(e.points);
    if (bends === 0) continue;
    out.push({ code: "needless-bend", elements: [e.id], facts: { count: bends } });
  }
}

function checkMissingGlyphs(diagram: Diagram, m: Measurer, out: Found[]): void {
  // A text that wraps keeps a stated break (specs/decisions, "An agent sets a label's breaks and its alignment").
  const add = (id: string, field: string, text: string | undefined, wraps = false) => {
    if (!text) return;
    const missing = m.missingGlyphs(wraps ? text.replaceAll("\n", "") : text);
    if (missing.length === 0) return;
    out.push({
      code: "missing-glyph",
      elements: [id],
      field,
      found: text,
      facts: { chars: missing },
    });
  };
  add("title", "title", diagram.title);
  add("subtitle", "subtitle", diagram.subtitle, true);
  add("caption", "caption", diagram.caption, true);
  for (const g of diagram.groups ?? []) {
    add(g.id, "label", g.label);
    add(g.id, "sublabel", g.sublabel);
  }
  for (const x of diagram.lanes ?? []) add(x.id, "label", x.label, true);
  for (const e of legendOf(diagram.legend)) add(`legend-${entryId(e.sort, e.id)}`, "text", e.text);
  for (const layer of diagram.layers) {
    if (!addedLayer(layer.id)) add(layer.id, "label", layer.label);
    for (const n of layer.nodes) {
      add(n.id, "label", n.label, true);
      add(n.id, "sublabel", n.sublabel, true);
      for (const slot of MARK_SLOTS) {
        const mark = n.marks?.[slot];
        // An emoji is drawn as a picture, so only plain text needs the fonts.
        const text = mark === undefined ? undefined : markText(mark);
        if (text !== undefined && !isEmoji(text)) add(n.id, "mark", text);
      }
    }
  }
  for (const e of diagram.edges) add(e.id, "label", e.label, true);
  // A wall's label (specs/decisions, "Walls as space") and a note (specs/decisions, "Notes as callouts or footnotes") are drawn too.
  for (const w of diagram.walls ?? []) add(w.id, "label", w.label);
  for (const x of diagram.notes ?? []) add(x.on, "note", x.text, true);
  for (const x of diagram.texts ?? []) add(x.id, "text", x.text, true);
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

/** The edges within HEADING.clear of a column's heading, by id (specs/decisions, "A column may carry a heading"). */
export function acrossHeading(scene: Scene, id: string): string[] {
  const h = scene.headings?.find((x) => x.id === id);
  if (h === undefined) return [];
  const box = inset(h.label.bbox, -HEADING.clear);
  return scene.edges
    .filter((e) => segmentsOf(e.points).some((s) => segmentCrossesRect(s, box)))
    .map((e) => e.id);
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
  places: boolean,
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
    const words = (p: GroupTitle) => `${p.at} ${p.side} ${p.place}`;
    const at = (p: GroupTitle): Diagram => ({
      ...facts,
      groups: (facts.groups ?? []).map((g) => (g.id === group.id ? { ...g, titleAt: p } : g)),
    });
    // Each place is a layout of its own.
    const clear = places
      ? GROUP_TITLES.filter(
          (p) =>
            (place === undefined || words(p) !== words(place)) &&
            acrossTitle(layout(at(p), measurer), group.id).length === 0,
        ).map(words)
      : undefined;
    out.push({
      code: "title-blocked",
      elements: [group.id, ...acrossEdges],
      facts: {
        ...(place === undefined ? {} : { place: words(place) }),
        ...(clear === undefined ? {} : { clear }),
      },
    });
  }
}

/**
 * A bar runs over the groups it crosses, and covers no title: a group's title in a side strip runs the whole height of
 * the group, so a bar between its layers can meet it, and no title moves for a bar. The agent places the title elsewhere
 * or moves the layer (specs/decisions, "A bar may cross a group").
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

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** A defect before its owner is filled in from its code. */
type Found = Omit<Defect, "owner">;

/**
 * Every defect, agent-owned and engine-owned, in a deterministic order (specs/decisions, "Defects owned by who can fix them").
 * Without `places`, a blocked title does not list the places clear of edges, each of which takes a layout: for the
 * write path, which only asks which defects a diagram has while it finds where one comes from.
 */
export function check(facts: Diagram, scene: Scene, measurer: Measurer, places = true): Defect[] {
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
  checkTitles(facts, scene, measurer, places, out);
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
