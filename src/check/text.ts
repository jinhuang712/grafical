// The texts a diagram states that do not fit or cannot be drawn: a node's text out of its shape or over its lines, a
// lane's label out of its head, a note over its lines, and characters no bundled font has. Pure.

import { rectInside } from "../core/geometry.ts";
import { NOTE } from "../layout/base/sizes.ts";
import type { PlacedText, Scene } from "../layout/scene.ts";
import { addedLayer } from "../objects/cells/place-steps.ts";
import type { Diagram } from "../objects/diagram.ts";
import { labelsOf } from "../objects/labels.ts";
import { entryId, legendOf } from "../objects/legend/legend.ts";
import { marksByNode } from "../objects/marks.ts";
import { isEmoji, MARK_SLOTS, markText } from "../objects/nodes/mark.ts";
import { nodesIn } from "../objects/places.ts";
import type { Label } from "../objects/texts/label.ts";
import { SHAPES } from "../shapes/index.ts";
import type { Measurer } from "../text/types.ts";
import { themeOf } from "../theme/themes.ts";
import type { Found } from "./found.ts";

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
  fact: { text: string; sublabel?: string } | undefined,
): Found | undefined {
  const isSub = t.role === "node-sublabel";
  const max = isSub ? MAX_SUBLABEL_LINES : MAX_LABEL_LINES;
  const lines = lineCount(t);
  const field = isSub ? "sublabel" : "label";
  const found = (isSub ? fact?.sublabel : fact?.text) ?? "";
  if (lines > max)
    return { code: "overflow", elements: [n.id], field, found, facts: { lines, max } };
  if (!SHAPES[n.shape].textInside(n.rect, t.bbox))
    return { code: "overflow", elements: [n.id], field, found, facts: { lines } };
  return undefined;
}

/** Each node's label or sublabel that runs over its lines or out of the node's shape. */
export function checkOverflow(diagram: Diagram, scene: Scene, out: Found[]): void {
  const texts = new Map<string, { text: string; sublabel?: string }>();
  for (const layer of diagram.layers) for (const n of nodesIn(diagram, layer)) texts.set(n.id, n);
  for (const n of scene.nodes) {
    for (const t of n.texts) {
      const found = overflowOf(n, t, texts.get(n.id));
      if (found !== undefined) out.push(found);
    }
  }
}

/** A lane's label stays inside its header (specs/decisions, "Lanes run one way"). Layer lane headers are narrow, so a long label can run out below. */
export function checkLaneLabels(scene: Scene, out: Found[]): void {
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

/** A note takes at most four lines at its width (specs/decisions, "Notes as callouts or footnotes"); the agent shortens it. */
export function checkNotes(diagram: Diagram, measurer: Measurer, out: Found[]): void {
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

/** A text the diagram states, with its element and field, and whether it wraps, which keeps a stated break. */
interface Stated {
  id: string;
  field: string;
  text: string | undefined;
  wraps?: true;
}

/** The texts of the layers and their nodes: each layer's label, each node's label and sublabel, and each plain-text mark. */
function layerTexts(diagram: Diagram, labels: ReadonlyMap<string, Label>): Stated[] {
  const out: Stated[] = [];
  const marks = marksByNode(diagram);
  for (const layer of diagram.layers) {
    const text = labels.get(layer.id)?.text;
    if (!addedLayer(layer.id)) out.push({ id: layer.id, field: "label", text });
    for (const n of nodesIn(diagram, layer)) {
      out.push({ id: n.id, field: "label", text: n.text, wraps: true });
      out.push({ id: n.id, field: "sublabel", text: n.sublabel, wraps: true });
      for (const slot of MARK_SLOTS) {
        const mark = marks.get(n.id)?.[slot];
        // An emoji is drawn as a picture, so only plain text needs the fonts.
        const text = mark === undefined ? undefined : markText(mark);
        if (text !== undefined && !isEmoji(text)) out.push({ id: n.id, field: "mark", text });
      }
    }
  }
  return out;
}

/** The texts of the regions: each group's label and sublabel, and each lane's label. */
function regionTexts(diagram: Diagram, labels: ReadonlyMap<string, Label>): Stated[] {
  return [
    ...(diagram.groups ?? []).flatMap((g) => [
      { id: g.id, field: "label", text: labels.get(g.id)?.text },
      { id: g.id, field: "sublabel", text: labels.get(g.id)?.sublabel },
    ]),
    ...(diagram.lanes ?? []).map(
      (x): Stated => ({ id: x.id, field: "label", text: labels.get(x.id)?.text, wraps: true }),
    ),
  ];
}

/**
 * Every text the diagram states that the picture draws: its title, subtitle and caption, the regions' labels, the
 * legend's words, the layers and nodes, the edges' labels, the walls' labels (specs/decisions, "Walls as space"), the
 * notes (specs/decisions, "Notes as callouts or footnotes") and the texts.
 */
function statedTexts(diagram: Diagram): Stated[] {
  const labels = labelsOf(diagram);
  return [
    { id: "title", field: "title", text: diagram.title },
    { id: "subtitle", field: "subtitle", text: diagram.subtitle, wraps: true },
    { id: "caption", field: "caption", text: diagram.caption, wraps: true },
    ...regionTexts(diagram, labels),
    ...legendOf(diagram.legend).map((e) => ({
      id: `legend-${entryId(e.sort, e.id)}`,
      field: "text",
      text: e.text,
    })),
    ...layerTexts(diagram, labels),
    ...diagram.edges.map(
      (e): Stated => ({ id: e.id, field: "label", text: labels.get(e.id)?.text, wraps: true }),
    ),
    ...(diagram.walls ?? []).map((w) => ({
      id: w.id,
      field: "label",
      text: labels.get(w.id)?.text,
    })),
    ...(diagram.notes ?? []).map(
      (x): Stated => ({ id: x.on, field: "note", text: x.text, wraps: true }),
    ),
    ...(diagram.texts ?? []).map(
      (x): Stated => ({ id: x.id, field: "text", text: x.text, wraps: true }),
    ),
  ];
}

/** Each stated text with characters that neither bundled font can draw. */
export function checkMissingGlyphs(diagram: Diagram, m: Measurer, out: Found[]): void {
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
