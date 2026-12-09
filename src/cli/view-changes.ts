// What the window marks as changed (DECISIONS.md, "A viewer that only shows"): the boxes around the parts of the
// picture that changed since the frame before, and an operation said in a few words for the list of changes.

import type { Rect } from "../core/geometry.ts";
import type { Scene, SceneEdge, SceneNode } from "../layout/scene/scene.ts";
import type { Op } from "../operations/ops.ts";

/**
 * One operation in a few words, for people: `node add search "search-api" in
 * services`, `edge add bff → search "query"`, `lane join webteam search`.
 * Places within a layer are left out.
 */
export function describeOp(op: Op): string {
  const o = op as unknown as Record<string, unknown>;
  const [noun, verb] = String(o.op).split(".");
  const words = [noun as string, `--${verb}`];
  const say = (v: unknown) => {
    const text = Array.isArray(v) ? v.join(",") : String(v);
    return /^[^\s"]+$/.test(text) ? text : JSON.stringify(text);
  };
  for (const [key, v] of Object.entries(o)) {
    // The command line reads a mark file's hash itself.
    if (key === "op" || key === "hash" || v === undefined || v === false) continue;
    if (key === "ids" || key === "id") {
      words.push(say(v));
      continue;
    }
    const flag = `--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
    words.push(v === true ? flag : `${flag} ${say(v)}`);
  }
  return words.join(" ");
}

/** How far the box that marks a changed edge reaches past its route, in px. */
const MARK_PAD = 4;

function bounds(points: { x: number; y: number }[], pad: number): Rect {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x0 = Math.min(...xs) - pad;
  const y0 = Math.min(...ys) - pad;
  return { x: x0, y: y0, w: Math.max(...xs) + pad - x0, h: Math.max(...ys) + pad - y0 };
}

/** The words of texts, as one string. */
const words = (texts: { runs: { text: string }[] }[]) =>
  texts.map((t) => t.runs.map((r) => r.text).join("")).join("\n");

/** True when a node is new, or its size, words, kind or look changed. */
function nodeChanged(was: SceneNode | undefined, n: SceneNode): boolean {
  if (was === undefined) return true;
  const resized = was.rect.w !== n.rect.w || was.rect.h !== n.rect.h;
  return (
    resized ||
    words(was.texts) !== words(n.texts) ||
    was.kind !== n.kind ||
    JSON.stringify(was.look) !== JSON.stringify(n.look)
  );
}

/** True when an edge is new, or its ends, kind or label changed. */
function edgeChanged(was: SceneEdge | undefined, e: SceneEdge): boolean {
  const label = (x: SceneEdge) => (x.label === undefined ? "" : words([x.label]));
  const same =
    was !== undefined &&
    was.from === e.from &&
    was.to === e.to &&
    was.type === e.type &&
    label(was) === label(e);
  return !same;
}

/**
 * Boxes around what an agent changed since `before`: new nodes and edges, text
 * that changed, a node that changed size, an edge with new ends, kind or label.
 * Elements that only moved because the layout re-flowed are not marked.
 */
export function changedParts(before: Scene | undefined, after: Scene): Rect[] {
  if (before === undefined) return [];
  const nodes = new Map(before.nodes.map((n) => [n.id, n]));
  const edges = new Map(before.edges.map((e) => [e.id, e]));
  return [
    ...after.nodes.filter((n) => nodeChanged(nodes.get(n.id), n)).map((n) => n.rect),
    ...after.edges
      .filter((e) => e.points.length > 0 && edgeChanged(edges.get(e.id), e))
      .map((e) => bounds(e.points, MARK_PAD)),
  ];
}
