// Texts in cells (specs/decisions, "A text is the picture's own words, and a note is words about one object"): a text
// of a cell takes room as a node does, so the column grid treats it as a node of its layer, of the box it is handed.

import type { Diagram } from "../../objects/diagram.ts";
import { DEFAULT_NODE_KIND, type DiagramNode } from "../../objects/nodes/node.ts";
import { membersIn, nodesIn, withLayers } from "../../objects/places.ts";
import type { DiagramText } from "../../objects/texts/text.ts";

/**
 * The diagram with each text of a cell as a node of its layer, in the order the layer's order gives, of the box its words
 * need: placement keeps its gaps and the router its edges clear of it as of any node. It has no edge, so no port is made for it.
 */
export function withCellTexts(
  d: Diagram,
  size: (t: DiagramText) => { w: number; h: number },
): Diagram {
  const cell = (d.texts ?? []).filter((t) => t.layer !== undefined);
  if (cell.length === 0) return d;
  const byId = new Map(cell.map((t) => [t.id, t]));
  return withLayers(
    d,
    d.layers.map((l) => {
      if (!cell.some((t) => t.layer === l.id)) return { layer: l, nodes: nodesIn(d, l) };
      const nodes = new Map(nodesIn(d, l).map((n) => [n.id, n]));
      const held = membersIn(d, l).flatMap((id): DiagramNode[] => {
        const node = nodes.get(id);
        if (node !== undefined) return [node];
        const t = byId.get(id);
        if (t === undefined) return [];
        // It takes room as a box does, which a node of the default type is.
        return [
          { id: t.id, text: t.text, type: DEFAULT_NODE_KIND, layer: l.id, size: "m", box: size(t) },
        ];
      });
      // Lanes run as columns: a text joins the lane of the member before it, or of the one after it, so that it stands
      // within a lane and splits none (specs/decisions, "Lanes run one way").
      const laned = held.map((n, k) => {
        if (n.box === undefined) return n;
        const near = held
          .slice(0, k)
          .reverse()
          .concat(held.slice(k + 1));
        const lane = near.find((x) => x.box === undefined)?.lane;
        return lane === undefined ? n : { ...n, lane };
      });
      return { layer: l, nodes: laned };
    }),
  );
}
