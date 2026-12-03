// The type noun: its flags, its help pages and its line in `show`.

import { TYPE_ATTRIBUTES } from "../../objects/classes/type.ts";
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
      flags: TYPE_ATTRIBUTES.help,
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
