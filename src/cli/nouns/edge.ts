// The edge noun: its flags, its help pages and its line in `show`.

import type { Diagram } from "../../objects/diagram.ts";
import {
  DEFAULT_EDGE_KIND,
  EDGE_ATTRIBUTES,
  EDGE_HEAD,
  type Edge,
  STEP_NUMBER_MAX,
} from "../../objects/edges/edge.ts";
import { labelsOf } from "../../objects/labels.ts";
import { LABEL_ATTRIBUTES, type Label } from "../../objects/texts/label.ts";
import { IDS, type Noun } from "./shared.ts";

export const edge: Noun = {
  name: "edge",
  about: "edges, what connects to what",
  verbs: [
    {
      noun: "edge",
      verb: "set",
      own: EDGE_ATTRIBUTES.own,
      about: "make edges, or change them",
      args: [IDS("the edges, comma-separated, such as api-db")],
      flags: [...EDGE_HEAD.help, ...EDGE_ATTRIBUTES.help],
    },
    {
      noun: "edge",
      verb: "remove",
      about: "remove edges",
      args: [IDS("the edges, comma-separated")],
      flags: [],
    },
  ],
  pages: {
    "edge set": {
      about: `Make edges, or change them. A new edge needs --from and --to: a node, a group (one
line to the whole system), a layer or a lane. Give it an id a shell leaves alone,
such as api-db. A new end on an edge that exists moves that end; its id, type
and label stay.`,
      after: `
Types:
  call       a request (default), solid
  async      a message or an event, dashed
  data       data that moves, solid, labelled with what moves
  optional   made only sometimes, dotted
  link       related, with no direction: no arrowhead

Good to know:
  - Edges between neighbouring layers stay straight; an edge that skips layers
    has to go around.
  - One edge to a group replaces an edge to each of its parts.
  - An edge that passes a bar, a layer with no nodes that edges end at or
    that has a look, is refused (bar-crossed) unless --pass on says it may,
    since a reader takes an edge over a gateway for an edge through it.
  - --weight: thin is the default, then thick and heavy. A stylesheet may
    retune them and add levels; a number of pixels runs from 0.5 to 8. Prefer
    a level: levels read the same across a diagram.
  - --number numbers an edge as a step of one story the reader follows in
    order. grafical draws it in a small ring on the edge and never numbers,
    renumbers or checks the order for you. Edges may share a number.
  - To turn an edge around, give it its other end as --from and its first
    as --to.

Limits:
  --number is a whole number from 1 to ${STEP_NUMBER_MAX}.

See also: label --set, legend --set

Example:
  grafical -f shop.grafical edge --set checkout-events --from checkout --to events \\
    --label publish --type async --number 2
`,
    },
  },
};

/** An edge's label's seat, alignment, styles and own look, as a `show` line tags them. */
function labelTags(label: Label): string {
  const look = LABEL_ATTRIBUTES.show(label);
  return `${LABEL_ATTRIBUTES.head(label)}${look === "" ? "" : ` [label${look}]`}`;
}

/**
 * An edge as one line of `show`: its id, its ends and its type unless it is the default, its label's tags, the
 * attributes it holds in the order of its block, and its label's words.
 */
function edgeText(e: Edge, label: Label): string {
  const head = EDGE_HEAD.head(e.type === DEFAULT_EDGE_KIND ? { ...e, type: undefined } : e, [
    "from",
    "to",
    "type",
  ]);
  const words = EDGE_HEAD.head({ text: label.text }, ["text"]);
  return `${e.id}${head}${labelTags(label)}${EDGE_ATTRIBUTES.show(e)}${words}`;
}

/** The edge lines of `show`: a header, then one line for each edge. */
export function showEdges(d: Diagram): string[] {
  const labels = labelsOf(d);
  return [
    d.edges.length > 0 ? "edges:" : "edges: (none)",
    ...d.edges.map((e) => edgeText(e, labels.get(e.id) ?? { on: e.id })),
  ];
}
