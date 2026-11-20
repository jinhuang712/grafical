// The fixture diagrams that tests name, each read from its .grafical file beside this one, so that a fixture
// holds only what the file form holds. Fixtures use fictional systems only.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readDiagram } from "../../src/engine/apply.ts";
import type { Diagram } from "../../src/model/objects/diagram.ts";

function load(name: string): Diagram {
  const d = readDiagram(readFileSync(join(import.meta.dirname, `${name}.grafical`), "utf8"));
  if (Array.isArray(d)) throw new Error(`the fixture ${name} is refused: ${JSON.stringify(d)}`);
  return d;
}

/** The smallest useful diagram: 3 layers, 5 nodes, one alignment that holds. */
export const tiny = load("tiny");

/**
 * The public brief bench/briefs/catalog-sync.md as a diagram: 6 layers, 30 nodes,
 * 41 edges. Write side on the left, read side on the right, the shared MongoDB
 * between them. Node orders follow the data, the way an engineer would draw it.
 * Two of the phase 0 spike's alignments hold: CatalogApiService under promotions,
 * and the goods pipeline under its topic. The spike's third, the catalog-api
 * service under its HTTP entry, needs the Processing layer to slide by another
 * amount than the goods pipeline does, so it cannot hold with them (specs/decisions, "Layout computed again on every change").
 */
export const catalogSync = load("catalog-sync");

/**
 * The target picture bench/targets/catalog-sync-grouped.png as facts: 15 nodes, 16
 * edges, two groups that span layers, a subtitle and a footnote. The engine must
 * draw it as uncluttered as the hand-drawn target.
 */
export const catalogSyncGrouped = load("catalog-sync-grouped");

/**
 * A dense variant of catalog-sync: 50 nodes and 70 edges. The admin routes and the
 * Mongo collections are spelled out as nodes, as in the phase 0 router spike.
 * The admin routes sit around admin. The collections that only the goods pipeline
 * writes come first, then the ticket collections under the tickets pipeline, then
 * the ones catalog-api reads, then the snapshots.
 */
export const dense = load("dense");

/**
 * Every routing edge case in one small diagram: a self-loop, two edges between one
 * pair, edges both ways, edges within a layer, edges that skip layers, the left-most
 * gap, many ends on one side, and a fan-out bus.
 */
export const edgeCases = load("edge-cases");

/**
 * Every edge look (DESIGNS.md, "Looks are free, while shape and dash follow the type", specs/decisions, "Edges meet any side"): calls and data reads solid, messages dashed, an
 * optional read dotted, a two-way read and write, and a link with no arrowhead
 * between two related stores. The upload path is the main path.
 */
export const edgeLooks = load("edge-looks");

/**
 * A flowchart (specs/decisions, "Every layered diagram type"): a refund request from start to end, with two decisions,
 * a loop back for missing details, and Start and End terminals.
 */
export const flowchart = load("flowchart");

/**
 * Lanes (specs/decisions, "Lanes run one way"): a checkout system drawn by owner as layer lanes, every
 * layer in a lane (the owner chose a lane of its own for the stores, 2026-10-12).
 * Nodes are sized by grafical (specs/decisions, "Nodes sized to their text").
 */
export const lanesLayers = load("lanes-layers");

/** The same checkout system by team as column lanes, with nodes outside every lane and an edge to a lane. */
export const lanesColumns = load("lanes-columns");

/**
 * Groups inside groups (specs/decisions, "Every layered diagram type"): a fictional shop deployed in one cloud region, whose
 * network holds a public and a private subnet. Three levels, the most allowed, with
 * nodes outside every group above and beside them.
 */
export const nested = load("nested");

/**
 * A state machine (specs/decisions, "Every layered diagram type"): an order's life, from the start dot to the end ring,
 * with a loop back and a two-way pause.
 */
export const stateMachine = load("state-machine");

/**
 * Numbered steps (specs/decisions, "Step badges ride the edge"): one checkout request followed in order. Badges on labelled and
 * unlabelled edges, on edges up and down, on two edges between neighbours, on a
 * two-way edge and on an edge to a whole group, and one edge left unnumbered.
 */
export const steps = load("steps");

/** The fixtures every layout test of the whole engine runs over, by name. */
export const layoutFixtures: [string, Diagram][] = [
  ["tiny", tiny],
  ["edge-cases", edgeCases],
  ["catalog-sync-grouped", catalogSyncGrouped],
  ["catalog-sync", catalogSync],
  ["dense", dense],
  ["nested", nested],
];
