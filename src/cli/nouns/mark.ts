// The mark noun: its flags, its help pages and its line in `show`.

import { MARK_COLORS, MARK_SHAPES, MARK_SIZES } from "../../model/objects/mark.ts";
import { IDS, type Noun } from "./shared.ts";

export const mark: Noun = {
  name: "mark",
  about: "small marks on a node",
  verbs: [
    {
      noun: "mark",
      verb: "set",
      about: "put marks on nodes, or change them",
      args: [IDS("the node and the slot of each, such as api:top-left, comma-separated")],
      flags: [
        ["--text <text>", "an emoji or a short text"],
        ["--file <file>", "an .svg or .png beside the diagram file"],
        ["--bg <color>", "a text mark's background: a name or #rrggbb; - dark"],
        ["--fg <color>", "a text mark's text color; - one that reads on it"],
        ["--border <color>", "a text mark's outline; - none"],
        ["--shape <shape>", "square, rounded or pill; - rounded"],
        ["--size <size>", "s, m or l; - m"],
      ],
    },
    {
      noun: "mark",
      verb: "remove",
      about: "take marks off",
      args: [IDS("the node and the slot of each, comma-separated")],
      flags: [],
    },
  ],
  pages: {
    "mark set": {
      about: `Put a mark on a node, such as a warning at its top-left: an emoji or up to 6
characters of text (--text), or an SVG or PNG file next to the diagram (--file).
A mark's address is its node and its slot: billing:top-left.`,
      after: `
Slots (one mark each):
  top-left, top-right, bottom-left, bottom-right   over a corner of the node
  left                                             inside the node, before text

Good to know:
  - grafical sizes and places the mark; it takes no size or position.
  - A file is kept with its hash. If the file changes, set the mark again
    for the slot to accept it.
  - A text mark sits on a badge. What a text mark may set:
      --bg      the badge color (dark if left out)
      --fg      the text color (light or dark, whichever reads on --bg)
      --border  a border color (none if left out)
      --shape   ${MARK_SHAPES.join(", ")} (rounded if left out)
    A color is #rrggbb or one of
    ${Object.keys(MARK_COLORS).join(", ")}.
  - --size ${MARK_SIZES.join(", ")} sets any mark's size (m if left out). An emoji or
    a file takes --size only.
  - The left slot narrows the text. A diamond and a dot have corner slots only.
  - A corner mark that covers the label is refused (mark-covers). Give the node
    a larger size, or put the mark in the slot on the other side.

Example:
  grafical -f d.grafical mark --set billing:top-left --text "⚠️"
  grafical -f d.grafical mark --set billing:top-right --text P0 --bg red
`,
    },
  },
};
