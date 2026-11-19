// The note noun: its flags, its help pages and its line in `show`.

import type { Diagram } from "../../model/objects/diagram.ts";
import { IDS, type Noun } from "./shared.ts";

export const note: Noun = {
  name: "note",
  about: "notes on a node, edge or group",
  verbs: [
    {
      noun: "note",
      verb: "set",
      about: "put notes on nodes, edges or groups, or change them",
      args: [IDS("what the notes are about: nodes, edges or groups, comma-separated")],
      flags: [
        ["--text <text>", "a sentence or two"],
        ["--footnote <on|off>", "a number on it and the text at the bottom, rather than a card"],
        ["--align <align>", "left, center or right, for a card; - left"],
      ],
    },
    {
      noun: "note",
      verb: "remove",
      about: "remove notes",
      args: [IDS("what the notes are about, comma-separated")],
      flags: [],
    },
  ],
  pages: {
    "note set": {
      about: `Put notes on nodes, groups or edges, or change them: a sentence or two a reader needs
and no node should hold. A note's address is what it is about, which has one note.`,
      after: `
How it is drawn:
  - A card beside what it is about, joined to it by a short dotted line.
  - With --footnote on, a small number on it, and the text in a numbered list
    at the bottom of the picture.

Good to know:
  - Keep it short: more than four lines at 160 px is an overflow.
  - A note goes when what it is about is removed.
  - Words about no one object, such as "All times are UTC.", are a text
    (text --set), which has an id of its own and stays until removed.
  - show --drawn says how each note is drawn.

Example:
  grafical -f shop.grafical note --set retry --text "retries 5 times, then the DLQ"
  grafical -f shop.grafical note --set retry --footnote on
`,
    },
    "note remove": { about: "Remove the notes of nodes, groups or edges." },
  },
};

/** The note lines of `show`: each note with its target, its form and its words. */
export function showNotes(d: Diagram): string[] {
  return (d.notes ?? []).map(
    (x) =>
      `note on=${x.on}${x.footnote === true ? " footnote" : ""}${x.labelAlign === undefined ? "" : ` [text ${x.labelAlign}]`} ${JSON.stringify(x.text)}`,
  );
}
