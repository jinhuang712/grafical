// The layer noun: its flags, its help pages and its line in `show`.

import type { Diagram } from "../../objects/diagram.ts";
import { labelOf } from "../../objects/labels.ts";
import { marksByNode } from "../../objects/marks.ts";
import { membersIn, nodesIn } from "../../objects/places.ts";
import { LAYER_ATTRIBUTES } from "../../objects/regions/layer.ts";
import { nodeText } from "./node.ts";
import { IDS, type Noun, owned, place, STYLE, styled } from "./shared.ts";
import { textText } from "./text.ts";

export const layer: Noun = {
  name: "layer",
  about: "layers, top to bottom",
  verbs: [
    {
      noun: "layer",
      verb: "set",
      own: LAYER_ATTRIBUTES.own,
      about: "make layers, or change them",
      args: [IDS("the layers, comma-separated")],
      flags: [
        ["--label <text>", "its name, drawn only when the layer is drawn; - none"],
        ["--look <look>", "box or band: draw it though no edge ends at it; - not drawn"],
        ["--lane <lane>", "the lane it lies in, when lanes run as layers; - none"],
        STYLE,
        ...place("layer", "of the layers, for a new one (last by default)"),
      ],
    },
    {
      noun: "layer",
      verb: "move",
      about: "move layers, in the order given",
      args: [IDS("the layers, comma-separated")],
      flags: place("layer", "of the layers"),
    },
    {
      noun: "layer",
      verb: "split",
      about: "move part of a layer into a new layer below it",
      args: [
        ["<id>", "the layer"],
        ["<into>", "the new layer"],
      ],
      flags: [
        ["--label <text>", "the new layer's name"],
        ["--from <node>", "the first node that moves; the second half by default"],
      ],
    },
    {
      noun: "layer",
      verb: "remove",
      about: "remove empty layers",
      args: [IDS("the layers, comma-separated")],
      flags: [],
    },
  ],
  pages: {
    "layer set": {
      about: `Make layers, or change them. A new layer goes to the bottom unless --first,
--before or --after places it. A layer that exists keeps its place.`,
      after: `
Good to know:
  - Layers run top to bottom the way a request or a process moves.
  - A layer is not drawn: it only places its nodes. It is drawn when an edge
    ends at it or --look gives it a look: around its nodes as a band, or,
    with no nodes, as one bar that edges meet straight past their other
    ends, such as a gateway or a bundle.
  - Bars in neighbouring layers stack, such as one bar for each topic of a
    message bus.
  - A bar may cross a group, drawn over its border. It is refused only where it
    would cover the group's title (bar-in-group).
  - --label names a layer by what it holds ("Entry", "Stores"). The name shows
    only when the layer is drawn; a layer drawn with no name shows none.
  - Layers and nodes share one set of ids: give layers ids like row-users.
  - An edge that passes a bar is refused (bar-crossed) unless edge --set --pass
    on lets it.

See also: layer --move, layer --split, node --set
`,
    },
    "layer move": {
      about: `Move layers. Several layers keep the order given: layer --move a,b,c
--first puts a, b and c at the top, in that order.`,
    },
    "layer split": {
      about:
        "Move the second half of a layer, or the nodes from --from on, into a new layer below.",
      after: `
When to use:
  - A layer holds more nodes than read well side by side; the counts give
    the layer with most nodes (fullest) and the picture's width.
  - Or merge nodes a reader need not tell apart (node --merge).
`,
    },
  },
};

/** A layer's label as its `show` line says it: its text, and where it sits along the head. */
function labelWords(d: Diagram, id: string): { label: string; at: string } {
  const words = labelOf(d, id);
  return {
    label: words?.text === undefined ? "" : ` ${JSON.stringify(words.text)}`,
    at: words?.at === undefined ? "" : ` label-at=${words.at}`,
  };
}

/** One line for each layer, with the nodes and the texts of its cells in order. */
export function showLayers(d: Diagram): string[] {
  const lines: string[] = [];
  const marks = marksByNode(d);
  for (const l of d.layers) {
    const byId = new Map<string, string>([
      ...nodesIn(d, l).map((n) => [n.id, nodeText(n, marks.get(n.id))] as const),
      ...(d.texts ?? []).map((t) => [t.id, textText(t, "layer's line")] as const),
    ]);
    const held = membersIn(d, l).map((id) => byId.get(id) as string);
    const nodes = held.length > 0 ? held.join(" | ") : "(empty)";
    const lane = l.lane === undefined ? "" : ` lane=${l.lane}`;
    const look = l.look === undefined ? "" : ` look=${l.look}`;
    const { label, at } = labelWords(d, l.id);
    lines.push(
      `layer ${l.id}${label}${lane}${look}${at}${owned(LAYER_ATTRIBUTES.own, l)}${styled(l)}: ${nodes}`,
    );
  }
  if (d.layers.length === 0) lines.push("(no layers)");
  return lines;
}
