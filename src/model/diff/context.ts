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

/** The groups, lanes and columns of both sides, which stay and which go. */
type Containers = Pick<
  Ctx,
  | "bGroups"
  | "aGroups"
  | "bLanes"
  | "aLanes"
  | "keptGroups"
  | "keptLanes"
  | "lanesReordered"
  | "goneGroups"
  | "goneLanes"
  | "aColumns"
  | "keptColumns"
  | "goneColumns"
  | "reborn"
>;

/** The ids of a list joined into one string, to compare two orders. */
const orderKey = (ids: readonly string[]) => ids.join("\u0000");

/** The groups, lanes and columns that stay and those that go, and whether the lanes that stay change order. */
function containersOf(b: Diagram, a: Diagram): Containers {
  const bGroups = new Map((b.groups ?? []).map((g) => [g.id, g]));
  const aGroups = (a.groups ?? []) as Group[];
  const bLanes = new Map((b.lanes ?? []).map((x) => [x.id, x]));
  const aLanes = (a.lanes ?? []) as Lane[];
  // Groups out of creation order are removed and added again. Lanes stay, and `lane --move` puts them in their new
  // order (specs/decisions, "Every noun is changed by `--set`, `--move` and `--remove`").
  const keptGroups = keptStart(
    [...bGroups.keys()],
    aGroups.map((g) => g.id),
  );
  const keptLanes = new Set(aLanes.map((x) => x.id).filter((x) => bLanes.has(x)));
  const lanesReordered =
    orderKey([...bLanes.keys()].filter((x) => keptLanes.has(x))) !==
    orderKey(aLanes.map((x) => x.id).filter((x) => keptLanes.has(x)));
  const goneGroups = [...bGroups.keys()].filter((g) => !keptGroups.has(g));
  const goneLanes = [...bLanes.keys()].filter((x) => !keptLanes.has(x));
  // Columns (specs/decisions, "Columns beside layers") keep their order the same way: those out of step go and come back.
  const aColumns = (a.columns ?? []).map((c) => c.id);
  const keptColumns = keptStart(
    (b.columns ?? []).map((c) => c.id),
    aColumns,
  );
  const goneColumns = (b.columns ?? []).map((c) => c.id).filter((c) => !keptColumns.has(c));
  return {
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
    reborn: new Set([...goneGroups, ...goneLanes]),
  };
}

/** What the edges are judged by: both sides, their nodes, the edges before and the containers that stay. */
interface EdgeSides {
  b: Diagram;
  a: Diagram;
  bN: Map<string, Placed>;
  aN: Map<string, Placed>;
  bEdges: Map<string, Edge>;
  c: Containers;
}

/**
 * The edges that keep their entry: in step, with both ends lasting through the change, and before every new edge in
 * the file. Removing an end removes its edges; the new ends all exist by step 9.
 */
function keptEdgesOf(s: EdgeSides): Set<string> {
  const { b, a, bN, aN, bEdges, c } = s;
  const aLayerSet = new Set(a.layers.map((l) => l.id));
  const lasts = (id: string) =>
    !c.reborn.has(id) &&
    ((bN.has(id) && aN.has(id)) ||
      c.keptGroups.has(id) ||
      c.keptLanes.has(id) ||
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
  let fresh = false;
  for (const e of a.edges) {
    if (!keptEdges.has(e.id)) fresh = true;
    else if (fresh) keptEdges.delete(e.id);
  }
  return keptEdges;
}

/**
 * The walls that keep their entry (specs/decisions, "Walls as space"): one that changes goes first and comes back
 * last, once all it names exists, and so does one that names something `removed` and added again, which would forget it.
 */
function keptWallsOf(b: Diagram, a: Diagram, removed: ReadonlySet<string>): Set<string> {
  const aWalls = new Map((a.walls ?? []).map((w) => [w.id, w]));
  const steady = (w: Wall) =>
    sameWall(w, aWalls.get(w.id)) &&
    ![...w.between, ...w.and, ...(w.allow ?? [])].some((id) => removed.has(id));
  return keptStart(
    (b.walls ?? []).filter(steady).map((w) => w.id),
    (a.walls ?? []).map((w) => w.id),
  );
}

/**
 * The notes that keep their entry (specs/decisions, "Notes as callouts or footnotes"), the way walls do: one that
 * changes, or whose target is removed and added again, goes first and comes back last.
 */
function keptNotesOf(b: Diagram, a: Diagram, removed: ReadonlySet<string>): Set<string> {
  const aNotes = new Map((a.notes ?? []).map((x) => [x.on, x]));
  return keptStart(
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
}

/**
 * The texts that keep their entry (specs/decisions, "A text is the picture's own words, and a note is words about one
 * object"), the way notes do: the longest start of the texts that stay as they are. Every other text goes now and is
 * said again once the layers and nodes have their places. A kept text whose layer goes waits at the foot.
 */
function textsOf(b: Diagram, a: Diagram): Pick<Ctx, "bTexts" | "aTexts" | "keptTexts" | "parked"> {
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
  return { bTexts, aTexts, keptTexts, parked: new Set<string>() };
}

/**
 * The nodes placed by steps that keep their entry (specs/decisions, "Steps from another node"). They keep creation
 * order, and only the end of the list takes a node. One placed by steps before and after, from a node that stays, keeps
 * its entry while in step; every other one waits in a layer, so that no node is removed while another steps from it,
 * and goes to the end of the list once the layers are in place.
 */
function stepsOf(s: EdgeSides): Pick<Ctx, "bSteps" | "aSteps" | "keptSteps"> {
  const { b, a, bN, aN } = s;
  const bSteps = (b.nodes ?? []).map((n) => n.id);
  const aSteps = a.nodes ?? [];
  const keptSteps = keptStart(
    bSteps.filter((id) => {
      const was = bN.get(id)?.node;
      return was?.from !== undefined && aN.has(was.from) && aN.get(id)?.layer === "";
    }),
    aSteps.map((n) => n.id),
  );
  return { bSteps, aSteps, keptSteps };
}

/**
 * Where a node is in the lanes, columns and groups that stay, as the steps change it: `live` gives the context, whose
 * flags say when the members have left. Lanes and columns order the layers on every write, and a lane of layers must
 * stay whole. So when who is in them changes, or a layer moves while layers lie in lanes, every member leaves them
 * before anything moves, and all join again in step 8: no move runs under the memberships of before. A node that leaves
 * its group leaves it before anything moves, when that leaves no gap among those who stay: moved first, it could stand
 * between members of the group it is about to leave.
 */
function whereNow(
  bN: Map<string, Placed>,
  c: Containers,
  live: () => Ctx,
): Pick<Ctx, "laneKept" | "laneNow" | "columnNow" | "groupLeft" | "groupNow"> {
  const laneKept = (x: string | undefined) =>
    x !== undefined && c.keptLanes.has(x) ? x : undefined;
  const groupLeft = new Set<string>();
  return {
    laneKept,
    laneNow: (id) => (live().lanesLeft ? undefined : laneKept(bN.get(id)?.node.lane)),
    columnNow: (id) => {
      const col = bN.get(id)?.node.column;
      return !live().columnsLeft && col !== undefined && c.keptColumns.has(col) ? col : undefined;
    },
    groupLeft,
    groupNow: (id) => {
      const g = bN.get(id)?.node.group;
      return !groupLeft.has(id) && g !== undefined && c.keptGroups.has(g) ? g : undefined;
    },
  };
}

/** The ids of what goes and does not come back as it was: the edges not kept, the nodes removed, the groups that go. */
function removedOf(s: EdgeSides, keptEdges: ReadonlySet<string>): Set<string> {
  const { b, bN, aN, c } = s;
  return new Set([
    ...b.edges.filter((e) => !keptEdges.has(e.id)).map((e) => e.id),
    ...[...bN.keys()].filter((id) => !aN.has(id)),
    ...c.goneGroups,
  ]);
}

/** Step 4's start: the layers in their old order, the lane each sits in, and the layers that keep their place. */
function layersOf(
  b: Diagram,
  a: Diagram,
  reborn: ReadonlySet<string>,
): Pick<Ctx, "order" | "laneOfLayer" | "aLayerIds" | "stay"> {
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
  return { order, laneOfLayer, aLayerIds, stay };
}

/** The sets of what stays and what goes, from `before` and `after`, before the first command is said. */
export function makeContext(before: Diagram, after: Diagram): Ctx {
  const b = before;
  const a = after;
  const aEntries = legendOf(a.legend);
  const bN = nodesOf(b);
  const aN = nodesOf(a);
  const c = containersOf(b, a);
  const sides: EdgeSides = { b, a, bN, aN, bEdges: new Map(b.edges.map((e) => [e.id, e])), c };
  const keptEdges = keptEdgesOf(sides);
  const removed = removedOf(sides, keptEdges);
  const cx: Ctx = {
    b,
    a,
    ops: [],
    bEntries: legendOf(b.legend),
    aEntries,
    wanted: new Set(aEntries.map(entry)),
    bN,
    aN,
    ...c,
    bEdges: sides.bEdges,
    aLayerSet: new Set(a.layers.map((l) => l.id)),
    keptEdges,
    keptWalls: keptWallsOf(b, a, removed),
    keptNotes: keptNotesOf(b, a, removed),
    ...textsOf(b, a),
    ...stepsOf(sides),
    cleared: new Set<string>(),
    movesLayer: (id) => {
      const was = bN.get(id);
      const is = aN.get(id);
      return was !== undefined && is !== undefined && was.layer !== is.layer;
    },
    ...layersOf(b, a, c.reborn),
    lanesLeft: false,
    columnsLeft: false,
    ...whereNow(bN, c, () => cx),
    ons: [],
  };
  return cx;
}
