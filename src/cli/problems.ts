// What a problem is, in grafical's words (DECISIONS.md, "Refusals say what happened and which commands can change it"):
// its code's sentence (codes.ts) and the commands that can change it (next.ts), both fixed per code and never made
// for the case at hand, as one block with its source and detail.

import type { UsageCode } from "../core/error-codes.ts";
import type { Defect, Facts, OpError, Warning } from "../core/errors.ts";
import type { Value } from "../core/records.ts";
import { type Code, DESCRIPTIONS } from "./codes.ts";
import { ordered, typedIds } from "./detail.ts";
import { nextOf } from "./next.ts";

/** The kinds of problem (DECISIONS.md, "Refusals say what happened and which commands can change it"). */
export type Kind = "error" | "defect" | "warning";

/** One problem as grafical prints it: its kind and code, its code's sentence, its source, its facts, and next. */
export interface Block {
  kind: Kind;
  code: Code;
  description: string;
  /** What caused it: the command line, or what was already in the file. */
  source?: string;
  detail: Record<string, Value>;
  next: readonly string[];
}

/** An operation's error as a block of the answer: its code, what it is about and its facts. */
export function errorBlock(e: OpError): Block {
  const facts = e.facts ?? {};
  return {
    kind: "error",
    code: e.code,
    description: DESCRIPTIONS[e.code],
    ...(e.source !== undefined ? { source: e.source } : {}),
    detail: {
      ...(e.field !== undefined && e.field !== "" ? { field: e.field } : {}),
      ...(e.found !== "" ? { found: e.found } : {}),
      ...ordered(facts),
    },
    next: nextOf(e.code, facts, e.field),
  };
}

/** A defect as a block of the answer: its code, what it is about, its facts and the commands that can act. */
export function defectBlock(d: Defect, kinds: ReadonlyMap<string, string>): Block {
  const first = d.elements[0];
  return {
    kind: "defect",
    code: d.code,
    description: DESCRIPTIONS[d.code],
    ...(d.source !== undefined ? { source: d.source } : {}),
    detail: {
      owner: d.owner,
      ...(d.field !== undefined ? { field: d.field } : {}),
      ...(d.found !== undefined && d.found !== "" ? { found: d.found } : {}),
      ...ordered(d.facts, typedIds(d, kinds)),
    },
    // An engine-owned defect is grafical's bug: no command of the agent's is the way to change it.
    next:
      d.owner === "engine"
        ? []
        : nextOf(d.code, d.facts, d.field, first === undefined ? undefined : kinds.get(first)),
  };
}

/** A command line that grafical cannot read, as a block. */
export function usageBlock(
  code: UsageCode,
  given: { field?: string; found?: Value },
  facts: Facts = {},
): Block {
  return {
    kind: "error",
    code,
    description: DESCRIPTIONS[code],
    detail: {
      ...(given.field !== undefined ? { field: given.field } : {}),
      ...(given.found !== undefined ? { found: given.found } : {}),
      ...ordered(facts),
    },
    next: nextOf(code, facts),
  };
}

/**
 * A measured condition, as a warning block, with its source: the command that a write's new warning came from, or
 * the file for a warning that `check` and `render` find.
 */
export function warningBlock(w: Warning, source: string): Block {
  return {
    kind: "warning",
    code: w.code,
    description: DESCRIPTIONS[w.code],
    source,
    detail: ordered(w.facts),
    next: nextOf(w.code, w.facts),
  };
}
