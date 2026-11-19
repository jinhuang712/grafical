// A pill: an actor or a terminal, its ends half as round as it is high.

import { roundedBox } from "./box.ts";

export const pill = roundedBox("pill", {
  node: (n) => n.rect.h / 2,
  sample: (s) => s.rect.h / 2,
});
