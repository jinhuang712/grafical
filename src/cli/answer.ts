// What every command answers
// (specs/decisions, "An answer says what happened, and a write reports only what it changed"): one word for what
// happened, then sections in a fixed order, each in a tag and indented, each left out when it is empty. A write says
// each object it made, changed or removed, found by comparing the diagram before and after it, and how the warnings
// moved. --json says the same answer, one key a section. Its records and blocks keep their own decisions
// (specs/decisions, "Records over prose") (specs/decisions, "Refusals say what happened and which commands can change it").

import type { Counts } from "../check/drawn.ts";
import type { Warning } from "../core/errors.ts";
import { block, fields, record, section, type Value } from "../core/records.ts";
import type { Diagram } from "../model/objects/diagram.ts";
import type { Op } from "../model/ops.ts";
import {
  blame,
  bySortAndId,
  type Change,
  everyChange,
  factsOf,
  keyOf,
  namedOf,
  placesOf,
  type Sort,
} from "./changes.ts";
import { ordered } from "./detail.ts";
import type { Block } from "./problems.ts";

/** What happened: written, the same, tried, refused, or a read that answered. */
export type Outcome = "WRITTEN" | "UNCHANGED" | "TRIED" | "REFUSED" | "OK";

/** How a write moved the warnings: how many it brought, those it cleared, and how many there are after it. */
export interface WarningMoves {
  new: number;
  cleared: Warning[];
  total: number;
}

/** A section a read prints: its name, its lines as text, and its value as --json gives it. */
export interface Body {
  name: "diagram" | "object" | "drawing" | "stylesheets" | "address";
  lines: string[];
  json: unknown;
}

export interface Answer {
  outcome: Outcome;
  changes?: Change[];
  warnings?: WarningMoves;
  before?: Counts;
  after?: Counts;
  delta?: Record<string, number>;
  files?: string[];
  counts?: Counts;
  body?: Body;
  problems?: Block[];
}

/** The exit code an answer has: 1 when refused. A usage error's 2 is the caller's. */
export function exitOf(a: Answer): number {
  return a.outcome === "REFUSED" ? 1 : 0;
}

/** A change as one line: what was done, to which object, the flags whose value changed, and what caused it. */
function changeLine(c: Change): string {
  const head =
    c.sort === "diagram" ? `${c.action} diagram` : `${c.action} ${fields({ [c.sort]: c.id })}`;
  const rest: Record<string, Value> = {};
  if (c.fields !== undefined) rest.fields = c.fields;
  if (c.by !== undefined) rest.by = c.by;
  const tail = fields(rest);
  return tail === "" ? head : `${head} ${tail}`;
}

function signed(d: Record<string, number>): Record<string, Value> {
  return Object.fromEntries(Object.entries(d).map(([k, n]) => [k, n > 0 ? `+${n}` : String(n)]));
}

/** A warning gone after a write, as one line: its code and its facts. */
function clearedLine(w: Warning): string {
  return record(`CLEARED ${w.code}`, ordered(w.facts));
}

/** The changes and the warnings sections of a write, each when it has anything in it. */
function writeSections(a: Answer): string[] {
  const out: string[] = [];
  if (a.changes !== undefined && a.changes.length > 0) {
    out.push(...section("changes", a.changes.map(changeLine)));
  }
  if (a.warnings !== undefined) {
    const w = a.warnings;
    out.push(
      ...section("warnings", [
        fields({ new: w.new, cleared: w.cleared.length, total: w.total }),
        ...w.cleared.map(clearedLine),
      ]),
    );
  }
  return out;
}

/** The sections of numbers: the counts before and after a try and their difference, the files, and the counts. */
function numberSections(a: Answer): string[] {
  const out: string[] = [];
  if (a.before !== undefined) out.push(...section("before", [fields({ ...a.before })]));
  if (a.after !== undefined) out.push(...section("after", [fields({ ...a.after })]));
  if (a.delta !== undefined) out.push(...section("delta", [fields(signed(a.delta))]));
  if (a.files !== undefined && a.files.length > 0) out.push(...section("files", a.files));
  if (a.counts !== undefined) out.push(...section("counts", [fields({ ...a.counts })]));
  return out;
}

/** The problems section: each block, a blank line between two. */
function problemsSection(problems: Block[] | undefined): string[] {
  if (problems === undefined || problems.length === 0) return [];
  const lines: string[] = [];
  for (const [i, b] of problems.entries()) {
    if (i > 0) lines.push("");
    lines.push(...block(b));
  }
  return section("problems", lines);
}

/** The answer as text: the word, then each section that has anything in it, in the fixed order. */
export function answerText(a: Answer): string {
  const out: string[] = [a.outcome, ...writeSections(a), ...numberSections(a)];
  if (a.body !== undefined && a.body.lines.length > 0)
    out.push(...section(a.body.name, a.body.lines));
  out.push(...problemsSection(a.problems));
  return `${out.join("\n")}\n`;
}

/** A block as --json gives it: its parts, its kind in capitals as the text says it. */
function blockBody(b: Block): Record<string, unknown> {
  return {
    kind: b.kind.toUpperCase(),
    code: b.code,
    description: b.description,
    ...(b.source !== undefined ? { source: b.source } : {}),
    detail: b.detail,
    next: b.next,
  };
}

/** How the warnings moved, as --json gives it: each cleared warning with its code and facts. */
function warningsJson(w: WarningMoves): Record<string, unknown> {
  return {
    new: w.new,
    cleared: w.cleared.map((x) => ({ code: x.code, ...ordered(x.facts) })),
    total: w.total,
  };
}

/** The numbers of an answer as --json gives them, each key it has: before, after, delta, files and counts. */
function numbersJson(a: Answer): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (a.before !== undefined) out.before = a.before;
  if (a.after !== undefined) out.after = a.after;
  if (a.delta !== undefined) out.delta = a.delta;
  if (a.files !== undefined && a.files.length > 0) out.files = a.files;
  if (a.counts !== undefined) out.counts = a.counts;
  return out;
}

/** The answer as the object --json prints: the word as `outcome`, and one key for each section it has. */
export function answerJson(a: Answer): Record<string, unknown> {
  const out: Record<string, unknown> = { outcome: a.outcome };
  if (a.changes !== undefined && a.changes.length > 0) out.changes = a.changes;
  if (a.warnings !== undefined) out.warnings = warningsJson(a.warnings);
  Object.assign(out, numbersJson(a));
  if (a.body !== undefined) out[a.body.name] = a.body.json;
  if (a.problems !== undefined && a.problems.length > 0) out.problems = a.problems.map(blockBody);
  return out;
}

/**
 * What a write did to each object, found by comparing the diagram before it with the diagram after it: made, changed
 * with the flags whose value changed, or removed. A change of an object the command did not name says which named
 * object caused it.
 */
export function changesOf(before: Diagram | null, after: Diagram, op: Op): Change[] {
  const was = factsOf(before);
  const now = factsOf(after);
  const both = (sort: Sort, id: string) => was.has(keyOf(sort, id)) && now.has(keyOf(sort, id));
  const sides = { was, now, placeWas: placesOf(before, both), placeNow: placesOf(after, both) };
  const named = namedOf(op);
  // A label is on its owner, so a change of the label of an object the command names is named too.
  const isNamed = (sort: Sort, id: string) =>
    named.some((n) => n.id === id && (n.sort === sort || sort === "label"));
  const kept = everyChange(sides);
  blame(
    kept.filter((c) => !isNamed(c.sort, c.id as string)),
    named,
    sides,
  );
  for (const c of kept) if (c.sort === "diagram") delete c.id;
  return kept.sort(bySortAndId);
}

/** A warning's identity: its code and its facts. */
const warningKey = (w: Warning) => `${w.code}\u0000${JSON.stringify(ordered(w.facts))}`;

/** How the warnings moved across a write: those it brought, those it cleared, and how many there are after it. */
export function warningMoves(
  before: Warning[],
  after: Warning[],
): { added: Warning[]; moves: WarningMoves } {
  const was = new Set(before.map(warningKey));
  const now = new Set(after.map(warningKey));
  const added = after.filter((w) => !was.has(warningKey(w)));
  const cleared = before.filter((w) => !now.has(warningKey(w)));
  return { added, moves: { new: added.length, cleared, total: after.length } };
}
