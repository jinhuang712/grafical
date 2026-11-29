// What the fuzz generator draws on a diagram after its operations: groups, lanes, walls and the edges that end at containers.

import { check } from "../../src/check/index.ts";
import { land, layout } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/objects/diagram.ts";
import type { Edge } from "../../src/objects/edges/edge.ts";
import { setLabel, withLabel } from "../../src/objects/labels.ts";
import { orderByLanes } from "../../src/objects/order.ts";
import { nodesIn } from "../../src/objects/places.ts";
import { type Group, MAX_GROUP_DEPTH } from "../../src/objects/regions/group.ts";
import type { Wall } from "../../src/objects/regions/wall.ts";
import { checkEnds } from "../../src/operations/checks/ends.ts";
import { checkLanes } from "../../src/operations/checks/lanes.ts";
import { checkWalls } from "../../src/operations/checks/walls.ts";
import { checkIntegrity } from "../../src/operations/schema.ts";
import { LOADED } from "../../src/pipeline/apply.ts";
import type { Measurer } from "../../src/text/types.ts";
import { edgeTypes } from "../../src/theme/paint.ts";
import { PAINT } from "../../src/theme/themes.ts";
import { keepLabels, keepPlaces, withText } from "../fixtures/build.ts";
import { draws, type Text } from "./random.ts";

/**
 * Up to two walls across (specs/decisions, "Walls as space"), drawn last: one to three nodes of a layer against one
 * to three of the layers below it, letting through every edge of either side, some of
 * them labelled. A wall the model refuses is dropped, as an agent would drop it, and
 * an edge the drawing finds through a wall is let through, as an agent would allow it.
 */
export function addWalls(d: Diagram, r: () => number, text: Text, m: Measurer): void {
  const { int } = draws(r);
  if (r() < 0.6 || d.layers.length < 2) return;
  const count = int(1, 2);
  for (let k = 0; k < count; k++) {
    const g = int(0, d.layers.length - 2);
    const layer = d.layers[g];
    const above = layer === undefined ? [] : nodesIn(d, layer);
    const below = d.layers.slice(g + 1).flatMap((l) => nodesIn(d, l));
    if (above.length === 0 || below.length === 0) continue;
    const some = (ns: typeof above) => {
      const start = int(0, ns.length - 1);
      return ns.slice(start, start + int(1, 3)).map((n) => n.id);
    };
    const between = some(above);
    const and = some(below);
    const wall: Wall = { id: `wall${k}`, between, and, allow: [...between, ...and] };
    const said = r() < 0.6 ? text(3, 18) : undefined;
    const trial = withText({ ...d, walls: [...(d.walls ?? []), wall] }, wall.id, said);
    if (checkWalls(trial, 0).length > 0) continue;
    for (const x of check(trial, layout(trial, m), m)) {
      if (x.code === "wall-crossed" && x.elements[1] === wall.id)
        wall.allow?.push(x.elements[0] ?? "");
    }
    d.walls = [...(d.walls ?? []), wall];
    keepLabels(d, trial);
  }
}

/**
 * Up to one wall up and down (specs/decisions, "Walls as space"), drawn after the walls across: in one or two
 * neighbouring layers of two nodes or more, the node left of a cut against the one
 * right of it, letting through every edge of either side. A wall the model or the
 * grid refuses is dropped, and an edge the drawing finds through it is let through.
 */
export function addSideWalls(d: Diagram, r: () => number, text: Text, m: Measurer): void {
  const { int } = draws(r);
  if (r() < 0.7 || d.layers.length === 0) return;
  const top = int(0, d.layers.length - 1);
  const span = d.layers.slice(top, top + int(1, 2));
  if (span.some((l) => nodesIn(d, l).length < 2)) return;
  const between: string[] = [];
  const and: string[] = [];
  for (const l of span) {
    const nodes = nodesIn(d, l);
    const cut = int(1, nodes.length - 1);
    between.push(nodes[cut - 1]?.id ?? "");
    and.push(nodes[cut]?.id ?? "");
  }
  const wall: Wall = { id: "side-wall", between, and, allow: [...between, ...and] };
  const said = r() < 0.6 ? text(3, 18) : undefined;
  const trial = withText({ ...d, walls: [...(d.walls ?? []), wall] }, wall.id, said);
  const grid = land(trial).grid;
  const refused =
    checkWalls(trial, 0).length > 0 ||
    grid.groupProblems.length > 0 ||
    grid.alignProblems.length > 0;
  if (refused) return;
  for (const x of check(trial, layout(trial, m), m)) {
    if (x.code === "wall-crossed" && x.elements[1] === wall.id)
      wall.allow?.push(x.elements[0] ?? "");
  }
  d.walls = [...(d.walls ?? []), wall];
  keepLabels(d, trial);
}

/** The id of a free node beside the block of group `inner`, in the first layer that has one. */
function freeNodeBeside(d: Diagram, inner: string): string | undefined {
  for (const l of d.layers) {
    const nodes = nodesIn(d, l);
    const at = nodes.flatMap((n, k) => (n.group === inner ? [k] : []));
    if (at.length === 0) continue;
    const left = nodes[(at[0] as number) - 1];
    const right = nodes[(at[at.length - 1] as number) + 1];
    const beside = [left, right].find((n) => n !== undefined && n.group === undefined)?.id;
    if (beside !== undefined) return beside;
  }
  return undefined;
}

/** The diagram with group `inner` wrapped in the new group `id`, which takes the node `beside` as well. */
function wrapped(
  d: Diagram,
  inner: string,
  id: string,
  beside: string | undefined,
  label: string,
): Diagram {
  const nodes = d.nodes?.map((n) => (n.id === beside ? { ...n, group: id } : n));
  const out: Diagram = {
    ...d,
    groups: [...(d.groups ?? []).map((x) => (x.id === inner ? { ...x, in: id } : x)), { id }],
    ...(nodes === undefined ? {} : { nodes }),
  };
  return withLabel(out, id, { text: label });
}

/**
 * Groups inside groups (specs/decisions, "Every layered diagram type"): a group may be wrapped in a new outer group, which may
 * take a free node beside the group in one of its layers, and that outer group again
 * in a third. Done last, so that every seed's diagram is the same as before up to
 * here. A wrap the model refuses is dropped, as an agent would drop it.
 */
export function addNesting(d: Diagram, r: () => number, text: Text): void {
  for (const g of [...(d.groups ?? [])]) {
    if (r() >= 0.4) continue;
    let inner = g.id;
    for (let level = 2; level <= MAX_GROUP_DEPTH; level++) {
      if (level > 2 && r() >= 0.5) break;
      const id = `${inner}o`;
      const beside = r() < 0.5 ? freeNodeBeside(d, inner) : undefined;
      const trial: Diagram = wrapped(d, inner, id, beside, text(3, 14));
      const grid = land(trial).grid;
      if (
        checkIntegrity(trial, LOADED).length > 0 ||
        grid.groupProblems.length > 0 ||
        grid.alignProblems.length > 0
      )
        break;
      d.groups = trial.groups ?? [];
      keepPlaces(d, trial);
      keepLabels(d, trial);
      inner = id;
    }
  }
}

/**
 * Up to three edges that end at a group or a layer (specs/decisions, "Edges that end at containers"), each kept only if the
 * model's end rules allow it, as an agent keeps only what grafical accepts.
 */
export function addContainerEdges(d: Diagram, r: () => number, text: Text): void {
  const { int } = draws(r);
  const count = r() < 0.5 ? 0 : int(1, 3);
  const containers = [...(d.groups ?? []).map((g) => g.id), ...d.layers.map((l) => l.id)];
  const nodes = d.layers.flatMap((l) => nodesIn(d, l).map((n) => n.id));
  for (let i = 0; i < count; i++) {
    if (containers.length === 0 || nodes.length === 0) break;
    const c = containers[int(0, containers.length - 1)] as string;
    const other =
      r() < 0.7
        ? (nodes[int(0, nodes.length - 1)] as string)
        : (containers[int(0, containers.length - 1)] as string);
    const [from, to] = r() < 0.5 ? [c, other] : [other, c];
    const edge: Edge = { id: `c${i}`, from, to, type: edgeTypes(PAINT)[int(0, 2)] ?? "call" };
    const said = r() < 0.4 ? text(2, 16) : undefined;
    const trial = withText({ ...d, edges: [...d.edges, edge] }, edge.id, said);
    if (checkEnds(trial, 0).length > 0) continue;
    d.edges = trial.edges;
    keepLabels(d, trial);
  }
}

/** A lane of the diagram, by its id and label. */
interface LaneSpec {
  id: string;
  label: string;
}

/** Lanes as layers: runs of one to three neighbouring layers, with some layers left out. */
function laneLayers(trial: Diagram, r: () => number, text: Text): LaneSpec[] {
  const { int } = draws(r);
  const lanes: LaneSpec[] = [];
  let at = 0;
  while (at < trial.layers.length) {
    const len = int(1, 3);
    if (r() < 0.25) {
      at += len;
      continue;
    }
    const id = `lane${lanes.length}`;
    lanes.push({ id, label: text(3, 14) });
    for (const l of trial.layers.slice(at, at + len)) l.lane = id;
    at += len;
  }
  // A group across two lanes takes the lane of its first layer for all its layers.
  for (const g of trial.groups ?? []) {
    const held = trial.layers.filter((l) => nodesIn(trial, l).some((n) => n.group === g.id));
    const lane = held[0]?.lane;
    for (const l of held) {
      if (lane === undefined) delete l.lane;
      else l.lane = lane;
    }
  }
  return lanes;
}

/** Lanes as columns: two to four lanes over the nodes, with some nodes left out, each group in its first member's lane. */
function laneColumns(trial: Diagram, r: () => number, text: Text): LaneSpec[] {
  const { int } = draws(r);
  const lanes: LaneSpec[] = [];
  const count = int(2, 4);
  for (let i = 0; i < count; i++) lanes.push({ id: `lane${i}`, label: text(3, 14) });
  for (const l of trial.layers) {
    for (const n of nodesIn(trial, l)) {
      if (r() < 0.15) continue;
      n.lane = lanes[int(0, count - 1)]?.id as string;
    }
  }
  const nodes = trial.layers.flatMap((l) => nodesIn(trial, l));
  for (const g of trial.groups ?? []) {
    const members = nodes.filter((n) => n.group === g.id);
    const lane = members[0]?.lane;
    for (const n of members) {
      if (lane === undefined) delete n.lane;
      else n.lane = lane;
    }
  }
  return lanes;
}

/** Up to two edges that end at a lane, each kept only if the model allows it. */
function addLaneEdges(d: Diagram, lanes: LaneSpec[], r: () => number, text: Text): void {
  const { int } = draws(r);
  const ends = [
    ...d.layers.flatMap((l) => nodesIn(d, l).map((n) => n.id)),
    ...(d.groups ?? []).map((g) => g.id),
    ...d.layers.map((l) => l.id),
  ];
  const count = int(0, 2);
  for (let i = 0; i < count; i++) {
    const lane = lanes[int(0, lanes.length - 1)]?.id as string;
    const other = ends[int(0, ends.length - 1)] as string;
    const [from, to] = r() < 0.5 ? [lane, other] : [other, lane];
    const edge: Edge = { id: `w${i}`, from, to, type: edgeTypes(PAINT)[int(0, 2)] ?? "call" };
    const said = r() < 0.4 ? text(2, 16) : undefined;
    const next = withText({ ...d, edges: [...d.edges, edge] }, edge.id, said);
    if (checkEnds(next, 0).length > 0) continue;
    d.edges = next.edges;
    keepLabels(d, next);
  }
}

/**
 * Lanes (specs/decisions, "Lanes run one way") in half the seeds: as layers, runs of one to three neighbouring layers
 * with some layers left out; as columns, two to four lanes over the nodes with
 * some nodes left out, each group in its first member's lane. Alignments that
 * column lanes make impossible are dropped, as an agent would drop them. Then up
 * to two edges that end at a lane, each kept only if the model allows it.
 */
export function addLanes(d: Diagram, r: () => number, text: Text): void {
  const way = r();
  if (way >= 0.5 || d.layers.length === 0) return;
  const trial: Diagram = structuredClone(d);
  const lanes = way < 0.25 ? laneLayers(trial, r, text) : laneColumns(trial, r, text);
  if (lanes.length === 0) return;
  trial.lanes = lanes.map(({ id }) => ({ id }));
  for (const { id, label } of lanes) setLabel(trial, id, { text: label });
  orderByLanes(trial);
  for (const p of land(trial).grid.alignProblems) {
    for (const l of trial.layers)
      for (const n of nodesIn(trial, l)) if (n.id === p.node) delete n.align;
  }
  const grid = land(trial).grid;
  if (
    checkLanes(trial, 0).length > 0 ||
    grid.alignProblems.length > 0 ||
    grid.groupProblems.length > 0 ||
    checkEnds(trial, 0).length > 0
  ) {
    return;
  }
  keepPlaces(d, trial);
  d.lanes = trial.lanes;
  keepLabels(d, trial);
  addLaneEdges(d, lanes, r, text);
}

/**
 * Up to three groups (specs/decisions, "Layers unseen, groups as systems"), each a block of neighbouring nodes in one to three
 * neighbouring layers. The model has no group operations on this branch yet, so
 * they are set on the diagram directly. A group that cannot be one frame with the
 * ones before it is dropped, as an agent would drop an operation that failed.
 */
export function addGroups(d: Diagram, r: () => number, text: Text): void {
  const { int } = draws(r);
  const count = r() < 0.4 ? 0 : int(1, 3);
  const groups: Group[] = [];
  for (let g = 0; g < count; g++) {
    if (d.layers.length === 0) break;
    const top = int(0, d.layers.length - 1);
    const bottom = Math.min(d.layers.length - 1, top + int(0, 2));
    const id = `g${g}`;
    const chosen: string[] = [];
    let ok = true;
    for (let li = top; li <= bottom && ok; li++) {
      const layer = d.layers[li];
      const nodes = layer === undefined ? [] : nodesIn(d, layer);
      const free = nodes.map((n) => n.group === undefined);
      if (nodes.length === 0) {
        ok = false;
        break;
      }
      const start = int(0, nodes.length - 1);
      const len = int(1, Math.min(3, nodes.length - start));
      for (let k = start; k < start + len; k++) {
        if (!free[k]) {
          ok = false;
          break;
        }
        chosen.push(nodes[k]?.id ?? "");
      }
    }
    if (!ok || chosen.length === 0) continue;
    const nodes = d.nodes?.map((n) => (chosen.includes(n.id) ? { ...n, group: id } : n));
    const trial = withLabel(
      { ...d, groups: [...groups, { id }], ...(nodes === undefined ? {} : { nodes }) },
      id,
      { text: text(3, 14) },
    );
    const grid = land(trial).grid;
    if (grid.groupProblems.length > 0 || grid.alignProblems.length > 0) continue;
    groups.push({ id });
    keepPlaces(d, trial);
    keepLabels(d, trial);
  }
  if (groups.length > 0) d.groups = groups;
}
