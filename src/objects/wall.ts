// A wall: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/wall.ts and its difference in operations/diff/wall.ts.

import { z } from "zod";
import type { Facts, OpError } from "../core/errors.ts";
import type { Diagram } from "./diagram.ts";
import type { Edge } from "./edge.ts";
import { endNodes } from "./ends.ts";
import {
  attribute,
  attributeFields,
  attributeNames,
  attributeWords,
  copyAttributes,
  type Held,
  takeAttributes,
  writeAttributes,
} from "./file/attribute.ts";
import { nodeId, text } from "./file/fields.ts";
import { list, type Read } from "./file/read.ts";
import { closest } from "./file/suggest.ts";
import { ID, many, resettable, words } from "./file/words.ts";
import { block, quote, ref } from "./file/write.ts";
import { groupChain } from "./group.ts";
import type { LabelAlign } from "./label.ts";
import { LABEL_ALIGNS, named } from "./label.ts";
import { everyNode } from "./node.ts";

/** The wall's attributes after its id and its two sides, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const WALL_FIELDS = {
  /** Edges, nodes and groups the wall lets through. */
  allow: attribute({
    value: z.array(z.string().min(1)).min(1),
    words: words(z.string(), { list: true, reset: true }),
    write: (v) => v.map(quote),
    read: list,
  }),
};

/**
 * A wall (specs/decisions, "Walls as space"): empty space between two sides, each a list of nodes and groups. An edge
 * from one side to the other crosses it only where `allow` names the edge, or a node or
 * group at one of its ends.
 */
export interface Wall extends Held<typeof WALL_FIELDS> {
  id: string;
  between: string[];
  and: string[];
  /** Drawn as a dashed line through the wall's middle, with these words at its start. Absent: invisible. */
  label?: string;
  /** Absent: centred. */
  labelAlign?: LabelAlign;
}

/** Empty space between two sides (specs/decisions, "Walls as space"): nodes and groups; it lets through edges, nodes and groups. */
export const wallSchema = z.strictObject({
  id: nodeId,
  between: z.array(nodeId).min(1),
  and: z.array(nodeId).min(1),
  label: text.optional(),
  labelAlign: z.enum(LABEL_ALIGNS).optional(),
  ...attributeFields(WALL_FIELDS),
});

/** A wall of a parsed file, as the model holds it. */
export function buildWall(x: z.output<typeof wallSchema>): Wall {
  const wall: Wall = { id: x.id, between: [...x.between], and: [...x.and] };
  if (x.label !== undefined) wall.label = x.label;
  if (x.labelAlign !== undefined) wall.labelAlign = x.labelAlign;
  copyAttributes(WALL_FIELDS, x, wall);
  return wall;
}

// Walls (specs/decisions, "Walls as space"): empty space between two sides, each a list of nodes and
// groups. Which way a wall runs follows from the layers of its sides: across when one
// side lies wholly above the other, up and down when they share layers and one side
// sits left of the other in each. An edge from one side to the other crosses only
// where the wall allows it: by its id, or by a node or group at one of its ends.

/** The nodes a side names: each node, and every node of each group, inner groups' included. */
export function sideNodes(d: Diagram, ids: readonly string[]): string[] {
  const out = new Set<string>();
  for (const id of ids) for (const n of endNodes(d, id)) out.add(n);
  return [...out];
}

/** Which way a wall runs, with the nodes of its sides: upper then lower, or left then right. */
export type WallRun =
  | { run: "across"; first: string[]; second: string[] }
  | { run: "beside"; first: string[]; second: string[] };

/** The way a wall runs, or undefined when its sides are neither above nor beside each other. */
export function wallRun(d: Diagram, w: Wall): WallRun | undefined {
  const a = sideNodes(d, w.between);
  const b = sideNodes(d, w.and);
  if (a.length === 0 || b.length === 0) return undefined;
  const layerAt = layerOf(d);
  const layersOf = (ns: string[]) => ns.map((n) => layerAt.get(n) ?? 0);
  const [ra, rb] = [layersOf(a), layersOf(b)];
  if (Math.max(...ra) < Math.min(...rb)) return { run: "across", first: a, second: b };
  if (Math.max(...rb) < Math.min(...ra)) return { run: "across", first: b, second: a };
  const left = aLeftOfB(d, a, b);
  if (left === undefined) return undefined;
  return left ? { run: "beside", first: a, second: b } : { run: "beside", first: b, second: a };
}

/**
 * Whether side a stands left of side b in every layer that holds both; undefined when
 * no layer holds both, or when the sides interleave or swap places from layer to layer.
 */
function aLeftOfB(d: Diagram, a: string[], b: string[]): boolean | undefined {
  let left: boolean | undefined;
  for (const l of d.layers) {
    const at = (ns: string[]) => l.nodes.flatMap((n, k) => (ns.includes(n.id) ? [k] : []));
    const [ia, ib] = [at(a), at(b)];
    if (ia.length === 0 || ib.length === 0) continue;
    const aLeft = Math.max(...ia) < Math.min(...ib);
    const bLeft = Math.max(...ib) < Math.min(...ia);
    if ((!aLeft && !bLeft) || (left !== undefined && left !== aLeft)) return undefined;
    left = aLeft;
  }
  return left;
}

/** The index of the layer each node stands in, by node id. */
function layerOf(d: Diagram): Map<string, number> {
  return new Map(d.layers.flatMap((l, i) => l.nodes.map((n) => [n.id, i] as const)));
}

/** Whether an edge runs from one side of a wall to the other. */
export function joinsSides(
  d: Diagram,
  e: Edge,
  a: readonly string[],
  b: readonly string[],
): boolean {
  const from = endNodes(d, e.from);
  const to = endNodes(d, e.to);
  const on = (ns: string[], side: readonly string[]) => ns.some((n) => side.includes(n));
  return (on(from, a) && on(to, b)) || (on(from, b) && on(to, a));
}

/** Whether a wall lets an edge through: it names the edge, or an end of it, or a group an end lies in. */
export function wallAllows(d: Diagram, w: Wall, e: Edge): boolean {
  const allow = w.allow ?? [];
  if (allow.includes(e.id)) return true;
  const group = new Map(everyNode(d).map((n) => [n.id, n.group] as const));
  for (const end of [e.from, e.to]) {
    const chain = group.has(end) ? [end, ...groupChain(d, group.get(end))] : groupChain(d, end);
    if (chain.some((id) => allow.includes(id))) return true;
  }
  return false;
}

/**
 * The rules for each wall: its sides name nodes and groups, and what it allows names
 * edges, nodes and groups; no node is on both sides; the sides lie above or beside
 * each other; and no edge runs from one side to the other unless the wall allows it.
 */
export function checkWalls(d: Diagram, index: number): OpError[] {
  const walls = d.walls ?? [];
  if (walls.length === 0) return [];
  const nodes = everyNode(d).map((n) => n.id);
  const sideIds = [...nodes, ...(d.groups ?? []).map((g) => g.id)];
  const passIds = [...sideIds, ...d.edges.map((e) => e.id)];
  return walls.flatMap((w, wi) => {
    const unknown = unknownWallNames(w, wi, index, sideIds, passIds);
    if (unknown.length > 0) return unknown;
    const a = sideNodes(d, w.between);
    const b = sideNodes(d, w.and);
    const problem = sidesProblem(d, w, a, b);
    if (problem !== undefined) {
      return [{ code: "wall-sides", index, field: `walls[${wi}]`, found: w.id, facts: problem }];
    }
    return crossings(d, w, a, b, index);
  });
}

/** The unknown-node errors for the ids a wall's sides and its allow list name that do not exist. */
function unknownWallNames(
  w: Wall,
  wi: number,
  index: number,
  sideIds: string[],
  passIds: string[],
): OpError[] {
  const unknown: OpError[] = [];
  for (const side of ["between", "and"] as const) {
    for (const id of w[side]) {
      if (sideIds.includes(id)) continue;
      unknown.push({
        code: "unknown-node",
        index,
        field: `walls[${wi}].${side}`,
        found: id,
        facts: { near: closest(id, sideIds) },
      });
    }
  }
  for (const id of w.allow ?? []) {
    if (passIds.includes(id)) continue;
    unknown.push({
      code: "unknown-node",
      index,
      field: `walls[${wi}].allow`,
      found: id,
      facts: { near: closest(id, passIds) },
    });
  }
  return unknown;
}

/**
 * What is wrong with a wall's sides, as the facts of a wall-sides error: the nodes on both
 * sides, the layer the sides share when they are neither above nor beside each other, or
 * the layer a wall up and down finds no place in. Undefined when the sides are sound.
 */
function sidesProblem(d: Diagram, w: Wall, a: string[], b: string[]): Facts | undefined {
  const both = a.filter((n) => b.includes(n));
  if (both.length > 0) return { nodes: both };
  const run = wallRun(d, w);
  if (run === undefined) return sharedLayer(d, a, b);
  const split = run.run === "beside" ? wallSplit(d, run) : undefined;
  return split !== undefined && "layer" in split ? split : undefined;
}

/** The wall-crossed errors for the edges that run from one side of a wall to the other unallowed. */
function crossings(d: Diagram, w: Wall, a: string[], b: string[], index: number): OpError[] {
  return d.edges.flatMap((e, ei) =>
    !joinsSides(d, e, a, b) || wallAllows(d, w, e)
      ? []
      : [
          {
            code: "wall-crossed",
            index,
            field: `edges[${ei}]`,
            found: e.id,
            facts: { wall: w.id },
          },
        ],
  );
}

/** The nodes left and right of a wall that runs up and down, in the layers it spans, top and bottom. */
export interface WallSplit {
  left: string[];
  right: string[];
  top: number;
  bottom: number;
}

/**
 * How a wall up and down splits each layer it spans (specs/decisions, "Walls as space"): in a layer with nodes of the
 * left side, the nodes up to its last one lie left; in a layer with only nodes of the
 * right side, the nodes before its first one. A node between the two sides would
 * stand in the wall, and a layer with neither side has no place for it: both are
 * refused, as the layer and the nodes in the way.
 */
export function wallSplit(
  d: Diagram,
  run: Extract<WallRun, { run: "beside" }>,
): WallSplit | { layer: string; nodes: string[] } {
  const layerAt = layerOf(d);
  const layerIdx = [...run.first, ...run.second].map((n) => layerAt.get(n) ?? 0);
  const top = Math.min(...layerIdx);
  const bottom = Math.max(...layerIdx);
  const left: string[] = [];
  const right: string[] = [];
  for (let r = top; r <= bottom; r++) {
    const l = d.layers[r];
    if (l === undefined) continue;
    const ids = l.nodes.map((n) => n.id);
    const lastA = ids.findLastIndex((id) => run.first.includes(id));
    const firstB = ids.findIndex((id) => run.second.includes(id));
    if (lastA < 0 && firstB < 0) return { layer: l.id, nodes: [] };
    const cut = lastA >= 0 ? lastA + 1 : firstB;
    if (lastA >= 0 && firstB >= 0 && firstB > cut) {
      return { layer: l.id, nodes: ids.slice(cut, firstB) };
    }
    left.push(...ids.slice(0, cut));
    right.push(...ids.slice(cut));
  }
  return { left, right, top, bottom };
}

/** The first layer both sides hold nodes in, with those nodes; or the nodes of a side that is empty. */
function sharedLayer(d: Diagram, a: string[], b: string[]): { layer?: string; nodes: string[] } {
  if (a.length === 0 || b.length === 0) return { nodes: [] };
  for (const l of d.layers) {
    const here = l.nodes.filter((n) => a.includes(n.id) || b.includes(n.id)).map((n) => n.id);
    if (here.some((n) => a.includes(n)) && here.some((n) => b.includes(n))) {
      return { layer: l.id, nodes: here };
    }
  }
  // The sides interleave by layers: name each side's nodes.
  return { nodes: [...a, ...b] };
}

/** Every id a wall may name: nodes, groups and edges. */
export function wallNames(d: Diagram): Set<string> {
  return new Set([
    ...everyNode(d).map((n) => n.id),
    ...(d.groups ?? []).map((g) => g.id),
    ...d.edges.map((e) => e.id),
  ]);
}

/**
 * After an operation removed nodes, groups or edges, the walls forget them. A wall left
 * with an empty side goes too. Returns the walls changed or removed.
 */
export function pruneWalls(d: Diagram, gone: ReadonlySet<string>): string[] {
  if (gone.size === 0 || d.walls === undefined) return [];
  const touched: string[] = [];
  const kept = [];
  for (const w of d.walls) {
    const { changed, wall } = pruneWall(w, gone);
    if (changed) touched.push(w.id);
    if (wall !== undefined) kept.push(wall);
  }
  if (kept.length > 0) d.walls = kept;
  else delete d.walls;
  return touched;
}

/** One wall without the gone ids: whether it changed, and the wall, or undefined when a side is left empty. */
function pruneWall(w: Wall, gone: ReadonlySet<string>): { changed: boolean; wall?: Wall } {
  const keep = (ids: string[]) => ids.filter((id) => !gone.has(id));
  const between = keep(w.between);
  const and = keep(w.and);
  const allow = keep(w.allow ?? []);
  const changed =
    between.length !== w.between.length ||
    and.length !== w.and.length ||
    allow.length !== (w.allow ?? []).length;
  if (between.length === 0 || and.length === 0) return { changed };
  const wall: Wall = { ...w, between, and };
  if (allow.length > 0) wall.allow = allow;
  else delete wall.allow;
  return { changed, wall };
}

/** The attribute names a wall block takes in the file. */
export const WALL_ATTRS = ["between", "and", ...attributeNames(WALL_FIELDS)];

/** The file blocks of the diagram's walls. */
export function writeWalls(d: Diagram): string[] {
  return (d.walls ?? []).map((w) =>
    block("wall", w.id, [
      ["between", w.between.map(ref)],
      ["and", w.and.map(ref)],
      ...writeAttributes(WALL_FIELDS, w),
    ]),
  );
}

/** The walls of a file, as raw objects for the schema to check. */
export function readWalls(r: Read): Record<string, unknown>[] {
  return r.of("wall").map((b) => {
    const o: Record<string, unknown> = {
      id: b.id,
      between: list(b.attrs.get("between")),
      and: list(b.attrs.get("and")),
    };
    takeAttributes(b, WALL_FIELDS, o);
    named(r, b.id as string, o);
    return o;
  });
}

/** The operations on a wall, by name, as the command line takes them. */
export const WALL_OPS = {
  "wall.set": many(ID, {
    between: words(nodeId, { list: true }),
    and: words(nodeId, { list: true }),
    ...attributeWords(WALL_FIELDS),
    label: resettable(text),
  }),
  "wall.remove": many(ID, {}),
};
