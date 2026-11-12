import { withFollowedWeights } from "../../model/like.ts";
import { orderByColumns } from "../../model/objects/column.ts";
import type { Diagram } from "../../model/objects/diagram.ts";
import { laneRun, orderByLanes } from "../../model/objects/lane.ts";
import { everyNode } from "../../model/objects/node.ts";
import { wallRun, wallSplit } from "../../model/objects/wall.ts";
import { GROUP, ROUTE, STEP, WALL } from "../../theme/geometry.ts";
import { edgeWidth, hasHead, strokeLook } from "../../theme/paint.ts";
import { themeOf } from "../../theme/themes.ts";
import { ceil4, narrower } from "../compose.ts";
import { planEnds, refineEnds } from "../ends.ts";
import { placeAcross } from "../place.ts";
import type { LabelBox, LabelForm } from "../route/index.ts";
import { measureText, withCellTexts } from "../seat/text.ts";
import { planSideways } from "../side.ts";
import { withSizes } from "../size.ts";
import { layerMargins, spacingOf } from "../space.ts";
import { placeSteps } from "../steps.ts";
import type { StageInput } from "./input.ts";

/** The type sizes, the nodes as they sit in layers, the margins and the room each label asks for. */
export function measure(c: StageInput) {
  const { facts, m } = c;
  // The diagram's theme decides the type sizes here and the paint in the scene (specs/decisions, "A stylesheet is a .grafical file, and the built-in ones form a library").
  const theme = themeOf(facts);
  const T = theme.type;
  // Nodes placed by steps sit in layers from here on (specs/decisions, "Steps from another node").
  const stepped = withSizes(placeSteps(withFollowedWeights(facts)).d, m);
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
  const sp = spacingOf(d);
  // A layer's margins: its own, its nodes', its lane's and those of the groups that start or end in it (specs/decisions,
  // "Styles set spacing as CSS does, and a later style wins").
  const marginAt = layerMargins(d);

  const followable = everyNode(d);
  const labelStyle = T["edge-label"];
  const labelMetrics = m.metrics(labelStyle);
  const labelH = labelMetrics.ascent + labelMetrics.descent;
  const labelSizes = new Map<string, LabelBox>();
  // How far an edge's arrowheads reach, at its start and its end.
  const headsOf = (e: Diagram["edges"][number]) => {
    const head = strokeLook(edgeWidth(e, theme.paint), theme.paint).arrow.length;
    return { start: e.both === true ? head : 0, end: hasHead(e.kind) ? head : 0 };
  };
  for (const e of d.edges) {
    const text = e.label === "" ? undefined : e.label;
    if (text === undefined && e.step === undefined) continue;
    // A step's badge rides the edge under one end of its label's text, and the text stands
    // off it (specs/decisions, "Step badges ride the edge"): the router finds room for both.
    const step = e.step !== undefined;
    const size = (w: number, h: number) =>
      !step
        ? { w, h }
        : text === undefined
          ? { w: 2 * STEP.r, h: STEP.r - ROUTE.labelGap }
          : { w: w + STEP.r, h: h + STEP.lift };
    // A stated break holds on every form (specs/decisions, "An agent sets a label's breaks and its alignment").
    const stated = text === undefined ? [] : m.wrap(text, labelStyle, Number.POSITIVE_INFINITY);
    const w = Math.max(0, ...stated.map((l) => l.width));
    const h = labelH + Math.max(0, stated.length - 1) * labelMetrics.lineHeight;
    let forms: LabelForm[] | undefined;
    labelSizes.set(e.id, {
      ...size(w, h),
      ...(step ? { badge: headsOf(e) } : {}),
      ...(e.seat === "beside" ? { beside: true } : {}),
      narrower: () => {
        forms ??=
          text === undefined
            ? []
            : narrower(text, w, m, T).map((f) => ({ ...f, ...size(f.w, f.h) }));
        return forms;
      },
    });
  }
  const groupStyle = T["group-label"];
  const groupSubStyle = T["group-sublabel"];
  const labelW = (g: { label: string }) => m.measure(g.label, groupStyle).width;
  return {
    ...c,
    theme,
    T,
    stepped,
    sized,
    ends,
    d,
    sp,
    marginAt,
    followable,
    labelStyle,
    labelMetrics,
    labelH,
    labelSizes,
    headsOf,
    groupSubStyle,
    labelW,
  };
}

/** What walls and column lanes take from the sides, and where each wall runs. */
export function sides(c: ReturnType<typeof measure>) {
  const { T, sized, ends, d, labelH, labelSizes, headsOf, groupSubStyle, labelW, m } = c;
  // A group's label and its quieter second part take one span: edges keep clear of both.
  const groupW = new Map(
    (d.groups ?? []).map((g) => [
      g.id,
      labelW(g) +
        (g.sublabel === undefined
          ? 0
          : GROUP.sublabelGap + m.measure(g.sublabel, groupSubStyle).width),
    ]),
  );
  const sideways = planSideways(
    d,
    (id) => labelSizes.get(id)?.w,
    (id) => labelSizes.get(id)?.h ?? labelH,
    (id) => {
      const s = labelSizes.get(id);
      return s?.badge === undefined && s?.beside !== true;
    },
  );
  // Edges that meet a column lane beside it (specs/decisions, "Lanes run one way"), and the node at their other end.
  const laneEnds = new Map<string, { lane: string; node: string }>();
  if (laneRun(d) === "columns") {
    for (const e of d.edges) {
      const plan = ends.ends.get(e.id);
      for (const side of ["from", "to"] as const) {
        const end = plan?.[side];
        if (end?.kind !== "lane" || end.across) continue;
        laneEnds.set(e.id, { lane: end.id, node: side === "from" ? e.to : e.from });
      }
    }
  }
  // Walls up and down (specs/decisions, "Walls as space"): each label wraps to a few words, and the wall is as wide as
  // its widest line, or its least space.
  const wallStyle = T["layer-label"];
  const wallLines = new Map(
    (d.walls ?? []).map((w) => [
      w.id,
      w.label === undefined ? [] : m.wrap(w.label, wallStyle, WALL.labelWrap),
    ]),
  );
  const wallSpace = (id: string) =>
    Math.max(
      WALL.space,
      ceil4(Math.max(0, ...(wallLines.get(id) ?? []).map((l) => l.width)) + 2 * WALL.labelClear),
    );
  // Two numbered edges between the same neighbours need room for both badges side by
  // side, each clear of its edge's arrowheads (specs/decisions, "Step badges ride the edge").
  const numbered = new Map<string, number>();
  const factOf = new Map(d.edges.map((e) => [e.id, e]));
  for (const [id, slot] of sideways) {
    if (factOf.get(id)?.step === undefined) continue;
    const key = `${slot.left}\u0000${slot.right}`;
    numbered.set(key, (numbered.get(key) ?? 0) + 1);
  }
  const sideRoom = (id: string): number => {
    const e = factOf.get(id);
    const slot = sideways.get(id);
    if (e?.step === undefined || slot === undefined) return 0;
    if ((numbered.get(`${slot.left}\u0000${slot.right}`) ?? 0) < 2) return 0;
    const heads = headsOf(e);
    return 4 * STEP.r + heads.start + heads.end + 2 * STEP.arrowClear + 2 * STEP.r + STEP.clear;
  };
  const sideHead = (id: string): number => {
    const e = factOf.get(id);
    if (e === undefined) return 0;
    const heads = headsOf(e);
    return Math.max(heads.start, heads.end);
  };
  const placement = placeAcross(d, {
    sideways,
    edgeLabelW: (id) => labelSizes.get(id)?.w,
    sideRoom,
    sideHead,
    groupLabelW: (id) => groupW.get(id) ?? 0,
    laneEnds,
    wallSpace,
  });
  const { layers, nodes, groups } = placement;
  // Where each wall up and down runs across: from the right of what lies left of it to
  // the left of what lies right, nodes included; and the layers it spans.
  const besideWalls = (d.walls ?? []).flatMap((w) => {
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
  const refined = refineEnds(sized, ends, nodes);
  return {
    ...c,
    sideways,
    wallLines,
    numbered,
    placement,
    layers,
    nodes,
    groups,
    besideWalls,
    refined,
  };
}
