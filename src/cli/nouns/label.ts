// The label noun: its flags, its help pages and its line in `show`.

import { LABEL_LOOK } from "../../objects/texts/label.ts";
import { IDS, type Noun } from "./shared.ts";

export const label: Noun = {
  name: "label",
  about: "how a label looks and where it sits",
  verbs: [
    {
      noun: "label",
      verb: "set",
      own: LABEL_LOOK.own,
      about: "change how a label looks and where it sits; its text is its owner's --label",
      args: [IDS("whose labels: nodes, edges, groups, layers, lanes or walls, comma-separated")],
      flags: [
        ["--style <styles>", "an edge's label marks styles: a,b, +a, -a, or - to clear them"],
        ["--align <align>", "left, center or right; - center"],
        [
          "--at <at>",
          "where a group's, a layer's or a lane's label sits along its side, 0 to 1; - the engine's",
        ],
        ["--side <side>", "top, bottom, left or right, for a group's label"],
        ["--place <place>", "inside or outside, for a group's label"],
        ["--seat <seat>", "on or beside, for an edge's label"],
      ],
    },
  ],
  pages: {
    "label set": {
      about: `Change how a label looks and where it sits. Its text is its owner's --label; the
address is its owner: a node, an edge, a group, a layer, a lane or a wall.`,
      after: `
Where it sits:
  - A group's label sits at a fraction from 0 to 1 along a side (--at), the
    side (--side, top by default), and --place inside (by default) or
    outside. At 0.7 the label's own 70% point meets the side's 70% point, so
    it never runs past the side. With --at -, the engine seats it at the top,
    at the leftmost spot no edge comes near. No node or edge moves for it.
  - A layer's or a lane's label sits at --at along its head.
  - An edge's label sits on its edge, or --seat beside it.

Good to know:
  - --align lines up the text of a node's, an edge's, a wall's or a lane's
    label.
  - An edge's label marks styles for its background, border and color.

Example:
  grafical -f booking.grafical label --set app --at 0 --side bottom
  grafical -f booking.grafical label --set app --at 0.5 --side left --place outside
`,
    },
  },
};
