// What the scene's pieces read alike (src/layout/scene/scene.ts): the framed stage and the routes assembled over it,
// the height of a layer's row, and where along its run a label sits when the agent gave it no place. Pure.

import type { assemble } from "../route/index.ts";
import type { frame } from "./frame.ts";

/** What the stage before the scene drew: the diagram with its frames placed. */
export type Framed = ReturnType<typeof frame>;
/** The edges assembled over the layers' places: each one's points and label. */
export type Assembled = ReturnType<typeof assemble>;

/** Where along its run a label sits when the agent gave it no place: the middle. */
export const MIDDLE = 0.5;

/** The height of a layer's row, 0 for a layer the layout does not hold. */
export const layerH = (c: Framed, i: number) => c.layers[i]?.layerH ?? 0;
