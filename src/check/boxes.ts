// Where the things a check looks at lie in the picture: the boxes of nodes and texts, of labels and badges, and the
// lines that are not edges, each with the element it belongs to. The defect checks test edges and badges against
// them. Pure.

import type { Rect, Segment } from "../core/geometry.ts";
import type { PlacedText, Scene, SceneBadge, SceneEdge } from "../layout/scene.ts";

/** A box, with the element it belongs to and what that element is. */
export interface Owned {
  id: string;
  is: string;
  rect: Rect;
}

/** A text, with the element it belongs to, what that element is, and the edge whose own label it is. */
export interface OwnedText {
  id: string;
  is: string;
  text: PlacedText;
  owner?: string;
}

/** The box around a round badge. */
export function badgeBox(b: { x: number; y: number; r: number }): Rect {
  return { x: b.x - b.r, y: b.y - b.r, w: 2 * b.r, h: 2 * b.r };
}

/** What takes room in the drawing as a node does: the nodes, and the texts (specs/decisions, "A text is the picture's own words, and a note is words about one object"). */
export function solidsOf(scene: Scene): { id: string; rect: Rect }[] {
  return [
    ...scene.nodes.map((n) => ({ id: n.id, rect: n.rect })),
    ...(scene.texts ?? []).map((t) => ({ id: t.id, rect: t.rect })),
  ];
}

/** The picture's subtitle, note and title, those it has, each with its name as its id. */
export function namedTexts(scene: Scene): [string, PlacedText][] {
  const named: [string, PlacedText | undefined][] = [
    ["subtitle", scene.subtitle],
    ["note", scene.note],
    ["title", scene.title],
  ];
  return named.filter((x): x is [string, PlacedText] => x[1] !== undefined);
}

/** The legend's labels, each with the id `legend-<place>`. */
export function legendLabels(scene: Scene): { id: string; text: PlacedText }[] {
  return (scene.legend ?? []).map((item, i) => ({ id: `legend-${i}`, text: item.label }));
}

/** The labels of the groups, a group's sublabel too, and of the bands that have one. */
function regionLabels(scene: Scene): Owned[] {
  const out: Owned[] = [];
  for (const g of scene.groups ?? []) {
    out.push({ id: g.id, is: "group", rect: g.label.bbox });
    if (g.sublabel) out.push({ id: g.id, is: "group", rect: g.sublabel.bbox });
  }
  for (const b of scene.bands ?? [])
    if (b.label) out.push({ id: b.id, is: "layer", rect: b.label.bbox });
  return out;
}

/** The walls' labels that have a place along their wall. */
function wallLabels(scene: Scene): Owned[] {
  return (scene.walls ?? []).flatMap((w) =>
    w.label && w.blocked !== true ? [{ id: w.id, is: "wall", rect: w.label.bbox }] : [],
  );
}

/** A note's card, or its words in the list, and its footnote badges, each owned by the note's target. */
function noteBoxes(scene: Scene, withBlocked: "with blocked" | "without blocked"): Owned[] {
  const out: Owned[] = [];
  for (const x of scene.notes ?? []) {
    if (withBlocked === "without blocked" && x.blocked === true) continue;
    out.push({ id: x.on, is: "note", rect: x.card ?? x.text.bbox });
    for (const b of [x.mark, x.key]) if (b) out.push({ id: x.on, is: "note", rect: badgeBox(b) });
  }
  return out;
}

/** The picture's own words: its subtitle, note and title, and the legend's labels. */
function pictureTexts(scene: Scene): Owned[] {
  return [
    ...namedTexts(scene).map(([id, t]) => ({ id, is: id, rect: t.bbox })),
    ...legendLabels(scene).map((x) => ({ id: x.id, is: "legend", rect: x.text.bbox })),
  ];
}

/**
 * What a column's heading may not lie on (specs/decisions, "Columns beside layers"): the nodes and texts, the edges'
 * placed labels and badges, the labels of groups, bands and walls, the lanes' heads, the notes and the picture's own
 * words.
 */
export function headingObstacles(scene: Scene): { id: string; rect: Rect }[] {
  const out: { id: string; rect: Rect }[] = solidsOf(scene);
  for (const e of scene.edges) {
    if (e.label && e.blocked === undefined) out.push({ id: e.id, rect: e.label.bbox });
    if (e.step) out.push({ id: e.id, rect: badgeBox(e.step) });
  }
  out.push(...regionLabels(scene));
  for (const x of scene.lanes ?? []) out.push({ id: x.id, rect: x.head });
  out.push(...wallLabels(scene), ...noteBoxes(scene, "with blocked"), ...pictureTexts(scene));
  return out.map(({ id, rect }) => ({ id, rect }));
}

/** The lines that are not edges: a labelled wall's divider and a placed callout's dotted line. */
export function otherLines(scene: Scene): { id: string; is: string; s: Segment }[] {
  const out: { id: string; is: string; s: Segment }[] = [];
  for (const w of scene.walls ?? []) if (w.line) out.push({ id: w.id, is: "wall", s: w.line });
  for (const x of scene.notes ?? []) {
    if (x.link && x.blocked !== true) out.push({ id: x.on, is: "note", s: x.link });
  }
  return out;
}

/** The frames of the groups and the bands. */
export function regionFrames(scene: Scene): Owned[] {
  return [
    ...(scene.groups ?? []).map((g) => ({ id: g.id, is: "group", rect: g.rect })),
    ...(scene.bands ?? []).map((b) => ({ id: b.id, is: "layer", rect: b.rect })),
  ];
}

/** The frames of the groups, the bands and the lanes. */
export function bordersOf(scene: Scene): { id: string; rect: Rect }[] {
  return [...(scene.groups ?? []), ...(scene.bands ?? []), ...(scene.lanes ?? [])];
}

/** What a placed label may not lie on besides other edges: the nodes, the texts and the bars. */
export function labelObstacles(scene: Scene): Owned[] {
  return [
    ...scene.nodes.map((n) => ({ id: n.id, is: "node", rect: n.rect })),
    ...(scene.texts ?? []).map((x) => ({ id: x.id, is: "text", rect: x.rect })),
    // A bar may not overlap a label (specs/decisions, "A layer with no node as one bar"), though the edge may pass it.
    ...(scene.bands ?? [])
      .filter((b) => b.bar === true)
      .map((b) => ({ id: b.id, is: "bar", rect: b.rect })),
  ];
}

/** An edge with a label the layout placed. */
export type Labelled = SceneEdge & { label: PlacedText };

/** An edge with a step's badge the layout placed. */
export type Badged = SceneEdge & { step: SceneBadge };

/** What a badge keeps clear of besides nodes and edges: the texts, the lines that are not edges and the frames. */
export interface BadgeRoom {
  texts: Owned[];
  lines: { id: string; is: string; s: Segment }[];
  frames: Owned[];
}

/** The nodes' labels and marks, each owned by its node. */
function nodeTexts(scene: Scene): Owned[] {
  return scene.nodes.flatMap((n) => [
    ...n.texts.map((t) => ({ id: n.id, is: "node", rect: t.bbox })),
    ...(n.marks ?? []).map((mk) => ({ id: n.id, is: "mark", rect: mk.rect })),
  ]);
}

/**
 * Every text a step's badge keeps clear of (specs/decisions, "Step badges ride the edge"), with the element it belongs
 * to and what that element is: node labels and marks, placed edge labels, texts, the labels of groups, bands and walls,
 * the lanes' heads, the placed notes and the picture's own words.
 */
export function badgeTexts(scene: Scene): Owned[] {
  return [
    ...nodeTexts(scene),
    ...placedLabels(scene).map((e) => ({ id: e.id, is: "label", rect: e.label.bbox })),
    ...(scene.texts ?? []).map((x) => ({ id: x.id, is: "text", rect: x.rect })),
    ...regionLabels(scene),
    ...(scene.lanes ?? []).map((x) => ({ id: x.id, is: "lane", rect: x.head })),
    ...wallLabels(scene),
    ...noteBoxes(scene, "without blocked"),
    ...pictureTexts(scene),
  ];
}

/** The edges whose label the layout placed: a label no gutter could hold is the agent's, label-blocked. */
export function placedLabels(scene: Scene): Labelled[] {
  return scene.edges.filter((e): e is Labelled => !!e.label && e.blocked === undefined);
}

/** The placed labels of edges, which their own edge may run beside, and the labels of bands, lanes and placed walls. */
function labelTargets(scene: Scene): OwnedText[] {
  return [
    ...placedLabels(scene).map((e) => ({ id: e.id, is: "edge", text: e.label, owner: e.id })),
    ...(scene.bands ?? []).flatMap((b) =>
      b.label ? [{ id: b.id, is: "layer", text: b.label }] : [],
    ),
    ...(scene.lanes ?? []).map((x) => ({ id: x.id, is: "lane", text: x.label })),
    // A wall's label with no place along its wall is the agent's: label-blocked.
    ...(scene.walls ?? []).flatMap((w) =>
      w.label && w.blocked !== true ? [{ id: w.id, is: "wall", text: w.label }] : [],
    ),
  ];
}

/** The words of the placed notes and of their footnote badges, each owned by the note's target. */
function noteTargets(scene: Scene): OwnedText[] {
  const out: OwnedText[] = [];
  // A card with no place beside its target is the agent's: label-blocked.
  for (const x of scene.notes ?? []) {
    if (x.blocked === true) continue;
    out.push({ id: x.on, is: "note", text: x.text });
    for (const b of [x.mark, x.key]) if (b) out.push({ id: x.on, is: "note", text: b.label });
  }
  return out;
}

/**
 * Every text no edge may cross, with the element it belongs to and what that element is: node labels, texts, placed
 * edge labels, which their own edge may run beside, band and lane labels, placed wall labels, placed notes and their
 * badges, and the picture's own words. A group's label and a column's heading are left out: an edge across either is
 * title-blocked.
 */
export function crossingTargets(scene: Scene): OwnedText[] {
  return [
    ...scene.nodes.flatMap((n) => n.texts.map((t) => ({ id: n.id, is: "node", text: t }))),
    ...(scene.texts ?? []).map((x) => ({ id: x.id, is: "text", text: x.text })),
    ...labelTargets(scene),
    ...noteTargets(scene),
    ...namedTexts(scene).map(([id, t]) => ({ id, is: id, text: t })),
    ...legendLabels(scene).map((x) => ({ id: x.id, is: "legend", text: x.text })),
  ];
}

/** Every element an edge can end at, with the node it is drawn in: nodes, groups, bands and lanes. */
export function rectsOf(scene: Scene): Map<string, Rect> {
  const rects = new Map<string, Rect>();
  for (const n of scene.nodes) rects.set(n.id, n.rect);
  for (const g of scene.groups ?? []) rects.set(g.id, g.rect);
  for (const b of scene.bands ?? []) rects.set(b.id, b.rect);
  for (const l of scene.lanes ?? []) rects.set(l.id, l.rect);
  return rects;
}
