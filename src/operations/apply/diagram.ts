import type { OpError } from "../../core/errors.ts";
import { DIAGRAM_ATTRIBUTES, type Diagram } from "../../objects/diagram.ts";
import { stylesheetProblem } from "../../objects/file/fields.ts";
import { RESET } from "../../objects/file/words.ts";
import type { OpOf } from "../ops.ts";
import { badStyle } from "./edge.ts";
import { type State, touch } from "./shared.ts";
import { isStyleErrors, markStyles, ownOf } from "./style.ts";

/** Names a fact of the diagram that changed. */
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
    const errors = diagramStylesheet(d, op.stylesheet, s.themes.builtIn, i);
    if (errors.length > 0) return errors;
    said("stylesheet");
  }
  if (op.sizing !== undefined) {
    if (op.sizing === "fixed") d.sizing = "fixed";
    else delete d.sizing;
    said("sizing");
  }
  if (op.style !== undefined) {
    const styles = markStyles(s, op.style, d.style, i);
    if (isStyleErrors(styles)) return styles;
    if (styles === undefined) delete d.style;
    else d.style = styles;
    touch(s, "style");
  }
  ownOf(s, DIAGRAM_ATTRIBUTES.own, d, "style", op);
  if (op.lines !== undefined) {
    if (op.lines === "round") d.lines = "round";
    else delete d.lines;
    touch(s, "lines");
  }
  return [];
}

/** The stylesheet the diagram uses, or none with `-`: a built-in one or a .grafical file. */
function diagramStylesheet(
  d: Diagram,
  stylesheet: string,
  builtIn: readonly string[],
  i: number,
): OpError[] {
  if (stylesheet === RESET) {
    delete d.stylesheet;
    return [];
  }
  const problem = stylesheetProblem(stylesheet, builtIn);
  if (problem !== undefined) return [badStyle(stylesheet, problem, builtIn, i, "stylesheet")];
  d.stylesheet = stylesheet;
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
  if (op.titleAt === RESET) {
    delete d.titleAt;
    delete d.titleSide;
  } else {
    d.titleAt = op.titleAt === undefined ? (d.titleAt ?? 0) : Number(op.titleAt);
    d.titleSide = titleSide(op.titleSide, d.titleSide);
  }
  touch(s, "title");
}

/** The side the title sits on: the one given, the top for `-`, or the one it had when none is given. */
function titleSide(given: string | undefined, had: "top" | "bottom" | undefined): "top" | "bottom" {
  if (given === undefined) return had ?? "top";
  if (given === RESET) return "top";
  return given as "top" | "bottom";
}

/** Sets the diagram's own facts, and names each that changed. */
export function diagramSet(s: State, op: OpOf<"diagram.set">, i: number): OpError[] {
  return setDiagram(s, op, i, (id) => touch(s, id));
}

/** Sets the facts of a diagram this operation makes, which names nothing it changed but what follows its making. */
export function makeDiagram(s: State, op: OpOf<"diagram.set">, i: number): OpError[] {
  return setDiagram(s, op, i, () => {});
}

/** The diagram's own facts; `said` names a fact that changed. */
function setDiagram(s: State, op: OpOf<"diagram.set">, i: number, said: Said): OpError[] {
  diagramWords(s.d, op, said);
  const errors = diagramLook(s, op, i, said);
  if (errors.length > 0) return errors;
  diagramLegend(s, op);
  diagramTitleAt(s, op);
  return [];
}
