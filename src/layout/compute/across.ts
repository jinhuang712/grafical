import { BAND, GROUP, LANE } from "../../theme/geometry.ts";
import { ceil4 } from "../compose.ts";
import { type PNode, reach } from "../place.ts";
import {
  layerSides,
  marginOf,
  NO_MARGIN,
  regionMargins,
  widest as widestMargin,
} from "../space.ts";
import { lineHeight } from "../text.ts";
import type { forbidden } from "./bars.ts";

/** Where each bar's label sits, the margins at the canvas sides, the lanes and their headers, and how far the drawing reaches across. */
export function across(c: ReturnType<typeof forbidden>) {
  const {
    T,
    d,
    labelSizes,
    placement,
    layers,
    nodes,
    groups,
    barStands,
    contentLeft,
    contentRight,
    headX,
    bandLayers,
    run,
    colLanes,
    routing,
    m,
    withText,
  } = c;
  // A bar's label sits in the middle of it when no edge meets that stretch: 16 px clear of the
  // stand-ins of the edges that end at it, and of each edge that passes it, where the router ran it
  // (specs/decisions, "A bar's name sits in its middle unless an edge passes there"). Else it takes
  // the first such stretch from the left. Failing that, left of the content and of those edges, and
  // the bar reaches it. No edge moves for it (specs/decisions, "A layer with no node as one bar",
  // "Unreadable is refused and costly is reported").
  // The bar's middle is its drawn one: a band's label left of the content widens every bar, so the
  // seats are drawn again from the bar they made, a few times at most.
  const bandsLeft = () =>
    Math.min(
      contentLeft - BAND.padX,
      ...[...bandLayers.values()]
        .filter((b) => Number.isFinite(b.labelX))
        .map((b) => b.labelX - BAND.labelInset),
    );
  let barLeft = bandsLeft();
  for (let pass = 0; pass < 4; pass++) {
    for (const [i, b] of bandLayers) {
      if (!b.bar || b.label === undefined) continue;
      const taken: [number, number][] = (barStands.get(i) ?? []).map((s) => [s.x, s.x + s.w]);
      for (const pl of routing.plans) {
        // As assembled: an edge runs down through each layer between its ends at its gap's x.
        let x = pl.turn ?? pl.srcPort;
        pl.between.forEach((li, j) => {
          x = pl.gapX[j] ?? x;
          if (li === i) taken.push([x, x]);
        });
      }
      taken.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      let edge = contentLeft - BAND.padX + BAND.labelInset;
      let labelX: number | undefined;
      const stated = d.layers[i]?.labelAt;
      if (stated !== undefined) {
        const x = headX(stated, b.labelW);
        const hit = taken.some((s) => s[0] - GROUP.clear < x + b.labelW && x < s[1] + GROUP.clear);
        bandLayers.set(i, { ...b, labelX: x, ...(hit ? { blocked: true as const } : {}) });
        continue;
      }
      const middle = (barLeft + contentRight + BAND.padX - b.labelW) / 2;
      if (
        !taken.some((s) => s[0] - GROUP.clear < middle + b.labelW && middle < s[1] + GROUP.clear)
      ) {
        bandLayers.set(i, { ...b, labelX: middle });
        continue;
      }
      for (const s of [...taken, undefined]) {
        const end =
          s === undefined ? contentRight + BAND.padX - BAND.labelInset : s[0] - GROUP.clear;
        if (end - edge >= b.labelW) {
          labelX = edge;
          break;
        }
        if (s !== undefined) edge = Math.max(edge, s[1] + GROUP.clear);
      }
      const left = Math.min(
        contentLeft - BAND.padX - BAND.labelInset,
        ...taken.map((s) => s[0] - GROUP.clear),
      );
      bandLayers.set(i, { ...b, labelX: labelX ?? left - b.labelW });
    }
    const next = bandsLeft();
    if (next === barLeft) break;
    barLeft = next;
  }
  // A band reaches the label it carries, when that sits left of the content.
  const bandLeft = Math.min(
    contentLeft - BAND.padX,
    ...[...bandLayers.values()].map((b) => b.labelX - BAND.labelInset),
  );

  // Across: the content is symmetric about the centre line.
  let half = 0;
  let low = 0;
  let high = 0;
  const see = (x: number) => {
    if (!Number.isFinite(x)) return;
    half = Math.max(half, Math.abs(x));
    low = Math.min(low, x);
    high = Math.max(high, x);
  };
  for (const n of nodes.values()) {
    see(n.x);
    see(n.x + n.w);
  }
  for (const g of groups) {
    const [x0, x1] = reach(g);
    see(x0);
    see(x1);
  }
  if (bandLayers.size > 0) {
    see(bandLeft);
    see(contentRight + BAND.padX);
  }
  for (const [id, x0] of placement.sideLabels) {
    see(x0);
    see(x0 + (labelSizes.get(id)?.w ?? 0));
  }
  if (Number.isFinite(routing.minX)) see(routing.minX - 16);
  if (Number.isFinite(routing.maxX)) see(routing.maxX + 16);
  // A margin is room outside an object's own box, added to what parts it from its neighbour on that side, and the canvas
  // side is a neighbour (specs/decisions, "Every attribute of a style may be set on the object itself"): a node outside
  // every group, an outermost group's frame, a column's strip and a layer's content each keep their left and right
  // margins from it, or from the lane header when lanes run as layers. Inside a frame the frame is the neighbour, and
  // above and below the layers' margins already reach the canvas.
  const sideOf = layerSides(d);
  const region = regionMargins(d);
  const outerFrame = new Map(
    groups
      .filter((g) => g.parent === undefined)
      .flatMap((g) => g.members.map((id) => [id, g] as const)),
  );
  let reachLeft = Number.POSITIVE_INFINITY;
  let reachRight = Number.NEGATIVE_INFINITY;
  const keep = (x0: number, x1: number, room: { left: number; right: number }) => {
    if (room.left > 0) reachLeft = Math.min(reachLeft, x0 - room.left);
    if (room.right > 0) reachRight = Math.max(reachRight, x1 + room.right);
  };
  /** Where a node and the frame around it, if any, reach across. */
  const across = (n: PNode): [number, number] => {
    const g = outerFrame.get(n.id);
    return g === undefined ? [n.x, n.x + n.w] : reach(g);
  };
  for (const n of nodes.values()) {
    if (!outerFrame.has(n.id)) keep(n.x, n.x + n.w, marginOf(d, n.node));
  }
  for (const g of groups) {
    if (g.parent !== undefined) continue;
    const [x0, x1] = reach(g);
    keep(
      x0,
      x1,
      marginOf(
        d,
        d.groups?.find((x) => x.id === g.id),
      ),
    );
  }
  for (const c of d.columns ?? []) {
    const strip = [...nodes.values()].filter((n) => n.node.column === c.id);
    if (strip.length === 0) continue;
    keep(
      Math.min(...strip.map((n) => n.x)),
      Math.max(...strip.map((n) => n.x + n.w)),
      region(c.id),
    );
  }
  for (const l of layers) {
    if (l.nodes.length === 0) continue;
    const spans = l.nodes.map(across);
    keep(Math.min(...spans.map((x) => x[0])), Math.max(...spans.map((x) => x[1])), sideOf(l.id));
  }
  const [lowBefore, highBefore] = [low, high];
  see(reachLeft);
  see(reachRight);
  // Room a margin takes at one side is not mirrored at the other.
  const indented = low < lowBefore || high > highBefore;
  // A lane's margins are room outside its band (specs/decisions, "Every attribute of a style may be set on the object
  // itself"). Layer lanes share their left and right sides, and column lanes their top and bottom, so the widest margin
  // of those lanes on such a side keeps all of them from what lies past it.

  // Lanes (specs/decisions, "Lanes run one way"). Layer lanes share one header column, left of everything the layers
  // hold, edges included. Column lanes have a header on top, as wide as the lane.
  const laneStyle = T["lane-label"];
  const laneLh = lineHeight("lane-label", m, T);
  const layerLanes: { id: string; label: string; first: number; last: number }[] = [];
  if (run === "layers") {
    for (const lane of d.lanes ?? []) {
      const laneLayers = layers
        .filter((l) => d.layers[l.index]?.lane === lane.id)
        .map((l) => l.index);
      if (laneLayers.length === 0) continue;
      layerLanes.push({
        id: lane.id,
        label: lane.label,
        first: laneLayers[0] as number,
        last: laneLayers[laneLayers.length - 1] as number,
      });
    }
  }
  let laneLeft = 0;
  let laneRight = 0;
  let headW = 0;
  if (layerLanes.length > 0) {
    const widest = Math.max(...layerLanes.map((x) => m.measure(x.label, laneStyle).width));
    headW = ceil4(Math.min(widest, LANE.headMax) + 2 * LANE.labelInset);
    // A lane whose layers hold no node yet still has its header, beside an empty content at the centre.
    const empty = !Number.isFinite(contentLeft);
    let left = bandLayers.size > 0 ? bandLeft : empty ? 0 : contentLeft;
    let right = bandLayers.size > 0 ? contentRight + BAND.padX : empty ? 0 : contentRight;
    if (Number.isFinite(routing.minX)) left = Math.min(left, routing.minX);
    if (Number.isFinite(routing.maxX)) right = Math.max(right, routing.maxX);
    left = Math.min(left, reachLeft);
    right = Math.max(right, reachRight);
    laneLeft = left - LANE.padX - headW;
    laneRight = right + LANE.padX;
    see(laneLeft);
    see(laneRight);
  }
  const layerLaneRoom = layerLanes.reduce((m, x) => widestMargin(m, region(x.id)), NO_MARGIN);
  if (layerLanes.length > 0) {
    see(laneLeft - layerLaneRoom.left);
    see(laneRight + layerLaneRoom.right);
  }
  const laneAt = (i: number) => layerLanes.find((x) => x.first <= i && i <= x.last)?.id;
  const colLines = colLanes.map((l) =>
    withText ? m.wrap(l.label, laneStyle, l.x1 - l.x0 - 2 * LANE.labelInset) : [],
  );
  const headH =
    colLanes.length === 0
      ? 0
      : ceil4(2 * LANE.labelTop + Math.max(1, ...colLines.map((ls) => ls.length)) * laneLh);
  let colLaneSides = false;
  for (const l of colLanes) {
    see(l.x0);
    see(l.x1);
    // A column lane's left and right margins keep its band from the canvas side too.
    const room = region(l.id);
    see(l.x0 - room.left);
    see(l.x1 + room.right);
    if (room.left > 0 || room.right > 0) colLaneSides = true;
  }
  // Layer lanes hold everything across, header included, and a group's label outside its
  // left or right side reaches out on one side only: the picture centres on what it holds,
  // not on the centre line, so that the header's or label's width is not mirrored as empty space.
  const [drawLo, drawHi] =
    layerLanes.length > 0
      ? [laneLeft - layerLaneRoom.left, laneRight + layerLaneRoom.right]
      : [low, high];
  return {
    ...c,
    bandsLeft,
    barLeft,
    bandLeft,
    half,
    low,
    high,
    see,
    sideOf,
    region,
    outerFrame,
    reachLeft,
    reachRight,
    keep,
    across,
    lowBefore,
    highBefore,
    indented,
    laneStyle,
    laneLh,
    layerLanes,
    laneLeft,
    laneRight,
    headW,
    layerLaneRoom,
    laneAt,
    colLines,
    headH,
    colLaneSides,
    drawLo,
    drawHi,
  };
}
