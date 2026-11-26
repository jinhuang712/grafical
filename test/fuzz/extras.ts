import { fits } from "../../src/layout/place/size.ts";
import {
  validateAlignments,
  validateGroups,
  validateSteps,
} from "../../src/objects/cells/checks.ts";
import { placeSteps } from "../../src/objects/cells/place-steps.ts";
import type { Diagram } from "../../src/objects/diagram.ts";
import { type Edge, STEP_NUMBER_MAX } from "../../src/objects/edges/edge.ts";
import { setLabel } from "../../src/objects/labels.ts";
import { markAt } from "../../src/objects/marks.ts";
import type { DiagramNode } from "../../src/objects/nodes/node.ts";
import { orderByColumns } from "../../src/objects/order.ts";
import { nodesIn, putStepped, steppedNodes, takeNode } from "../../src/objects/places.ts";
import { laneRun } from "../../src/objects/runs.ts";
import { checkEnds } from "../../src/operations/checks/ends.ts";
import type { Op } from "../../src/operations/ops.ts";
import { checkIntegrity } from "../../src/operations/schema.ts";
import { applyOps, LOADED } from "../../src/pipeline/apply.ts";
import type { Measurer } from "../../src/text/types.ts";
import { edgeTypes } from "../../src/theme/paint.ts";
import { PAINT } from "../../src/theme/themes.ts";
import { keepLabels, keepPlaces } from "../fixtures/build.ts";
import { draws, type Text } from "./random.ts";

/**
 * A bar in three seeds of ten (specs/decisions, "A layer with no node as one bar"): a layer with no node put between two layers, or
 * above or below them all, with one to four edges between it and nodes or groups. Every
 * edge that then passes it says it may, as an agent does after a bar-crossed refusal,
 * and one bar in four is drawn as a band. A bar that a check refuses is dropped.
 */
export function addBars(d: Diagram, r: () => number): void {
  const { int } = draws(r);
  if (r() < 0.7 || laneRun(d) === "columns") return;
  const nodes = d.layers.flatMap((l) => nodesIn(d, l).map((n) => n.id));
  const groups = (d.groups ?? []).map((g) => g.id);
  if (nodes.length === 0) return;
  const trial: Diagram = structuredClone(d);
  const at = int(0, trial.layers.length);
  const above = trial.layers[at - 1]?.lane;
  const text = ["gateway", "event bus", "API 网关", "message bus"][int(0, 3)] as string;
  const bar: Diagram["layers"][number] = {
    id: "bar",
    ...(above !== undefined && above === trial.layers[at]?.lane ? { lane: above } : {}),
  };
  trial.layers.splice(at, 0, bar);
  setLabel(trial, "bar", { text });
  const count = int(1, 4);
  for (let i = 0; i < count; i++) {
    const other =
      r() < 0.8 || groups.length === 0
        ? (nodes[int(0, nodes.length - 1)] as string)
        : (groups[int(0, groups.length - 1)] as string);
    const [from, to] = r() < 0.5 ? [other, "bar"] : ["bar", other];
    const edge: Edge = { id: `b${i}`, from, to, type: edgeTypes(PAINT)[int(0, 2)] ?? "call" };
    if (trial.edges.some((e) => e.from === from && e.to === to)) continue;
    trial.edges.push(edge);
  }
  // Nodes placed by steps sit in layers once placed, as the model checks them.
  for (const x of checkEnds(placeSteps(trial).d, 0)) {
    const e = trial.edges.find((y) => y.id === x.found);
    if (x.code === "bar-crossed" && e !== undefined) e.pass = true;
  }
  const refused =
    checkIntegrity(trial, LOADED).length > 0 ||
    validateGroups(trial).length > 0 ||
    validateAlignments(trial).length > 0 ||
    validateSteps(trial).length > 0;
  if (refused) return;
  // Drawn last, so that the bar is the same with or without a look.
  if (r() < 0.25) bar.look = "band";
  keepPlaces(d, trial);
  keepLabels(d, trial);
  d.edges = trial.edges;
}

/**
 * Layers drawn for their look alone (specs/decisions, "Layers unseen, groups as systems"). In two seeds of ten a layer with nodes
 * that no edge ends at takes a look, box or band. In one seed of ten a layer with no node and a look is put between two
 * layers, or above or below them all, with no edge to it: every edge that passes it says it may, and one that a check
 * refuses, such as inside a group's layers, is dropped.
 */
export function addLayerLooks(d: Diagram, r: () => number): void {
  const { int } = draws(r);
  const look = () => (r() < 0.5 ? "band" : "box");
  const ended = new Set(d.edges.flatMap((e) => [e.from, e.to]));
  const plain = d.layers.filter(
    (l) => nodesIn(d, l).length > 0 && l.look === undefined && !ended.has(l.id),
  );
  if (r() < 0.2 && plain.length > 0) {
    const chosenLayer = plain[int(0, plain.length - 1)];
    if (chosenLayer !== undefined) chosenLayer.look = look();
  }
  if (r() >= 0.1 || laneRun(d) === "columns" || d.layers.some((l) => l.id === "shown")) return;
  const trial: Diagram = structuredClone(d);
  const at = int(0, trial.layers.length);
  const above = trial.layers[at - 1]?.lane;
  const text = ["platform", "event bus", "数据总线", "edge"][int(0, 3)] as string;
  trial.layers.splice(at, 0, {
    id: "shown",
    ...(above !== undefined && above === trial.layers[at]?.lane ? { lane: above } : {}),
    look: look(),
  });
  setLabel(trial, "shown", { text });
  const errors = checkEnds(placeSteps(trial).d, 0);
  for (const x of errors) {
    const e = trial.edges.find((y) => y.id === x.found);
    if (x.code === "bar-crossed" && e !== undefined) e.pass = true;
  }
  const refused =
    errors.some((x) => x.code !== "bar-crossed") ||
    checkIntegrity(trial, LOADED).length > 0 ||
    validateGroups(trial).length > 0 ||
    validateAlignments(trial).length > 0 ||
    validateSteps(trial).length > 0;
  if (refused) return;
  keepPlaces(d, trial);
  keepLabels(d, trial);
  d.edges = trial.edges;
}

/**
 * Numbered edges (specs/decisions, "Step badges ride the edge"), drawn last, in four seeds of ten: a share of the edges,
 * from a few to all, numbered in the order they were added, now and then two with one
 * number, and past 9 where there are enough of them.
 */
export function addStepNumbers(d: Diagram, r: () => number): void {
  if (r() < 0.6) return;
  const share = 0.2 + 0.8 * r();
  let n = 0;
  for (const e of d.edges) {
    if (r() >= share) continue;
    if (n === 0 || r() >= 0.15) n = Math.min(n + 1, STEP_NUMBER_MAX);
    e.number = n;
  }
}

/**
 * One to three nodes placed by steps (specs/decisions, "Steps from another node"), drawn last, in three seeds of ten: each a
 * node taken out of its layer, stepping up to two cells across and down from another
 * node, now and then one placed by steps itself. A node that a check refuses goes back
 * to its layer, as an agent would drop the operation.
 */
export function addSteps(d: Diagram, r: () => number): void {
  const { int } = draws(r);
  if (r() < 0.7) return;
  const tries = int(1, 3);
  for (let t = 0; t < tries; t++) {
    const allNodes = d.layers.flatMap((l) => nodesIn(d, l));
    const free = allNodes.filter(
      (x) => x.align === undefined && x.column === undefined && x.lane === undefined,
    );
    if (free.length < 2) return;
    const freeNode = free[int(0, free.length - 1)] as DiagramNode;
    const anchors = [...allNodes, ...steppedNodes(d)].filter((x) => x.id !== freeNode.id);
    const from = anchors[int(0, anchors.length - 1)] as DiagramNode;
    let dx = int(-2, 2);
    const dy = int(-2, 2);
    if (dx === 0 && dy === 0) dx = 1;
    const trial: Diagram = structuredClone(d);
    takeNode(trial, freeNode.id);
    const moved: DiagramNode = { ...structuredClone(freeNode), from: from.id };
    if (dx > 0) moved.right = dx;
    if (dx < 0) moved.left = -dx;
    if (dy > 0) moved.down = dy;
    if (dy < 0) moved.up = -dy;
    putStepped(trial, moved);
    const refused =
      checkIntegrity(trial, LOADED).length > 0 ||
      validateGroups(trial).length > 0 ||
      validateAlignments(trial).length > 0 ||
      validateSteps(trial).length > 0;
    if (refused) continue;
    keepPlaces(d, trial);
  }
}

/**
 * Two or three columns (specs/decisions, "Columns beside layers"), drawn last, in three seeds of ten: each node follows one
 * at random, or none, and every layer is put in column order. Columns that a check
 * refuses are dropped, as an agent would drop the operation.
 */
export function addColumns(d: Diagram, r: () => number): void {
  const { int } = draws(r);
  if (r() < 0.7 || laneRun(d) === "columns") return;
  const columns = Array.from({ length: int(2, 3) }, (_, i) => ({ id: `col${i}` }));
  const trial: Diagram = structuredClone(d);
  trial.columns = columns;
  for (const l of trial.layers) {
    for (const nd of nodesIn(trial, l)) {
      if (r() < 0.6) nd.column = columns[int(0, columns.length - 1)]?.id as string;
    }
  }
  orderByColumns(trial);
  const refused =
    checkIntegrity(trial, LOADED).length > 0 ||
    validateGroups(trial).length > 0 ||
    validateAlignments(trial).length > 0;
  if (refused) return;
  keepPlaces(d, trial);
  d.columns = columns;
}

/**
 * In one seed of eight, one to three texts (specs/decisions, "A text is the picture's own words, and a note is words about one object"), mostly in cells, at a random place of
 * their layer, the rest at a side or the foot. A text the model refuses, as one that would split a group, is dropped, as
 * an agent would drop it. Returns whether any was made.
 */
export function addTexts(d: Diagram, r: () => number, text: Text): boolean {
  const { int } = draws(r);
  if (r() >= 0.125 || d.layers.length === 0) return false;
  let made = false;
  const count = int(1, 3);
  for (let k = 0; k < count; k++) {
    const id = `tx${k}`;
    const op: Op = { op: "text.set", ids: [id], text: text(8, 70) };
    const way = r();
    if (way < 0.7) {
      const layer = d.layers[int(0, d.layers.length - 1)];
      if (layer === undefined) continue;
      Object.assign(op, { layer: layer.id });
      const at = r();
      const members = [...nodesIn(d, layer).map((n) => n.id), ...(d.texts ?? []).map((t) => t.id)];
      const ref = members[int(0, Math.max(0, members.length - 1))];
      if (members.length === 0 || at < 0.3) Object.assign(op, { first: true });
      else if (at < 0.6 || ref === undefined) Object.assign(op, { last: true });
      else Object.assign(op, at < 0.8 ? { before: ref } : { after: ref });
    } else if (way < 0.9) {
      const sides = ["top", "bottom", "left", "right"];
      Object.assign(op, { side: sides[int(0, 3)], at: String(int(0, 4) / 4) });
    } else Object.assign(op, { foot: "on" });
    if (r() < 0.2) Object.assign(op, { fill: "#fbf6e6" });
    const result = applyOps(d, [op]);
    if ("errors" in result) continue;
    keepPlaces(d, result.diagram);
    if (result.diagram.texts !== undefined) d.texts = result.diagram.texts;
    made = true;
  }
  return made;
}

/**
 * Up to four notes (specs/decisions, "Notes as callouts or footnotes"), drawn last: on nodes, groups and edges at random, each a
 * few words to a sentence, so that some find room for a card and some are footnotes.
 */
export function addNotes(d: Diagram, r: () => number, text: Text): void {
  const { int } = draws(r);
  if (r() < 0.6) return;
  const targets = [
    ...d.layers.flatMap((l) => nodesIn(d, l).map((n) => n.id)),
    ...(d.groups ?? []).map((g) => g.id),
    ...d.edges.map((e) => e.id),
  ];
  const notes = new Map<string, string>();
  const count = int(1, 4);
  for (let k = 0; k < count && targets.length > 0; k++) {
    notes.set(targets[int(0, targets.length - 1)] as string, text(5, 60));
  }
  if (notes.size > 0) d.notes = [...notes].map(([on, words]) => ({ on, text: words }));
}

/**
 * Phase 1d's node kinds (specs/decisions, "Every layered diagram type"), drawn last. A diamond holds less text than a node, so a
 * node becomes one only when its text still fits, as grafical refuses a write otherwise.
 */
export function addNodeKinds(d: Diagram, r: () => number, m: Measurer): void {
  for (const n of d.layers.flatMap((l) => nodesIn(d, l))) {
    const x = r();
    if (x < 0.1) n.type = "state";
    else if (x < 0.15) n.type = "terminal";
    else if (
      x < 0.2 &&
      fits({ ...n, type: "decision" }, n.size ?? "m", m, { left: markAt(d, n.id, "left") })
    )
      n.type = "decision";
    else if (x < 0.23) n.type = "initial";
    else if (x < 0.26) n.type = "final";
  }
}

/** Phase 1d's edge looks (specs/decisions, "Edges meet any side"), drawn last: links, optional calls, two-way edges and a main path. */
export function addEdgeLooks(d: Diagram, r: () => number): void {
  for (const e of d.edges) {
    const x = r();
    if (x < 0.1) e.type = "link";
    else if (x < 0.2) e.type = "optional";
    else if (x < 0.27) e.both = true;
    if (r() < 0.08) e.weight = "thick";
  }
}
