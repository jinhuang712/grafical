// A round box: a state, rounder than a node (specs/decisions, "Every layered diagram type").

import { roundedBox } from "./box.ts";

export const round = roundedBox("round", { node: (n) => n.stateRadius });
