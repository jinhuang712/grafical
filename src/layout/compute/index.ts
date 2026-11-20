import type { Diagram } from "../../model/objects/diagram.ts";
import type { Scene } from "../../scene.ts";
import type { Measurer } from "../../text/types.ts";
import { across } from "./across.ts";
import { bands, bars, forbidden } from "./bars.ts";
import { edges } from "./edges.ts";
import { finish, walls } from "./finish.ts";
import { frame } from "./frame.ts";
import { measure, sides } from "./measure.ts";
import { nodes } from "./nodes.ts";
import { regions } from "./scene.ts";

export function compute(
  facts: Diagram,
  m: Measurer,
  withText: boolean,
): { scene: Scene; centre: number } {
  const measureDone = measure({ facts, m, withText });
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
