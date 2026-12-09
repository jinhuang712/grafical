// What a stage of the layout has drawn so far, as the parts of a scene, so that each seeker asks the same function the
// checker asks (src/layout/things.ts). Pure.

import type { Rect } from "../../core/geometry.ts";
import { overlaps, segmentHits } from "../base/rects.ts";
import type {
  PlacedText,
  SceneBand,
  SceneEdge,
  SceneGroup,
  SceneHeading,
  SceneLane,
  SceneLegendItem,
  SceneNode,
  SceneNote,
  SceneText,
  SceneWall,
} from "../scene/scene.ts";
import { type Drawn, type Thing, thingsOf } from "../scene/things.ts";

/** The parts of a scene a stage holds, under the names the stages give them. */
export interface SoFar {
  title?: PlacedText;
  subtitle?: PlacedText | undefined;
  note?: PlacedText | undefined;
  legend?: SceneLegendItem[];
  legendFrame?: Rect | undefined;
  sceneGroups?: SceneGroup[];
  sceneBands?: SceneBand[];
  sceneLanes?: SceneLane[];
  sceneHeadings?: SceneHeading[];
  sceneWalls?: SceneWall[];
  placedNotes?: SceneNote[];
  sceneTexts?: SceneText[];
  sceneNodes?: SceneNode[];
  sceneEdges?: SceneEdge[];
}

/** The name of each part of a scene in a stage. */
const NAMES = {
  title: "title",
  subtitle: "subtitle",
  note: "note",
  legend: "legend",
  legendFrame: "legendFrame",
  sceneGroups: "groups",
  sceneBands: "bands",
  sceneLanes: "lanes",
  sceneHeadings: "headings",
  sceneWalls: "walls",
  placedNotes: "notes",
  sceneTexts: "texts",
  sceneNodes: "nodes",
  sceneEdges: "edges",
} as const satisfies Record<keyof SoFar, keyof Drawn>;

/** The scene's parts a stage has drawn so far. */
export function drawnOf(c: SoFar): Drawn {
  const d: Record<string, unknown> = {};
  for (const [from, to] of Object.entries(NAMES)) {
    const part = c[from as keyof SoFar];
    if (part !== undefined) d[to] = part;
  }
  return d as Drawn;
}

/** Every thing a stage has drawn so far, but the edges with their labels and badges, which a seeker of edges follows as they move. */
export function roomOf(c: SoFar): Thing[] {
  return thingsOf({ ...drawnOf(c), edges: [] });
}

/** Whether box b holds rectangle r wholly. */
const holds = (b: Rect, r: Rect) =>
  r.x >= b.x && r.x + r.w <= b.x + b.w && r.y >= b.y && r.y + r.h <= b.y + b.h;

/** Whether a box keeps clear of one thing: off what is solid, a text or a space, off a line, wholly inside or outside a frame. */
export function clearOfThing(r: Rect, t: Thing): boolean {
  if (t.what === "frame") return !overlaps(r, t.rect) || holds(t.rect, r);
  if (t.what === "line") return !(t.runs ?? []).some((s) => segmentHits(s.a, s.b, r));
  return !overlaps(r, t.rect);
}

/** Whether a box keeps clear of every one of the things. */
export const clearOf = (r: Rect, things: Thing[]): boolean =>
  things.every((t) => clearOfThing(r, t));
