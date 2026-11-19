import type { OpError } from "../../errors.ts";
import { stylesheetProblem } from "../../theme/themes.ts";
import { RESET } from "../file/words.ts";
import type { Diagram } from "../objects/diagram.ts";
import type { OpOf } from "../ops.ts";
import { badStyle } from "./edge.ts";
import { type State, touch } from "./shared.ts";
import { isStyleErrors, markStyles, ownOf } from "./style.ts";

type Said = (id: string) => void;

/** The diagram's title, subtitle and caption. */
function diagramWords(d: Diagram, op: OpOf<"diagram.set">, said: Said) {
  if (op.title !== undefined) {
    d.title = op.title;
    said("title");
  }
  for (const field of ["subtitle", "caption"] as const) {
    const v = op[field];
    if (v === undefined) continue;
    if (v === RESET) delete d[field];
    else d[field] = v;
    said(field);
  }
}

/** The diagram's stylesheet, sizing, styles, own paint and lines. */
function diagramLook(s: State, op: OpOf<"diagram.set">, i: number, said: Said): OpError[] {
  const d = s.d;
  if (op.stylesheet !== undefined) {
    if (op.stylesheet === RESET) delete d.stylesheet;
    else {
      const problem = stylesheetProblem(op.stylesheet);
      if (problem !== undefined) return [badStyle(op.stylesheet, problem, i, "stylesheet")];
      d.stylesheet = op.stylesheet;
    }
    said("stylesheet");
  }
  if (op.sizing !== undefined) {
    if (op.sizing === "fixed") d.sizing = "fixed";
    else delete d.sizing;
    said("sizing");
  }
  if (op.style !== undefined) {
    const styles = markStyles(d, op.style, d.style, i);
    if (isStyleErrors(styles)) return styles;
    if (styles === undefined) delete d.style;
    else d.style = styles;
    touch(s, "style");
  }
  ownOf(s, "diagram", d, "style", op);
  if (op.lines !== undefined) {
    if (op.lines === "round") d.lines = "round";
    else delete d.lines;
    touch(s, "lines");
  }
  return [];
}

/** How the legend runs, where it sits and whether it has a frame. */
function diagramLegend(s: State, op: OpOf<"diagram.set">) {
  const d = s.d;
  if (op.legendRun !== undefined) {
    if (op.legendRun === "across" || op.legendRun === "down") d.legendRun = op.legendRun;
    else delete d.legendRun;
    touch(s, "legend");
  }
  if (op.legendPlace !== undefined) {
    if (op.legendPlace === "under-title" || op.legendPlace === "under-picture") {
      d.legendPlace = op.legendPlace;
    } else delete d.legendPlace;
    touch(s, "legend");
  }
  if (op.legendFrame !== undefined) {
    if (op.legendFrame === "on") d.legendFrame = true;
    else delete d.legendFrame;
    touch(s, "legend");
  }
}

/** Where the title sits: along its side and on which. */
function diagramTitleAt(s: State, op: OpOf<"diagram.set">) {
  const d = s.d;
  if (op.titleAt === undefined && op.titleSide === undefined) return;
  if (op.titleAt === RESET) delete d.titleAt;
  else {
    const at = op.titleAt === undefined ? (d.titleAt?.at ?? 0) : Number(op.titleAt);
    const side =
      op.titleSide === undefined
        ? (d.titleAt?.side ?? "top")
        : op.titleSide === RESET
          ? "top"
          : (op.titleSide as "top" | "bottom");
    d.titleAt = { at, side };
  }
  touch(s, "title");
}

/** The diagram's own facts. A diagram made by this operation names nothing it changed but what follows its making. */
export function diagramSet(s: State, op: OpOf<"diagram.set">, i: number, made = false): OpError[] {
  const said: Said = (id) => {
    if (!made) touch(s, id);
  };
  diagramWords(s.d, op, said);
  const errors = diagramLook(s, op, i, said);
  if (errors.length > 0) return errors;
  diagramLegend(s, op);
  diagramTitleAt(s, op);
  return [];
}
