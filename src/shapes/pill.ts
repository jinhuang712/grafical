// A pill: a rectangle whose ends are half circles, as round as it is high.

import { roundedBox } from "./box.ts";

export const pill = roundedBox("pill", {
  node: (n) => n.rect.h / 2,
  sample: (s) => s.rect.h / 2,
});
