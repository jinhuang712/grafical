// What takes each cell of the grid (specs/decisions, "A text is the picture's own words, and a note is words about one
// object"): a node, or a text of a cell. A text takes room as a node does, so the column grid, placement and the router
// keep their gaps and edges clear of it; it is solid, has no port, and takes no shape, room or margin of a node type.
// An edge's end at a bar stands in the router as a bar's end, which no cell holds. Pure.

import type { Diagram } from "../../objects/diagram.ts";
import type { DiagramNode } from "../../objects/nodes/node.ts";
import { membersIn, nodesIn } from "../../objects/places.ts";
import type { DiagramText } from "../../objects/texts/text.ts";

/** A width and a height. */
export interface Box {
  w: number;
  h: number;
}

/** What takes a cell: a node, or a text of the box its words need, in the lane of the member beside it. */
export type Occupant =
  | { kind: "node"; id: string; node: DiagramNode }
  | { kind: "text"; id: string; text: DiagramText; box: Box; lane?: string };

/** Where an edge meets a bar (specs/decisions, "A layer with no node as one bar"): straight past its other end. */
export interface BarEnd {
  kind: "bar-end";
  id: string;
  /** The bar's layer. */
  bar: string;
}

/** Each layer's occupants, left to right, by the layer's index. */
export type Rows = readonly (readonly Occupant[])[];

/** The lane a thing stands in: a node's own, or the lane a text joins. */
export function laneOf(o: Occupant | BarEnd): string | undefined {
  if (o.kind === "node") return o.node.lane;
  if (o.kind === "text") return o.lane;
  return undefined;
}

/** The column a thing stands in: only a node names one. */
export const columnOf = (o: Occupant | BarEnd): string | undefined =>
  o.kind === "node" ? o.node.column : undefined;

/** The group a thing stands in: only a node names one. */
export const groupOf = (o: Occupant | BarEnd): string | undefined =>
  o.kind === "node" ? o.node.group : undefined;

/** The node a thing is, or nothing for a text or a bar's end. */
export const nodeOf = (o: Occupant | BarEnd): DiagramNode | undefined =>
  o.kind === "node" ? o.node : undefined;

/**
 * Each layer's occupants: its nodes, and each text of a cell in the place the layer's order gives it, of the box `size`
 * gives. Lanes run as columns: a text joins the lane of the member before it, or of the one after it, so that it stands
 * within a lane and splits none (specs/decisions, "Lanes run one way").
 */
export function cellsOf(d: Diagram, size: (t: DiagramText) => Box): Rows {
  const cell = new Map((d.texts ?? []).filter((t) => t.layer !== undefined).map((t) => [t.id, t]));
  return d.layers.map((l) => {
    const nodes = nodesIn(d, l);
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const ids = [...cell.values()].some((t) => t.layer === l.id)
      ? membersIn(d, l)
      : nodes.map((n) => n.id);
    const held = ids.flatMap((id): Occupant[] => {
      const node = byId.get(id);
      if (node !== undefined) return [{ kind: "node", id, node }];
      const text = cell.get(id);
      return text === undefined ? [] : [{ kind: "text", id, text, box: size(text) }];
    });
    return held.map((o, k): Occupant => {
      if (o.kind === "node") return o;
      const near = held
        .slice(0, k)
        .reverse()
        .concat(held.slice(k + 1));
      const lane = laneOf(near.find((x) => x.kind === "node") ?? o);
      return lane === undefined ? o : { ...o, lane };
    });
  });
}
