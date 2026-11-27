import { placeAttached } from "../../objects/attached.ts";
import { placeSteps } from "../../objects/cells/place-steps.ts";
import { withCellTexts } from "../../objects/cells/texts.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { labelsOf } from "../../objects/labels.ts";
import { marksByNode } from "../../objects/marks.ts";
import { orderByColumns, orderByLanes } from "../../objects/order.ts";
import { everyNode } from "../../objects/places.ts";
import { laneRun, wallRun, wallSplit } from "../../objects/runs.ts";
import type { Label } from "../../objects/texts/label.ts";
import { withFollowedWeights } from "../../theme/look.ts";
import { edgeWidth, hasHead, strokeLook } from "../../theme/paint.ts";
import { type Theme, themeOf } from "../../theme/themes.ts";
import { GROUP, ROUTE, STEP, WALL } from "../base/sizes.ts";
import { ceil4 } from "../base/snap.ts";
import { layerMargins, spacingOf } from "../base/space.ts";
import { narrower } from "../labels/edge-label.ts";
import { measureText } from "../labels/text.ts";
import { type Placement, placeAcross } from "../place/across.ts";
import { planSideways } from "../place/sideways.ts";
import { withSizes } from "../place/size.ts";
import { planEnds, refineEnds } from "../route/ends.ts";
import type { LabelBox, LabelForm } from "../route/index.ts";
import type { StageInput } from "./input.ts";

type DiagramEdge = Diagram["edges"][number];

/** The width of a step's badge: its diameter. */
const BADGE_W = 2 * STEP.r;

/** The diagram as the layout works on it: steps placed, lanes and columns in order, cell texts sized, ends planned. */
function prepared(c: StageInput, T: Theme["type"]) {
  const { facts, m } = c;
  // Nodes placed by steps sit in layers from here on (specs/decisions, "Steps from another node"), and so do attached
  // nodes, in their anchors' rows or in the rows added for them.
  const stepped = withSizes(placeAttached(placeSteps(withFollowedWeights(facts)).d), m);
  // Column lanes keep each layer in lane order (specs/decisions, "Lanes run one way"); a file edited by hand may not.
  orderByLanes(stepped);
  orderByColumns(stepped);
  // A text in a cell takes room as a node does (specs/decisions, "A text is the picture's own words, and a note is words about one object").
  const sized = withCellTexts(stepped, (t) => {
    const box = measureText(stepped, t, m, T);
    return { w: box.w, h: box.h };
  });
  // Container ends route to a stand-in node and are cut at the container (specs/decisions, "Edges that end at containers").
  const ends = planEnds(sized);
  const d: Diagram = { ...sized, edges: ends.edges };
  return { stepped, sized, ends, d };
}

/** The type sizes, the nodes as they sit in layers, the margins and the room each label asks for. */
export function measure(c: StageInput) {
  const { facts, m } = c;
  // The diagram's theme decides the type sizes here and the paint in the scene (specs/decisions, "A stylesheet is a .grafical file, and the built-in ones form a library").
  const theme = themeOf(facts);
  const T = theme.type;
  const { stepped, sized, ends, d } = prepared(c, T);
  const labelStyle = T["edge-label"];
  const labelMetrics = m.metrics(labelStyle);
  const labelH = labelMetrics.ascent + labelMetrics.descent;
  // How far an edge's arrowheads reach, at its start and its end.
  const headsOf = (e: DiagramEdge) => {
    const head = strokeLook(edgeWidth(e, theme.paint), theme.paint).arrow.length;
    return {
      start: e.both === true ? head : 0,
      end: hasHead(theme.paint, d.types, e.type) ? head : 0,
    };
  };
  // Every label of the diagram, asked once for every stage after this one.
  const texts = labelsOf(d);
  const labels: Labels = { c, T, labelStyle, labelMetrics, labelH, headsOf, texts };
  const labelSizes = new Map<string, LabelBox>();
  for (const e of d.edges) {
    const box = labelBox(labels, e);
    if (box !== undefined) labelSizes.set(e.id, box);
  }
  const groupStyle = T["group-label"];
  return {
    ...c,
    theme,
    T,
    stepped,
    sized,
    ends,
    d,
    sp: spacingOf(d),
    // A layer's margins: its own, its nodes', its lane's and those of the groups that start or end in it (specs/decisions,
    // "Styles set spacing as CSS does, and a later style wins").
    marginAt: layerMargins(d),
    followable: everyNode(d),
    labelStyle,
    labelMetrics,
    labelH,
    labelSizes,
    labels: texts,
    // Every node's marks, asked once for every stage after this one.
    marks: marksByNode(d),
    headsOf,
    groupSubStyle: T["group-sublabel"],
    labelW: (g: { label: string }) => m.measure(g.label, groupStyle).width,
  };
}

/** What sizing an edge's label reads: the measurer, the type sizes, the label's style and metrics, and the arrowheads. */
interface Labels {
  c: StageInput;
  T: Theme["type"];
  labelStyle: Theme["type"]["edge-label"];
  labelMetrics: ReturnType<StageInput["m"]["metrics"]>;
  labelH: number;
  headsOf: (e: DiagramEdge) => { start: number; end: number };
  /** Every label of the diagram, by its object's id. */
  texts: ReadonlyMap<string, Label>;
}

/**
 * The room a label asks for, w by h: as it is, or with a step's badge. A step's badge rides the edge under one end of
 * its label's text, and the text stands off it (specs/decisions, "Step badges ride the edge"): the router finds room
 * for both. A badge with no text takes its own width and less than a line.
 */
function withBadge(e: DiagramEdge, text: string | undefined, w: number, h: number) {
  if (e.number === undefined) return { w, h };
  if (text === undefined) return { w: BADGE_W, h: STEP.r - ROUTE.labelGap };
  return { w: w + STEP.r, h: h + STEP.lift };
}

/** The room an edge's label and badge ask of the router, or undefined for an edge with neither. */
function labelBox(l: Labels, e: DiagramEdge): LabelBox | undefined {
  const { m } = l.c;
  const label = l.texts.get(e.id);
  const text = label?.text === "" ? undefined : label?.text;
  if (text === undefined && e.number === undefined) return undefined;
  // A stated break holds on every form (specs/decisions, "An agent sets a label's breaks and its alignment").
  const stated = text === undefined ? [] : m.wrap(text, l.labelStyle, Number.POSITIVE_INFINITY);
  const w = Math.max(0, ...stated.map((x) => x.width));
  const h = l.labelH + Math.max(0, stated.length - 1) * l.labelMetrics.lineHeight;
  let forms: LabelForm[] | undefined;
  return {
    ...withBadge(e, text, w, h),
    ...(e.number !== undefined ? { badge: l.headsOf(e) } : {}),
    ...(label?.seat === "beside" ? { beside: true } : {}),
    narrower: () => {
      forms ??=
        text === undefined
          ? []
          : narrower(text, w, m, l.T).map((f) => ({ ...f, ...withBadge(e, text, f.w, f.h) }));
      return forms;
    },
  };
}

type Measured = ReturnType<typeof measure>;

/** A group's label and its quieter second part take one span: edges keep clear of both. */
function groupWidths(c: Measured): Map<string, number> {
  const { d, m, labelW, groupSubStyle, labels } = c;
  return new Map(
    (d.groups ?? []).map((g) => {
      const label = labels.get(g.id);
      const sub = label?.sublabel;
      const w = labelW({ label: label?.text as string });
      return [
        g.id,
        w + (sub === undefined ? 0 : GROUP.sublabelGap + m.measure(sub, groupSubStyle).width),
      ];
    }),
  );
}

/** Edges that meet a column lane beside it (specs/decisions, "Lanes run one way"), and the node at their other end. */
function laneEndsOf(c: Measured): Map<string, { lane: string; node: string }> {
  const laneEnds = new Map<string, { lane: string; node: string }>();
  if (laneRun(c.d) !== "columns") return laneEnds;
  for (const e of c.d.edges) {
    const plan = c.ends.ends.get(e.id);
    for (const side of ["from", "to"] as const) {
      const end = plan?.[side];
      if (end?.kind !== "lane" || end.across) continue;
      laneEnds.set(e.id, { lane: end.id, node: side === "from" ? e.to : e.from });
    }
  }
  return laneEnds;
}

/**
 * The room a sideways edge asks of its gap. Two numbered edges between the same neighbours need room for both badges
 * side by side, each clear of its edge's arrowheads (specs/decisions, "Step badges ride the edge").
 */
function sideRooms(c: Measured, sideways: ReturnType<typeof planSideways>) {
  const { headsOf } = c;
  const numbered = new Map<string, number>();
  const factOf = new Map(c.d.edges.map((e) => [e.id, e]));
  for (const [id, slot] of sideways) {
    if (factOf.get(id)?.number === undefined) continue;
    const key = `${slot.left}\u0000${slot.right}`;
    numbered.set(key, (numbered.get(key) ?? 0) + 1);
  }
  const sideRoom = (id: string): number => {
    const e = factOf.get(id);
    const slot = sideways.get(id);
    if (e?.number === undefined || slot === undefined) return 0;
    if ((numbered.get(`${slot.left}\u0000${slot.right}`) ?? 0) < 2) return 0;
    const heads = headsOf(e);
    return 2 * BADGE_W + heads.start + heads.end + 2 * STEP.arrowClear + 2 * STEP.r + STEP.clear;
  };
  const sideHead = (id: string): number => {
    const e = factOf.get(id);
    if (e === undefined) return 0;
    const heads = headsOf(e);
    return Math.max(heads.start, heads.end);
  };
  return { numbered, sideRoom, sideHead };
}

/**
 * Where each wall up and down runs across: from the right of what lies left of it to the left of what lies right,
 * nodes included; and the layers it spans.
 */
function besideWallsOf(d: Diagram, { nodes, groups }: Placement) {
  return (d.walls ?? []).flatMap((w) => {
    const way = wallRun(d, w);
    const split = way?.run === "beside" ? wallSplit(d, way) : undefined;
    if (split === undefined || "layer" in split) return [];
    const left = new Set(split.left);
    const right = new Set(split.right);
    const edges = (ids: Set<string>, side: "right" | "left") => [
      ...[...ids].flatMap((id) => {
        const n = nodes.get(id);
        return n === undefined ? [] : [side === "right" ? n.x + n.w : n.x];
      }),
      ...groups
        .filter((g) => g.members.length > 0 && g.members.every((id) => ids.has(id)))
        .map((g) => (side === "right" ? g.x1 : g.x0)),
    ];
    const x0 = Math.max(...edges(left, "right"));
    const x1 = Math.min(...edges(right, "left"));
    return [{ wall: w, x0, x1, top: split.top, bottom: split.bottom }];
  });
}

/** What walls and column lanes take from the sides, and where each wall runs. */
export function sides(c: Measured) {
  const { T, sized, ends, d, labelH, labelSizes, m } = c;
  const groupW = groupWidths(c);
  const sideways = planSideways(
    d,
    (id) => labelSizes.get(id)?.w,
    (id) => labelSizes.get(id)?.h ?? labelH,
    (id) => {
      const s = labelSizes.get(id);
      return s?.badge === undefined && s?.beside !== true;
    },
  );
  // Walls up and down (specs/decisions, "Walls as space"): each label wraps to a few words, and the wall is as wide as
  // its widest line, or its least space.
  const wallStyle = T["layer-label"];
  const wallLines = new Map(
    (d.walls ?? []).map((w) => {
      const text = c.labels.get(w.id)?.text;
      return [w.id, text === undefined ? [] : m.wrap(text, wallStyle, WALL.labelWrap)];
    }),
  );
  const wallSpace = (id: string) =>
    Math.max(
      WALL.space,
      ceil4(Math.max(0, ...(wallLines.get(id) ?? []).map((l) => l.width)) + 2 * WALL.labelClear),
    );
  const { numbered, sideRoom, sideHead } = sideRooms(c, sideways);
  const placement = placeAcross(d, {
    sideways,
    edgeLabelW: (id) => labelSizes.get(id)?.w,
    sideRoom,
    sideHead,
    groupLabelW: (id) => groupW.get(id) ?? 0,
    laneEnds: laneEndsOf(c),
    wallSpace,
  });
  const { layers, nodes, groups } = placement;
  return {
    ...c,
    sideways,
    wallLines,
    numbered,
    placement,
    layers,
    nodes,
    groups,
    besideWalls: besideWallsOf(d, placement),
    refined: refineEnds(sized, ends, nodes),
  };
}
