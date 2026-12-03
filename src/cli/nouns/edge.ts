// The edge noun: its flags, its help pages and its line in `show`.

import type { Diagram } from "../../objects/diagram.ts";
import {
  DEFAULT_EDGE_KIND,
  EDGE_ATTRIBUTES,
  type Edge,
  STEP_NUMBER_MAX,
} from "../../objects/edges/edge.ts";
import { labelsOf } from "../../objects/labels.ts";
import { LABEL_LOOK, type Label } from "../../objects/texts/label.ts";
import { IDS, like, type Noun, owned, STYLE, styled } from "./shared.ts";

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
      flags: [
        ["--from <end>", "where it starts: a node, a group, a layer or a lane"],
        ["--to <end>", "where it ends"],
        ["--label <text>", "the words on it; - clears them"],
        ["--type <type>", "a built-in type or one of your own; - call"],
        ["--weight <weight>", "a level, such as thick, or a width from 0.5 to 8; - thin"],
        ["--both <on|off>", "arrowheads at both ends"],
        ["--pass <on|off>", "may pass the bars between its ends"],
        ["--out <side>", "top, bottom, left or right: the side it leaves by; - the engine's"],
        ["--in <side>", "the side it enters by; - the engine's"],
        [
          "--via <object:side>",
          "pass a node or a group on its left or right, as db:left; - the engine's",
        ],
        ["--straight <on|off>", "no bend, or the write is refused"],
        ["--with <edge>", "run along this edge's trunk; - its own way"],
        ["--bend-at <at>", "0.25, 0.5 or 0.75: where its longest inner run sits; - the engine's"],
        ["--stretch <n>", "1.25, 1.5 or 2: how far a detour reaches; - the engine's"],
        ["--number <n>", "a step number from 1 to 99; - none"],
        STYLE,
        like("edge"),
      ],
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

/** ` [what value]`, or nothing when the value is not there. */
function tag(what: string, v: unknown): string {
  return v === undefined ? "" : ` [${what} ${v}]`;
}

/** An edge's type, unless it is the default, its arrowheads, bars and label's place, as a `show` line tags them. */
function edgeLook(e: Edge, label: Label): string {
  let s = "";
  const type = e.type;
  if (type !== DEFAULT_EDGE_KIND) s += ` [${type}]`;
  if (e.both === true) s += " [both ends]";
  if (e.pass === true) s += " [passes bars]";
  if (label.seat !== undefined) s += " [label beside]";
  s += tag("label", label.align);
  if (label.style !== undefined) s += ` [label style ${label.style.join(",")}]`;
  return s;
}

/** An edge as one line of `show`: its id and ends, its tags, and its label. */
function edgeText(e: Edge, label: Label): string {
  let s = `${e.id} (${e.from}->${e.to})${edgeLook(e, label)}`;
  s += owned(LABEL_LOOK.own, label, (k, v) => ` [label ${k} ${v}]`);
  s += tag("out", e.out) + tag("in", e.in) + tag("weight", e.weight) + tag("number", e.number);
  s += owned(EDGE_ATTRIBUTES.own, e, (k, v) => ` [${k} ${v}]`);
  s += styled(e);
  const text = label.text;
  if (text !== undefined) s += ` ${text.includes("\n") ? JSON.stringify(text) : text}`;
  return s;
}

/** The edge lines of `show`: a header, then one line for each edge. */
export function showEdges(d: Diagram): string[] {
  const labels = labelsOf(d);
  return [
    d.edges.length > 0 ? "edges:" : "edges: (none)",
    ...d.edges.map((e) => edgeText(e, labels.get(e.id) ?? { on: e.id })),
  ];
}
