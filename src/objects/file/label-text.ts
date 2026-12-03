// The words of an object's label as an attribute of the object's own table, which its label holds
// (specs/grafical-file.md, "`<label>`").

import { attribute } from "./attribute.ts";
import { text } from "./fields.ts";

/**
 * The words of an object's label as an attribute of its owner, which the owner's `--label` sets: `-` takes them away
 * unless the owner cannot be without them.
 */
export const labelText = (about: string, how: { reset: boolean }) => ({
  ...attribute({
    value: text,
    name: "label",
    ...(how.reset ? {} : { reset: false as const }),
    help: { words: "text", about },
  }),
  label: true as const,
});
