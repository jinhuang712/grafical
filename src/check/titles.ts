// The titles an edge comes near or a bar covers: a group's title, a column's heading, and the places where a blocked
// group title would be clear. Pure but for those places, each of which lays the diagram out again.

import { inset, rectsOverlap, segmentCrossesRect, segmentsOf } from "../core/geometry.ts";
import { GROUP, HEADING } from "../layout/base/sizes.ts";
import { layout } from "../layout/index.ts";
import type { Scene } from "../layout/scene/scene.ts";
import { TITLE_SORTS, thingsOf } from "../layout/scene/things.ts";
import type { Diagram } from "../objects/diagram.ts";
import { labelOf, titleOf, withLabel } from "../objects/labels.ts";
import { GROUP_TITLES, type GroupTitle } from "../objects/texts/label.ts";
import type { Measurer } from "../text/types.ts";
import { once } from "./boxes.ts";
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

/** The edges within HEADING.clear of a column's heading, by id (DECISIONS.md, "Columns beside layers"). */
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
 * An edge near a group's title or a column's heading. A title at a place the agent stated and a heading are fixed: the
 * router keeps every edge off them where it can, so an edge still across one is one it could not, and the agent's to
 * fix: another place, or none (DECISIONS.md, "What a drawn thing keeps off follows where its place comes from",
 * "A region's label sits at a fraction of a side"). A title the engine seats moves no edge where no seat is clear
 * (DECISIONS.md, "A text the engine seats moves no node and no edge"). The facts name the places where no edge
 * would come near it.
 */
export function checkTitles(
  facts: Diagram,
  scene: Scene,
  measurer: Measurer,
  options: CheckOptions,
  out: Found[],
): void {
  // An edge the router could not keep off a column's heading: the agent moves a node, removes the edge, or sets the heading elsewhere.
  for (const column of facts.columns ?? []) {
    const acrossEdges = acrossHeading(scene, column.id);
    if (acrossEdges.length === 0) continue;
    out.push({ code: "title-blocked", elements: [column.id, ...acrossEdges], facts: {} });
  }
  for (const group of facts.groups ?? []) {
    const place = titleOf(labelOf(facts, group.id));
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
  const place = titleOf(labelOf(facts, id));
  const at = (p: GroupTitle): Diagram => withLabel(facts, id, p);
  return GROUP_TITLES.filter(
    (p) =>
      (place === undefined || titleWords(p) !== titleWords(place)) &&
      acrossTitle(layout(at(p), measurer), id).length === 0,
  ).map(titleWords);
}

/**
 * A bar runs over the groups it crosses, and covers no title: a group's title in a side strip runs the whole height of
 * the group, so a bar between its layers can meet it, and no title moves for a bar. The agent places the title elsewhere
 * or moves the layer (DECISIONS.md, "A layer with no node as one bar").
 */
export function checkBarsAcross(scene: Scene, out: Found[]): void {
  const all = thingsOf(scene);
  const seen = new Set<string>();
  for (const b of all.filter((t) => t.across === true)) {
    for (const t of all) {
      if (!TITLE_SORTS.includes(t.sort) || !rectsOverlap(t.rect, b.rect)) continue;
      const f: Found = {
        code: "bar-in-group",
        elements: [b.id, t.id],
        facts: { layer: b.id, group: t.id },
      };
      once(out, seen, f);
    }
  }
}
