// The column noun: its flags, its help pages and its line in `show`.

import type { Diagram } from "../../objects/diagram.ts";
import { andLabel, labelOf } from "../../objects/labels.ts";
import { nodesIn } from "../../objects/places.ts";
import { COLUMN_ATTRIBUTES } from "../../objects/regions/column.ts";
import { sitting } from "../../objects/texts/label.ts";
import { IDS, type Noun, place } from "./shared.ts";

export const column: Noun = {
  name: "column",
  about: "column guides",
  verbs: [
    {
      noun: "column",
      verb: "set",
      own: COLUMN_ATTRIBUTES.own,
      about: "make columns, or change them; nodes follow one with node --set --column",
      args: [IDS("the columns, comma-separated")],
      flags: [
        ...COLUMN_ATTRIBUTES.help,
        ...place("column", "of the columns, for a new one (last by default)"),
      ],
    },
    {
      noun: "column",
      verb: "move",
      about: "move columns, in the order given",
      args: [IDS("the columns, comma-separated")],
      flags: place("column", "of the columns"),
    },
    {
      noun: "column",
      verb: "remove",
      about: "remove columns and keep their nodes",
      args: [IDS("the columns, comma-separated")],
      flags: [],
    },
  ],
  pages: {
    "column set": {
      about: `Make columns, or change them: guides that nodes follow beside their layers. Every
node of a column sits left of every node of the next column, in every layer. Nothing
is drawn but a heading, when one is set. A node follows one with node --set --column.`,
      after: `
When to use:
  - When a diagram has sides: requests on the left and processing on the
    right, one team's services and another's, reads and writes.
  - Leave a node shared by two sides, such as their database, out of every
    column: it keeps its place, and a new one lands near what it connects to.

Good to know:
  - Columns go left to right in the order they are made, or --first,
    --before and --after another column.
  - grafical keeps every layer in column order; a node in no column stays
    beside the node left of it.
  - A diagram has columns or lanes that run as columns, not both.
  - --label puts a heading above the first layer, centred on the column and
    wrapped to its width (label --set --at moves it along the column). An edge
    near it is refused as title-blocked.

Example:
  grafical -f shop.grafical column --set requests
  grafical -f shop.grafical node --set web,api,cache --column requests
`,
    },
  },
};

/** The column lines of `show`: each column with its label, where its label sits and the nodes in it. */
export function showColumns(d: Diagram): string[] {
  const lines: string[] = [];
  for (const c of d.columns ?? []) {
    const members = d.layers.flatMap((l) =>
      nodesIn(d, l)
        .filter((n) => n.column === c.id)
        .map((n) => n.id),
    );
    const label = labelOf(d, c.id);
    const at = sitting("label-at", label);
    lines.push(
      `column ${c.id}${COLUMN_ATTRIBUTES.head(andLabel(c, label))}${at}${COLUMN_ATTRIBUTES.show(c)}: ${members.join(", ") || "(empty)"}`,
    );
  }
  return lines;
}
