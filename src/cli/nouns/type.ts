// The type noun: its flags, its help pages and its line in `show`.

import { IDS, type Noun } from "./shared.ts";

export const type: Noun = {
  name: "type",
  about: "sorts of node, edge or group of your own",
  verbs: [
    {
      noun: "type",
      verb: "set",
      about:
        "make sorts of node, edge or group of your own, or change them; a change reaches every object of it",
      args: [IDS("the types, comma-separated")],
      flags: [
        ["--base <base>", "a built-in type or one of your own, of one sort; a new type needs one"],
        ["--shape <shape>", "a node's: box, pill, cylinder, diamond, small-diamond, dot or ring"],
        ["--radius <n>", "a node's corners where it draws a box, 0 to 64; - its base's"],
        ["--dash <dash>", 'the lengths of a dash and a gap, such as "4 3"; - its base\'s'],
        ["--head <on|off>", "an edge's arrowhead at its end; - its base's"],
        ["--fill <color>", "#rrggbb; - its base's"],
        ["--border <color>", "#rrggbb; - its base's"],
        ["--border-width <n>", "0 to 8, and 0 draws none; - its base's"],
        ["--color <color>", "the text, or an edge's line; - its base's"],
      ],
    },
    {
      noun: "type",
      verb: "remove",
      about: "remove types",
      args: [IDS("the types, comma-separated")],
      flags: [],
    },
  ],
  pages: {},
};
