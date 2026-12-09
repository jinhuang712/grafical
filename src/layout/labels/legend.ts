// The legend (DECISIONS.md, "The legend says only what the agent named", "A legend is a grid beside the title unless
// the agent states otherwise"): which entries the picture draws, each with its sample from legend-samples.ts. The
// grid they sit in is legend-grid.ts's. Pure.

import { typesOf } from "../../objects/classes/type.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { labelsOf } from "../../objects/labels.ts";
import { entryId, weightKey, wordsOf } from "../../objects/legend/legend.ts";
import { marksByNode } from "../../objects/marks.ts";
import { MARK_SLOTS, type Mark, markName } from "../../objects/nodes/mark.ts";
import { everyNode } from "../../objects/places.ts";
import { groupType } from "../../objects/regions/group.ts";
import { lookOf, withFollowedWeights } from "../../theme/look.ts";
import { edgeWidth, type Paint } from "../../theme/paint.ts";
import { stylesOf } from "../../theme/themes.ts";
import type { LegendSample } from "../scene/scene.ts";
import {
  edgeStyleSample,
  edgeTypeSample,
  groupTypeSample,
  markSample,
  nodeTypeSample,
  type Sampling,
  swatchSample,
  widthSample,
} from "./legend-samples.ts";

/** The rows of the grid, top to bottom: lines, colors, shapes, marks. */
export const LEGEND_ROWS = ["lines", "colors", "shapes", "marks"] as const;
export type LegendRow = (typeof LEGEND_ROWS)[number];

/** An entry the picture draws: the agent's words when it named it, and what its sample is. */
export interface LegendEntry {
  /** The entry's address, such as `type:async`. */
  id: string;
  row: LegendRow;
  /** The agent's words; none for a style, type or width it has not named, which the legend leaves out. */
  text?: string;
  /** An edge width's entry: its sample's width in pixels. */
  width?: number;
  sample: LegendSample;
}
/** An entry the agent named, which the legend draws. */
export type Named = LegendEntry & { text: string };

/** Values in the order they were first met. */
function once<T>(items: Iterable<T>): T[] {
  return [...new Set(items)];
}

/** The sorts of entry the agent names words for. */
type Sort = "type" | "style" | "weight" | "mark";

/** What every row's entries are found from: the diagram with its weights followed, the paint, and the agent's words. */
interface Finding extends Sampling {
  /** The agent's words for the entries of a sort, by id, in the order it gave them. */
  words: (sort: Sort) => Map<string, string>;
  typeWords: Map<string, string>;
}

/** An entry before the agent's words are looked up. */
interface Found {
  sort: Sort;
  id: string;
  row: LegendRow;
  sample: LegendSample;
  width?: number;
}

/** Entries named in the list's order, then those only drawn. */
function ordered(drawn: string[], said: Map<string, string>): string[] {
  return [
    ...[...said.keys()].filter((id) => drawn.includes(id)),
    ...drawn.filter((id) => !said.has(id)),
  ];
}

/** An entry with the agent's words for it, when it named it. */
function entry(x: Found, said: Map<string, string>): LegendEntry {
  const text = said.get(x.id);
  return {
    id: entryId(x.sort, x.id),
    row: x.row,
    ...(text === undefined ? {} : { text }),
    ...(x.width === undefined ? {} : { width: x.width }),
    sample: x.sample,
  };
}

/** The entries of each type in `types` in one row, named ones first, each with its sample. */
function typeEntries(
  f: Finding,
  types: string[],
  row: LegendRow,
  sampleOf: (id: string) => LegendSample,
): LegendEntry[] {
  return ordered(once(types), f.typeWords).map((id) =>
    entry({ sort: "type", id, row, sample: sampleOf(id) }, f.typeWords),
  );
}

/** Lines: each width other than thin, as a short edge of that width. */
function widthEntries(f: Finding): LegendEntry[] {
  const { d, P } = f;
  const widths = new Map<string, number>();
  for (const e of d.edges) {
    const px = edgeWidth(e, P);
    if (e.weight !== undefined && e.weight !== "thin" && px !== undefined) {
      widths.set(weightKey(e.weight), px);
    }
  }
  const weightWords = f.words("weight");
  // Unnamed widths go from the thinnest; sorting is stable, so equal widths keep the order of the edges.
  const thinnest = [...widths.keys()].sort((a, b) => (widths.get(a) ?? 0) - (widths.get(b) ?? 0));
  return ordered(thinnest, weightWords).map((key) => {
    const width = widths.get(key) as number;
    const sample = widthSample(f, width);
    return entry({ sort: "weight", id: key, row: "lines", sample, width }, weightWords);
  });
}

/** Colors: each style of the stylesheet some object marks. */
function styleEntries(f: Finding): LegendEntry[] {
  const { d } = f;
  const labels = labelsOf(d);
  const onEdges = [
    ...d.edges.flatMap((e) => [...(e.style ?? []), ...(labels.get(e.id)?.style ?? [])]),
  ];
  const onObjects = [
    ...(d.style ?? []),
    ...d.layers.flatMap((l) => l.style ?? []),
    ...everyNode(d).flatMap((n) => n.style ?? []),
    ...(d.groups ?? []).flatMap((g) => g.style ?? []),
    ...(d.lanes ?? []).flatMap((x) => x.style ?? []),
    ...(d.columns ?? []).flatMap((x) => x.style ?? []),
  ];
  const marked = once([...onObjects, ...onEdges]);
  const styleWords = f.words("style");
  const sheet = stylesOf(d).map((x) => x.id);
  return ordered(
    marked.filter((x) => sheet.includes(x)),
    styleWords,
  ).map((id) => {
    const sample = onObjects.includes(id) ? swatchSample(f, id) : edgeStyleSample(f, id);
    return entry({ sort: "style", id, row: "colors", sample }, styleWords);
  });
}

/** Marks: each mark the agent named, drawn like the first one found (layers top to bottom, nodes in order, slots in order). */
function markEntries(f: Finding): LegendEntry[] {
  const first = new Map<string, Mark>();
  for (const marks of marksByNode(f.d).values()) {
    for (const slot of MARK_SLOTS) {
      const mk = marks[slot];
      if (mk !== undefined && !first.has(markName(mk))) first.set(markName(mk), mk);
    }
  }
  const markWords = f.words("mark");
  return [...markWords.keys()].flatMap((id) => {
    const mk = first.get(id);
    if (mk === undefined) return [];
    return [entry({ sort: "mark", id, row: "marks", sample: markSample(f, mk) }, markWords)];
  });
}

/**
 * The entries the picture draws, each with the agent's words or none, in the grid's order: lines (edge types, then
 * widths), colors (styles), shapes (node types, then group types) and marks. In a row the entries the agent named come
 * first, in the order it gave them; the rest follow in the order they are met.
 */
export function legendEntries(facts: Diagram, P: Paint): LegendEntry[] {
  const d = withFollowedWeights(facts);
  const words = (sort: Sort) => new Map(wordsOf(d.legend, sort).map((x) => [x.id, x.text]));
  const f: Finding = {
    d,
    P,
    words,
    typeWords: words("type"),
    own: (id) => lookOf(d, { id: "", type: id }),
  };
  const edgeTypes = d.edges.flatMap((e) => typesOf(d.types, e));
  const nodeTypes = everyNode(d).flatMap((n) => typesOf(d.types, n));
  const groupTypes = (d.groups ?? []).flatMap((g) => typesOf(d.types, { type: groupType(g) }));
  return [
    ...typeEntries(f, edgeTypes, "lines", (id) => edgeTypeSample(f, id)),
    ...widthEntries(f),
    ...styleEntries(f),
    ...typeEntries(f, nodeTypes, "shapes", (id) => nodeTypeSample(f, id)),
    ...typeEntries(f, groupTypes, "shapes", (id) => groupTypeSample(f, id)),
    ...markEntries(f),
  ];
}
