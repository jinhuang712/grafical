import { RESET } from "../../objects/file/words.ts";
import { andLabel, labelOf } from "../../objects/labels.ts";
import { LANE_ATTRIBUTES } from "../../objects/regions/lane.ts";
import type { Layer } from "../../objects/regions/layer.ts";
import type { Ctx } from "./context.ts";
import type { Members } from "./members.ts";
import { lcs } from "./shared.ts";

/**
 * Whether the lanes' members must leave them: who is in them changes, a layer moves while `layered` lie in lanes, or
 * the kept lanes change order.
 */
function lanesChange(cx: Ctx, layered: readonly Layer[]): boolean {
  const { a, aN, lanesReordered, order, laneOfLayer, stay, laneKept, laneNow } = cx;
  const layersMove = a.layers.some((l) => order.includes(l.id) && !stay.has(l.id));
  return (
    [...aN].some(([id, { node }]) => node.lane !== laneNow(id)) ||
    a.layers.some((l) => l.lane !== laneKept(laneOfLayer.get(l.id))) ||
    (layersMove && layered.length > 0) ||
    lanesReordered
  );
}

/** Takes every layer and node out of the lanes that stay, when the lanes change; they join again in step 8. */
function lanesEmpty(cx: Ctx): void {
  const { b, ops, bN, aN, laneOfLayer, laneKept, laneNow } = cx;
  const layered = b.layers.filter((l) => laneKept(laneOfLayer.get(l.id)) !== undefined);
  // Removed nodes went in step 3.
  const laned = [...bN.keys()].filter((id) => aN.has(id) && laneNow(id) !== undefined);
  if (!lanesChange(cx, layered)) return;
  if (layered.length + laned.length > 0) {
    if (layered.length > 0)
      ops.push({ op: "layer.set", ids: layered.map((l) => l.id), lane: RESET });
    if (laned.length > 0) ops.push({ op: "node.set", ids: laned, lane: RESET });
    cx.lanesLeft = true;
  }
  for (const id of laneOfLayer.keys()) laneOfLayer.set(id, undefined);
}

/** Takes every node out of the columns that stay, when who is in them changes. */
function columnsEmpty(cx: Ctx): void {
  const { ops, bN, aN, columnNow } = cx;
  const columned = [...bN.keys()].filter((id) => aN.has(id) && columnNow(id) !== undefined);
  if ([...aN].some(([id, { node }]) => node.column !== columnNow(id)) && columned.length > 0) {
    ops.push({ op: "node.set", ids: columned, column: RESET });
    cx.columnsLeft = true;
  }
}

/** Empties the lanes and columns whose members change before anything moves, and removes the lanes that go. */
export function lanesLeave(cx: Ctx): void {
  lanesEmpty(cx);
  // A lane that goes goes once its members have left: removed first, its members would take new places.
  for (const x of cx.goneLanes) cx.ops.push({ op: "lane.remove", ids: [x] });
  columnsEmpty(cx);
}

/** Makes the new lanes and says the new label of those that stay. */
export function lanesSay(cx: Ctx): void {
  const { b, a, ops, bLanes, aLanes, keptLanes } = cx;
  for (const x of aLanes) {
    const was = keptLanes.has(x.id) ? bLanes.get(x.id) : undefined;
    const now = andLabel(x, labelOf(a, x.id));
    if (was === undefined)
      ops.push({
        op: "lane.set",
        ids: [x.id],
        ...LANE_ATTRIBUTES.changes(undefined, now, ["text"]),
        ...LANE_ATTRIBUTES.changes(undefined, x, "looks"),
      });
    else {
      const label = LANE_ATTRIBUTES.changes(andLabel(was, labelOf(b, was.id)), now, ["text"]);
      if (Object.keys(label).length > 0) ops.push({ op: "lane.set", ids: [x.id], ...label });
    }
  }
}

/** Moves the lanes out of step, and each new one, to their new places. */
export function lanesMove(cx: Ctx): void {
  const { ops, bLanes, aLanes, keptLanes, lanesReordered } = cx;
  // Lanes in their new order, while none holds a member whose place the move would change: every member left them
  // above when the kept lanes changed order, and a new lane has none yet.
  {
    const now = [...[...bLanes.keys()].filter((x) => keptLanes.has(x))];
    for (const x of aLanes) if (!keptLanes.has(x.id)) now.push(x.id);
    const want = aLanes.map((x) => x.id);
    // A kept lane moves only when the kept lanes changed order, so that one still holding members never moves.
    const still = lanesReordered ? lcs(now, want) : keptLanes;
    want.forEach((id, k) => {
      if (still.has(id)) return;
      const prev = want[k - 1];
      ops.push(
        prev === undefined
          ? { op: "lane.move", ids: [id], first: true }
          : { op: "lane.move", ids: [id], after: prev },
      );
    });
  }
}

/** Puts the layers and nodes that join each lane in it, in the lanes' order. */
export function lanesJoin(cx: Ctx, m: Members): void {
  const { aLanes } = cx;
  const laneJoin = m.join("lane");
  for (const x of aLanes) {
    const members = laneJoin.get(x.id);
    if (members !== undefined) m.say("lane", members, x.id);
  }
}
