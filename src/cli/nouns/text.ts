// The text noun: its flags, its help pages and its line in `show`.

import type { Diagram } from "../../objects/diagram.ts";
import { type DiagramText, TEXT_ATTRIBUTES } from "../../objects/texts/text.ts";
import { IDS, type Noun, owned, place } from "./shared.ts";

export const text: Noun = {
  name: "text",
  about: "words of the picture's own, about no one object",
  verbs: [
    {
      noun: "text",
      verb: "set",
      own: TEXT_ATTRIBUTES.own,
      about: "make texts of the picture's own, or change them",
      args: [IDS("the texts, comma-separated")],
      flags: [
        ["--text <text>", "its words; \\n breaks a line"],
        ["--layer <layer>", "a cell of this layer, with --first, --last, --before or --after"],
        ...place("node or text", "in its layer"),
        ["--side <side>", "top, bottom, left or right of the picture, with --at"],
        ["--at <at>", "from 0 to 1 along the side"],
        ["--foot <on|off>", "a line below the picture, in the order the texts were made"],
      ],
    },
    {
      noun: "text",
      verb: "move",
      about: "move texts to a place, in the order given",
      args: [IDS("the texts, comma-separated")],
      flags: [
        ["--layer <layer>", "a cell of this layer, with --first, --last, --before or --after"],
        ...place("node or text", "in its layer"),
        ["--side <side>", "top, bottom, left or right of the picture, with --at"],
        ["--at <at>", "from 0 to 1 along the side"],
        ["--foot <on|off>", "a line below the picture"],
      ],
    },
    {
      noun: "text",
      verb: "remove",
      about: "remove texts",
      args: [IDS("the texts, comma-separated")],
      flags: [],
    },
  ],
  pages: {
    "text set": {
      about: `Put words of the picture's own on it, or change them: "All times are UTC." A text is
about no one object, has an id of its own and stays until it is removed. A new
text needs --text and one place.`,
      after: `
Where it sits, one of three:
  - In a cell: --layer with --first, --last, --before or --after, as a node
    takes its place. The text is a member of the layer's order, takes room
    like a node, and edges run round it. No edge ends at a text.
  - At a side of the picture: --side top, bottom, left or right, and --at from
    0 to 1 along it, 0 by default. It sits between the drawing and the
    margin, and the picture grows to hold it. At the top it sits under the
    title, the subtitle and the legend beside them.
  - At the foot: --foot on, a line under the picture, after the footnotes and
    before the caption, the texts in the order they were made.

How it looks:
  - Words alone, 12 px, wrapped at 160 px in a cell and at a side, and at the
    picture's width at the foot. A --fill or a --border of its own draws a box
    with 8 px of room around the words.

Good to know:
  - Two places at once are refused. text --move changes the place of a text
    that exists; a place on set must already hold.
  - A layer that holds a text is not empty: move or remove the text first.
  - A text between the members of a group splits it (group-split).

Example:
  grafical -f shop.grafical text --set utc --text "All times are UTC." --foot on
  grafical -f shop.grafical text --set retry --text "Retries were off." --layer edge --after web
  grafical -f shop.grafical text --set key --text "Dashed lines are async." --side bottom --at 1
`,
    },
    "text move": {
      about: `Move texts to a place, in the order given: a cell (--layer with --first, --last,
--before or --after), a side (--side with --at) or the foot (--foot on).`,
    },
    "text remove": { about: "Remove texts." },
  },
};

/** A text, with the place it sits at unless a layer's line already says it (specs/decisions, "A text is the picture's own words, and a note is words about one object"). */
export function textText(t: DiagramText, line: "layer's line" | "own line"): string {
  let s = `text ${t.id} ${JSON.stringify(t.text)}`;
  if (line === "own line" && t.layer !== undefined) s += ` layer=${t.layer}`;
  if (t.side !== undefined) s += ` side=${t.side} at=${t.at ?? 0}`;
  if (t.foot === true) s += " foot=on";
  return s + owned(TEXT_ATTRIBUTES.own, t);
}

/** The texts that sit at a side or at the foot; a text in a cell is on its layer's line. */
export function showTexts(d: Diagram): string[] {
  return (d.texts ?? []).filter((t) => t.layer === undefined).map((t) => textText(t, "own line"));
}
