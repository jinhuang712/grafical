// The off-tool audit (hypothesis H4): Bash commands that draw by other means than the arm's own
// tool (specs/benchmark.md).

import { bashCommand, type TranscriptEvent, toolUses } from "./transcript.ts";

/** A command may start with `sudo`, `time` or a variable assignment before the program. */
const PREFIX = String.raw`^(?:sudo\s+|time\s+|\w+=\S*\s+)*`;
/** Programs that only draw. */
const DRAWING_PROGRAM = new RegExp(
  `${PREFIX}(dot|neato|fdp|twopi|circo|rsvg-convert|convert|magick|inkscape|mmdc|d2|plantuml)(?:\\s|$)`,
);
/** General interpreters: they draw only when the command names a picture or a drawing library. */
const INTERPRETER = new RegExp(`${PREFIX}(python3?|node|nodejs|deno|bun|ruby|perl|java)(?:\\s|$)`);
const DRAWING_WORD =
  /\b(?:draw\w*|png|svg|pdf|matplotlib|pyplot|graphviz|pydot|networkx|PIL|cairo\w*|svgwrite|drawsvg|turtle|plotly|reportlab|canvas)\b/i;
const PICTURE_OUT = /(?:>>?|\btee\s+(?:-a\s+)?|\s-o\s*|--output[ =])\s*\S*\.(?:svg|png)\b/i;
const COORDINATES = /<svg|viewBox|\b(?:x|y|cx|cy|x1|x2|y1|y2|width|height)\s*=\s*["']?\d/;

/**
 * Whether a Bash command draws by other means than the arm's own tool: it writes
 * a .svg or .png, runs a drawing program, runs an interpreter on something that
 * names a picture or a drawing library, or writes coordinates. A part that starts
 * with the arm's tool is never counted, so `grafical render --png` is fine. An
 * interpreter that only edits a file draws nothing, and is not counted.
 */
export function offToolCommand(command: string, own = "grafical"): boolean {
  for (const part of command.split(/&&|\|\||;|\n/)) {
    if (new RegExp(`^\\s*${own}\\s`).test(part)) continue;
    if (PICTURE_OUT.test(part) || COORDINATES.test(part)) return true;
    for (const piece of part.split("|")) {
      const p = piece.trim();
      if (DRAWING_PROGRAM.test(p)) return true;
      if (INTERPRETER.test(p) && DRAWING_WORD.test(part)) return true;
    }
  }
  return false;
}

/** How many Bash calls of a step draw by other means than the arm's own tool. */
export function offToolCount(events: TranscriptEvent[], own = "grafical"): number {
  return toolUses(events).filter((t) => {
    const command = bashCommand(t);
    return command !== undefined && offToolCommand(command, own);
  }).length;
}
