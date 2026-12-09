// Reading the labels of a parsed file: each label names what it is on, and the schema of that object's sort checks it.
// A label is read apart from the diagram's other lists, since its sort is known only by the object it names.

import type { z } from "zod";
import {
  buildLabel,
  type Label,
  type LabelledSort,
  labelSchemaOf,
  saysAnything,
} from "./texts/label.ts";

/** The lists of a parsed file that hold the objects a label may be on, in the order an ID is looked for. */
const OWNER_LISTS: readonly [string, LabelledSort][] = [
  ["edges", "edge"],
  ["layers", "layer"],
  ["groups", "group"],
  ["lanes", "lane"],
  ["columns", "column"],
  ["walls", "wall"],
];

/** The sort of the object of a parsed file `raw` with the ID `id` that a label may be on, or nothing. */
export function ownerSort(raw: object, id: unknown): LabelledSort | undefined {
  const holds = (list: string) => {
    const xs = (raw as Record<string, unknown>)[list];
    return Array.isArray(xs) && xs.some((x) => (x as { id?: unknown } | null)?.id === id);
  };
  return OWNER_LISTS.find(([list]) => holds(list))?.[1];
}

/**
 * The labels of a parsed file `raw`, each checked by the schema of the sort of what it is on, with the issues of
 * those the schemas refuse, placed in the labels of `raw`. A label that says nothing is none.
 */
export function parseLabels(raw: object): { labels: Label[]; issues: z.core.$ZodIssue[] } {
  const list = (raw as { labels?: unknown }).labels;
  const labels: Label[] = [];
  const issues: z.core.$ZodIssue[] = [];
  if (!Array.isArray(list)) return { labels, issues };
  list.forEach((l: unknown, k) => {
    const on = (l as { on?: unknown } | null)?.on;
    const sort = ownerSort(raw, on);
    if (sort === undefined) {
      const input = on;
      issues.push({ code: "custom", path: ["labels", k, "on"], message: "label-on", input });
      return;
    }
    const r = labelSchemaOf(sort).safeParse(l);
    if (!r.success) {
      for (const issue of r.error.issues)
        issues.push({ ...issue, path: ["labels", k, ...issue.path] });
      return;
    }
    const label = buildLabel(r.data as Record<string, unknown>);
    if (saysAnything(label)) labels.push(label);
  });
  return { labels, issues };
}
