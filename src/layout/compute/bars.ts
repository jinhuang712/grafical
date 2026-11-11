import { laneRun } from "../../model/objects/lane.ts";
import { wallRun } from "../../model/objects/wall.ts";
import { BAND, BAR, GROUP, LANE, WALL } from "../../theme/geometry.ts";
import { cmpIds } from "../compose.ts";
import { centreX, type PNode, reach } from "../place.ts";
import { routeAcross } from "../route/index.ts";
import type { sides } from "./measure.ts";

/** The bars: layers with no node that an edge ends at. */
export function bars(c: ReturnType<typeof sides>) {
  const { ends, layers, nodes, refined } = c;
  // Bars (specs/decisions, "A layer with no node as one bar"): a layer with no node that an edge ends at, or that has a look,
  // is one bar high, and each edge meets it straight past its other end. The router knows only nodes, so a
  // narrow stand-in sits in the bar there, shared by edges whose other ends lie close.
  const barStands = new Map<number, PNode[]>();
  const standOf = new Map<string, { from?: string; to?: string }>();
  for (const l of layers) {
    if (!ends.bars.has(l.id)) continue;
    l.layerH = BAR.h;
    const meets: { edge: string; side: "from" | "to"; x: number }[] = [];
    for (const e of refined) {
      for (const side of ["from", "to"] as const) {
        const other = nodes.get(side === "from" ? e.to : e.from);
        if (e[side] === l.id && other !== undefined)
          meets.push({ edge: e.id, side, x: centreX(other) });
      }
    }
    meets.sort((a, b) => a.x - b.x || cmpIds(a.edge, b.edge));
    const runs: (typeof meets)[] = [];
    for (const mt of meets) {
      const last = runs[runs.length - 1];
      const lastX = last?.[last.length - 1]?.x;
      if (last !== undefined && lastX !== undefined && mt.x - lastX < BAR.standW + BAR.standGap)
        last.push(mt);
      else runs.push([mt]);
    }
    const stands = runs.map((run, k): PNode => {
      const id = `${l.id}\u0000${k}`;
      for (const mt of run) standOf.set(mt.edge, { ...standOf.get(mt.edge), [mt.side]: id });
      const x0 = (run[0]?.x ?? 0) - BAR.standW / 2;
      const x1 = (run[run.length - 1]?.x ?? 0) + BAR.standW / 2;
      const node = { id, label: "", kind: "service" as const };
      return { id, node, layer: l.index, order: k, col: -1, x: x0, w: x1 - x0, h: BAR.h };
    });
    barStands.set(l.index, stands);
  }
  const routeEdges = refined.map((e) => {
    const s = standOf.get(e.id);
    return s === undefined ? e : { ...e, from: s.from ?? e.from, to: s.to ?? e.to };
  });
  const routeLayers = layers.map((l) => {
    const stands = barStands.get(l.index);
    return stands === undefined ? l : { ...l, nodes: stands };
  });
  const routeNodes = new Map(nodes);
  for (const stands of barStands.values()) for (const n of stands) routeNodes.set(n.id, n);

  return { ...c, barStands, standOf, routeEdges, routeLayers, routeNodes };
}

/** The bands: layers an edge ends at or that have a look. */
export function bands(c: ReturnType<typeof bars>) {
  const { T, ends, d, layers, nodes, groups, barStands, m } = c;
  // Bands (specs/decisions, "Edges that end at containers", "A layer with a look is drawn"): the layers an edge ends at or
  // that have a look, drawn across the content. Each band's label sits in its head above the layer, at the content's
  // left edge.
  let contentLeft = Number.POSITIVE_INFINITY;
  let contentRight = Number.NEGATIVE_INFINITY;
  for (const n of nodes.values()) {
    contentLeft = Math.min(contentLeft, n.x);
    contentRight = Math.max(contentRight, n.x + n.w);
  }
  for (const g of groups) {
    const [x0, x1] = reach(g);
    contentLeft = Math.min(contentLeft, x0);
    contentRight = Math.max(contentRight, x1);
  }
  const bandStyle = T["layer-label"];
  /** Where a layer's label starts at a fraction of its head, its own point meeting the head's. */
  const headX = (at: number, w: number) => {
    const left = contentLeft - BAND.padX + BAND.labelInset;
    const right = contentRight + BAND.padX - BAND.labelInset;
    return left + at * (right - left - w);
  };
  const bandLayers = new Map<
    number,
    { id: string; label?: string; labelX: number; labelW: number; bar: boolean; blocked?: true }
  >();
  layers.forEach((l, i) => {
    if (!ends.bands.has(l.id) || !Number.isFinite(contentLeft)) return;
    const stands = barStands.get(i);
    // The lane already says it (specs/decisions, "A band in a lane of its name draws no label").
    const laneId = d.layers.find((x) => x.id === l.id)?.lane;
    const inLane = d.lanes?.find((x) => x.id === laneId)?.label === l.label;
    const label = inLane ? undefined : l.label;
    // A layer with no label draws no name (specs/decisions, "A layer with a look is drawn"), and its band has no head.
    if (label === undefined) {
      const labelX = contentLeft - BAND.padX + BAND.labelInset;
      bandLayers.set(i, { id: l.id, labelX, labelW: 0, bar: stands !== undefined });
      return;
    }
    const labelW = m.measure(label, bandStyle).width;
    if (stands !== undefined) {
      // A bar's label is seated once the edges that pass it are routed, below.
      bandLayers.set(i, { id: l.id, label, labelX: Number.NaN, labelW, bar: true });
      return;
    }
    // The label goes above the first stretch of its layer with no node below it, so
    // that no edge into a node's top must cross it; failing that, left of the content.
    const need = labelW + 2 * GROUP.clear;
    let edge = contentLeft - BAND.padX + BAND.labelInset - GROUP.clear;
    let labelX: number | undefined;
    const fraction = d.layers[i]?.labelAt;
    const atFraction = fraction === undefined ? undefined : headX(fraction, labelW);
    if (atFraction !== undefined) {
      bandLayers.set(i, { id: l.id, label, labelX: atFraction, labelW, bar: false });
      return;
    }
    for (const n of [...l.nodes, undefined]) {
      const end = n === undefined ? contentRight + BAND.padX - BAND.labelInset + GROUP.clear : n.x;
      if (end - edge >= need) {
        labelX = edge + GROUP.clear;
        break;
      }
      if (n !== undefined) edge = Math.max(edge, n.x + n.w);
    }
    labelX ??= contentLeft - BAND.padX - labelW - GROUP.clear;
    bandLayers.set(i, { id: l.id, label, labelX, labelW, bar: false });
  });

  return { ...c, contentLeft, contentRight, bandStyle, headX, bandLayers };
}

/** Where no edge may pass, and the routing of the edges across. */
export function forbidden(c: ReturnType<typeof bands>) {
  const {
    ends,
    d,
    sp,
    labelSizes,
    sideways,
    placement,
    layers,
    nodes,
    groups,
    besideWalls,
    standOf,
    routeEdges,
    routeLayers,
    routeNodes,
    bandLayers,
  } = c;
  // Where no vertical edge may pass: a band's label, above its layer, and the label of an
  // edge that runs sideways, in the gap it crosses. A group's label moves no edge: an edge
  // across it refuses the write; nor does a bar's, seated once the edges are routed
  // (specs/decisions, "A group's label moves no node and no edge").
  const forbidTop = new Map<number, [number, number][]>();
  // No edge runs down through a wall up and down, in the layers it spans (specs/decisions, "Walls as space").
  for (const b of besideWalls) {
    for (let r = b.top; r <= b.bottom; r++) {
      forbidTop.set(r, [...(forbidTop.get(r) ?? []), [b.x0, b.x1]]);
    }
  }
  for (const [li, b] of bandLayers) {
    if (b.label === undefined || b.bar) continue;
    const list = forbidTop.get(li) ?? [];
    list.push([b.labelX - GROUP.labelClear, b.labelX + b.labelW + GROUP.labelClear]);
    forbidTop.set(li, list);
  }
  // A column lane's sides run the whole height: no edge runs along one.
  const run = laneRun(d);
  const colLanes = run === "columns" ? placement.lanes : [];
  const laneSides = colLanes.flatMap((l, k) => (k === 0 ? [l.x0, l.x1] : [l.x1]));
  if (laneSides.length > 0) {
    for (const l of layers) {
      const list = forbidTop.get(l.index) ?? [];
      for (const x of laneSides) list.push([x - LANE.lineClear, x + LANE.lineClear]);
      forbidTop.set(l.index, list);
    }
  }
  // Walls that run across (specs/decisions, "Walls as space"): each takes its own space in the gutter just below the
  // lowest layer of its upper side, after the gutter's tracks.
  const acrossWalls = (d.walls ?? []).flatMap((w) => {
    const way = wallRun(d, w);
    if (way?.run !== "across") return [];
    const gutter = Math.max(...way.first.map((id) => nodes.get(id)?.layer ?? 0));
    return [{ wall: w, gutter }];
  });
  // Where an edge between two nodes of a layer may not take the gutter above it: a wall
  // across there lies between the gutter's tracks and the layer, a wall up and down runs
  // through it or reaches into it, and a lane's border runs below its tracks.
  const closedAbove = new Map<number, [number, number][]>();
  const close = (li: number, span: [number, number]) =>
    closedAbove.set(li, [...(closedAbove.get(li) ?? []), span]);
  for (const { wall, gutter } of acrossWalls) {
    const xs = [...wall.between, ...wall.and].flatMap((id) => {
      const n = nodes.get(id);
      const g = groups.find((x) => x.id === id);
      return n !== undefined ? [n.x, n.x + n.w] : g !== undefined ? [g.x0, g.x1] : [];
    });
    if (xs.length > 0)
      close(gutter + 1, [Math.min(...xs) - WALL.reach, Math.max(...xs) + WALL.reach]);
  }
  // A wall up and down reaches past its nodes, into the gutters above and below its layers.
  for (const b of besideWalls) for (let r = b.top; r <= b.bottom + 1; r++) close(r, [b.x0, b.x1]);
  if (run === "layers") {
    const laneOf = (i: number) => d.layers[layers[i]?.index ?? -1]?.lane;
    for (let i = 1; i < layers.length; i++) {
      if (laneOf(i) !== laneOf(i - 1)) close(i, [-Infinity, Infinity]);
    }
  }
  const forbidGap = new Map<string, [number, number][]>();
  for (const [id, x0] of placement.sideLabels) {
    const slot = sideways.get(id);
    const right = slot === undefined ? undefined : nodes.get(slot.right);
    const w = labelSizes.get(id)?.w ?? 0;
    if (right === undefined) continue;
    const key = `${right.layer}:${right.order}`;
    const list = forbidGap.get(key) ?? [];
    list.push([x0 - GROUP.labelClear, x0 + w + GROUP.labelClear]);
    forbidGap.set(key, list);
  }
  const routing = routeAcross(routeLayers, routeNodes, routeEdges, labelSizes, sp.trackPitch, {
    sideways,
    forbidTop,
    forbidGap,
    sideLabelX: placement.sideLabels,
    alone: new Set(ends.ends.keys()),
    bandEnds: new Map(
      [...ends.ends].map(([id, p]) => [
        id,
        {
          from: p.from?.kind === "layer" && p.from.across,
          to: p.to?.kind === "layer" && p.to.across,
        },
      ]),
    ),
    closedAbove,
    boxes: placement.groups.map((g) => ({
      id: g.id,
      x0: g.x0,
      x1: g.x1,
      top: g.top,
      bottom: g.bottom,
      members: new Set(g.members),
    })),
    laneSides,
    // An edge meets a bar at its top or bottom, never at a stand-in's side.
    noSideExit: new Set([
      ...(run === "columns"
        ? [...ends.ends]
            .filter(([, p]) => p.from?.kind === "lane" || p.to?.kind === "lane")
            .map(([id]) => id)
        : []),
      ...standOf.keys(),
    ]),
  });

  return {
    ...c,
    forbidTop,
    run,
    colLanes,
    laneSides,
    acrossWalls,
    closedAbove,
    close,
    forbidGap,
    routing,
  };
}
