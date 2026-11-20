// The titles an edge comes near or a bar covers: a group's title, a column's heading, and the places where a blocked
// group title would be clear. Pure but for those places, each of which lays the diagram out again.

import { inset, rectsOverlap, segmentCrossesRect, segmentsOf } from "../core/geometry.ts";
import { layout } from "../layout/index.ts";
import type { Diagram } from "../model/objects/diagram.ts";
import { GROUP_TITLES, type GroupTitle } from "../model/objects/label.ts";
import type { Scene } from "../scene/index.ts";
import type { Measurer } from "../text/types.ts";
import { GROUP, HEADING } from "../theme/geometry.ts";
import type { Found } from "./found.ts";

/** The edges that pass a group's label or its sublabel nearer than the engine keeps its own edges, by id. */
export function acrossTitle(scene: Scene, id: string): string[] {
  const g = scene.groups?.find((x) => x.id === id);
  if (g === undefined) return [];
  const boxes = [g.label, ...(g.sublabel ? [g.sublabel] : [])].map((t) =>
    inset(t.bbox, -GROUP.labelClear),
  );
  return scene.edges
    .filter((e) => segmentsOf(e.points).some((s) => boxes.some((b) => segmentCrossesRect(s, b))))
    .map((e) => e.id);
}

/** The edges within HEADING.clear of a column's heading, by id (specs/decisions, "Columns beside layers"). */
export function acrossHeading(scene: Scene, id: string): string[] {
  const h = scene.headings?.find((x) => x.id === id);
  if (h === undefined) return [];
  const box = inset(h.label.bbox, -HEADING.clear);
  return scene.edges
    .filter((e) => segmentsOf(e.points).some((s) => segmentCrossesRect(s, box)))
    .map((e) => e.id);
}

/** How a check runs: `places: false` leaves out the places clear of edges that a blocked title lists, each of which takes a layout. */
export interface CheckOptions {
  places?: boolean;
}

/**
 * A label at a place the agent stated moves no edge and no node, so an edge across it is the
 * agent's to fix: another place, or none (specs/decisions, "A region's label sits at a fraction of a side").
 * The facts name the places where no edge would come near it.
 */
export function checkTitles(
  facts: Diagram,
  scene: Scene,
  measurer: Measurer,
  options: CheckOptions,
  out: Found[],
): void {
  // A column's heading moves no edge either: the agent moves a node, removes the edge, or sets the heading elsewhere.
  for (const column of facts.columns ?? []) {
    const acrossEdges = acrossHeading(scene, column.id);
    if (acrossEdges.length === 0) continue;
    out.push({ code: "title-blocked", elements: [column.id, ...acrossEdges], facts: {} });
  }
  for (const group of facts.groups ?? []) {
    const place = group.titleAt;
    const acrossEdges = acrossTitle(scene, group.id);
    if (acrossEdges.length === 0) continue;
    // Each place is a layout of its own.
    const clear = options.places === false ? undefined : clearTitles(facts, group.id, measurer);
    out.push({
      code: "title-blocked",
      elements: [group.id, ...acrossEdges],
      facts: {
        ...(place === undefined ? {} : { place: titleWords(place) }),
        ...(clear === undefined ? {} : { clear }),
      },
    });
  }
}

/** A group's title place in words: `<at> <side> <place>`. */
function titleWords(p: GroupTitle): string {
  return `${p.at} ${p.side} ${p.place}`;
}

/** The places for a group's title, other than its own, where no edge would come near it: each a layout of its own. */
function clearTitles(facts: Diagram, id: string, measurer: Measurer): string[] {
  const place = facts.groups?.find((g) => g.id === id)?.titleAt;
  const at = (p: GroupTitle): Diagram => ({
    ...facts,
    groups: (facts.groups ?? []).map((g) => (g.id === id ? { ...g, titleAt: p } : g)),
  });
  return GROUP_TITLES.filter(
    (p) =>
      (place === undefined || titleWords(p) !== titleWords(place)) &&
      acrossTitle(layout(at(p), measurer), id).length === 0,
  ).map(titleWords);
}

/**
 * A bar runs over the groups it crosses, and covers no title: a group's title in a side strip runs the whole height of
 * the group, so a bar between its layers can meet it, and no title moves for a bar. The agent places the title elsewhere
 * or moves the layer (specs/decisions, "A layer with no node as one bar").
 */
export function checkBarsAcross(scene: Scene, out: Found[]): void {
  for (const b of scene.bands ?? []) {
    if (b.bar !== true) continue;
    for (const g of scene.groups ?? []) {
      const titles = [g.label, ...(g.sublabel ? [g.sublabel] : [])];
      if (!titles.some((t) => rectsOverlap(t.bbox, b.rect))) continue;
      out.push({
        code: "bar-in-group",
        elements: [b.id, g.id],
        facts: { layer: b.id, group: g.id },
      });
    }
  }
}
