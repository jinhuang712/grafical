// The style noun: its flags, its help pages and its line in `show`.

import { HUES } from "../../objects/file/color.ts";
import { STYLE_ATTRIBUTES } from "../../objects/file/style-attributes.ts";
import { IDS, type Noun } from "./shared.ts";

export const style: Noun = {
  name: "style",
  about: "named looks that objects mark, and spacing",
  verbs: [
    {
      noun: "style",
      verb: "set",
      about: "make named looks, or change them",
      args: [IDS("the styles, comma-separated")],
      flags: STYLE_ATTRIBUTES.help,
    },
    {
      noun: "style",
      verb: "move",
      about: "place styles before or after a style, in the order given: the later one wins",
      args: [IDS("the styles, comma-separated")],
      flags: [
        ["--before <style>", "before this style"],
        ["--after <style>", "after this style"],
      ],
    },
    {
      noun: "style",
      verb: "remove",
      about: "remove styles and every mark of them",
      args: [IDS("the styles, comma-separated")],
      flags: [],
    },
  ],
  pages: {
    "style set": {
      about: `Make named looks, or change them: colors and spacing that objects mark with
--style. Give - to clear an option.`,
      after: `
Good to know:
  - A node, an edge, a label, a group, a layer, a lane, a column and the
    diagram mark styles with --style.
  - Where two styles say one thing, the one later in the file wins, and
    style --move changes the order.
  - An option that does not apply to what marks the style is left out, as
    --row-gap on a node.
  - An object may set these options on itself too, and they beat its styles.
  - A color is #rrggbb or a hue, which every stylesheet draws to read on its
    ground: ${HUES.map((hue) => `#${hue}`).join(", ")}.
    --fill takes its soft shade, --border its middle one and --color its
    strong one. A shell drops an unquoted #, so quote it: --fill "#green".
  - A margin is room outside the object's own box on that side: a lane's or a
    column's parts it from what lies beside it, a layer's left and right keep
    its content from the canvas side, and none reaches what lies inside.
  - A node's margin widens its whole column, in every layer.
  - The stylesheet gives every value a style does not say: diagram --set
    --stylesheet names it, and grafical library lists the built-in ones.

Example:
  grafical -f shop.grafical style --set roomy --row-gap 64 --column-gap 48
  grafical -f shop.grafical diagram --set --style roomy
`,
    },
  },
};
