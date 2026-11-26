import type { Diagram } from "../../objects/diagram.ts";
import { OWN_KEYS } from "../../objects/file/style-attributes.ts";
import { RESET } from "../../objects/file/words.ts";
import { withoutStepped } from "../../objects/places.ts";
import type { Op } from "../ops.ts";
import type { Ctx } from "./context.ts";
import { joined, ownFlags, same, str } from "./shared.ts";

/** The first command of a diagram built from nothing, and `after` as that command leaves it. */
export function diagramCreated(after: Diagram): { created: Op; empty: Diagram } {
  const created: Op = {
    op: "diagram.set",
    title: after.title,
    ...(after.sizing === "fixed" ? { sizing: "fixed" } : {}),
    ...(after.stylesheet === undefined ? {} : { stylesheet: after.stylesheet }),
    ...(after.subtitle === undefined ? {} : { subtitle: after.subtitle }),
    ...(after.caption === undefined ? {} : { caption: after.caption }),
  };
  // Only what the first command makes: every other fact is said by a command of its own.
  const empty = withoutStepped({ ...after, layers: [], edges: [] });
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
  for (const k of OWN_KEYS.diagram) delete empty[k];
  return { created, empty };
}
/** The commands for what changed of the diagram's words, its lines and where its title sits. */
function diagramWords(ops: Op[], b: Diagram, a: Diagram): void {
  if (a.title !== b.title) ops.push({ op: "diagram.set", title: a.title });
  if (a.subtitle !== b.subtitle) ops.push({ op: "diagram.set", subtitle: str(a.subtitle) });
  if (a.caption !== b.caption) ops.push({ op: "diagram.set", caption: str(a.caption) });
  if (a.lines !== b.lines) ops.push({ op: "diagram.set", lines: a.lines ?? "square" });
  if (a.titleAt !== b.titleAt || a.titleSide !== b.titleSide) {
    ops.push(
      a.titleAt === undefined
        ? { op: "diagram.set", titleAt: RESET }
        : { op: "diagram.set", titleAt: String(a.titleAt), titleSide: a.titleSide ?? "top" },
    );
  }
}

/** The commands for what changed of the legend's run, place and frame. */
function diagramLegend(ops: Op[], b: Diagram, a: Diagram): void {
  if (a.legendRun !== b.legendRun) {
    ops.push({ op: "diagram.set", legendRun: a.legendRun ?? RESET });
  }
  if (a.legendPlace !== b.legendPlace) {
    ops.push({ op: "diagram.set", legendPlace: a.legendPlace ?? RESET });
  }
  if (a.legendFrame !== b.legendFrame) {
    ops.push({ op: "diagram.set", legendFrame: a.legendFrame === true ? "on" : RESET });
  }
}

/** The commands for what changed of the diagram's sizing and stylesheet. */
function diagramPage(ops: Op[], b: Diagram, a: Diagram): void {
  if ((a.sizing ?? "auto") !== (b.sizing ?? "auto")) {
    ops.push({ op: "diagram.set", sizing: a.sizing ?? "auto" });
  }
  if (a.stylesheet !== b.stylesheet) ops.push({ op: "diagram.set", stylesheet: str(a.stylesheet) });
}

/** Says what changed of the diagram's settings (step 1). */
export function diagramSettings(cx: Ctx): void {
  const { b, a, ops } = cx;
  // 1. Diagram settings.
  diagramWords(ops, b, a);
  diagramLegend(ops, b, a);
  diagramPage(ops, b, a);
}

/** Says what changed of the styles the diagram marks and the look it holds itself. */
export function diagramStyled(cx: Ctx): void {
  const { b, a, ops } = cx;
  if (!same(b.style, a.style)) ops.push({ op: "diagram.set", style: joined(a.style) });
  const diagramOwn = ownFlags("diagram", b, a);
  if (Object.keys(diagramOwn).length > 0) ops.push({ op: "diagram.set", ...diagramOwn });
}
