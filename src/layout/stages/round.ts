// Every coordinate of a scene rounded to 2 decimals (DESIGNS.md, "The same file gives the same picture on any
// machine"). Pure.

import type { Point, Rect } from "../../core/geometry.ts";
import { round2 } from "../route/index.ts";
import type {
  PlacedText,
  Scene,
  SceneBadge,
  SceneBand,
  SceneEdge,
  SceneGroup,
  SceneLane,
  SceneLegendItem,
  SceneNote,
  SceneText,
  SceneWall,
} from "../scene/scene.ts";

/** A point with its coordinates rounded. */
function roundPoint(p: Point): Point {
  return { x: round2(p.x), y: round2(p.y) };
}

/** A box with its coordinates rounded. */
function roundRect(r: Rect): Rect {
  return { x: round2(r.x), y: round2(r.y), w: round2(r.w), h: round2(r.h) };
}

/** A placed text with its runs and its box rounded. */
function roundText(t: PlacedText): PlacedText {
  return {
    role: t.role,
    runs: t.runs.map((r) => ({ ...r, x: round2(r.x), y: round2(r.y) })),
    bbox: roundRect(t.bbox),
  };
}

/** A badge with its centre and its label rounded. */
function roundBadge(b: SceneBadge): SceneBadge {
  return { x: round2(b.x), y: round2(b.y), r: b.r, label: roundText(b.label) };
}

/** An edge with its points, label and step badge rounded, and only the facts it has. */
function roundEdge(e: SceneEdge): SceneEdge {
  const out: SceneEdge = {
    id: e.id,
    from: e.from,
    to: e.to,
    type: e.type,
    points: e.points.map(roundPoint),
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
}

/** A legend entry with its box and its words rounded. */
function roundLegendItem(it: SceneLegendItem): SceneLegendItem {
  return { id: it.id, rect: roundRect(it.rect), sample: it.sample, label: roundText(it.label) };
}

/** A group with its frame and its labels rounded. */
function roundGroup(g: SceneGroup): SceneGroup {
  return {
    id: g.id,
    rect: roundRect(g.rect),
    label: roundText(g.label),
    members: [...g.members],
    ...(g.sublabel === undefined ? {} : { sublabel: roundText(g.sublabel) }),
    ...(g.depth === undefined ? {} : { depth: g.depth }),
    ...(g.look === undefined ? {} : { look: g.look }),
    ...(g.type === undefined ? {} : { type: g.type }),
  };
}

/** A band with its box and its label rounded. */
function roundBand(b: SceneBand): SceneBand {
  return {
    id: b.id,
    rect: roundRect(b.rect),
    ...(b.label === undefined ? {} : { label: roundText(b.label) }),
    ...(b.bar === true ? { bar: true as const } : {}),
    ...(b.box === true ? { box: true as const } : {}),
    ...(b.look === undefined ? {} : { look: b.look }),
    ...(b.blocked === true ? { blocked: true as const } : {}),
  };
}

/** A lane with its strip, its head and its label rounded. */
function roundLane(x: SceneLane): SceneLane {
  return {
    id: x.id,
    run: x.run,
    members: x.members,
    rect: roundRect(x.rect),
    head: roundRect(x.head),
    label: roundText(x.label),
    ...(x.look === undefined ? {} : { look: x.look }),
  };
}

/** A note with its words, its card, its line and its badges rounded. */
function roundNote(x: SceneNote): SceneNote {
  return {
    on: x.on,
    as: x.as,
    text: roundText(x.text),
    ...(x.card === undefined ? {} : { card: roundRect(x.card) }),
    ...(x.link === undefined ? {} : { link: { a: roundPoint(x.link.a), b: roundPoint(x.link.b) } }),
    ...(x.number === undefined ? {} : { number: x.number }),
    ...(x.mark === undefined ? {} : { mark: roundBadge(x.mark) }),
    ...(x.key === undefined ? {} : { key: roundBadge(x.key) }),
    ...(x.blocked === true ? { blocked: true as const } : {}),
  };
}

/** A text of the picture with its box and its words rounded. */
function roundTextBox(x: SceneText): SceneText {
  return {
    id: x.id,
    place: x.place,
    rect: roundRect(x.rect),
    text: roundText(x.text),
    ...(x.look === undefined ? {} : { look: x.look }),
    ...(x.boxed === true ? { boxed: true as const } : {}),
  };
}

/** A wall's divider with its ends and the gaps around its label rounded. */
function roundWallLine(line: NonNullable<SceneWall["line"]>): NonNullable<SceneWall["line"]> {
  return {
    a: roundPoint(line.a),
    b: roundPoint(line.b),
    ...(line.gaps === undefined
      ? {}
      : { gaps: line.gaps.map(([p, q]): [number, number] => [round2(p), round2(q)]) }),
  };
}

/** A wall with its box, its divider and its label rounded. */
function roundWall(w: SceneWall): SceneWall {
  return {
    id: w.id,
    run: w.run,
    rect: roundRect(w.rect),
    ...(w.line === undefined ? {} : { line: roundWallLine(w.line) }),
    ...(w.label === undefined ? {} : { label: roundText(w.label) }),
    ...(w.blocked === true ? { blocked: true as const } : {}),
  };
}

/** Rounds into `out` the parts around the drawing that the scene has: its paint, its types, its words and its legend. */
function roundFrame(s: Scene, out: Scene): void {
  if (s.paint !== undefined) out.paint = s.paint;
  if (s.types !== undefined) out.types = s.types;
  if (s.lines !== undefined) out.lines = s.lines;
  if (s.subtitle !== undefined) out.subtitle = roundText(s.subtitle);
  if (s.note !== undefined) out.note = roundText(s.note);
  if (s.legendFrame !== undefined) out.legendFrame = roundRect(s.legendFrame);
  if (s.legend !== undefined) out.legend = s.legend.map(roundLegendItem);
}

/** Rounds into `out` the regions the scene has: its groups, bands, lanes and column headings. */
function roundRegions(s: Scene, out: Scene): void {
  if (s.groups !== undefined) out.groups = s.groups.map(roundGroup);
  if (s.bands !== undefined) out.bands = s.bands.map(roundBand);
  if (s.lanes !== undefined) out.lanes = s.lanes.map(roundLane);
  if (s.headings !== undefined) {
    out.headings = s.headings.map((h) => ({ id: h.id, label: roundText(h.label) }));
  }
}

/** Rounds into `out` the words and dividers placed on the drawing: its notes, texts and walls. */
function roundPlaced(s: Scene, out: Scene): void {
  if (s.notes !== undefined) out.notes = s.notes.map(roundNote);
  if (s.texts !== undefined) out.texts = s.texts.map(roundTextBox);
  if (s.walls !== undefined) out.walls = s.walls.map(roundWall);
}

/** Every coordinate in the scene, rounded to 2 decimals (DESIGNS.md, "The same file gives the same picture on any machine"). */
export function roundScene(s: Scene): Scene {
  const out: Scene = {
    width: round2(s.width),
    height: round2(s.height),
    title: roundText(s.title),
    layers: s.layers.map((l) => ({ id: l.id, band: roundRect(l.band), label: roundText(l.label) })),
    nodes: s.nodes.map((n) => ({ ...n, rect: roundRect(n.rect), texts: n.texts.map(roundText) })),
    edges: s.edges.map(roundEdge),
  };
  roundFrame(s, out);
  roundRegions(s, out);
  roundPlaced(s, out);
  return out;
}
