import type { Diagram } from "../objects/diagram.ts";
import type { Edge } from "../objects/edge.ts";
import type { Group } from "../objects/group.ts";
import type { Lane } from "../objects/lane.ts";
import { legendOf } from "../objects/legend.ts";
import type { DiagramNode } from "../objects/node.ts";
import type { DiagramText } from "../objects/text.ts";
import type { Wall } from "../objects/wall.ts";
import type { Op } from "../ops.ts";
import { entry } from "./legend.ts";
import { nodesOf, type Placed } from "./node.ts";
import { keptStart, lcs, ownFlags } from "./shared.ts";
import { sameWall } from "./wall.ts";

/** What the diff keeps while it walks its steps: both sides, the sets of what stays, and what a step tells a later one. */
export interface Ctx {
  b: Diagram;
  a: Diagram;
  ops: Op[];
  bEntries: ReturnType<typeof legendOf>;
  aEntries: ReturnType<typeof legendOf>;
  wanted: Set<string>;
  bN: Map<string, Placed>;
  aN: Map<string, Placed>;
  bGroups: Map<string, Group>;
  aGroups: Group[];
  bLanes: Map<string, Lane>;
  aLanes: Lane[];
  keptGroups: Set<string>;
  keptLanes: Set<string>;
  lanesReordered: boolean;
  goneGroups: string[];
  goneLanes: string[];
  aColumns: string[];
  keptColumns: Set<string>;
  goneColumns: string[];
  reborn: Set<string>;
  bEdges: Map<string, Edge>;
  aLayerSet: Set<string>;
  keptEdges: Set<string>;
  keptWalls: Set<string>;
  keptNotes: Set<string>;
  bTexts: DiagramText[];
  aTexts: DiagramText[];
  keptTexts: Set<string>;
  parked: Set<string>;
  bSteps: string[];
  aSteps: DiagramNode[];
  keptSteps: Set<string>;
  cleared: Set<string>;
  movesLayer: (id: string) => boolean;
  order: string[];
  laneOfLayer: Map<string, string | undefined>;
  aLayerIds: string[];
  stay: Set<string>;
  lanesLeft: boolean;
  columnsLeft: boolean;
  laneKept: (x: string | undefined) => string | undefined;
  laneNow: (id: string) => string | undefined;
  columnNow: (id: string) => string | undefined;
  groupLeft: Set<string>;
  groupNow: (id: string) => string | undefined;
  ons: Op[];
}

/** The sets of what stays and what goes, from `before` and `after`, before the first command is said. */
export function makeContext(before: Diagram, after: Diagram): Ctx {
  const ops: Op[] = [];
  const b = before;
  const a = after;
  const bEntries = legendOf(b.legend);
  const aEntries = legendOf(a.legend);
  const wanted = new Set(aEntries.map(entry));
  const bN = nodesOf(b);
  const aN = nodesOf(a);
  const bGroups = new Map((b.groups ?? []).map((g) => [g.id, g]));
  const aGroups = (a.groups ?? []) as Group[];
  const bLanes = new Map((b.lanes ?? []).map((x) => [x.id, x]));
  const aLanes = (a.lanes ?? []) as Lane[];
  // Groups out of creation order are removed and added again. Lanes stay, and `lane --move` puts them in their new
  // order (specs/decisions, "Every region that has an order moves by the same four places").
  const keptGroups = keptStart(
    [...bGroups.keys()],
    aGroups.map((g) => g.id),
  );
  const keptLanes = new Set(aLanes.map((x) => x.id).filter((x) => bLanes.has(x)));
  const lanesReordered =
    [...bLanes.keys()].filter((x) => keptLanes.has(x)).join("\u0000") !==
    aLanes
      .map((x) => x.id)
      .filter((x) => keptLanes.has(x))
      .join("\u0000");
  const goneGroups = [...bGroups.keys()].filter((g) => !keptGroups.has(g));
  const goneLanes = [...bLanes.keys()].filter((x) => !keptLanes.has(x));
  // Columns (specs/decisions, "Columns beside layers") keep their order the same way: those out of step go and come back.
  const aColumns = (a.columns ?? []).map((c) => c.id);
  const keptColumns = keptStart(
    (b.columns ?? []).map((c) => c.id),
    aColumns,
  );
  const goneColumns = (b.columns ?? []).map((c) => c.id).filter((c) => !keptColumns.has(c));
  const reborn = new Set([...goneGroups, ...goneLanes]);

  // Edges keep their entry when it is in step and their ends before the change
  // last: removing an end removes its edges. The new ends all exist by step 9.
  const bEdges = new Map(b.edges.map((e) => [e.id, e]));
  const aLayerSet = new Set(a.layers.map((l) => l.id));
  const lasts = (id: string) =>
    !reborn.has(id) &&
    ((bN.has(id) && aN.has(id)) ||
      keptGroups.has(id) ||
      keptLanes.has(id) ||
      (aLayerSet.has(id) && b.layers.some((l) => l.id === id)));
  const survives = (e: Edge) => lasts(e.from) && lasts(e.to);
  const keptEdges = keptStart(
    b.edges.filter(survives).map((e) => e.id),
    a.edges
      .filter((e) => {
        const was = bEdges.get(e.id);
        return was !== undefined && survives(was);
      })
      .map((e) => e.id),
  );
  // A kept edge must also come before every new one in the file.
  {
    let fresh = false;
    for (const e of a.edges) {
      if (!keptEdges.has(e.id)) fresh = true;
      else if (fresh) keptEdges.delete(e.id);
    }
  }

  // Walls (specs/decisions, "Walls as space") that change go first and come back last, once all they name exists. So
  // does a wall that names something removed and added again, which would forget it.
  const removed = new Set([
    ...b.edges.filter((e) => !keptEdges.has(e.id)).map((e) => e.id),
    ...[...bN.keys()].filter((id) => !aN.has(id)),
    ...goneGroups,
  ]);
  const aWalls = new Map((a.walls ?? []).map((w) => [w.id, w]));
  const steady = (w: Wall) =>
    sameWall(w, aWalls.get(w.id)) &&
    ![...w.between, ...w.and, ...(w.allow ?? [])].some((id) => removed.has(id));
  const keptWalls = keptStart(
    (b.walls ?? []).filter(steady).map((w) => w.id),
    (a.walls ?? []).map((w) => w.id),
  );

  // Notes (specs/decisions, "Notes as callouts or footnotes") the same way: one that changes, or whose target is removed and added
  // again, goes first and comes back last.
  const aNotes = new Map((a.notes ?? []).map((x) => [x.on, x]));
  const keptNotes = keptStart(
    (b.notes ?? [])
      .filter(
        (x) =>
          aNotes.get(x.on)?.text === x.text &&
          aNotes.get(x.on)?.footnote === x.footnote &&
          !removed.has(x.on),
      )
      .map((x) => x.on),
    (a.notes ?? []).map((x) => x.on),
  );

  // Texts (specs/decisions, "A text is the picture's own words, and a note is words about one object") keep creation order the way notes do: the
  // longest start of the texts that stay as they are keeps its entry, and every other text goes now and is said again once
  // the layers and nodes have their places. A kept text whose layer goes waits at the foot.
  const bTexts = b.texts ?? [];
  const aTexts = a.texts ?? [];
  const aTextById = new Map(aTexts.map((t) => [t.id, t]));
  const keptTexts = keptStart(
    bTexts
      .filter((t) => {
        const u = aTextById.get(t.id);
        return (
          u !== undefined && u.text === t.text && Object.keys(ownFlags("text", t, u)).length === 0
        );
      })
      .map((t) => t.id),
    aTexts.map((t) => t.id),
  );
  const parked = new Set<string>();

  // Nodes placed by steps (specs/decisions, "Steps from another node") keep creation order, and only the end of the list takes
  // a node. One placed by steps before and after, from a node that stays, keeps its entry
  // while in step; every other one waits in a layer, so that no node is removed while
  // another steps from it, and goes to the end of the list once the layers are in place.
  const bSteps = (b.nodes ?? []).map((n) => n.id);
  const aSteps = a.nodes ?? [];
  const keptSteps = keptStart(
    bSteps.filter((id) => {
      const was = bN.get(id)?.node;
      return was?.from !== undefined && aN.has(was.from) && aN.get(id)?.layer === "";
    }),
    aSteps.map((n) => n.id),
  );
  const cleared = new Set<string>();
  const movesLayer = (id: string) => {
    const was = bN.get(id);
    const is = aN.get(id);
    return was !== undefined && is !== undefined && was.layer !== is.layer;
  };

  // 4. Layers in their new order. A layer added inside a layer lane joins it.
  const order = b.layers.map((l) => l.id);
  const laneOfLayer = new Map(
    b.layers.map((l) => [l.id, l.lane !== undefined && !reborn.has(l.lane) ? l.lane : undefined]),
  );
  const aLayerIds = a.layers.map((l) => l.id);
  const stay = lcs(
    order.filter((id) => aLayerIds.includes(id)),
    aLayerIds.filter((id) => order.includes(id)),
  );
  // Lanes and columns order the layers on every write, and a lane of layers must stay whole. So when who is in them
  // changes, or a layer moves while layers lie in lanes, every member leaves them before anything moves, and all join
  // again in step 8: no move runs under the memberships of before.
  const laneKept = (x: string | undefined) => (x !== undefined && keptLanes.has(x) ? x : undefined);
  // A node that leaves its group leaves it now, before anything moves, when that leaves no gap among those who stay:
  // moved first, it could stand between members of the group it is about to leave.
  const groupLeft = new Set<string>();
  const cx: Ctx = {
    b,
    a,
    ops,
    bEntries,
    aEntries,
    wanted,
    bN,
    aN,
    bGroups,
    aGroups,
    bLanes,
    aLanes,
    keptGroups,
    keptLanes,
    lanesReordered,
    goneGroups,
    goneLanes,
    aColumns,
    keptColumns,
    goneColumns,
    reborn,
    bEdges,
    aLayerSet,
    keptEdges,
    keptWalls,
    keptNotes,
    bTexts,
    aTexts,
    keptTexts,
    parked,
    bSteps,
    aSteps,
    keptSteps,
    cleared,
    movesLayer,
    order,
    laneOfLayer,
    aLayerIds,
    stay,
    lanesLeft: false,
    columnsLeft: false,
    laneKept,
    laneNow: (id) => (cx.lanesLeft ? undefined : laneKept(bN.get(id)?.node.lane)),
    columnNow: (id) => {
      const c = bN.get(id)?.node.column;
      return !cx.columnsLeft && c !== undefined && keptColumns.has(c) ? c : undefined;
    },
    groupLeft,
    groupNow: (id) => {
      const g = bN.get(id)?.node.group;
      return !groupLeft.has(id) && g !== undefined && keptGroups.has(g) ? g : undefined;
    },
    ons: [],
  };
  return cx;
}
