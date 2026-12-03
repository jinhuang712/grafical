import type { OpError } from "../../core/errors.ts";
import { DIAGRAM_ATTRIBUTES, type DIAGRAM_FIELDS } from "../../objects/diagram.ts";
import { stylesheetProblem } from "../../objects/file/fields.ts";
import { RESET } from "../../objects/file/words.ts";
import { among } from "../../objects/members.ts";
import type { OpOf } from "../ops.ts";
import { badStyle } from "./edge.ts";
import { orNone, type State, touch } from "./shared.ts";
import { isStyleErrors, markStyles } from "./style.ts";

/** The name of one of the diagram's attributes in the model. */
type DiagramKey = keyof typeof DIAGRAM_FIELDS;

/** Names a fact of the diagram that changed. */
type Said = (id: string) => void;

/** The diagram's attributes that each set a value or take it back, and the fact each names when it changes. */
const PLAIN: readonly (readonly [readonly DiagramKey[], string])[] = [
  [["subtitle"], "subtitle"],
  [["caption"], "caption"],
  [["stylesheet"], "stylesheet"],
  [["sizing"], "sizing"],
  [DIAGRAM_ATTRIBUTES.own, "style"],
  [["lines"], "lines"],
  [["legendRun", "legendPlace", "legendFrame"], "legend"],
];

/** The diagram's title, its styles, and the attributes that each set a value or take it back. */
function diagramFacts(s: State, op: OpOf<"diagram.set">, i: number, said: Said): OpError[] {
  const d = s.d;
  if (op.title !== undefined) {
    d.title = op.title;
    said("title");
  }
  const sheet = op.stylesheet === undefined ? undefined : orNone(op.stylesheet);
  const problem = sheet === undefined ? undefined : stylesheetProblem(sheet, s.themes.builtIn);
  if (problem !== undefined) {
    return [badStyle(sheet as string, problem, s.themes.builtIn, i, "stylesheet")];
  }
  if (op.style !== undefined) {
    const styles = markStyles(s, op.style, d.style, i);
    if (isStyleErrors(styles)) return styles;
    if (styles === undefined) delete d.style;
    else d.style = styles;
    touch(s, "style");
  }
  for (const [keys, fact] of PLAIN) {
    if (DIAGRAM_ATTRIBUTES.put(d, op, keys, among(d), i).changed) said(fact);
  }
  return [];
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
  const errors = diagramFacts(s, op, i, said);
  if (errors.length > 0) return errors;
  diagramTitleAt(s, op);
  return [];
}
