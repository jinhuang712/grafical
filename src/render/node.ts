import type { Scene, SceneNode } from "../layout/scene.ts";
import { shapeOfKind } from "../objects/type.ts";
import type { Paint } from "../style/paint.ts";
import { texts } from "./draw.ts";
import { markShape } from "./mark.ts";

function nodeShape(n: SceneNode, P: Paint): string[] {
  const p = P.node;
  const kind: { fill: string; stroke: string; dash?: string } = p.kinds[n.kind];
  return shapeOfKind(n.kind).draw({
    rect: n.rect,
    fill: n.look?.fill ?? kind.fill,
    stroke: n.look?.border ?? kind.stroke,
    sw: n.look?.borderWidth ?? p.strokeWidth,
    dash: kind.dash,
    radius: p.radius,
    stateRadius: p.stateRadius,
  });
}

/** The nodes, each with its texts and its marks. */
export function drawNodes(scene: Scene, P: Paint): string[] {
  const out: string[] = [];
  for (const n of scene.nodes) {
    out.push(...nodeShape(n, P));
    // A node's ink, where it has one, is its label and its sublabel alike (specs/decisions, "Every attribute of a
    // style may be set on the object itself"), so that a dark fill can take light text; the sublabel stays quieter by
    // its smaller and lighter face.
    for (const t of n.texts) {
      const quiet = t.role === "node-sublabel";
      out.push(...texts(t, n.look?.color ?? (quiet ? P.text.nodeSublabel : P.text.nodeLabel)));
    }
    for (const m of n.marks ?? []) out.push(...markShape(m));
  }
  return out;
}
