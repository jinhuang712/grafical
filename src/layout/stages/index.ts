import type { Scene } from "../scene/scene.ts";
import { across } from "./across.ts";
import { bands } from "./bands.ts";
import { bars } from "./bars.ts";
import { edges } from "./edges.ts";
import { finish, walls } from "./finish.ts";
import { forbidden } from "./forbidden.ts";
import { frame } from "./frame.ts";
import type { StageInput } from "./input.ts";
import { measure, sides } from "./measure.ts";
import { nodes } from "./nodes.ts";
import { regions } from "./scene.ts";

/**
 * Lays a diagram out through every stage, with its words or, for comparing arrangements, without them: the scene and
 * the absolute x of the centre line the grid is centred on.
 */
export function compute(input: StageInput): { scene: Scene; centre: number } {
  const measureDone = measure(input);
  const sidesDone = sides(measureDone);
  const barsDone = bars(sidesDone);
  const bandsDone = bands(barsDone);
  const forbiddenDone = forbidden(bandsDone);
  const acrossDone = across(forbiddenDone);
  const frameDone = frame(acrossDone);
  const regionsDone = regions(frameDone);
  const nodesDone = nodes(regionsDone);
  const edgesDone = edges(nodesDone);
  const wallsDone = walls(edgesDone);
  return finish(wallsDone);
}
