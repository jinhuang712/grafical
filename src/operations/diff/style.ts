import { EDGE_ATTRIBUTES } from "../../objects/edges/edge.ts";
import { labelsOf } from "../../objects/labels.ts";
import { NODE_ATTRIBUTES } from "../../objects/nodes/node.ts";
import { everyNode } from "../../objects/places.ts";
import { COLUMN_ATTRIBUTES } from "../../objects/regions/column.ts";
import { GROUP_ATTRIBUTES } from "../../objects/regions/group.ts";
import { LANE_ATTRIBUTES } from "../../objects/regions/lane.ts";
import { LAYER_ATTRIBUTES } from "../../objects/regions/layer.ts";
import type { Ctx } from "./context.ts";
import { fields, joined, type Noun, resets, type Stepped, said, same } from "./shared.ts";

const STYLE_FIELDS = [
  "fill",
  "border",
  "borderWidth",
  "color",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "rowGap",
  "columnGap",
  "size",
  "width",
  "height",
];
/** Makes the new styles and resets or sets what changed of those that stay. */
export function stylesSet(cx: Ctx): void {
  const { b, a, ops } = cx;
  const wasStyle = new Map((b.styles ?? []).map((x) => [x.id, x]));
  for (const x of a.styles ?? []) {
    const was = wasStyle.get(x.id);
    if (JSON.stringify(was) === JSON.stringify(x)) continue;
    const said = resets(was === undefined ? undefined : fields(was), fields(x), STYLE_FIELDS);
    ops.push({ op: "style.set", ids: [x.id], ...said });
  }
}

/** Moves each style after the one before it where the order changed. */
export function stylesOrder(cx: Ctx): void {
  const { b, a, ops } = cx;
  // A style's place decides between two that say one thing (specs/decisions, "Styles set spacing as CSS does, and a
  // later style wins"): each takes its place after the one before it.
  const styleOrder = (b.styles ?? []).map((x) => x.id);
  for (const x of a.styles ?? []) if (!styleOrder.includes(x.id)) styleOrder.push(x.id);
  const wantStyles = (a.styles ?? []).map((x) => x.id);
  for (let k = 1; k < wantStyles.length; k++) {
    const id = wantStyles[k] as string;
    const prev = wantStyles[k - 1] as string;
    if (styleOrder.indexOf(id) === styleOrder.indexOf(prev) + 1) continue;
    styleOrder.splice(styleOrder.indexOf(id), 1);
    styleOrder.splice(styleOrder.indexOf(prev) + 1, 0, id);
    ops.push({ op: "style.move", ids: [id], after: prev });
  }
}

/** Says the styles and own look of the diagram's parts that stay, where they changed. */
export function stylesKept(cx: Ctx): void {
  const { b, a, ops, bN, keptGroups, keptLanes, keptColumns, keptEdges } = cx;
  // The styles the diagram and what stays mark come next, before anything is placed, so that every later step is laid
  // out with the spacing and looks of the end (specs/decisions, "Styles set spacing as CSS does, and a later style
  // wins"). What is made later marks its styles as it is made.
  const looksKept = <T extends { id: string }>(
    [noun, t]: [Noun, Stepped<NoInfer<T>>],
    was: readonly T[],
    now: readonly T[],
    kept: (id: string) => boolean,
  ) => {
    for (const x of now) {
      if (!kept(x.id)) continue;
      const flags = t.changes(
        was.find((y) => y.id === x.id),
        x,
        "looks",
      );
      if (Object.keys(flags).length > 0) ops.push(said(noun, x.id, flags));
    }
  };
  const bLayerIds = new Set(b.layers.map((l) => l.id));
  looksKept(["layer", LAYER_ATTRIBUTES], b.layers, a.layers, (id) => bLayerIds.has(id));
  looksKept(["node", NODE_ATTRIBUTES], everyNode(b), everyNode(a), (id) => bN.has(id));
  looksKept(["group", GROUP_ATTRIBUTES], b.groups ?? [], a.groups ?? [], (id) =>
    keptGroups.has(id),
  );
  looksKept(["lane", LANE_ATTRIBUTES], b.lanes ?? [], a.lanes ?? [], (id) => keptLanes.has(id));
  looksKept(["column", COLUMN_ATTRIBUTES], b.columns ?? [], a.columns ?? [], (id) =>
    keptColumns.has(id),
  );
  looksKept(["edge", EDGE_ATTRIBUTES], b.edges, a.edges, (id) => keptEdges.has(id));
  labelStylesKept(cx);
}

/** Says the styles the labels of the edges that stay mark, where they changed. */
function labelStylesKept(cx: Ctx): void {
  const { b, a, ops, bEdges, keptEdges } = cx;
  const bLabels = labelsOf(b);
  const aLabels = labelsOf(a);
  for (const e of a.edges) {
    if (!keptEdges.has(e.id)) continue;
    const was = bEdges.has(e.id) ? bLabels.get(e.id)?.style : undefined;
    const style = aLabels.get(e.id)?.style;
    if (!same(was, style)) ops.push({ op: "label.set", ids: [e.id], style: joined(style) });
  }
}

/** Removes the styles that went, once nothing marks them. */
export function stylesGo(cx: Ctx): void {
  const { b, a, ops } = cx;
  const kept = new Set((a.styles ?? []).map((x) => x.id));
  for (const x of b.styles ?? [])
    if (!kept.has(x.id)) ops.push({ op: "style.remove", ids: [x.id] });
}
