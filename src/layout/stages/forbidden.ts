// The routing of the edges across: what is placed before it (walls, frames, bands, bars and the texts whose place is
// known), where no edge may pass, and the router's run over it.

import type { Diagram } from "../../objects/diagram.ts";
import { wallAllows } from "../../objects/members.ts";
import { everyNode } from "../../objects/places.ts";
import { laneRun, wallRun } from "../../objects/runs.ts";
import { SHAPES } from "../../shapes/index.ts";
import { drawnNode } from "../../theme/paint.ts";
import { BAND, GROUP, WALL } from "../base/sizes.ts";
import { columnOf } from "../grid/cells.ts";
import { markRects } from "../place/size.ts";
import { routeAcross } from "../route/index.ts";
import type { RouteExtra, WallRoom } from "../route/types.ts";
import { type bands, layerAt } from "./bands.ts";
import {
  closedAboveOf,
  forbidBottomOf,
  forbidThroughOf,
  forbidTopOf,
  gutterSidesOf,
  gutterTextsOf,
  type Placed,
  placedThings,
} from "./route-room.ts";

/** Spans across, by layer or gap, that an edge may not take. */
type Spans<K> = Map<K, [number, number][]>;

type Banded = ReturnType<typeof bands>;

/**
 * Walls that run across (DECISIONS.md, "Walls as space"): each takes its own space in the gutter just below the
 * lowest layer of its upper side, after the gutter's tracks.
 */
function acrossWallsOf(c: Banded) {
  const { d } = c;
  return (d.walls ?? []).flatMap((w) => {
    const way = wallRun(d, w);
    if (way?.run !== "across") return [];
    const gutter = Math.max(...way.first.map((id) => c.nodes.get(id)?.layer ?? 0));
    return [{ wall: w, gutter }];
  });
}

/** Where a node or a group of that id reaches across, or nothing when there is neither. */
function spanOfId(c: Banded, id: string): number[] {
  const n = c.nodes.get(id);
  if (n !== undefined) return [n.x, n.x + n.w];
  const g = c.groups.find((x) => x.id === id);
  if (g !== undefined) return [g.x0, g.x1];
  return [];
}

/** Each column's heading across, where it has one: over the nodes of its column. */
function headingsOf(c: Banded): Placed["headings"] {
  return (c.d.columns ?? []).flatMap((col) => {
    if (c.labels.get(col.id)?.text === undefined) return [];
    const xs = c.layers
      .flatMap((l) => l.nodes)
      .filter((n) => columnOf(n.is) === col.id)
      .flatMap((n) => [n.x, n.x + n.w]);
    return xs.length === 0 ? [] : [{ id: col.id, x0: Math.min(...xs), x1: Math.max(...xs) }];
  });
}

/** What is placed before routing, as route-room.ts draws it in rows: walls, frames, and the texts whose place is known. */
function placedOf(c: Banded, acrossWalls: ReturnType<typeof acrossWallsOf>): Placed {
  const { placement } = c;
  const bandX0 = c.contentLeft - BAND.padX;
  const bandX1 = c.contentRight + BAND.padX;
  return {
    besideWalls: c.besideWalls.map((b) => ({ id: b.wall.id, ...b })),
    acrossWalls: acrossWalls.flatMap(({ wall, gutter }) => {
      const xs = [...wall.between, ...wall.and].flatMap((id) => spanOfId(c, id));
      if (xs.length === 0) return [];
      const [x0, x1] = [Math.min(...xs) - WALL.reach, Math.max(...xs) + WALL.reach];
      return [{ id: wall.id, x0, x1, gutter }];
    }),
    groups: placement.groups.map((g) => ({
      ...g,
      ...(g.titleAt === undefined ? {} : { title: { x: g.labelX, w: g.labelW, at: g.titleAt } }),
    })),
    lanes: laneRun(c.d) === "columns" ? placement.lanes : [],
    layerLanes: laneRun(c.d) === "layers" ? layerLanesOf(c) : [],
    headings: headingsOf(c),
    bars: statedBarsOf(c, bandX0, bandX1),
    nodes: nodesOf(c),
    bands: [...c.bandLayers].flatMap(([layer, b]) =>
      b.bar || !Number.isFinite(bandX0)
        ? []
        : [
            {
              id: b.id,
              x0: bandX0,
              x1: bandX1,
              layer,
              ...(b.label === undefined ? {} : { label: { x: b.labelX, w: b.labelW } }),
            },
          ],
    ),
    layers: c.layers.length,
  };
}

/** Each run of layers in one lane, where lanes run as layers: its first and last layer. */
function layerLanesOf(c: Banded): Placed["layerLanes"] {
  const laneOf = (i: number) => c.d.layers[c.layers[i]?.index ?? -1]?.lane;
  const out: Placed["layerLanes"] = [];
  c.layers.forEach((_, i) => {
    const id = laneOf(i);
    const last = out[out.length - 1];
    if (id === undefined) return;
    if (last !== undefined && last.id === id && last.last === i - 1) last.last = i;
    else out.push({ id, first: i, last: i });
  });
  return out;
}

/**
 * Each bar whose label sits at the agent's stated fraction, with the label where it sits along the bar: as wide as
 * the group's clearance the checker keeps it from the edges that pass it, past a text's.
 */
function statedBarsOf(c: Banded, x0: number, x1: number): Placed["bars"] {
  const more = GROUP.clear - GROUP.labelClear;
  return [...c.bandLayers].flatMap(([layer, b]) => {
    const at = layerAt(c, layer);
    if (!b.bar || b.label === undefined || at === undefined || !Number.isFinite(x0)) return [];
    const label = { x: c.headX(at, b.labelW) - more, w: b.labelW + 2 * more };
    return [{ id: b.id, x0, x1, layer, label }];
  });
}

/** Each node across with its corner marks, whose place its node's fixes. */
function nodesOf(c: Banded): Placed["nodes"] {
  const types = new Map(everyNode(c.d).map((n) => [n.id, n.type] as const));
  return c.layers.flatMap((l, layer) =>
    l.nodes.flatMap((n) => {
      const marks = c.marks.get(n.id);
      const type = types.get(n.id);
      if (marks === undefined || type === undefined) return [];
      const shape = SHAPES[drawnNode(c.theme.paint, c.d.types, type).shape];
      const rects = markRects(marks, { x: n.x, y: 0, w: n.w, h: 0 }, c.m, shape);
      const corners = rects.filter((r) => r.slot !== "left");
      if (corners.length === 0) return [];
      return [
        {
          id: n.id,
          x0: n.x,
          x1: n.x + n.w,
          layer,
          marks: corners.map((r) => ({
            x0: r.rect.x,
            x1: r.rect.x + r.rect.w,
            top: r.slot.startsWith("top"),
          })),
        },
      ];
    }),
  );
}

/** Where no track may run in a gap, by `${layer}:${k}`: the label of an edge that runs sideways, in the gap it crosses. */
function forbidGapOf(c: Banded): Spans<string> {
  const forbidGap: Spans<string> = new Map();
  for (const [id, x0] of c.placement.sideLabels) {
    const slot = c.sideways.get(id);
    const right = slot === undefined ? undefined : c.nodes.get(slot.right);
    const w = c.labelSizes.get(id)?.w ?? 0;
    if (right === undefined) continue;
    const key = `${right.layer}:${right.order}`;
    const list = forbidGap.get(key) ?? [];
    list.push([x0 - GROUP.labelClear, x0 + w + GROUP.labelClear]);
    forbidGap.set(key, list);
  }
  return forbidGap;
}

/** The ends, by edge id, that meet a band across layers. */
const bandEndsOf = (c: Banded) =>
  new Map(
    [...c.ends.ends].map(([id, p]) => [
      id,
      {
        from: p.from?.kind === "layer" && p.from.across,
        to: p.to?.kind === "layer" && p.to.across,
      },
    ]),
  );

/** Each wall across as the router keeps edges out of it: its space, its gutter, and the edges it lets through. */
function wallRoomsOf(d: Diagram, placed: Placed): WallRoom[] {
  return placed.acrossWalls.flatMap(({ id, x0, x1, gutter }) => {
    const wall = d.walls?.find((w) => w.id === id);
    if (wall === undefined) return [];
    const lets = new Set(d.edges.filter((e) => wallAllows(d, wall, e)).map((e) => e.id));
    return [{ x0, x1, gutter, lets }];
  });
}

/** The edges that never leave by a side: those to a column lane, and those that meet a bar at its top or bottom. */
const noSideExitOf = (c: Banded, run: ReturnType<typeof laneRun>) =>
  new Set([
    ...(run === "columns"
      ? [...c.ends.ends]
          .filter(([, p]) => p.from?.kind === "lane" || p.to?.kind === "lane")
          .map(([id]) => id)
      : []),
    // An edge meets a bar at its top or bottom, never at a stand-in's side.
    ...c.standOf.keys(),
  ]);

/** Where no edge may pass, and the routing of the edges across. */
export function forbidden(c: Banded) {
  const { d, placement } = c;
  const run = laneRun(d);
  const colLanes = run === "columns" ? placement.lanes : [];
  const acrossWalls = acrossWallsOf(c);
  const placed = placedOf(c, acrossWalls);
  const things = placedThings(placed);
  const extra: RouteExtra = {
    sideways: c.sideways,
    forbidTop: forbidTopOf(things, c.layers.length),
    forbidBottom: forbidBottomOf(things, c.layers.length),
    forbidThrough: forbidThroughOf(things, c.layers.length),
    forbidGap: forbidGapOf(c),
    sideLabelX: placement.sideLabels,
    alone: new Set(c.ends.ends.keys()),
    bandEnds: bandEndsOf(c),
    closedAbove: closedAboveOf(things, c.layers.length),
    boxes: placement.groups.map((g) => ({
      id: g.id,
      x0: g.x0,
      x1: g.x1,
      top: g.top,
      bottom: g.bottom,
      members: new Set(g.members),
    })),
    gutterSides: gutterSidesOf(things, c.layers.length),
    gutterTexts: gutterTextsOf(things, c.layers.length),
    walls: wallRoomsOf(d, placed),
    noSideExit: noSideExitOf(c, run),
    paint: c.theme.paint,
    types: c.d.types,
  };
  const routing = routeAcross({
    layers: c.routeLayers,
    nodes: c.routeNodes,
    edges: c.routeEdges,
    labels: c.labelSizes,
    pitch: c.sp.trackPitch,
    extra,
  });

  return { ...c, run, colLanes, acrossWalls, routing };
}
