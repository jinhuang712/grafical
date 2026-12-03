// The wall noun: its flags, its help pages and its line in `show`.

import type { Diagram } from "../../objects/diagram.ts";
import { labelOf } from "../../objects/labels.ts";
import { wallRun } from "../../objects/runs.ts";
import { IDS, type Noun } from "./shared.ts";

export const wall: Noun = {
  name: "wall",
  about: "walls between parts",
  verbs: [
    {
      noun: "wall",
      verb: "set",
      about: "make walls, or change them",
      args: [IDS("the walls, comma-separated")],
      flags: [
        ["--between <ids>", "the nodes and groups of one side, comma-separated"],
        ["--and <ids>", "the nodes and groups of the other side"],
        ["--allow <ids>", "the edges, nodes and groups it lets through; - none"],
        ["--label <text>", "the words on its divider; - space alone"],
      ],
    },
    {
      noun: "wall",
      verb: "remove",
      about: "remove walls",
      args: [IDS("the walls, comma-separated")],
      flags: [],
    },
  ],
  pages: {
    "wall set": {
      about: `Make walls, or change them: empty space between two sides, each a list of nodes and
groups. grafical decides where a wall runs, and nothing is placed in it.`,
      after: `
When to use:
  - To keep two parts of a picture apart: the internet and a private
    network, two tenants, what a team owns and what it calls.
  - With --label it draws a dashed divider through the space, the label at
    its start. Without one it is only space.
  - A label with no place along the wall clear of the edges across it is
    refused (label-blocked): shorten it, or clear it with --label -.

Crossing:
  - An edge from one side to the other is refused (wall-crossed) unless the
    wall allows it: --allow names the edge, or a node or group at one of
    its ends, such as a gateway. --allow states the whole list.
  - The router takes any other edge round the wall where it can. One it
    cannot, such as an edge into a node right under it, is a defect with the
    same code: allow it, or move a node so that its edge goes round.

Good to know:
  - It runs across when one side lies wholly above the other, and up and
    down when the sides share layers, one side left of the other in each. It
    is as long as the two sides need, not the whole picture.
  - Up and down, each layer it spans needs a node of a side, and no other
    node between the sides: that node would stand in the wall (wall-sides).
  - A node, group or edge that is removed leaves the wall; a wall left with
    an empty side goes too.

Example:
  grafical -f shop.grafical wall --set net --between web,mobile --and orders,users \\
    --allow gateway --label "private network"
`,
    },
  },
};

/** The wall lines of `show`: each wall with its label, which way it runs, its two sides and what it lets through. */
export function showWalls(d: Diagram): string[] {
  const lines: string[] = [];
  for (const w of d.walls ?? []) {
    const text = labelOf(d, w.id)?.text;
    const label = text === undefined ? "" : ` ${JSON.stringify(text)}`;
    const way = wallRun(d, w)?.run;
    const allow = w.allow === undefined ? "" : ` allow=${w.allow.join(",")}`;
    lines.push(
      `wall ${w.id}${label}${way === undefined ? "" : ` (${way})`}: between=${w.between.join(",")} and=${w.and.join(",")}${allow}`,
    );
  }
  return lines;
}
