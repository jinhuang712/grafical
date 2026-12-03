// The group noun: its flags, its help pages and its line in `show`.

import type { Diagram } from "../../objects/diagram.ts";
import { labelOf, titleOf } from "../../objects/labels.ts";
import { everyNode } from "../../objects/places.ts";
import { GROUP_ATTRIBUTES, MAX_GROUP_DEPTH } from "../../objects/regions/group.ts";
import type { Label } from "../../objects/texts/label.ts";
import { IDS, type Noun, owned, place, styled } from "./shared.ts";

export const group: Noun = {
  name: "group",
  about: "a border around a system",
  verbs: [
    {
      noun: "group",
      verb: "set",
      own: GROUP_ATTRIBUTES.own,
      about: "make groups, or change them; nodes join one with node --set --group",
      args: [IDS("the groups, comma-separated")],
      flags: [
        ["--label <text>", "the name, short, as a reader would say it"],
        ["--sublabel <text>", "a second, quieter part of the label; - clears it"],
        ["--type <type>", "group, boundary or one of your own; - its built-in type"],
        GROUP_ATTRIBUTES.help.in,
        GROUP_ATTRIBUTES.help.style,
        GROUP_ATTRIBUTES.help.like,
      ],
    },
    {
      noun: "group",
      verb: "move",
      about: "move groups, in the order given",
      args: [IDS("the groups, comma-separated")],
      flags: place("group", "of what lies beside them"),
    },
    {
      noun: "group",
      verb: "copy",
      about: "copy a group with everything inside it",
      args: [
        ["<id>", "the group"],
        ["<into>", "the copy"],
      ],
      flags: [
        ["--before <group>", "the copy's nodes before this group's in each layer"],
        ["--after <group>", "the copy's nodes after this group's"],
        ["--outside", "also copy the edges with one end inside"],
      ],
      required: [
        ["--label <text>", "the copy's name"],
        ["--suffix <text>", "added to every id inside the copy"],
      ],
    },
    {
      noun: "group",
      verb: "remove",
      about: "remove groups; their nodes and inner groups move into the group around them",
      args: [IDS("the groups, comma-separated")],
      flags: [["--out", "their nodes and inner groups leave every group instead"]],
    },
  ],
  pages: {
    "group set": {
      about: `Make groups, or change them: one border around the parts of one system, service or
team. Its members may sit in several layers; the border spans them all. A node joins
a group with node --set --group, and a group sits inside another with --in.`,
      after: `
Types:
  group      one system, drawn as one border (default)
  boundary   the edge of a system, as C4 draws it: a dashed border
  A type of your own starts from either: type --set --base boundary.

When to use:
  - Around the parts one team owns or one service deploys together.
  - To show who does each step of a process, use lanes (lane --set --help).

Limits:
  - A node is in one group at most. Groups nest at most ${MAX_GROUP_DEPTH} deep.
  - A group covers every layer from its top member to its bottom one; other
    nodes in those layers sit beside it.
  - A bar (a layer with no nodes that edges end at or that has a look) may cross
    a group: it is drawn over the border, whole across the picture. A bar that
    would cover the group's title is refused (bar-in-group): move the title.

See also: node --set, label --set, lane --set

Example:
  grafical -f cloud.grafical group --set vpc --label "Main network" --in region
  grafical -f cloud.grafical node --set web,api --group vpc
`,
    },
    "group move": {
      about: `Move groups, each with its inner groups, as one block in every layer they span.
Several groups keep the order given: group --move c,a,b --first puts c, a and b first,
in that order, among what lies beside them.`,
    },
    "group copy": {
      about: `Copy a group: a second zone, region or shard in one command. The copy holds its
inner groups, its nodes and the edges between them, every id with --suffix, and sits
in the group the original sits in.`,
      after: `
Place:
  Each copied node sits in its original's layer, --before or --after a group
  with a node in every layer of the copy, as group --move puts it.

Good to know:
  - Copied nodes keep their labels, types, sizes, marks, lanes and columns.
    Rename the ones that differ, such as a standby.
  - Edges to nodes outside the group are copied only with --outside.
  - A copied edge's id is its original's with the suffix: web-db-b.
  - Notes and walls are not copied.

Example:
  grafical -f ha.grafical group --copy zone-a zone-b --label "Zone B" \\
    --suffix -b --after zone-a --outside
`,
    },
    "group remove": {
      about:
        "Remove groups. Their nodes and inner groups move into the group around them, or out of every group with --out.",
    },
  },
};

/** A group's facts as a `show` line says them, after its label: its sublabel, type, outer group and title's place. */
function groupFacts(g: NonNullable<Diagram["groups"]>[number], label: Label | undefined): string {
  const sub = label?.sublabel === undefined ? "" : ` sub=${JSON.stringify(label.sublabel)}`;
  const where = g.in === undefined ? "" : ` in=${g.in}`;
  const type = g.type === undefined ? "" : ` type=${g.type}`;
  const t = titleOf(label);
  const title = t === undefined ? "" : ` title=${t.at},${t.side},${t.place}`;
  return `${sub}${type}${where}${title}`;
}

/** The group lines of `show`: each group with its facts, then its nodes and inner groups. */
export function showGroups(d: Diagram): string[] {
  const lines: string[] = [];
  for (const g of d.groups ?? []) {
    const members = everyNode(d)
      .filter((n) => n.group === g.id)
      .map((n) => n.id);
    const inner = (d.groups ?? []).filter((x) => x.in === g.id).map((x) => `group ${x.id}`);
    const label = labelOf(d, g.id);
    lines.push(
      `group ${g.id} ${JSON.stringify(label?.text)}${groupFacts(g, label)}${owned(GROUP_ATTRIBUTES.own, g)}${styled(g)}: ${[...members, ...inner].join(", ") || "(empty)"}`,
    );
  }
  return lines;
}
