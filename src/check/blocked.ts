// The texts with no clear place and the facts that could not hold: an edge's label or badge, a note's card, a bar's
// label and a wall's label that lie across what is in their way, a stated side no route takes, and a refused steer.
// Pure.

import type { Rect } from "../core/geometry.ts";
import { inset, rectsOverlap, segmentCrossesRect, segmentsOf } from "../core/geometry.ts";
import { GROUP, NOTE, WALL } from "../layout/base/sizes.ts";
import type { Scene, SceneEdge } from "../layout/scene.ts";
import { badgeBox, bordersOf } from "./boxes.ts";
import type { Found } from "./found.ts";
import { frameSides, TEXT_TOLERANCE } from "./labels.ts";

/** The edges other than `own` that pass through r. */
function edgesThrough(scene: Scene, r: Rect, own?: string): string[] {
  return scene.edges
    .filter((o) => o.id !== own && segmentsOf(o.points).some((s) => segmentCrossesRect(s, r)))
    .map((o) => o.id);
}

/** What lies across a blocked edge's label or badge: the other edges, then the borders of groups, bands and lanes. */
function acrossBlocked(scene: Scene, e: SceneEdge): string[] {
  const rect = e.label?.bbox ?? (e.step === undefined ? undefined : badgeBox(e.step));
  if (rect === undefined) return [];
  const box = inset(rect, TEXT_TOLERANCE);
  const borders = bordersOf(scene)
    .filter((g) => frameSides(g.rect).some((s) => segmentCrossesRect(s, box)))
    .map((g) => g.id);
  return [...edgesThrough(scene, box, e.id), ...borders];
}

/** An edge's label, or its step's badge, that no gutter of its path could hold clear of the other edges. */
function checkBlockedEdgeLabels(scene: Scene, out: Found[]): void {
  for (const e of scene.edges) {
    if (e.blocked === undefined) continue;
    out.push({
      code: "label-blocked",
      elements: [e.id, ...acrossBlocked(scene, e)],
      facts: { is: "edge", gutters: e.blocked },
    });
  }
}

/** A stated side the router could not take: it never takes another in its place. */
function checkUnmetSides(scene: Scene, out: Found[]): void {
  for (const e of scene.edges) {
    for (const u of e.unmet ?? []) {
      out.push({
        code: "side-blocked",
        elements: [e.id],
        facts: { place: `${u.end} ${u.stated}`, drawn: u.drawn },
      });
    }
  }
}

/** A fact stated to steer an edge that could not hold (specs/decisions, "An edge is steered by facts and never by coordinates"). */
function checkRefusedSteers(scene: Scene, out: Found[]): void {
  for (const e of scene.edges) {
    for (const code of e.refused ?? []) out.push({ code, elements: [e.id], facts: {} });
  }
}

/** A note's card with no place beside its target, at the first place anyway: the edges and nodes in its way there. */
function checkBlockedNotes(scene: Scene, out: Found[]): void {
  for (const x of scene.notes ?? []) {
    if (x.blocked !== true || x.card === undefined) continue;
    const box = inset(x.card, -NOTE.clear);
    const nodesIn = scene.nodes
      .filter((n) => n.id !== x.on && rectsOverlap(n.rect, box))
      .map((n) => n.id);
    out.push({
      code: "label-blocked",
      elements: [x.on, ...edgesThrough(scene, box, x.on), ...nodesIn],
      facts: { is: "note" },
    });
  }
}

/** A bar's label with no clear place: the edges across it. */
function checkBlockedBars(scene: Scene, out: Found[]): void {
  for (const b of scene.bands ?? []) {
    if (b.blocked !== true || b.label === undefined) continue;
    const box = inset(b.label.bbox, -GROUP.clear);
    out.push({
      code: "label-blocked",
      elements: [b.id, ...edgesThrough(scene, box)],
      facts: { is: "layer" },
    });
  }
}

/** A wall's label keeps its clearance from edges and nodes as the engine places it: those in its way when it cannot. */
function checkBlockedWalls(scene: Scene, out: Found[]): void {
  for (const w of scene.walls ?? []) {
    if (w.blocked !== true || w.label === undefined) continue;
    const box = inset(w.label.bbox, -WALL.labelClear);
    const nodesIn = scene.nodes.filter((n) => rectsOverlap(n.rect, box)).map((n) => n.id);
    out.push({
      code: "label-blocked",
      elements: [w.id, ...edgesThrough(scene, box), ...nodesIn],
      facts: { is: "wall" },
    });
  }
}

/**
 * An edge's label, or its step's badge, that no gutter of its path could hold clear of the
 * other edges, a wall's label that no place along its wall holds clear of the edges across
 * it, and a note's card with no place beside its target: no edge moves for it, so it lies
 * across them (specs/decisions, "Unreadable is refused and costly is reported"). The agent shortens or drops the text,
 * widens a node, changes layers, or makes the note a footnote; the engine never widens a node for
 * its edges (decided by the owner on 2026-10-17). The elements name the edge, the wall or the
 * note's target, then what lies across the text: edges, and for an edge's label the borders of
 * groups, bands and lanes, for a wall's label or a card nodes; the facts name the gutters a
 * edge's label tried.
 */
export function checkLabelRoom(scene: Scene, out: Found[]): void {
  checkBlockedEdgeLabels(scene, out);
  checkUnmetSides(scene, out);
  checkRefusedSteers(scene, out);
  checkBlockedNotes(scene, out);
  checkBlockedBars(scene, out);
  checkBlockedWalls(scene, out);
}
