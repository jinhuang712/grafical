import { DIAGRAM_ATTRIBUTES, type DIAGRAM_FIELDS, type Diagram } from "../../objects/diagram.ts";
import { RESET } from "../../objects/file/words.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";

/** The name of one of the diagram's attributes in the model. */
type DiagramKey = keyof typeof DIAGRAM_FIELDS;

/** The first command of a diagram built from nothing, and `after` as that command leaves it. */
export function diagramCreated(after: Diagram): { created: Op; empty: Diagram } {
  const created: Op = {
    op: "diagram.set",
    title: after.title,
    ...DIAGRAM_ATTRIBUTES.changes(undefined, after, [
      "sizing",
      "stylesheet",
      "subtitle",
      "caption",
    ]),
  };
  // Only what the first command makes: every other fact is said by a command of its own.
  const empty: Diagram = { ...after, layers: [], edges: [] };
  delete empty.nodes;
  delete empty.types;
  delete empty.styles;
  delete empty.lines;
  delete empty.titleAt;
  delete empty.titleSide;
  delete empty.legendRun;
  delete empty.legendPlace;
  delete empty.legendFrame;
  delete empty.groups;
  delete empty.lanes;
  delete empty.walls;
  delete empty.columns;
  delete empty.notes;
  delete empty.texts;
  delete empty.legend;
  delete empty.style;
  for (const k of DIAGRAM_ATTRIBUTES.own) delete empty[k];
  return { created, empty };
}
/** The command for each of the diagram's attributes `keys` names that changed, one each in that order. */
function each(ops: Op[], [b, a]: [Diagram, Diagram], keys: readonly DiagramKey[]): void {
  for (const k of keys) {
    const changed = DIAGRAM_ATTRIBUTES.changes(b, a, [k]);
    if (Object.keys(changed).length > 0) ops.push({ op: "diagram.set", ...changed });
  }
}

/** The commands for what changed of the diagram's words, its lines and where its title sits. */
function diagramWords(ops: Op[], b: Diagram, a: Diagram): void {
  if (a.title !== b.title) ops.push({ op: "diagram.set", title: a.title });
  each(ops, [b, a], ["subtitle", "caption", "lines"]);
  if (a.titleAt !== b.titleAt || a.titleSide !== b.titleSide) {
    ops.push(
      a.titleAt === undefined
        ? { op: "diagram.set", titleAt: RESET }
        : { op: "diagram.set", titleAt: String(a.titleAt), titleSide: a.titleSide ?? "top" },
    );
  }
}

/** Says what changed of the diagram's settings (step 1): its words, the legend's run, place and frame, its page. */
export function diagramSettings(cx: Ctx): void {
  const { b, a, ops } = cx;
  // 1. Diagram settings.
  diagramWords(ops, b, a);
  each(ops, [b, a], ["legendRun", "legendPlace", "legendFrame", "sizing", "stylesheet"]);
}

/** Says what changed of the styles the diagram marks and the look it holds itself. */
export function diagramStyled(cx: Ctx): void {
  const { b, a, ops } = cx;
  // A diagram's command is never joined to the one before it, so its styles and its own look are two.
  const { style, ...own } = DIAGRAM_ATTRIBUTES.changes(b, a, "looks");
  if (style !== undefined) ops.push({ op: "diagram.set", style });
  if (Object.keys(own).length > 0) ops.push({ op: "diagram.set", ...own });
}
