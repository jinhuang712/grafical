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
        [
          "--shape <shape>",
          "a node's: box, round, pill, cylinder, diamond, small-diamond, dot or ring",
        ],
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
