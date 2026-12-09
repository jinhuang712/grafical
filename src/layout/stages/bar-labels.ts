// Where each bar's label sits (DECISIONS.md, "A layer with no node as one bar"): once the edges are routed, the label is
// seated clear of the edges that end at the bar and pass it, and the bands then reach the label's left. Pure.

import type { Point } from "../../core/geometry.ts";
import { BAND, GROUP } from "../base/sizes.ts";
import { type DrawnEdge, thingsOf } from "../scene/things.ts";
import { firstOnHead, hitsTaken, type Taken } from "./bands.ts";
import type { forbidden } from "./forbidden.ts";

/** What the stages before this one drew: the diagram with its edges routed across. */
export type Barred = ReturnType<typeof forbidden>;
/** A layer drawn as a band or a bar. */
export type BandLayer = Barred["bandLayers"] extends Map<number, infer B> ? B : never;

/**
 * How many times at most the bars' label seats are drawn again from the bar they made. The code says "a few times";
 * nothing in it or its history gives a reason for 4.
 */
const BAR_PASSES = 4;

/** The leftmost a band reaches: the content's left, or a bar's label left of it. */
const bandsLeft = (c: Barred) =>
  Math.min(
    c.contentLeft - BAND.padX,
    ...[...c.bandLayers.values()]
      .filter((b) => Number.isFinite(b.labelX))
      .map((b) => b.labelX - BAND.labelInset),
  );

/**
 * Seats each bar's label, and gives where the bands reach on the left. The bar's middle is its drawn one: a band's
 * label left of the content widens every bar, so the seats are drawn again from the bar they made, a few times at most.
 */
export function seatBarLabels(c: Barred): number {
  let barLeft = bandsLeft(c);
  for (let pass = 0; pass < BAR_PASSES; pass++) {
    for (const [i, b] of c.bandLayers) {
      if (!b.bar || b.label === undefined) continue;
      c.bandLayers.set(i, seatBarLabel(c, i, b, barLeft));
    }
    const next = bandsLeft(c);
    if (next === barLeft) break;
    barLeft = next;
  }
  // A band reaches the label it carries, when that sits left of the content.
  return Math.min(
    c.contentLeft - BAND.padX,
    ...[...c.bandLayers.values()].map((b) => b.labelX - BAND.labelInset),
  );
}

/** Where layer i lies down the page, and the gutter below it, while the layers have no y: by their order alone. */
const rowY = (i: number) => 2 * i;
const gutterY = (i: number) => 2 * i + 1;

/**
 * Each routed edge as a line in rows, its x as routed and its y by the order of the layers alone: as assembled, it
 * leaves its first end at its port, runs down through each layer between its ends at its gap's x, turning in the
 * gutters, and meets its last end at its port.
 */
function routedRows(c: Barred): DrawnEdge[] {
  return c.routing.plans.flatMap((pl) => {
    if (pl.u.layer === pl.v.layer) return [];
    const xs = [pl.turn ?? pl.srcPort];
    for (let j = 0; j < pl.between.length; j++) xs.push(pl.gapX[j] ?? (xs[j] as number));
    const across = pl.dstSide === "top" || pl.dstSide === "bottom";
    xs.push(across ? pl.dstPort : (pl.turnIn ?? (xs[xs.length - 1] as number)));
    const layers = [pl.u.layer, ...pl.between, pl.v.layer];
    const points: Point[] = [{ x: xs[0] as number, y: rowY(pl.u.layer) }];
    for (let k = 1; k < layers.length; k++) {
      const [x0, x1] = [xs[k - 1] as number, xs[k] as number];
      const g = gutterY(Math.min(layers[k - 1] as number, layers[k] as number));
      points.push({ x: x0, y: g }, { x: x1, y: g }, { x: x1, y: rowY(layers[k] as number) });
    }
    return [{ id: pl.edge.id, points }];
  });
}

/**
 * The stretches of bar i that what is drawn takes, from the left: each line that meets the bar or passes it, where
 * the router ran it.
 */
function takenOn(c: Barred, i: number): Taken[] {
  const y = rowY(i);
  return thingsOf({ edges: routedRows(c) })
    .filter((t) => t.what === "line")
    .flatMap((t) => t.runs ?? [])
    .filter((s) => s.a.x === s.b.x && Math.min(s.a.y, s.b.y) <= y && Math.max(s.a.y, s.b.y) >= y)
    .map((s): Taken => [s.a.x, s.a.x]);
}

/**
 * A bar's label sits where the agent said, or in the middle of the bar when no edge meets that stretch: 16 px clear
 * of the stand-ins of the edges that end at it, and of each edge that passes it, where the router ran it
 * (DECISIONS.md, "A layer with no node as one bar"). Else it takes the first such stretch from the left. Failing
 * that, left of the content and of those edges, and the bar reaches it. A label at the stated fraction is fixed: the
 * router kept the passing edges off it where it could, and one still on it is refused (DECISIONS.md, "What a drawn
 * thing keeps off follows where its place comes from"). A label the engine seats moves no edge (DECISIONS.md, "A
 * text the engine seats moves no node and no edge", "Unreadable is refused and costly is reported").
 */
function seatBarLabel(c: Barred, i: number, b: BandLayer, barLeft: number): BandLayer {
  const taken = takenOn(c, i);
  const layer = c.d.layers[i];
  const stated = layer === undefined ? undefined : c.labels.get(layer.id)?.at;
  if (stated !== undefined) {
    const x = c.headX(stated, b.labelW);
    return {
      ...b,
      labelX: x,
      stated: true,
      ...(hitsTaken(taken, x, b.labelW) ? { blocked: true as const } : {}),
    };
  }
  const middle = (barLeft + c.contentRight + BAND.padX - b.labelW) / 2;
  if (!hitsTaken(taken, middle, b.labelW)) return { ...b, labelX: middle };
  const left = Math.min(
    c.contentLeft - BAND.padX - BAND.labelInset,
    ...taken.map((s) => s[0] - GROUP.clear),
  );
  return { ...b, labelX: firstOnHead(c, taken, b.labelW) ?? left - b.labelW };
}
