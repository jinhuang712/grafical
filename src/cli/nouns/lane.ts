// The lane noun: its flags, its help pages and its line in `show`.

import type { Diagram } from "../../objects/diagram.ts";
import { andLabel, labelOf } from "../../objects/labels.ts";
import { laneNodes } from "../../objects/members.ts";
import { LANE_ATTRIBUTES } from "../../objects/regions/lane.ts";
import { laneRun } from "../../objects/runs.ts";
import { aligned, sitting } from "../../objects/texts/label.ts";
import { IDS, type Noun, place } from "./shared.ts";

export const lane: Noun = {
  name: "lane",
  about: "swimlanes, who owns what",
  verbs: [
    {
      noun: "lane",
      verb: "set",
      own: LANE_ATTRIBUTES.own,
      about: "make lanes, or change them; layers or nodes lie in one with --lane",
      args: [IDS("the lanes, comma-separated")],
      flags: LANE_ATTRIBUTES.help,
    },
    {
      noun: "lane",
      verb: "move",
      about: "move lanes, in the order given",
      args: [IDS("the lanes, comma-separated")],
      flags: place("lane", "of the lanes"),
    },
    {
      noun: "lane",
      verb: "remove",
      about: "remove lanes and keep what lies in them",
      args: [IDS("the lanes, comma-separated")],
      flags: [],
    },
  ],
  pages: {
    "lane set": {
      about: `Make swimlanes, or change them: labelled bands that say who owns what. A lane holds
layers (lanes run as layers: layer --set --lane) or nodes (lanes run as columns:
node --set --lane), one way per diagram.`,
      after: `
When to use:
  - Only when who does what is part of the story: teams, people or systems
    that each do their part of a process.
  - Columns suit a process that runs top to bottom: each step is a node in
    its owner's lane, and layers keep the order of the steps.
  - Layers suit an architecture whose tiers each belong to someone.

Good to know:
  - Lanes keep the order they were made in until lane --move changes it.
  - A group lies inside one lane. An edge may end at a lane.

Limits:
  - A layer lane holds neighbouring layers only. An edge never joins two lanes.

Example:
  grafical -f laptop.grafical lane --set it --label IT
  grafical -f laptop.grafical layer --set order,setup --lane it
`,
    },
    "lane move": {
      about: `Move lanes. Several lanes keep the order given: lane --move qa,dev --first puts qa
and dev first, in that order. A lane that runs as layers takes its layers with it, as
one block.`,
    },
  },
};

/** The lane lines of `show`: each lane with its facts and the layers or nodes it holds. */
export function showLanes(d: Diagram): string[] {
  const lines: string[] = [];
  const run = laneRun(d);
  for (const x of d.lanes ?? []) {
    const members =
      run === "layers"
        ? d.layers.filter((l) => l.lane === x.id).map((l) => l.id)
        : laneNodes(d, x.id);
    const way = run === undefined ? "" : ` (${run})`;
    const label = labelOf(d, x.id);
    const at = sitting("label-at", label);
    lines.push(
      `lane ${x.id}${LANE_ATTRIBUTES.head(andLabel(x, label))}${aligned(label)}${way}${at}${LANE_ATTRIBUTES.show(x)}: ${members.join(", ") || "(empty)"}`,
    );
  }
  return lines;
}
