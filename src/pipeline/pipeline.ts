// The write path shared by every write command (DESIGNS.md, "The command line comes first, and it holds all an agent needs", specs/decisions, "Defects owned by who can fix them"):
// read, apply, lay out, check, and write only if nothing is wrong.

import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { check } from "../check/index.ts";
import type { Defect, ErrorCode, Facts, OpError, Warning } from "../core/errors.ts";
import { type Landed, layoutLanded } from "../layout/index.ts";
import type { Scene } from "../layout/scene.ts";
import type { Diagram } from "../objects/diagram.ts";
import { stylesheetProblem } from "../objects/file/fields.ts";
import { everyNode } from "../objects/places.ts";
import type { Op } from "../operations/ops.ts";
import { createMeasurer } from "../text/index.ts";
import type { Measurer } from "../text/types.ts";
import {
  parseStylesheet,
  provideStylesheet,
  stylesheetRefs,
  unknownStyles,
  unknownWeights,
} from "../theme/themes.ts";
import { applyOps, LOADED, readDiagram } from "./apply.ts";
import { inFile, WEIGHTS } from "./in-file.ts";
import { bindMarkOps, loadMarks, settingSlots } from "./marks.ts";
import { IN_FILE, type Origin } from "./source.ts";

/** What is wrong: the errors and defects that refuse a command, and the warnings a read reports. */
export interface Report {
  ok: boolean;
  errors: OpError[];
  defects: Defect[];
  /** The measured conditions of the drawing, found in the file as it is: on check and render. */
  warnings?: Warning[];
  /** What each id of the diagram the defects are found in names, so that their detail names each by its kind. */
  kinds?: ReadonlyMap<string, string>;
}

/** The report of a command that failed on these errors, with no defects. */
export function failure(errors: OpError[]): Report {
  return { ok: false, errors, defects: [] };
}

/** A file that cannot be had, which no operation causes: its error has no operation's index. */
export function fileError(code: ErrorCode, file: string, facts?: Facts): Report {
  return failure([{ code, index: -1, field: "file", found: file, ...(facts ? { facts } : {}) }]);
}

/** Errors given a source, those that have none yet. */
function sourced(errors: OpError[], source: (e: OpError) => string): OpError[] {
  return errors.map((e) => (e.source !== undefined ? e : { ...e, source: source(e) }));
}

/** True for an error the system raised, such as a file that cannot be read: it carries a code. */
function isSystemError(e: unknown): boolean {
  return e instanceof Error && "code" in e;
}

/**
 * Reads and validates a diagram file. A problem of its text is already in the file; one of reading it is the
 * command's, and gets its source from the caller.
 */
export function loadDiagram(file: string, setting: Set<string> = new Set()): Diagram | Report {
  if (!existsSync(file)) {
    return fileError("file-not-found", file);
  }
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (e) {
    // A file the system cannot read is the file's problem; any other error is grafical's own, and goes on.
    if (!isSystemError(e)) throw e;
    return fileError("file-unreadable", file);
  }
  const inFile = (errors: OpError[]) => failure(sourced(errors, () => IN_FILE));
  const d = readDiagram(text);
  if (Array.isArray(d)) return inFile(d);
  const marks = loadMarks(file, d, setting);
  if (marks.length > 0) return inFile(marks);
  const styles = loadStyles(file, stylesheetRefs(d, []));
  if (styles !== undefined) return inFile(styles.errors);
  // The file is read before its stylesheet, so a weight level is checked here (specs/decisions, "Edge weights").
  const weights = unknownWeights(d);
  if (weights.length > 0) return inFile(weights);
  // A style the diagram marks may be its stylesheet's (specs/decisions, "Styles set spacing as CSS does, and a later style wins").
  const styles2 = unknownStyles(d);
  return styles2.length > 0 ? inFile(styles2) : d;
}

/**
 * Reads the stylesheets a diagram names, relative to its folder, and hands them
 * to layout (specs/decisions, "A stylesheet is a .grafical file, and the built-in ones form a library"). Returns a report for the first one that is missing or wrong,
 * its errors with the source and the operation's index `sourceOf` gives the stylesheet. A style that is not a valid
 * name is left for the model to refuse.
 */
export function loadStyles(
  file: string,
  refs: string[],
  sourceOf?: (ref: string) => { source: string; index: number },
): Report | undefined {
  const of = (ref: string, r: Report) =>
    sourceOf === undefined ? r : failure(r.errors.map((e) => ({ ...e, ...sourceOf(ref) })));
  for (const ref of refs) {
    if (stylesheetProblem(ref, LOADED.builtIn) !== undefined) continue;
    const path = resolve(dirname(file), ref);
    if (!existsSync(path)) {
      return of(ref, fileError("style-not-found", path));
    }
    const theme = parseStylesheet(readFileSync(path, "utf8"), ref);
    if (Array.isArray(theme)) return of(ref, failure(theme));
    provideStylesheet(ref, theme);
  }
  return undefined;
}

/** True when a step returned a report, which ends the command, and not its result. */
export function isReport<T extends object>(x: T | Report): x is Report {
  return "ok" in x;
}

/** Writes a file whole or not at all: to a file beside it first, then renamed over it. */
export function writeAtomic(file: string, content: string | Uint8Array) {
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, content);
  renameSync(tmp, file);
}

/** What every write would refuse in the file as it is, or where its nodes land when it passes. */
export function checkedDiagram(d: Diagram): Landed | Report {
  const r = applyOps(d, []);
  return "errors" in r ? failure(sourced(r.errors, () => IN_FILE)) : r.landed;
}

/**
 * Checks the picture of a diagram as it is in its file, so that each defect is already in the file. With `agent`,
 * only the defects the agent can fix: engine-owned ones are the engine's to avoid, and only `check --all` reports
 * them (specs/decisions, "Defects owned by who can fix them").
 */
export function inspect(
  d: Diagram,
  scene: Scene,
  m: Measurer,
  owners: "agent" | "all" = "agent",
): Defect[] {
  const defects = check(d, scene, m).map((x) => ({ ...x, source: IN_FILE }));
  return owners === "all" ? defects : defects.filter((x) => x.owner === "agent");
}

/** A change grafical would accept: the diagram before and after it, and the picture after it. */
export interface Planned {
  base: Diagram | null;
  next: Diagram;
  m: Measurer;
  scene: Scene;
}

/**
 * The diagram a write starts from: none for a new file, which must not exist yet, or the file's diagram. A problem
 * reading it is the command's.
 */
function baseOf(file: string, op: Op, mode: WriteMode, origin: Origin): Diagram | null | Report {
  const command = () => origin.command;
  if (mode === "create") {
    return existsSync(file)
      ? failure(sourced(fileError("file-exists", file).errors, command))
      : null;
  }
  const loaded = loadDiagram(file, settingSlots([op]));
  return isReport(loaded) ? failure(sourced(loaded.errors, command)) : loaded;
}

/**
 * Applies an operation to the file's diagram in memory and checks the result, writing
 * nothing. With mode `create`, there is no file yet: the operation is diagram.set,
 * and an existing file is refused. A refusal's problems carry their sources, from `origin`.
 */
export async function plan(
  file: string,
  op: Op,
  mode: WriteMode,
  origin: Origin,
): Promise<Planned | Report> {
  const base = baseOf(file, op, mode, origin);
  if (base !== null && isReport(base)) return base;
  const named = op.op === "diagram.set" && op.stylesheet !== "-" ? op.stylesheet : undefined;
  // A stylesheet the operation names is the command's; the others are the file's.
  const styles = loadStyles(file, stylesheetRefs(base, [named]), (ref) =>
    ref === named ? { source: origin.command, index: 0 } : { source: IN_FILE, index: -1 },
  );
  if (styles !== undefined) return styles;
  const m = await createMeasurer();
  const bound = bindMarkOps(file, [op]);
  if (bound.errors.length > 0) {
    return failure(sourced(bound.errors, () => origin.command));
  }
  const a = attempt(base, bound.ops[0] as Op, origin, m);
  return isReport(a) ? a : { base, ...a, m };
}

/**
 * Applies an operation to a diagram in memory and checks the result, as a write does: the diagram it makes, or what it
 * would be refused for, each problem with its source: the command, or the file when the file already had it.
 */
export function attempt(
  base: Diagram | null,
  op: Op,
  origin: Origin,
  m: Measurer,
): Report | { next: Diagram; scene: Scene } {
  const result = applyOps(base, [op]);
  const weights = "errors" in result ? [] : unknownWeights(result.diagram);
  if ("errors" in result || weights.length > 0) {
    const errors =
      "errors" in result
        ? result.errors
        : weights.map((e) => ({ ...e, whole: true as const, stage: WEIGHTS }));
    const was = inFile(base, m);
    // An error of the whole diagram is the file's when the file already had it, else the command's. One that cannot be
    // told is no operation's: it has no index.
    return failure(
      errors.map((e) => {
        if (e.whole === undefined) return { ...e, source: origin.command };
        const s = was.error(e);
        if (s === "present") return { ...e, source: IN_FILE };
        return { ...e, index: s === "absent" ? 0 : -1, source: origin.command };
      }),
    );
  }
  const scene = layoutLanded(result.landed, m);
  const defects = check(result.diagram, scene, m).filter((x) => x.owner === "agent");
  if (defects.length > 0) {
    const was = inFile(base, m);
    return {
      ok: false,
      errors: [],
      defects: defects.map((d) => ({
        ...d,
        source: was.defect(d) === "present" ? IN_FILE : origin.command,
      })),
      kinds: kindsOf(result.diagram),
    };
  }
  return { next: result.diagram, scene };
}

/** Whether a write makes a new file, as diagram set does with no file yet, or changes the file there is. */
export type WriteMode = "create" | "change";

/** What each id of a diagram names, by the key its facts take: layer, node, group, lane, edge, wall or column. */
export function kindsOf(d: Diagram): Map<string, string> {
  const sorts: [string, { id: string }[] | undefined][] = [
    ["layer", d.layers],
    ["node", everyNode(d)],
    ["group", d.groups],
    ["lane", d.lanes],
    ["wall", d.walls],
    ["column", d.columns],
    ["edge", d.edges],
    ["text", d.texts],
  ];
  const out = new Map<string, string>();
  for (const [kind, list] of sorts) for (const x of list ?? []) out.set(x.id, kind);
  return out;
}
