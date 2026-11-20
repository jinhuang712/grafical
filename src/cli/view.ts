// `grafical view <file>`: the diagram as it is now, in a window, redrawn within a
// moment of every change to the file or its stylesheet, from any process
// (specs/decisions, "A viewer that only shows"). It shows; it never edits. The parts that changed are marked
// for a moment by nodes laid over the picture, so the SVG stays the same bytes
// that `render` writes. A side panel lists each change as operations, taken from
// `grafical diff` between the last good file and the new one (specs/decisions, "Git as the history").

import { spawn } from "node:child_process";
import { existsSync, readFileSync, watch } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { basename, dirname } from "node:path";
import { drawing } from "../check/drawing.ts";
import type { Rect } from "../core/geometry.ts";
import { layout } from "../layout/index.ts";
import type { Diagram } from "../objects/diagram.ts";
import { STYLESHEET_SUFFIX } from "../objects/file/fields.ts";
import { everyNode } from "../objects/node.ts";
import { diffDiagrams } from "../operations/diff/index.ts";
import type { Op } from "../operations/ops.ts";
import { inspect, isReport, kindsOf, loadDiagram, type Report } from "../pipeline/pipeline.ts";
import { renderSvg } from "../render/index.ts";
import type { Scene, SceneEdge, SceneNode } from "../scene/index.ts";
import { FONT_FILES } from "../text/fonts.ts";
import { createMeasurer } from "../text/index.ts";
import type { FontFace, Measurer } from "../text/types.ts";
import { answerText } from "./answer.ts";
import { BARS, MIN_WINDOW, page, SIDE } from "./view-page.ts";
import { blocks, refused } from "./write.ts";

/** An answer's lines as the window lists them: without its word and without the blank lines between blocks. */
const shown = (text: string) =>
  text
    .split("\n")
    .slice(1)
    .filter((l) => l.trim() !== "");

/** What the page shows: the picture, what changed, and the problems. */
export interface Frame {
  svg: string;
  width: number;
  height: number;
  /** Boxes around the parts that changed since the last frame. */
  changed: Rect[];
  /** Errors, defects and the counts, one per line. */
  problems: string[];
  /** The picture is the last good one: the file cannot be drawn right now. */
  stale: boolean;
  /** What happened since the last frame, for the list of changes. */
  event?: ViewEvent;
}

/** One entry in the list of changes. */
export interface ViewEvent {
  /** ISO time. */
  at: string;
  kind: "open" | "change" | "error";
  lines: string[];
}

/**
 * One operation in a few words, for people: `node add search "search-api" in
 * services`, `edge add bff → search "query"`, `lane join webteam search`.
 * Places within a layer are left out.
 */
export function describeOp(op: Op): string {
  const o = op as unknown as Record<string, unknown>;
  const [noun, verb] = String(o.op).split(".");
  const words = [noun as string, `--${verb}`];
  const say = (v: unknown) => {
    const text = Array.isArray(v) ? v.join(",") : String(v);
    return /^[^\s"]+$/.test(text) ? text : JSON.stringify(text);
  };
  for (const [key, v] of Object.entries(o)) {
    // The command line reads a mark file's hash itself.
    if (key === "op" || key === "sha256" || v === undefined || v === false) continue;
    if (key === "ids" || key === "id") {
      words.push(say(v));
      continue;
    }
    const flag = `--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
    words.push(v === true ? flag : `${flag} ${say(v)}`);
  }
  return words.join(" ");
}

const nodeCount = (d: Diagram) => everyNode(d).length;

/** How far the box that marks a changed edge reaches past its route, in px. */
const MARK_PAD = 4;

function bounds(points: { x: number; y: number }[], pad: number): Rect {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x0 = Math.min(...xs) - pad;
  const y0 = Math.min(...ys) - pad;
  return { x: x0, y: y0, w: Math.max(...xs) + pad - x0, h: Math.max(...ys) + pad - y0 };
}

/** The words of texts, as one string. */
const words = (texts: { runs: { text: string }[] }[]) =>
  texts.map((t) => t.runs.map((r) => r.text).join("")).join("\n");

/** True when a node is new, or its size, words, kind or look changed. */
function nodeChanged(was: SceneNode | undefined, n: SceneNode): boolean {
  if (was === undefined) return true;
  const resized = was.rect.w !== n.rect.w || was.rect.h !== n.rect.h;
  return (
    resized ||
    words(was.texts) !== words(n.texts) ||
    was.kind !== n.kind ||
    JSON.stringify(was.look) !== JSON.stringify(n.look)
  );
}

/** True when an edge is new, or its ends, kind or label changed. */
function edgeChanged(was: SceneEdge | undefined, e: SceneEdge): boolean {
  const label = (x: SceneEdge) => (x.label === undefined ? "" : words([x.label]));
  const same =
    was !== undefined &&
    was.from === e.from &&
    was.to === e.to &&
    was.kind === e.kind &&
    label(was) === label(e);
  return !same;
}

/**
 * Boxes around what an agent changed since `before`: new nodes and edges, text
 * that changed, a node that changed size, an edge with new ends, kind or label.
 * Elements that only moved because the layout re-flowed are not marked.
 */
export function changedParts(before: Scene | undefined, after: Scene): Rect[] {
  if (before === undefined) return [];
  const nodes = new Map(before.nodes.map((n) => [n.id, n]));
  const edges = new Map(before.edges.map((e) => [e.id, e]));
  return [
    ...after.nodes.filter((n) => nodeChanged(nodes.get(n.id), n)).map((n) => n.rect),
    ...after.edges
      .filter((e) => e.points.length > 0 && edgeChanged(edges.get(e.id), e))
      .map((e) => bounds(e.points, MARK_PAD)),
  ];
}

export interface Viewer {
  url: string;
  /** The picture's size now, or undefined while there is none. */
  size(): { width: number; height: number } | undefined;
  close(): Promise<void>;
}

/** Changes kept for a window that opens later. */
const HISTORY = 200;
/** How long the file is left to settle after a file event before it is drawn again, in ms: one save can raise several. */
const SETTLE_MS = 60;
/** How long the page may keep a font, in seconds. */
const FONT_MAX_AGE = 3600;
/** The HTTP answers the server gives. */
const HTTP = { ok: 200, notFound: 404 };

/** What the viewer keeps between frames: the last good picture and diagram, the frame shown, and the changes so far. */
interface ViewState {
  scene?: Scene;
  diagram?: Diagram;
  frame: Frame;
  history: ViewEvent[];
}

/** Adds an event to the list of changes, keeping the last HISTORY of them. */
function note(state: ViewState, kind: ViewEvent["kind"], lines: string[]): ViewEvent {
  const event = { at: new Date().toISOString(), kind, lines };
  state.history.push(event);
  if (state.history.length > HISTORY) state.history.shift();
  return event;
}

/** Where the first problem's code and sentence lie among a refusal's lines: after the tag, two lines. */
const FIRST_PROBLEM = { from: 1, to: 3 };

// One save can raise several file events. A frame that shows nothing new is not
// sent, so it cannot wipe the marks of the frame before it.
const same = (a: Frame, b: Frame) =>
  a.svg === b.svg && a.stale === b.stale && a.problems.join("\n") === b.problems.join("\n");

/** The frame for a file that cannot be read: the last good picture, and what is wrong, or that the file is awaited. */
function refusedFrame(state: ViewState, file: string, r: Report): boolean {
  const before = state.frame;
  const problems = shown(answerText(refused(r)));
  state.frame = { ...state.frame, changed: [], problems, stale: true };
  const fresh = !same(before, state.frame);
  if (fresh) {
    const missing = problems.some((l) => l.includes("file-not-found"));
    // The first problem's code and its sentence, the two lines after the section's tag.
    const first = problems.slice(FIRST_PROBLEM.from, FIRST_PROBLEM.to).map((l) => l.trim());
    state.frame.event = note(
      state,
      missing ? "open" : "error",
      missing ? [`waiting for ${basename(file)}`] : first,
    );
  }
  return fresh;
}

/** The frame for a file the engine failed to draw: the last good picture, and the error. */
function brokenFrame(state: ViewState, err: unknown): boolean {
  const before = state.frame;
  // An engine bug must not stop the window: it keeps the last good picture.
  const message = err instanceof Error ? err.message : String(err);
  state.frame = {
    ...state.frame,
    changed: [],
    problems: [`ERROR cannot draw the file: ${message}`],
    stale: true,
  };
  const fresh = !same(before, state.frame);
  if (fresh) state.frame.event = note(state, "error", [`cannot draw the file: ${message}`]);
  return fresh;
}

/** The diagram laid out, with its defects and counts as the window lists them. */
function drawn(d: Diagram, m: Measurer): { next: Scene; lines: string[] } {
  const next = layout(d, m);
  const report: Report = { ok: true, errors: [], defects: inspect(d, m), kinds: kindsOf(d) };
  const counts = drawing(d, next).counts;
  return { next, lines: shown(answerText({ outcome: "OK", counts, problems: blocks(report) })) };
}

/** The frame for a file that drew: its picture, what changed and the problems, and an entry for what happened. */
function drawnFrame(state: ViewState, file: string, d: Diagram, made: ReturnType<typeof drawn>) {
  const before = state.frame;
  const { next, lines } = made;
  state.frame = {
    svg: renderSvg(next),
    width: next.width,
    height: next.height,
    changed: changedParts(state.scene, next),
    problems: lines,
    stale: false,
  };
  state.scene = next;
  const fresh = !same(before, state.frame);
  if (fresh) {
    const ops = state.diagram === undefined ? [] : diffDiagrams(state.diagram, d);
    state.frame.event =
      state.diagram === undefined
        ? note(state, "open", [`${basename(file)}: ${nodeCount(d)} nodes, ${d.edges.length} edges`])
        : note(state, "change", ops.length > 0 ? ops.map(describeOp) : ["the stylesheet changed"]);
  }
  state.diagram = d;
  return fresh;
}

/** Reads and draws the file again; true when the frame shows something new. */
function redraw(state: ViewState, file: string, m: Measurer): boolean {
  const d = loadDiagram(file);
  if (isReport(d)) return refusedFrame(state, file, d);
  let made: ReturnType<typeof drawn>;
  try {
    made = drawn(d, m);
  } catch (err) {
    return brokenFrame(state, err);
  }
  return drawnFrame(state, file, d, made);
}

/** Serves a font the page names, or nothing. */
function serveFont(path: string, res: ServerResponse): void {
  const face = path.slice("/fonts/".length) as FontFace;
  const f = FONT_FILES[face];
  if (f === undefined || !existsSync(f)) {
    res.writeHead(HTTP.notFound).end();
    return;
  }
  res.writeHead(HTTP.ok, {
    "content-type": "font/ttf",
    "cache-control": `max-age=${FONT_MAX_AGE}`,
  });
  res.end(readFileSync(f));
}

/**
 * Opens the stream of frames to a page. A page that just opened sees the picture and the changes so far, not marks
 * for changes it never saw.
 */
function serveEvents(
  state: ViewState,
  clients: Set<ServerResponse>,
  req: IncomingMessage,
  res: ServerResponse,
) {
  res.writeHead(HTTP.ok, {
    "content-type": "text/event-stream",
    "cache-control": "no-cache",
    connection: "keep-alive",
  });
  clients.add(res);
  const { event: _, ...now } = state.frame;
  res.write(`data: ${JSON.stringify({ ...now, changed: [], history: state.history })}\n\n`);
  req.on("close", () => clients.delete(res));
}

/** Serves the live view of `file` on 127.0.0.1. Port 0 picks a free one. */
export async function startViewer(file: string, port = 0): Promise<Viewer> {
  const m = await createMeasurer();
  const state: ViewState = {
    frame: { svg: "", width: 0, height: 0, changed: [], problems: [], stale: true },
    history: [],
  };
  const clients = new Set<ServerResponse>();
  const send = (res: ServerResponse) => res.write(`data: ${JSON.stringify(state.frame)}\n\n`);
  redraw(state, file, m);

  // Writes replace the file by renaming over it, so the folder is watched, not the file.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const watcher = watch(dirname(file), (_event, name) => {
    const n = name === null ? "" : String(name);
    if (n !== basename(file) && !n.endsWith(STYLESHEET_SUFFIX)) return;
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => {
      if (redraw(state, file, m)) for (const c of clients) send(c);
    }, SETTLE_MS);
  });

  const server: Server = createServer((req, res) => {
    const path = (req.url ?? "/").split("?")[0] ?? "/";
    if (path === "/") {
      res.writeHead(HTTP.ok, { "content-type": "text/html; charset=utf-8" });
      res.end(page(basename(file)));
    } else if (path === "/events") serveEvents(state, clients, req, res);
    else if (path.startsWith("/fonts/")) serveFont(path, res);
    else res.writeHead(HTTP.notFound).end();
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  const address = server.address();
  const actual = typeof address === "object" && address !== null ? address.port : port;
  return {
    url: `http://127.0.0.1:${actual}/`,
    size: () =>
      state.frame.svg ? { width: state.frame.width, height: state.frame.height } : undefined,
    close: () =>
      new Promise<void>((resolve) => {
        watcher.close();
        if (timer !== undefined) clearTimeout(timer);
        for (const c of clients) c.end();
        server.close(() => resolve());
      }),
  };
}

/** The window before there is a picture, and the screen a window fits within, a small laptop's, in px. */
const NO_PICTURE = { width: 1200, height: 860 };
const SCREEN = { width: 1440, height: 900 };

/**
 * A window that fits the picture at its own size and the list of changes beside
 * it, shrunk to fit within 1440 x 900 (a small laptop screen), and never
 * smaller than 760 x 520. Without a picture yet: 1200 x 860.
 */
export function windowSize(picture?: { width: number; height: number }): {
  width: number;
  height: number;
} {
  if (picture === undefined || picture.width <= 0) return { ...NO_PICTURE };
  const room = { width: SCREEN.width - SIDE - BARS.width, height: SCREEN.height - BARS.height };
  const scale = Math.min(1, room.width / picture.width, room.height / picture.height);
  return {
    width: Math.max(MIN_WINDOW.width, Math.round(picture.width * scale + SIDE + BARS.width)),
    height: Math.max(MIN_WINDOW.height, Math.round(picture.height * scale + BARS.height)),
  };
}

/** Opens the page in a window without browser tabs where Chrome is installed, else in the browser. */
export function openWindow(url: string, size = windowSize()): void {
  const detached = (cmd: string, args: string[]) => {
    const p = spawn(cmd, args, { detached: true, stdio: "ignore" });
    p.on("error", () => {});
    p.unref();
  };
  if (process.platform === "darwin") {
    if (existsSync("/Applications/Google Chrome.app")) {
      detached("open", [
        "-na",
        "Google Chrome",
        "--args",
        `--app=${url}`,
        `--window-size=${size.width},${size.height}`,
      ]);
    } else detached("open", [url]);
  } else if (process.platform === "win32") {
    detached("cmd", ["/c", "start", "", url]);
  } else {
    detached("sh", [
      "-c",
      `google-chrome --app='${url}' --window-size=${size.width},${size.height} || chromium --app='${url}' --window-size=${size.width},${size.height} || xdg-open '${url}'`,
    ]);
  }
}
