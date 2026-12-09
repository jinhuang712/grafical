import { inset } from "../../core/geometry.ts";
import { hasHead, strokeLook } from "../../theme/paint.ts";
import { DEFAULT_THEME } from "../../theme/themes.ts";
import { FRAME, ROUTE } from "../base/sizes.ts";
import { settleBadges } from "../labels/badge.ts";
import { placeNotes } from "../labels/note.ts";
import { steerEdges } from "../route/steer.ts";
import type { Scene } from "../scene/scene.ts";
import { boxesOf, thingsOf } from "../scene/things.ts";
import { clearOf, drawnOf, roomOf } from "./drawn.ts";
import type { edges } from "./edges.ts";
import { roundScene } from "./round.ts";
import { labelWalls } from "./walls.ts";

type Edged = ReturnType<typeof edges>;

/** The walls' labels and lines, the badges settled, and the notes. */
export function walls(c: Edged) {
  steer(c);
  labelWalls(c);
  // A badge its label's slot left touching something slides along its edge (DECISIONS.md, "Step badges ride the edge").
  if (c.withText) settle(c);

  // Notes (DECISIONS.md, "Notes as callouts or footnotes"): a card beside its target, or a footnote where the agent says so.
  const placedNotes = c.withText ? notes(c) : [];

  return { ...c, placedNotes };
}

/**
 * Steers the edges off what they would pass through: what is solid but a bar they may pass, and every text drawn
 * before them; the edges' labels move with the edges.
 */
function steer(c: Edged): void {
  const room = roomOf(c);
  const solid = room.filter((t) => t.what === "solid" && t.across !== true);
  steerEdges({
    edges: c.sceneEdges,
    facts: c.factsById,
    nodes: new Map(solid.map((t) => [t.id, t.rect])),
    texts: room.filter((t) => t.what === "text").map((t) => t.rect),
    objects: boxesOf(drawnOf(c)),
  });
}

/** The notes seated among everything drawn: what they keep off, and where the cards and the footnotes may go. */
function notes(c: Edged) {
  const { d, sp, m, T, sceneNodes, sceneGroups, sceneEdges, headBottom, width, sides } = c;
  return placeNotes(
    d,
    c.footnotes,
    {
      nodes: sceneNodes,
      groups: sceneGroups,
      edges: sceneEdges,
      things: thingsOf(drawnOf(c)),
      bounds: {
        x: sp.margin.left,
        y: headBottom + FRAME.titleGap / 2,
        w: width - sides,
        h: c.lanesBottom - headBottom - FRAME.titleGap / 2,
      },
      list: { x: sp.margin.left, y: c.listTop, w: c.textW },
    },
    m,
    T,
  );
}

/** Settles the badges among everything drawn: what is solid, the texts, the walls' space and lines, and the frames. */
function settle(c: Edged): void {
  const { theme } = c;
  const room = roomOf(c);
  const boxes = room.filter((t) => t.what === "solid" || t.what === "text");
  const spaces = room.filter((t) => t.what === "space");
  settleBadges(c.sceneEdges, {
    solid: boxes.map((t) => t.rect),
    spaces: spaces.map((t) => t.rect),
    lines: room.flatMap((t) => t.runs ?? []),
    borders: room.filter((t) => t.what === "frame").map((t) => ({ id: t.id, rect: t.rect })),
    heads: (e) => {
      const head = strokeLook(e.width, theme.paint).arrow.length;
      return {
        start: e.both === true ? head : 0,
        end: hasHead(theme.paint, c.d.types, e.type) ? head : 0,
      };
    },
    inside: (e) => c.insideOf(e.id),
    // As an edge's label keeps clear when it moves along its edge: of everything drawn but the edges.
    label: (r) => clearOf(inset(r, -ROUTE.labelClear), room),
  });
}

/** The words around the drawing the scene holds when the diagram has them, the legend and the groups. */
function frameParts(c: ReturnType<typeof walls>): Partial<Scene> {
  const { theme, d, subtitle, note, legendFrame } = c;
  const out: Partial<Scene> = {};
  if (subtitle !== undefined) out.subtitle = subtitle;
  if (note !== undefined) out.note = note;
  out.legend = c.legend;
  if (legendFrame !== undefined) out.legendFrame = legendFrame;
  out.groups = c.sceneGroups;
  if (d.lines !== undefined) out.lines = d.lines;
  if (theme !== DEFAULT_THEME) out.paint = theme.paint;
  if (d.types !== undefined) out.types = d.types;
  return out;
}

/** The regions, walls and notes the scene holds when the diagram has any. */
function regionParts(c: ReturnType<typeof walls>): Partial<Scene> {
  const { sceneBands, sceneLanes, sceneHeadings, sceneWalls, placedNotes } = c;
  const out: Partial<Scene> = {};
  if (sceneBands.length > 0) out.bands = sceneBands;
  if (sceneLanes.length > 0) out.lanes = sceneLanes;
  if (sceneHeadings.length > 0) out.headings = sceneHeadings;
  if (sceneWalls.length > 0) out.walls = sceneWalls;
  if (placedNotes.length > 0) out.notes = placedNotes;
  return out;
}

/** The scene, made whole. */
export function finish(c: ReturnType<typeof walls>) {
  const scene: Scene = {
    width: c.width,
    height: c.height,
    title: c.title,
    layers: c.sceneLayers,
    nodes: c.sceneNodes,
    edges: c.sceneEdges,
    ...frameParts(c),
    ...regionParts(c),
  };
  // The texts in the order they were made.
  const made = new Map(c.diagramTexts.map((t, k) => [t.id, k]));
  if (c.sceneTexts.length > 0) {
    scene.texts = c.sceneTexts.sort((a, b) => (made.get(a.id) ?? 0) - (made.get(b.id) ?? 0));
  }
  return { scene: roundScene(scene), centre: c.centre };
}
