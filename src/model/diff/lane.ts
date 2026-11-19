import { RESET } from "../file/words.ts";
import type { Ctx } from "./context.ts";
import type { Members } from "./members.ts";
import { lcs, ownFlags, styleFlag } from "./shared.ts";

export function lanesLeave(cx: Ctx): void {
  const {
    b,
    a,
    ops,
    bN,
    aN,
    lanesReordered,
    goneLanes,
    order,
    laneOfLayer,
    stay,
    laneKept,
    laneNow,
    columnNow,
  } = cx;
  const layersMove = a.layers.some((l) => order.includes(l.id) && !stay.has(l.id));
  const layered = b.layers.filter((l) => laneKept(laneOfLayer.get(l.id)) !== undefined);
  // Removed nodes went in step 3.
  const laned = [...bN.keys()].filter((id) => aN.has(id) && laneNow(id) !== undefined);
  const lanesChange =
    [...aN].some(([id, { node }]) => node.lane !== laneNow(id)) ||
    a.layers.some((l) => l.lane !== laneKept(laneOfLayer.get(l.id))) ||
    (layersMove && layered.length > 0) ||
    lanesReordered;
  if (lanesChange && layered.length + laned.length > 0) {
    if (layered.length > 0)
      ops.push({ op: "layer.set", ids: layered.map((l) => l.id), lane: RESET });
    if (laned.length > 0) ops.push({ op: "node.set", ids: laned, lane: RESET });
    cx.lanesLeft = true;
  }
  if (lanesChange) for (const id of laneOfLayer.keys()) laneOfLayer.set(id, undefined);
  // A lane that goes goes once its members have left: removed first, its members would take new places.
  for (const x of goneLanes) ops.push({ op: "lane.remove", ids: [x] });
  const columned = [...bN.keys()].filter((id) => aN.has(id) && columnNow(id) !== undefined);
  if ([...aN].some(([id, { node }]) => node.column !== columnNow(id)) && columned.length > 0) {
    ops.push({ op: "node.set", ids: columned, column: RESET });
    cx.columnsLeft = true;
  }
}

export function lanesSay(cx: Ctx): void {
  const { ops, bLanes, aLanes, keptLanes } = cx;
  for (const x of aLanes) {
    const was = keptLanes.has(x.id) ? bLanes.get(x.id) : undefined;
    if (was === undefined)
      ops.push({
        op: "lane.set",
        ids: [x.id],
        label: x.label,
        ...styleFlag(x.style),
        ...ownFlags("lane", undefined, x),
      });
    else if (x.label !== was.label) ops.push({ op: "lane.set", ids: [x.id], label: x.label });
  }
}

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

export function lanesJoin(cx: Ctx, m: Members): void {
  const { aLanes } = cx;
  const { laneJoin, inLane } = m;
  for (const x of aLanes) {
    const members = laneJoin.get(x.id);
    if (members !== undefined) inLane(members, x.id);
  }
}
