// Where every node lands (specs/decisions, "An agent states relations, and the engine turns them into cells of its grid"):
// lanes and columns in order, cell texts in their layers, container stand-ins, and the column
// grid. Pure topology and zero pixels, found once per write and once per check, then handed to layout.

import type { Diagram } from "../../objects/diagram.ts";
import { orderByColumns, orderByLanes } from "../../objects/order.ts";
import { withFollowedWeights } from "../../theme/look.ts";
import { cellsOf, type Rows } from "../grid/cells.ts";
import { buildGrid, type Grid } from "../grid/index.ts";
import { type EndPlan, planEnds } from "../route/ends.ts";

/** Width and height a cell text takes while only its cell counts, before text measurement. */
const CELL_TEXT_W = 8;
const CELL_TEXT_H = 4;
const UNSIZED = { w: CELL_TEXT_W, h: CELL_TEXT_H };

/** Where every node lands before anything is measured in pixels. */
export interface Landed {
  /** The diagram as the file or operations gave it, untouched. */
  facts: Diagram;
  /** Followed weights resolved, and layers ordered by lanes and columns. */
  placed: Diagram;
  /** What takes each cell of `placed`: its nodes, and each text in a cell, unsized, in its layer's order. */
  rows: Rows;
  /** Container stand-ins, drawn bands and bars. */
  ends: EndPlan;
  /** `placed` with each container end replaced by its stand-in node. */
  routed: Diagram;
  /** The column grid solved for the cells of `rows` and the edges of `routed`, with alignment and group problems. */
  grid: Grid;
}

/** Places every node in its row, its order and its column grid, once, from facts alone. */
export function land(facts: Diagram): Landed {
  const placed = withFollowedWeights(structuredClone(facts));
  orderByLanes(placed);
  orderByColumns(placed);
  const rows = cellsOf(placed, () => UNSIZED);
  const ends = planEnds(placed);
  const routed: Diagram = { ...placed, edges: ends.edges };
  const grid = buildGrid(routed, rows);
  return { facts, placed, rows, ends, routed, grid };
}
