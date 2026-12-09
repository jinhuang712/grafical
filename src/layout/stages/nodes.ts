import type { Rect } from "../../core/geometry.ts";
import { builtInType } from "../../objects/classes/type.ts";
import type { DiagramNode } from "../../objects/nodes/node.ts";
import { SHAPES, type ShapeDef } from "../../shapes/index.ts";
import { drawnMark, lookPart } from "../../theme/look.ts";
import { drawnNode } from "../../theme/paint.ts";
import { alignedIn, lineHeight, placeLines } from "../base/lines.ts";
import { seatText, type TextBox } from "../labels/text.ts";
import { leftInset, markRects, nodeLines } from "../place/size.ts";
import type { PlacedText, SceneNode } from "../scene/scene.ts";
import { boxesOf } from "../scene/things.ts";
import { drawnOf } from "./drawn.ts";
import type { regions } from "./scene.ts";
import { wallSpaces } from "./walls.ts";

type Regioned = ReturnType<typeof regions>;
/** A node as placement placed it. */
type PlacedNode = { id: string; node: DiagramNode; w: number; h: number };

/** A node's label and sublabel, centred in what its left mark leaves. */
function nodeTexts(c: Regioned, n: PlacedNode, at: { rect: Rect; shape: ShapeDef }): PlacedText[] {
  const { m, T } = c;
  const { rect, shape } = at;
  const nodeLh = lineHeight("node-label", m, T);
  const inset = leftInset(c.marks.get(n.id)?.left, m, shape);
  const { label: lines, sub, room } = nodeLines(n.node, { box: n, shape }, m, T, inset);
  const block = lines.length * nodeLh + sub.length * lineHeight("node-sublabel", m, T);
  const top = shape.textTop(rect, block);
  // A left mark takes a column, so the text centres in what is left.
  const cx = rect.x + rect.w / 2 + inset / 2;
  const x = alignedIn(n.node.textAlign, cx - room / 2, room);
  const texts = [placeLines("node-label", lines, { ...x, top }, m, T)];
  if (sub.length > 0) {
    texts.push(placeLines("node-sublabel", sub, { ...x, top: top + lines.length * nodeLh }, m, T));
  }
  return texts;
}

/** One node of the scene, its marks and its texts, with the shape and the paint its type has in the theme. */
function nodeScene(c: Regioned, layer: string, n: PlacedNode, rect: Rect): SceneNode {
  const { shape: name, paint } = drawnNode(c.theme.paint, c.d.types, n.node.type);
  const shape = SHAPES[name];
  const marks = markRects(c.marks.get(n.id), rect, c.m, shape).map((x) => ({
    ...x,
    mark: drawnMark(c.theme.paint, x.mark),
  }));
  // A dot's label stays in the file and in show, but is not drawn (DECISIONS.md, "Every layered diagram type").
  const texts = c.withText && !shape.dot ? nodeTexts(c, n, { rect, shape }) : [];
  return {
    id: n.id,
    layer,
    kind: builtInType(c.d.types, n.node.type),
    shape: name,
    paint,
    ...lookPart(c.d, n.node, c.followable),
    rect,
    ...(marks.length > 0 ? { marks } : {}),
    texts,
  };
}

/** The scene's nodes, the cell texts seated where their cells are, and the walls' space between them. */
export function nodes(c: Regioned) {
  const { centre, sceneTexts, nodeTop } = c;
  const factsById = new Map(c.facts.edges.map((e) => [e.id, e]));
  const sceneNodes: SceneNode[] = [];
  for (const l of c.layers) {
    for (const n of l.nodes) {
      const rect: Rect = { x: centre + n.x, y: nodeTop(l.index, n.h), w: n.w, h: n.h };
      if (n.is.kind === "node")
        sceneNodes.push(nodeScene(c, l.id, { ...n, node: n.is.node }, rect));
      else if (n.is.kind === "text") {
        // A text in a cell is no node of the scene: no edge ends at it.
        const box = c.textBoxes.get(n.id) as TextBox;
        sceneTexts.push(seatText(n.is.text, box, { place: "cell", x: rect.x, y: rect.y }, c));
      }
    }
  }
  const placed = { ...c, sceneNodes };
  // The walls' space is drawn with the nodes, before any label.
  return { ...placed, boxOf: boxesOf(drawnOf(placed)), factsById, sceneWalls: wallSpaces(placed) };
}
