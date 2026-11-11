// The legend (specs/decisions, "The legend may explain a style's colors and a type's shape", "A legend entry is named by
// the style or the type it explains", "A legend runs as a grid by kind unless the agent chooses across or down", "A legend
// sample is a small swatch beside the agent's words", "A legend's entries keep the order the agent gives them"): which
// entries the picture draws and what each sample looks like, then the grid they sit in. Pure.

import { withFollowedWeights } from "../../model/like.ts";
import type { Diagram } from "../../model/objects/diagram.ts";
import type { EdgeKind } from "../../model/objects/edge.ts";
import { entryId, type LegendRun, weightKey, wordsOf } from "../../model/objects/legend.ts";
import { MARK_SLOTS, type Mark, markName } from "../../model/objects/mark.ts";
import type { NodeKind } from "../../model/objects/node.ts";
import { everyNode } from "../../model/objects/node.ts";
import { drawnKind, typesOf } from "../../model/objects/type.ts";
import type { LegendSample, PlacedText, Rect, SceneLegendItem } from "../../scene.ts";
import type { Measurer } from "../../text/types.ts";
import { FRAME, MARK_STEP } from "../../theme/geometry.ts";
import { edgeWidth, hasHead, type Paint } from "../../theme/paint.ts";
import { stylesOf, type TypeRamp } from "../../theme/themes.ts";
import { markWidth } from "../size.ts";
import { lookOf, markedLook } from "../space.ts";
import { lineBox, placeLine } from "../text.ts";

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

/** A mark at the small size, as the legend draws it (specs/decisions, "A legend for widths and marks"). */
function smallMark(mk: Mark): Mark {
  return typeof mk === "string" ? { text: mk, size: "s" } : { ...mk, size: "s" };
}

/** Values in the order they were first met. */
function once<T>(items: Iterable<T>): T[] {
  return [...new Set(items)];
}

/**
 * The entries the picture draws, each with the agent's words or none, in the grid's order: lines (edge types, then
 * widths), colors (styles), shapes (node types, then group types) and marks. In a row the entries the agent named come
 * first, in the order it gave them; the rest follow in the order they are met.
 */
export function legendEntries(facts: Diagram, P: Paint): LegendEntry[] {
  const d = withFollowedWeights(facts);
  const words = (sort: "type" | "style" | "weight" | "mark") =>
    new Map(wordsOf(d.legend, sort).map((x) => [x.id, x.text]));
  const typeWords = words("type");
  /** Entries named in the list's order, then those only drawn. */
  const ordered = (drawn: string[], said: Map<string, string>): string[] => [
    ...[...said.keys()].filter((id) => drawn.includes(id)),
    ...drawn.filter((id) => !said.has(id)),
  ];
  const out: LegendEntry[] = [];
  const add = (
    sort: "type" | "style" | "weight" | "mark",
    id: string,
    row: LegendRow,
    sample: LegendSample,
    said: Map<string, string>,
    width?: number,
  ) => {
    const text = said.get(id);
    out.push({
      id: entryId(sort, id),
      row,
      ...(text === undefined ? {} : { text }),
      ...(width === undefined ? {} : { width }),
      sample,
    });
  };
  const own = (id: string) => lookOf(d, { id: "", type: id });

  // Lines: each edge type some edge has, then each width other than thin.
  const edgeTypes = once(d.edges.flatMap((e) => typesOf(d, e)));
  for (const id of ordered(edgeTypes, typeWords)) {
    const kind = drawnKind(d, id) as EdgeKind;
    const paint = P.edge.kinds[kind];
    add(
      "type",
      id,
      "lines",
      {
        kind: "edge",
        stroke: own(id)?.color ?? paint.stroke,
        width: P.edge.strokeWidth,
        ...(paint.dash === undefined ? {} : { dash: paint.dash }),
        head: hasHead(kind),
      },
      typeWords,
    );
  }
  const widths = new Map<string, number>();
  for (const e of d.edges) {
    const px = edgeWidth(e, P);
    if (e.weight !== undefined && e.weight !== "thin" && px !== undefined) {
      widths.set(weightKey(e.weight), px);
    }
  }
  const weightWords = words("weight");
  // Unnamed widths go from the thinnest; sorting is stable, so equal widths keep the order of the edges.
  const thinnest = [...widths.keys()].sort((a, b) => (widths.get(a) ?? 0) - (widths.get(b) ?? 0));
  for (const key of ordered(thinnest, weightWords)) {
    const width = widths.get(key) as number;
    const call = P.edge.kinds.call;
    add(
      "weight",
      key,
      "lines",
      { kind: "edge", stroke: call.stroke, width, head: true },
      weightWords,
      width,
    );
  }

  // Colors: each style some object marks, as a swatch when a node, a group, a lane or a region marks it, else as an edge.
  const onEdges = [...d.edges.flatMap((e) => [...(e.style ?? []), ...(e.labelStyle ?? [])])];
  const onObjects = [
    ...(d.style ?? []),
    ...d.layers.flatMap((l) => l.style ?? []),
    ...everyNode(d).flatMap((n) => n.style ?? []),
    ...(d.groups ?? []).flatMap((g) => g.style ?? []),
    ...(d.lanes ?? []).flatMap((x) => x.style ?? []),
    ...(d.columns ?? []).flatMap((x) => x.style ?? []),
  ];
  const marked = once([...onObjects, ...onEdges]);
  const styleWords = words("style");
  const sheet = stylesOf(d).map((x) => x.id);
  for (const id of ordered(
    marked.filter((x) => sheet.includes(x)),
    styleWords,
  )) {
    const look = markedLook(d, [id]);
    const node = P.node.kinds.service;
    add(
      "style",
      id,
      "colors",
      onObjects.includes(id)
        ? {
            kind: "swatch",
            fill: look.fill ?? node.fill,
            stroke: look.border ?? node.stroke,
            strokeWidth: look.borderWidth ?? P.node.strokeWidth,
          }
        : {
            kind: "edge",
            stroke: look.color ?? P.edge.kinds.call.stroke,
            width: P.edge.strokeWidth,
            head: true,
          },
      styleWords,
    );
  }

  // Shapes: each node type some node has, then each group type some group has.
  const nodeTypes = once(everyNode(d).flatMap((n) => typesOf(d, n)));
  for (const id of ordered(nodeTypes, typeWords)) {
    const kind = drawnKind(d, id) as NodeKind;
    const paint = P.node.kinds[kind];
    const look = own(id);
    add(
      "type",
      id,
      "shapes",
      {
        kind: "shape",
        shape: kind,
        fill: look?.fill ?? paint.fill,
        stroke: look?.border ?? paint.stroke,
        strokeWidth: look?.borderWidth ?? P.node.strokeWidth,
        ...(paint.dash === undefined ? {} : { dash: paint.dash }),
      },
      typeWords,
    );
  }
  const groupTypes = once((d.groups ?? []).flatMap((g) => typesOf(d, g)));
  for (const id of ordered(groupTypes, typeWords)) {
    const look = own(id);
    const dash = drawnKind(d, id) === "boundary" ? P.boundary.dash : undefined;
    add(
      "type",
      id,
      "shapes",
      {
        kind: "frame",
        fill: look?.fill ?? P.group.fill,
        stroke: look?.border ?? P.group.stroke,
        strokeWidth: look?.borderWidth ?? P.group.strokeWidth,
        ...(dash === undefined ? {} : { dash }),
      },
      typeWords,
    );
  }

  // Marks: each mark the agent named, drawn like the first one found (layers top to bottom, nodes in order, slots in order).
  const first = new Map<string, Mark>();
  for (const n of everyNode(d)) {
    for (const slot of MARK_SLOTS) {
      const mk = n.marks?.[slot];
      if (mk !== undefined && !first.has(markName(mk))) first.set(markName(mk), mk);
    }
  }
  const markWords = words("mark");
  for (const [id] of markWords) {
    const mk = first.get(id);
    if (mk !== undefined)
      add("mark", id, "marks", { kind: "mark", mark: smallMark(mk) }, markWords);
  }
  const rank = (e: LegendEntry) => LEGEND_ROWS.indexOf(e.row);
  // Sorting is stable: a row keeps the order its entries were found in.
  return out.sort((a, b) => rank(a) - rank(b));
}

/** The grid the named entries sit in, and the room it takes. */
export interface LegendGrid {
  items: (Omit<SceneLegendItem, "label" | "rect"> & { rect: Rect; text: string })[];
  width: number;
  height: number;
  /** The height of the first row, which sits level with the title. */
  firstRow: number;
}

/** The width of the widest entry: the least room a legend can run in. */
export function widestEntry(entries: Named[], m: Measurer, T: TypeRamp): number {
  return Math.max(0, ...entries.map((e) => entryWidth(e, m, T)));
}

const sampleWidth = (e: Named, m: Measurer) =>
  e.sample.kind === "mark" ? markWidth(e.sample.mark, m) : FRAME.legendSampleW;
const entryWidth = (e: Named, m: Measurer, T: TypeRamp) =>
  sampleWidth(e, m) + FRAME.legendLabelGap + m.measure(e.text, T.legend).width;

/**
 * The legend's entries in rows (specs/decisions, "A legend runs as a grid by kind unless the agent chooses across or
 * down"). grid: a row for each kind of entry that has one, the k-th entry of every row starting at one x, each column as
 * wide as its widest entry. across: the entries in one sequence, in the grid's order, in rows that wrap at `room` with no
 * columns lined up. down: one entry to a row. The rows are placed with their top left corner at (0, 0).
 */
export function legendGrid(
  entries: Named[],
  m: Measurer,
  T: TypeRamp,
  run: LegendRun = "grid",
  room = Number.POSITIVE_INFINITY,
): LegendGrid {
  const lh = lineBox("legend", m, T);
  const entryW = (e: Named) => entryWidth(e, m, T);
  const rows: Named[][] = [];
  if (run === "grid") {
    for (const row of LEGEND_ROWS) {
      const of = entries.filter((e) => e.row === row);
      if (of.length > 0) rows.push(of);
    }
  } else if (run === "down") {
    for (const e of entries) rows.push([e]);
  } else {
    // Each row takes entries while the next one still fits; an entry wider than the room has a row to itself.
    let x = 0;
    for (const e of entries) {
      const last = rows[rows.length - 1];
      if (last === undefined || x + FRAME.legendColumnGap + entryW(e) > room) {
        rows.push([e]);
        x = entryW(e);
      } else {
        last.push(e);
        x += FRAME.legendColumnGap + entryW(e);
      }
    }
  }
  const columns = Math.max(0, ...rows.map((r) => r.length));
  const colW = Array.from({ length: columns }, (_, k) =>
    Math.max(0, ...rows.map((r) => (r[k] === undefined ? 0 : entryW(r[k] as Named)))),
  );
  const colX = colW.map((_, k) =>
    colW.slice(0, k).reduce((sum, w) => sum + w + FRAME.legendColumnGap, 0),
  );
  const items: LegendGrid["items"] = [];
  let y = 0;
  let width = 0;
  const rowH: number[] = [];
  for (const row of rows) {
    // A row is as high as its words, its samples, or the small mark it holds.
    const hasMark = row.some((e) => e.sample.kind === "mark");
    const h = Math.max(lh, FRAME.legendSampleH, hasMark ? MARK_STEP.s.h : 0);
    rowH.push(h);
    let x = 0;
    row.forEach((e, k) => {
      const w = sampleWidth(e, m);
      const sh = e.sample.kind === "mark" ? MARK_STEP.s.h : FRAME.legendSampleH;
      const at = run === "grid" ? (colX[k] as number) : x;
      items.push({
        id: e.id,
        sample: e.sample,
        text: e.text,
        rect: { x: at, y: y + (h - sh) / 2, w, h: sh },
      });
      x = at + entryW(e) + FRAME.legendColumnGap;
      width = Math.max(width, at + entryW(e));
    });
    y += h + FRAME.legendRowGap;
  }
  return {
    items,
    width:
      run === "grid"
        ? colW.reduce((sum, w) => sum + w, 0) + Math.max(0, columns - 1) * FRAME.legendColumnGap
        : width,
    height: rows.length === 0 ? 0 : y - FRAME.legendRowGap,
    firstRow: rowH[0] ?? 0,
  };
}

/** The grid's items at their place, with their words placed beside their samples. */
export function placeLegend(
  grid: LegendGrid,
  at: { x: number; y: number },
  m: Measurer,
  T: TypeRamp,
): SceneLegendItem[] {
  const lh = lineBox("legend", m, T);
  return grid.items.map((it) => {
    const rect = { x: at.x + it.rect.x, y: at.y + it.rect.y, w: it.rect.w, h: it.rect.h };
    const mid = rect.y + rect.h / 2;
    const label: PlacedText = placeLine(
      "legend",
      it.text,
      rect.x + rect.w + FRAME.legendLabelGap,
      mid - lh / 2,
      m,
      T,
    );
    return { id: it.id, rect, sample: it.sample, label };
  });
}
