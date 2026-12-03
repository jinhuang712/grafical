// What follows the removal of an object (specs/decisions, "`like` follows an object's look and nothing else", "Walls as
// space", "Notes as callouts or footnotes", "An edge is steered by facts and never by coordinates"): the followers, the
// steering of edges, the notes and the walls that named it let go. A change to the diagram that follows from an
// operation lies with the operations, and not in the file of a sort.

import type { Diagram } from "../../objects/diagram.ts";
import { passable } from "../../objects/members.ts";
import { WALL_ATTRIBUTES } from "../../objects/regions/wall.ts";
import { LIKE_SORTS } from "../checks/likes.ts";

/** After operations removed an object, its followers let go of it. Returns who let go. */
export function pruneLikes(d: Diagram): string[] {
  const gone: string[] = [];
  for (const { all } of LIKE_SORTS) {
    const list = all(d);
    for (const o of list) {
      if (o.like === undefined || list.some((x) => x.id === o.like)) continue;
      delete o.like;
      gone.push(o.id);
    }
  }
  return gone;
}

/** After operations removed an object, the edges that named it let go. Returns who let go. */
export function pruneSteer(d: Diagram): string[] {
  const gone: string[] = [];
  const edges = new Set(d.edges.map((e) => e.id));
  for (const e of d.edges) {
    if (e.via !== undefined && !passable(d, e.via.object)) {
      delete e.via;
      gone.push(e.id);
    }
    if (e.with !== undefined && !edges.has(e.with)) {
      delete e.with;
      gone.push(e.id);
    }
  }
  return gone;
}

/** After an operation removed nodes, groups or edges, their notes go too. Returns their ids. */
export function pruneNotes(d: Diagram, gone: ReadonlySet<string>): string[] {
  if (gone.size === 0 || d.notes === undefined) return [];
  const left = d.notes.filter((x) => !gone.has(x.on));
  const removed = d.notes.filter((x) => gone.has(x.on)).map((x) => x.on);
  if (left.length > 0) d.notes = left;
  else delete d.notes;
  return removed;
}

/**
 * After an operation removed nodes, groups or edges, the walls forget them. A wall left
 * with an empty side goes too. Returns the walls changed or removed.
 */
export function pruneWalls(d: Diagram, gone: ReadonlySet<string>): string[] {
  if (gone.size === 0 || d.walls === undefined) return [];
  const touched: string[] = [];
  const kept = [];
  for (const w of d.walls) {
    const { changed, kept: wall } = WALL_ATTRIBUTES.prune(w, gone);
    if (changed) touched.push(w.id);
    if (wall !== undefined) kept.push(wall);
  }
  if (kept.length > 0) d.walls = kept;
  else delete d.walls;
  return touched;
}
