// The node noun: its flags, its help pages and its line in `show`.

import type { Diagram } from "../../objects/diagram.ts";
import { type Marks, marksByNode } from "../../objects/marks.ts";
import { MARK_SLOTS, markStyle, markText } from "../../objects/nodes/mark.ts";
import type { DiagramNode } from "../../objects/nodes/node.ts";
import { attachedNodes } from "../../objects/places.ts";
import { ATTACH, IDS, like, type Noun, owned, place, STYLE, styled } from "./shared.ts";

export const node: Noun = {
  name: "node",
  about: "nodes, the parts of the system",
  verbs: [
    {
      noun: "node",
      verb: "set",
      own: "node",
      about: "make nodes, or change them",
      args: [IDS("the nodes, comma-separated")],
      flags: [
        ["--label <text>", "the name, short, as a reader would say it; \\n breaks it"],
        ["--sublabel <text>", "a second, smaller line, such as a port; - clears it"],
        ["--type <type>", "a built-in type or one of your own; - its built-in type"],
        ["--size <size>", "s, m or l; - sized to its text"],
        ["--width <n>", "0.75, 1.25, 1.5 or 2 times the width it would have; - none"],
        ["--height <n>", "the same for its height; only this node grows"],
        ["--align <node>", "sit directly above or below this node; - lets go"],
        ["--group <group>", "the group it is in; - out of every group"],
        ["--lane <lane>", "the lane it lies in, when lanes run as columns; - none"],
        ["--column <column>", "the column it follows; - none"],
        STYLE,
        like("node"),
        ["--layer <layer>", "the layer of a new node"],
        ...place("node", "in its layer, for a new node"),
        ...ATTACH,
      ],
    },
    {
      noun: "node",
      verb: "move",
      about: "move nodes, in the order given",
      args: [IDS("the nodes, comma-separated")],
      flags: [
        ["--layer <layer>", "the layer they move into"],
        ...place("node", "in the layer"),
        ...ATTACH,
      ],
    },
    {
      noun: "node",
      verb: "merge",
      about: "replace nodes with one node where the first one was",
      args: [["<id>", "the node they become"]],
      flags: [
        ["--sublabel <text>", "a second, smaller line"],
        ["--type <type>", "its type"],
      ],
      required: [
        ["--nodes <ids>", "the nodes it replaces, comma-separated"],
        ["--label <text>", "its name"],
      ],
    },
    {
      noun: "node",
      verb: "remove",
      about: "remove nodes and their edges",
      args: [IDS("the nodes, comma-separated")],
      flags: [],
    },
  ],
  pages: {
    "node set": {
      about: `Make nodes, or change them. A new node goes in a layer at the place you give:
--first, --last, --before or --after; only the first node of an empty layer needs
none. Or it is a part of a node in a layer, on a side of it: --attach with --side.
A node that exists keeps its place.`,
      after: `
Types:
  service    something that runs: an app, an API, a job, a step (default)
  store      where data rests: a database, a bucket, a cache
  queue      a topic or stream; one node may stand for several
  external   something you do not own: a card processor, a SaaS API
  actor      a person or a caller outside the system
  terminal   a process's Start and End
  decision   a process's question, kept short ("Within 30 days?")
  state      a state of one thing, named by what the thing is ("Paid")
  initial    the start dot of a states diagram; its label is not drawn
  final      the end ring of a states diagram; its label is not drawn
  choice     a small diamond where an edge splits; its label is not drawn,
             the question goes on the edge into it

Good to know:
  - Leave --size out: grafical sizes the node to its text. Shorten a long
    label rather than reaching for a large node.
  - Several nodes take one value at once: node --set a,b,c --group payments.
  - The order of a layer decides most crossings. Compare two orders with
    --try on node --move and keep the one with fewer.
  - An attached node is a part that sits tight on the outside of its node,
    such as a service's own database: beside it, or above or below it, and
    it moves with it; the nodes beside them stand aside. The sides are the
    screen's, whatever way the diagram flows. It lies in its node's group,
    which grafical keeps as its node's changes.
  - Give - to an option to clear it, as --group - takes a node out of every
    group.

Common mistakes:
  - Giving a node its layer's id: layers and nodes share one set of ids, so
    layers take ids like row-users.
  - Start and End of a process as initial and final: their labels vanish.
    Use terminal.

Limits:
  - A sublabel holds one line, about 30 characters, and a label must fit
    the large node; longer text is refused (overflow).
  - An attached node takes no layer, position, --align, column, lane or
    group, and no edge ends at it. Its node is in a layer: nothing is
    attached to an attached node. One side of a node holds one.

See also: node --move, node --merge, mark --set, edge --set

Example:
  grafical -f shop.grafical node --set orders-db --layer row-store --last \\
    --label "Orders DB" --type store --sublabel Postgres --style +emphasis
`,
    },
    "node merge": {
      about: "Replace several nodes with one new node that keeps all of their edges.",
      after: `
When to use:
  - Several nodes a reader need not tell apart: six topics become one node
    "upstream topics" with sublabel "6 broker topics".
  - Only for nodes with the same connections: a merged node claims every
    line of every part, so it can draw a call that does not exist.
`,
    },
    "node move": {
      about: `Move nodes to another layer or place. Several nodes keep the order given, so
c,a,b with --first states a layer's whole order. Into another layer, give the place
too, as for a new node. --attach with --side takes a node out of its layer; --layer
puts it back in one.`,
    },
  },
};

/** ` key=value`, or nothing when the value is not there. */
function kv(key: string, v: unknown): string {
  return v === undefined ? "" : ` ${key}=${v}`;
}

/** The facts of a node a `show` line gives as ` key=value`, in their order, before its sublabel. */
const PLACE_KEYS = ["size", "width", "height", "align", "group", "lane", "column"] as const;

/** Each mark of a node and its style, as a `show` line says them. */
function marksText(marks: Marks | undefined): string {
  let s = "";
  for (const slot of MARK_SLOTS) {
    const m = marks?.[slot];
    if (m === undefined) continue;
    s += ` mark.${slot}=${JSON.stringify(markText(m) ?? (m as { file: string }).file)}`;
    for (const [k, v] of Object.entries(markStyle(m))) s += ` mark.${slot}.${k}=${v}`;
  }
  return s;
}

/** A node as one line of `show`: its id, label and type, then each fact it states, and its marks. */
export function nodeText(n: DiagramNode, marks: Marks | undefined): string {
  let s = `${n.id} ${JSON.stringify(n.text)} ${n.type}`;
  for (const k of PLACE_KEYS) s += kv(k, n[k]);
  if (n.sublabel !== undefined) s += ` sub=${JSON.stringify(n.sublabel)}`;
  if (n.textAlign !== undefined) s += ` [label ${n.textAlign}]`;
  s += kv("attach", n.attach) + kv("side", n.side);
  return s + owned("node", n) + styled(n) + marksText(marks);
}

/** The attached nodes, in no layer (specs/decisions, "Where a thing sits is said by eight relations, each held exactly"). */
export function showNodes(d: Diagram): string[] {
  const marks = marksByNode(d);
  return attachedNodes(d).map((n) => `node ${nodeText(n, marks.get(n.id))}`);
}
