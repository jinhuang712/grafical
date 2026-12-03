// The SVG writer (DESIGNS.md, "The same file gives the same picture on any machine", specs/decisions, "Our own SVG writer"). Fixed element and attribute order, no
// timestamps, numbers with at most 2 decimals. Pure: no Node APIs.
//
// Draw order: background, the frames' fills (lanes, bands, groups), the frames' texts (lane labels,
// headings, band labels, group titles), bars, walls, edges and their labels, the dots where edges
// merge, nodes and their texts, title, subtitle, legend, footnote. Layer layers are
// not drawn (specs/decisions, "Layers unseen, groups as systems").
// Nodes come after edges so that ports look clean.

import type { Scene } from "../layout/scene.ts";
import { PAINT } from "../theme/themes.ts";
import { drawSteps } from "./badge.ts";
import { behindOf } from "./behind.ts";
import { drawHeadings } from "./column.ts";
import { drawEdges, drawJoins } from "./edge.ts";
import { drawCaption, drawFrameTop, drawTitles } from "./frame.ts";
import { drawGroups, drawGroupTitles } from "./group.ts";
import { drawLaneLabels, drawLanes } from "./lane.ts";
import { drawBandLabels, drawBands, drawBars } from "./layer.ts";
import { legendShapes } from "./legend.ts";
import { drawNodes } from "./node.ts";
import { drawNotes } from "./note.ts";
import { drawTexts } from "./text.ts";
import { drawWalls } from "./wall.ts";

/** A scene as the text of an SVG: every object drawn in a fixed order, so that the same scene gives the same bytes. */
export function renderSvg(scene: Scene): string {
  // The scene carries its theme's paint (specs/decisions, "A stylesheet is a .grafical file, and the built-in ones form a library"); a scene without one is the default theme.
  const P = scene.paint ?? PAINT;
  const behindAt = behindOf(scene, P);
  const out = [
    ...drawFrameTop(scene, P),
    // The frames' fills lie behind everything else, lanes first; every text lies over every frame.
    ...drawLanes(scene, P),
    ...drawBands(scene, P),
    ...drawGroups(scene, P),
    ...drawLaneLabels(scene, P),
    ...drawHeadings(scene, P),
    ...drawBandLabels(scene, P),
    ...drawGroupTitles(scene, P),
    // A bar is solid and runs over the groups, whole, its label on its own fill.
    ...drawBars(scene, P),
    ...drawWalls(scene, P),
    ...drawEdges(scene, P, behindAt),
    ...drawSteps(scene, P, behindAt),
    ...drawJoins(scene, P),
    ...drawNodes(scene, P),
    ...drawTexts(scene, P),
    ...drawNotes(scene, P),
    ...drawTitles(scene, P),
    ...legendShapes(scene, P),
    ...drawCaption(scene, P),
    "</svg>",
  ];
  return `${out.join("\n")}\n`;
}
