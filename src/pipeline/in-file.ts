// Whether a problem a write would bring was already in the file (specs/decisions, "Refusals say what happened and
// which commands can change it"): a problem's identity across two diagrams, and the file checked once for all of them.

import { check } from "../check/index.ts";
import type { Defect, Facts, OpError } from "../core/errors.ts";
import { type Landed, layoutLanded } from "../layout/index.ts";
import type { Diagram } from "../objects/diagram.ts";
import type { Measurer } from "../text/types.ts";
import { unknownWeights } from "../theme/themes.ts";
import { applyOps } from "./apply.ts";

/**
 * The facts that name what a problem is about, which its block prints: two problems are the same only when these
 * are, so that the edge a source names never contradicts the detail.
 */
const ABOUT: readonly (keyof Facts)[] = [
  "is",
  "node",
  "layer",
  "group",
  "edge",
  "edges",
  "ends",
  "lane",
  "wall",
  "note",
  "nodes",
  "layers",
  "groups",
  "lanes",
  "between",
  "across",
  "covers",
  "beside",
  "chain",
  "top",
  "bottom",
  "place",
];

/** The facts that name what a problem is about, each as text, in the order of ABOUT. */
function about(f: Facts): string[] {
  return ABOUT.map((k) => {
    const v = f[k];
    return Array.isArray(v) ? v.join(",") : String(v ?? "");
  });
}

/** What makes two problems the same one in two diagrams: its code and what it is about. */
export function errorKey(e: OpError): string {
  // A field of a whole diagram's error is a place in the file, which other operations move.
  return [e.code, e.whole ? "" : (e.field ?? ""), e.found, ...about(e.facts ?? {})].join("\u0000");
}

/** What makes two defects the same one in two diagrams: its code, field, words, elements and facts. */
export function defectKey(d: Defect): string {
  return [d.code, d.field ?? "", d.found ?? "", d.elements.join(","), ...about(d.facts)].join(
    "\u0000",
  );
}

/** The check of a whole diagram that finds an edge weight its stylesheet lacks: after those of applyOps. */
export const WEIGHTS = 5;

/**
 * What the file says of a problem: there, not there, or unknown, when the file is refused for another problem: the
 * checks of a whole diagram stop at the first set that fails, and a refused diagram is not laid out.
 */
export type Seen = "present" | "absent" | "unknown";

/** What the file comes to: the errors it is refused for and the check that found them, 0 for an operation's own; or its diagram and landing, none before a new file. */
type Applied =
  | { errors: Set<string>; stage: number }
  | { diagram: null }
  | { diagram: Diagram; landed: Landed };

/** The file applied with no operation: what it is refused for, or the diagram it holds. */
function applied(base: Diagram | null): Applied {
  // No diagram before a new file: nothing is in it.
  if (base === null) return { diagram: null };
  const r = applyOps(base, []);
  if ("errors" in r)
    return { errors: new Set(r.errors.map(errorKey)), stage: r.errors[0]?.stage ?? 0 };
  const weights = unknownWeights(r.diagram);
  if (weights.length > 0)
    return { errors: new Set(weights.map((e) => errorKey({ ...e, whole: true }))), stage: WEIGHTS };
  return { diagram: r.diagram, landed: r.landed };
}

/**
 * Whether a problem of the diagram a write makes was already in the file (specs/decisions, "Refusals say what happened
 * and which commands can change it"). It runs only on a refused write, so a write that succeeds costs nothing more,
 * and the file is checked once for all the problems. A file refused for another problem cannot tell, unless a later
 * check refused it after the one that finds this problem passed.
 */
export function inFile(
  base: Diagram | null,
  m: Measurer,
): { error: (e: OpError) => Seen; defect: (d: Defect) => Seen } {
  let file: Applied | undefined;
  let defects: Set<string> | undefined;
  const once = (): Applied => {
    file ??= applied(base);
    return file;
  };
  const error = (e: OpError): Seen => {
    const a = once();
    if (!("errors" in a)) return "absent";
    if (a.errors.has(errorKey(e))) return "present";
    // Refused by a later check, the file passed the one that finds this problem.
    return e.stage !== undefined && e.stage < a.stage ? "absent" : "unknown";
  };
  const defect = (d: Defect): Seen => {
    const a = once();
    if ("errors" in a) return a.errors.has(defectKey(d)) ? "present" : "unknown";
    if (a.diagram === null) return "absent";
    const was = a.diagram;
    const landed = a.landed;
    defects ??= new Set(
      check(was, layoutLanded(landed, m), m, { places: false })
        .filter((x) => x.owner === "agent")
        .map(defectKey),
    );
    return defects.has(defectKey(d)) ? "present" : "absent";
  };
  return { error, defect };
}
