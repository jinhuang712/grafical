// Where every node lands (specs/decisions, "An agent states relations, and the engine turns them into cells of its grid"):
// attached nodes in rows, lanes and columns in order, cell texts in their layers, container stand-ins, and the column
// grid. Pure topology and zero pixels, found once per write and once per check, then handed to layout.

import { placeAttached, withoutAttached } from "../../objects/attached.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { orderByColumns, orderByLanes } from "../../objects/order.ts";
import { withFollowedWeights } from "../../theme/look.ts";
import { buildGrid, type Grid } from "../grid/index.ts";
import { withCellTexts } from "../grid/texts.ts";
import { type EndPlan, planEnds } from "../route/ends.ts";

/** Width and height a cell text takes while only its cell counts, before text measurement. */
const CELL_TEXT_W = 8;
const CELL_TEXT_H = 4;
const UNSIZED = { w: CELL_TEXT_W, h: CELL_TEXT_H };

/** Where every node lands before anything is measured in pixels. */
export interface Landed {
  /** The diagram as the file or operations gave it, untouched. */
  facts: Diagram;
  /** Attached nodes placed in rows, followed weights resolved, and layers ordered by lanes and columns. */
  placed: Diagram;
  /** `placed` with each text in a cell placed in its layer's order as an unsized node. */
  celled: Diagram;
  /** Container stand-ins, drawn bands and bars. */
  ends: EndPlan;
  /** `celled` with each container end replaced by its stand-in node. */
  routed: Diagram;
  /** The column grid solved for the non-attached nodes of `routed`, with alignment and group problems. */
  grid: Grid;
}

/** Places every node in its row, its order and its column grid, once, from facts alone. */
export function land(facts: Diagram): Landed {
  const placed = placeAttached(withFollowedWeights(structuredClone(facts)));
  orderByLanes(placed);
  orderByColumns(placed);
  const celled = withCellTexts(placed, () => UNSIZED);
  const ends = planEnds(celled);
  const routed: Diagram = { ...celled, edges: ends.edges };
  const grid = buildGrid(withoutAttached(routed));
  return { facts, placed, celled, ends, routed, grid };
}
