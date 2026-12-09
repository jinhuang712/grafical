// The commands that are no noun's: show, diff, check, render, view, guide and library (CLI.md), each added to the
// command line with its action.

import { basename, dirname, join } from "node:path";
import type { Command } from "commander";
import { drawingText } from "../check/drawing.ts";
import { record } from "../core/records.ts";
import type { Diagram } from "../objects/diagram.ts";
import { closest } from "../objects/file/suggest.ts";
import { diffDiagrams } from "../operations/diff/index.ts";
import type { Disk } from "../pipeline/disk.ts";
import { isReport, loadDiagram } from "../pipeline/pipeline.ts";
import { checkFile, drawingOf, type Pictures, renderFile } from "../pipeline/read.ts";
import { THEMES } from "../theme/themes.ts";
import type { Answer } from "./answer.ts";
import type { Context } from "./context.ts";
import { atRevision, commandLines } from "./diff.ts";
import { GUIDES, guideList, guideNamed } from "./guides.ts";
import type { Opts } from "./nouns/shared.ts";
import { diagramJson, showDiagram, showObject } from "./show.ts";
import { formatOf, type Speaker, usage } from "./speaker.ts";
import { startViewer } from "./view.ts";
import { openWindow, windowSize } from "./view-window.ts";
import { blocks, refused } from "./write.ts";

/** The lowest and the highest scale a PNG is rendered at. */
const SCALE = { min: 1, max: 4 };
/** The highest port number there is. */
const MAX_PORT = 65535;
/** How many likely guides a misspelt guide's name is given. */
const GUIDES_LIKELY = 2;

/** The path a render writes beside the file, without its extension. */
function renderName(file: string): string {
  const base = basename(file).replace(/\.grafical$/, "");
  return join(dirname(file), base);
}

/** A text's lines, without the last line's end. */
const lines = (text: string) => text.replace(/\n$/, "").split("\n");

/** What show prints of a diagram that loaded: one object, how it is drawn, or the whole diagram. */
async function showBody(d: Diagram, id: string | undefined, opts: Opts): Promise<Answer> {
  if (id !== undefined) {
    const text = showObject(d, id);
    if (text === undefined) throw usage("unknown-command", { found: id });
    return { outcome: "OK", body: { name: "object", lines: lines(text), json: lines(text) } };
  }
  if (opts.drawn === true) {
    const dr = await drawingOf(d);
    // The composition is what the warnings are read from, not a fact of the drawing.
    const data = JSON.parse(JSON.stringify(dr, (k, v) => (k === "composition" ? undefined : v)));
    return { outcome: "OK", body: { name: "drawing", lines: lines(drawingText(dr)), json: data } };
  }
  return {
    outcome: "OK",
    body: { name: "diagram", lines: lines(showDiagram(d)), json: diagramJson(d) },
  };
}

/** `show`: a compact view of a diagram, or one object and what refers to it. */
export function addShow(program: Command, json: (c: Command) => Command, io: Speaker): void {
  json(
    program
      .command("show")
      .description("print a compact view of a diagram, or one object and what refers to it")
      .argument("<file>")
      .argument("[id]", "an object: its facts and what refers to it")
      .option("--drawn", "how it is drawn: each node, edge and group, as facts and counts"),
  ).action(async (file: string, id: string | undefined, opts: Opts) => {
    const d = loadDiagram(io.disk, file);
    if (isReport(d)) io.say(refused(d), formatOf(opts));
    else io.say(await showBody(d, id, opts), formatOf(opts));
  });
}

/** `diff`: the changes since a revision, as command lines; git runs in the run's folder with its environment. */
export function addDiff(
  program: Command,
  json: (c: Command) => Command,
  io: Speaker,
  ctx: Context,
): void {
  json(
    program
      .command("diff")
      .description("changes since a revision, as command lines")
      .argument("<file>")
      .argument("[rev]", "a git revision", "HEAD"),
  ).action((file: string, rev: string, opts: Opts) => {
    const now = loadDiagram(io.disk, file);
    if (isReport(now)) {
      io.say(refused(now), formatOf(opts));
      return;
    }
    const was = atRevision(file, rev, ctx);
    if (was !== null && isReport(was)) {
      io.say(refused(was), formatOf(opts));
      return;
    }
    const found = commandLines(diffDiagrams(was, now), file, program);
    if (opts.json === true) {
      io.out(`${JSON.stringify({ outcome: "OK", commands: found })}\n`);
    } else {
      io.out(found.length > 0 ? `${found.join("\n")}\n` : "# no changes\n");
    }
  });
}

/** What check answers of a diagram that loaded: its defects, refused when it has any, its warnings and its counts. */
async function checkAnswer(d: Diagram, opts: Opts): Promise<Answer> {
  const c = await checkFile(d, opts.all === true ? "all" : "agent");
  if (isReport(c)) return refused(c);
  return {
    outcome: c.report.ok ? "OK" : "REFUSED",
    counts: c.counts,
    problems: blocks(c.report),
  };
}

/** `check`: the defects the agent can fix, the warnings, and the counts. */
export function addCheck(program: Command, json: (c: Command) => Command, io: Speaker): void {
  json(
    program
      .command("check")
      .description("the defects you can fix, the warnings, and the counts")
      .argument("<file>")
      .option("--all", "also report engine-owned defects, which are engine bugs"),
  ).action(async (file: string, opts: Opts) => {
    const d = loadDiagram(io.disk, file);
    if (isReport(d)) io.say(refused(d), formatOf(opts));
    else io.say(await checkAnswer(d, opts), formatOf(opts));
  });
}

/** The pictures the options ask for, both when they name neither: each at the path given, or beside the file. */
function picturesOf(file: string, opts: Opts): Pictures {
  const both = opts.svg === undefined && opts.png === undefined;
  const at = (given: unknown, ext: string) =>
    typeof given === "string" ? given : `${renderName(file)}.${ext}`;
  return {
    ...(both || opts.svg !== undefined ? { svg: at(opts.svg, "svg") } : {}),
    ...(both || opts.png !== undefined ? { png: at(opts.png, "png") } : {}),
  };
}

/** What render answers of a diagram that loaded: refused with its defects, or the files it wrote. */
async function renderAnswer(
  disk: Disk,
  file: string,
  d: Diagram,
  scale: number,
  opts: Opts,
): Promise<Answer> {
  const r = await renderFile(disk, d, picturesOf(file, opts), scale);
  if (isReport(r)) return refused(r);
  return { outcome: "OK", files: r.files, counts: r.counts, problems: blocks(r.report) };
}

/** `render`: write the SVG and the PNG. */
export function addRender(program: Command, json: (c: Command) => Command, io: Speaker): void {
  json(
    program
      .command("render")
      .description("write SVG and PNG")
      .argument("<file>")
      .option("--svg [out]", "write only the SVG: to <out>, or beside the file")
      .option("--png [out]", "write only the PNG: to <out>, or beside the file")
      .option("--scale <n>", `PNG scale, ${SCALE.min} to ${SCALE.max}`, "2"),
  ).action(async (file: string, opts: Opts) => {
    const scale = Number(opts.scale);
    if (!Number.isFinite(scale) || scale < SCALE.min || scale > SCALE.max) {
      throw usage("bad-scale", { field: "--scale", found: String(opts.scale) }, { ...SCALE });
    }
    const d = loadDiagram(io.disk, file);
    if (isReport(d)) io.say(refused(d), formatOf(opts));
    else io.say(await renderAnswer(io.disk, file, d, scale, opts), formatOf(opts));
  });
}

/** `view`: a live window, redrawn on every change, open until the process is stopped. */
export function addView(program: Command, io: Speaker): void {
  program
    .command("view")
    .description("a live window, redrawn on every change")
    .argument("<file>")
    .option("--port <n>", "the local port to serve on; default: a free one")
    .option("--no-open", "print the address instead of opening a window")
    .action(async (file: string, opts: Opts) => {
      const port = Number(opts.port ?? 0);
      if (!Number.isInteger(port) || port < 0 || port > MAX_PORT) {
        throw usage(
          "bad-port",
          { field: "--port", found: String(opts.port) },
          { min: 0, max: MAX_PORT },
        );
      }
      // The file need not exist yet: the window can open before the agent starts drawing.
      if (!io.disk.exists(dirname(file))) {
        throw usage("no-folder", { field: "file", found: dirname(file) });
      }
      const viewer = await startViewer(io.disk, file, port);
      io.say(
        { outcome: "OK", body: { name: "address", lines: [viewer.url], json: viewer.url } },
        "text",
      );
      if (opts.open !== false) openWindow(viewer.url, windowSize(viewer.size()));
      await new Promise<void>((resolve) => {
        process.once("SIGINT", resolve);
        process.once("SIGTERM", resolve);
      });
      await viewer.close();
    });
}

/**
 * `guide`: best practice apart from the help, for an agent that wants it (DECISIONS.md, "Help for the tool, guides
 * for best practice").
 */
export function addGuide(program: Command, io: Speaker): void {
  program
    .command("guide")
    .description("how common kinds of diagram are usually drawn, if you want it")
    .argument("[name]", "a guide; without one, the list of them")
    .action((name: string | undefined) => {
      if (name === undefined) {
        io.out(`${guideList()}\n`);
        return;
      }
      const guide = guideNamed(name);
      if (guide === undefined) {
        throw usage(
          "unknown-guide",
          { found: name },
          { likely: closest(name, Object.keys(GUIDES), GUIDES_LIKELY) },
        );
      }
      io.out(`${guide.text}\n`);
    });
}

/** `library`: the built-in stylesheets a diagram may name, or those whose name or look holds a word. */
export function addLibrary(program: Command, io: Speaker): void {
  program
    .command("library")
    .description(
      "the built-in stylesheets a diagram may name, or those whose name or look holds a word",
    )
    .argument("[word]", "a word to search for")
    .action((word: string | undefined) => {
      const w = word?.toLowerCase();
      const found = Object.values(THEMES).filter(
        (t) => w === undefined || `${t.name} ${t.about ?? ""}`.toLowerCase().includes(w),
      );
      const lines = found.map((t) => record("stylesheet", { name: t.name, about: t.about ?? "-" }));
      const data = found.map((t) => ({ name: t.name, about: t.about ?? "-" }));
      io.say({ outcome: "OK", body: { name: "stylesheets", lines, json: data } }, "text");
    });
}
