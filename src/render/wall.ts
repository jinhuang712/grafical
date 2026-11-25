import type { Scene, SceneWall } from "../layout/scene.ts";
import type { Paint } from "../style/paint.ts";
import { num } from "../style/shapes/draw.ts";
import { texts } from "./draw.ts";

/** A wall's line: from a to b, with spans along it where it breaks around text. */
type WallLine = NonNullable<SceneWall["line"]>;

/** The pieces of a wall's line between the gaps it leaves around text, each as the two ends along the line. */
function piecesOf(line: WallLine): [number, number][] {
  const { a, b } = line;
  const across = a.y === b.y;
  const pieces: [number, number][] = [];
  let from = across ? a.x : a.y;
  for (const [p, q] of line.gaps ?? []) {
    if (p > from) pieces.push([from, p]);
    from = Math.max(from, q);
  }
  const to = across ? b.x : b.y;
  if (to > from) pieces.push([from, to]);
  return pieces;
}

/** The dashed pieces of a labelled wall's line, in the muted colour. */
function wallLine(line: WallLine, P: Paint): string[] {
  const { a, b } = line;
  const across = a.y === b.y;
  return piecesOf(line).map(([p, q]) => {
    const [x1, y1, x2, y2] = across ? [p, a.y, q, a.y] : [a.x, p, a.x, q];
    return `<line x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}" stroke="${P.text.groupLabelMuted}" stroke-width="1" stroke-dasharray="6 4"/>`;
  });
}

/** A wall is space (specs/decisions, "Walls as space"); a labelled one draws a dashed line over the groups, under the edges. */
export function drawWalls(scene: Scene, P: Paint): string[] {
  return (scene.walls ?? []).flatMap((wl) => [
    ...(wl.line === undefined ? [] : wallLine(wl.line, P)),
    ...(wl.label === undefined ? [] : texts(wl.label, P.text.groupLabelMuted)),
  ]);
}
