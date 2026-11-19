// The legend noun: its flags, its help pages and its line in `show`.

import type { Diagram } from "../../model/objects/diagram.ts";
import { entryId, legendOf } from "../../model/objects/legend.ts";
import { IDS, type Noun, place } from "./shared.ts";

export const legend: Noun = {
  name: "legend",
  about: "the key beside the title",
  verbs: [
    {
      noun: "legend",
      verb: "set",
      about: "say in the legend what a type, a style, a width or a mark means",
      args: [
        IDS(
          "the entries: type:<type>, style:<style>, weight:<level> or mark:<text>, comma-separated",
        ),
      ],
      flags: [],
      required: [["--text <text>", "what it means"]],
    },
    {
      noun: "legend",
      verb: "move",
      about: "move legend entries within their kind, in the order given",
      args: [IDS("the entries of one kind, comma-separated")],
      flags: place("entry", "of the entries of their kind"),
    },
    {
      noun: "legend",
      verb: "remove",
      about: "take legend entries away",
      args: [IDS("the entries, comma-separated")],
      flags: [],
    },
  ],
  pages: {
    "legend set": {
      about: `Say in the legend what a type, a style, an edge width or a mark means. An entry's
address is what it names: type:async, style:broken, weight:thick or mark:P0.`,
      after: `
The legend says only what you name, and only what the picture draws. A diagram
that names nothing has no legend. show --drawn prints a legend record for
each type, style, width and mark the picture draws, with text=- for those you
have not named.

What each entry draws, beside its words:
  - type of an edge: a short edge in its dash and color, with its arrowhead.
  - type of a node: its shape, in its fill and border.
  - type of a group: a small frame in its look, dashed for a boundary.
  - style: a swatch of its fill and border when a node, group or lane marks
    it; a short edge in its color when only edges do.
  - weight: a short edge as wide as the weight.
  - mark: the mark, at its small size.

Layout:
  The legend sits beside the title as a grid of rows by kind: lines (edge
  types, then widths), colors (styles), shapes (node types, then group types)
  and marks. Each list keeps the order you named its entries in; naming an
  entry again changes its words and keeps its place. legend --move changes the
  order. The legend as a whole is set on diagram --set: --legend-run grid,
  across or down; --legend-place beside-title, under-title or under-picture;
  --legend-frame on or off.

Edge widths:
  thick, heavy, a stylesheet's level, or the pixels an edge's --weight gives,
  as the legend record's id says. Each named width has its own entry. The
  edge types' entries say what the dash of a thin edge means.

Marks:
  A mark's emoji, its text or its file, as mark --set gave it. Marks with the
  same name share one entry.

Example:
  grafical -f shop.grafical legend --set type:async --text "a message"
  grafical -f shop.grafical legend --set style:broken --text "to fix"
`,
    },
    "legend move": {
      about: `Move legend entries within their kind. Several entries keep the order given:
legend --move type:store,type:queue --first puts store and queue first among the types, in
that order. The kinds are type:, style:, weight: and mark:; one move holds entries of one kind.`,
    },
  },
};

/** The legend lines of `show`: one for each entry, its address and its words. */
export function showLegend(d: Diagram): string[] {
  return legendOf(d.legend).map((e) => `legend ${entryId(e.sort, e.id)} ${JSON.stringify(e.text)}`);
}
