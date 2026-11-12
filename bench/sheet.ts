// `pnpm bench sheet`: pictures side by side on one sheet, for the owner to judge by looking.
//
//   pnpm bench sheet --out <png> [--title <text>] [--blind]
//     --row [<title>] [--note <text>] [--crop <x>,<y>,<w>,<h>] <label>=<file> ...
//     [--row ...]
//
// A cell is a `.png`, taken as drawn at scale 2, or a `.grafical`, rendered here at scale 2 as `grafical render`
// does. A row's crop is in the picture's own units (half its PNG pixels) and is the same box for every cell of the
// row; without one each cell shows its whole picture. A row's cells share one scale: as large as the sheet's width
// allows, at most 2 times. `--blind` shuffles every cell into rows of two, names them A, B, C ... and writes
// `<out>` with `.key.txt` in place of its extension, one `<letter> <label> <file>` line per cell. The sheet is drawn with the repo's own resvg and fonts.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname } from "node:path";
import { inspect, isReport, loadDiagram } from "../src/cli/pipeline.ts";
import { layout } from "../src/layout/index.ts";
import { escapeXml } from "../src/render/draw.ts";
import { renderPng, renderSvg } from "../src/render/index.ts";
import { createMeasurer, type Measurer } from "../src/text/index.ts";
import { shuffle } from "./gallery.ts";

/** x, y, width, height, in a picture's own units. */
export type Crop = [number, number, number, number];

export interface Cell {
  label: string;
  file: string;
}

export interface Row {
  title: string;
  note: string;
  crop: Crop | null;
  cells: Cell[];
}

/** What the command line asks for, with no file read yet. */
export interface SheetSpec {
  out: string;
  title: string;
  blind: boolean;
  rows: Row[];
}

/** A wrong command line (code 2) or a file that cannot be had (code 1). */
export class SheetError extends Error {
  code: 1 | 2;
  constructor(message: string, code: 1 | 2) {
    super(message);
    this.code = code;
  }
}

const USAGE =
  "usage: pnpm bench sheet --out <png> [--title <text>] [--blind] --row [<title>] [--note <text>] [--crop x,y,w,h] <label>=<file> ... [--row ...]";

const usage = (problem: string) => new SheetError(`sheet: ${problem}. ${USAGE}`, 2);

/** The word after an option, which must exist and is not another option. */
function optionValue(args: string[], i: number): string {
  const v = args[i + 1];
  if (v === undefined || v.startsWith("--")) throw usage(`${args[i]} needs a value`);
  return v;
}

function parseCrop(text: string): Crop {
  const n = text.split(",").map((s) => (s.trim() === "" ? Number.NaN : Number(s)));
  const [x, y, w, h] = n;
  if (n.length !== 4 || n.some((v) => !Number.isFinite(v)) || (w ?? 0) <= 0 || (h ?? 0) <= 0) {
    throw usage(`--crop needs x,y,w,h with a width and a height above 0, got ${text}`);
  }
  return [x as number, y as number, w as number, h as number];
}

/** One word of a row after its title: an option of the row, or a cell. Returns the index after it. */
function rowWord(row: Row, args: string[], i: number): number {
  const a = args[i] as string;
  if (a === "--note") {
    row.note = optionValue(args, i);
    return i + 2;
  }
  if (a === "--crop") {
    row.crop = parseCrop(optionValue(args, i));
    return i + 2;
  }
  if (a.startsWith("--")) throw usage(`unknown option ${a} in a row`);
  const eq = a.indexOf("=");
  if (eq <= 0 || eq === a.length - 1) throw usage(`a cell is <label>=<file>, got ${a}`);
  row.cells.push({ label: a.slice(0, eq), file: a.slice(eq + 1) });
  return i + 1;
}

/** The row that starts at `args[start]`, which is `--row`. Returns it and the index after its last word. */
function parseRow(args: string[], start: number, n: number): [Row, number] {
  const row: Row = { title: "", note: "", crop: null, cells: [] };
  let i = start + 1;
  const first = args[i];
  if (first !== undefined && !first.startsWith("--") && !first.includes("=")) {
    row.title = first;
    i++;
  }
  while (i < args.length && args[i] !== "--row") i = rowWord(row, args, i);
  if (row.cells.length === 0) throw usage(`row ${n} has no cell`);
  return [row, i];
}

/** The options of the sheet itself, up to the first `--row`. Returns the index after the option at `i`. */
function sheetWord(spec: SheetSpec, args: string[], i: number): number {
  const a = args[i];
  if (a === "--blind") {
    spec.blind = true;
    return i + 1;
  }
  if (a === "--out" || a === "--title") {
    spec[a === "--out" ? "out" : "title"] = optionValue(args, i);
    return i + 2;
  }
  throw usage(`unknown option ${a} before the first --row`);
}

/** The command line as a plain structure. */
export function parseSheet(args: string[]): SheetSpec {
  const spec: SheetSpec = { out: "", title: "", blind: false, rows: [] };
  let i = 0;
  while (i < args.length && args[i] !== "--row") i = sheetWord(spec, args, i);
  if (spec.out === "") throw usage("--out <png> is missing");
  if (i >= args.length) throw usage("there is no --row");
  while (i < args.length) {
    const [row, next] = parseRow(args, i, spec.rows.length + 1);
    spec.rows.push(row);
    i = next;
  }
  return spec;
}

// The sheet, in its own units (the PNG is drawn at 2 pixels to a unit).

export const SHEET_WIDTH = 1400;
export const MAX_ZOOM = 2;
const PAD = 24;
const TITLE_H = 48;
const HEAD_H = 36;
const LABEL_H = 30;
const BLIND_COLUMNS = 2;

export interface Size {
  w: number;
  h: number;
}

/** A cell as drawn: its frame on the sheet and the part of its picture it shows. */
export interface Placed {
  label: string;
  file: string;
  x: number;
  y: number;
  w: number;
  h: number;
  view: Crop;
}

/** A row's title and note, set on one line. */
export interface Head {
  title: string;
  note: string;
  y: number;
}

export interface Sheet {
  width: number;
  height: number;
  blind: boolean;
  title: string;
  heads: Head[];
  cells: Placed[];
  /** With `blind`: one `<letter> <label> <file>` line per cell. */
  key: string[];
}

interface Slot {
  label: string;
  file: string;
  view: Crop;
}

/** A row of the sheet as laid out: its heading and its cells. */
interface Line {
  title: string;
  note: string;
  /** How many cells the row's width is shared by, which a short last row of a blind sheet does not fill. */
  slots: number;
  cells: Slot[];
}

export function letter(i: number): string {
  const one = (n: number) => String.fromCharCode(65 + n);
  return i < 26 ? one(i) : letter(Math.floor(i / 26) - 1) + one(i % 26);
}

function sizeOf(sizes: ReadonlyMap<string, Size>, file: string): Size {
  const s = sizes.get(file);
  if (s === undefined) throw new Error(`no size for ${file}`);
  return s;
}

function slotsOf(rows: Row[], sizes: ReadonlyMap<string, Size>): Slot[] {
  return rows.flatMap((r) =>
    r.cells.map((c) => {
      const { w, h } = sizeOf(sizes, c.file);
      return { ...c, view: r.crop ?? ([0, 0, w, h] as Crop) };
    }),
  );
}

/** The rows of the sheet. A blind sheet has every cell shuffled, two to a row, and named by its place. */
function linesOf(
  spec: SheetSpec,
  sizes: ReadonlyMap<string, Size>,
  order: <T>(xs: T[]) => T[],
): { lines: Line[]; key: string[] } {
  if (!spec.blind) {
    const lines = spec.rows.map((r) => ({
      title: r.title,
      note: r.note,
      slots: r.cells.length,
      cells: slotsOf([r], sizes),
    }));
    return { lines, key: [] };
  }
  const shuffled = order(slotsOf(spec.rows, sizes));
  const key = shuffled.map((c, i) => `${letter(i)} ${c.label} ${c.file}`);
  const named = shuffled.map((c, i) => ({ ...c, label: letter(i) }));
  const lines: Line[] = [];
  for (let i = 0; i < named.length; i += BLIND_COLUMNS) {
    lines.push({
      title: "",
      note: "",
      slots: BLIND_COLUMNS,
      cells: named.slice(i, i + BLIND_COLUMNS),
    });
  }
  return { lines, key };
}

/** The scale one row's cells share: as large as the width allows, at most `MAX_ZOOM`. */
export function rowScale(widths: number[], slots: number): number {
  const filled = widths.reduce((a, b) => a + b, 0) + (slots - widths.length) * Math.max(...widths);
  return Math.min(MAX_ZOOM, (SHEET_WIDTH - 2 * PAD - (slots - 1) * PAD) / filled);
}

/** Lays out one row with its top at `y`. Returns its heading, its cells and the `y` below it. */
function placeLine(line: Line, y: number): { head?: Head; cells: Placed[]; next: number } {
  const hasHead = line.title !== "" || line.note !== "";
  const s = rowScale(
    line.cells.map((c) => c.view[2]),
    line.slots,
  );
  const top = y + (hasHead ? HEAD_H : 0) + LABEL_H;
  let x = PAD;
  const cells = line.cells.map((c) => {
    const placed = { ...c, x, y: top, w: c.view[2] * s, h: c.view[3] * s };
    x += placed.w + PAD;
    return placed;
  });
  const tall = Math.max(...cells.map((c) => c.h));
  const head = hasHead ? { title: line.title, note: line.note, y } : undefined;
  return { ...(head === undefined ? {} : { head }), cells, next: top + tall + PAD };
}

/** The whole sheet, from each file's size in the picture's own units. `order` shuffles a blind sheet's cells. */
export function layoutSheet(
  spec: SheetSpec,
  sizes: ReadonlyMap<string, Size>,
  order: <T>(xs: T[]) => T[] = shuffle,
): Sheet {
  const { lines, key } = linesOf(spec, sizes, order);
  let y = PAD + (spec.title === "" ? 0 : TITLE_H);
  const heads: Head[] = [];
  const cells: Placed[] = [];
  for (const line of lines) {
    const p = placeLine(line, y);
    if (p.head !== undefined) heads.push(p.head);
    cells.push(...p.cells);
    y = p.next;
  }
  return {
    width: SHEET_WIDTH,
    height: Math.ceil(y),
    blind: spec.blind,
    title: spec.title,
    heads,
    cells,
    key,
  };
}

/** A picture to set on the sheet: its PNG and its size in the picture's own units. */
export interface Picture extends Size {
  png: Buffer;
}

const INK = "#101828";
const GREY = "#667085";
const FRAME = "#d0d5dd";

const text = (x: number, y: number, size: number, weight: number, fill: string, body: string) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}">${body}</text>`;

function headSvg(h: Head): string {
  const note =
    h.note === ""
      ? ""
      : `<tspan dx="16" font-size="18" font-weight="400" fill="${GREY}">${escapeXml(h.note)}</tspan>`;
  return text(PAD, h.y + 28, 22, 600, INK, escapeXml(h.title) + note);
}

function cellSvg(c: Placed, blind: boolean, picture: Picture): string {
  const [vx, vy, vw, vh] = c.view;
  const label = blind
    ? text(c.x, c.y - 8, 24, 600, INK, escapeXml(c.label))
    : text(c.x, c.y - 8, 18, 400, GREY, escapeXml(c.label));
  return (
    label +
    `<svg x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" viewBox="${vx} ${vy} ${vw} ${vh}">` +
    `<image width="${picture.w}" height="${picture.h}" href="data:image/png;base64,${picture.png.toString("base64")}"/></svg>` +
    `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" fill="none" stroke="${FRAME}"/>`
  );
}

/** The sheet as SVG. Text is one family, Noto Sans SC, which also holds the Latin letters. */
export function sheetSvg(sheet: Sheet, pictures: ReadonlyMap<string, Picture>): string {
  const title = sheet.title === "" ? "" : text(PAD, PAD + 30, 30, 600, INK, escapeXml(sheet.title));
  const cells = sheet.cells.map((c) => {
    const picture = pictures.get(c.file);
    if (picture === undefined) throw new Error(`no picture for ${c.file}`);
    return cellSvg(c, sheet.blind, picture);
  });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${sheet.width}" height="${sheet.height}" font-family="Noto Sans SC">` +
    `<rect width="100%" height="100%" fill="#ffffff"/>${title}${sheet.heads.map(headSvg).join("")}${cells.join("")}</svg>`
  );
}

// The pictures.

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** A PNG's size in the picture's own units, which is half its pixels. */
function unitsOf(png: Buffer): Size {
  return { w: png.readUInt32BE(16) / 2, h: png.readUInt32BE(20) / 2 };
}

function readPng(file: string): Buffer {
  let png: Buffer;
  try {
    png = readFileSync(file);
  } catch {
    throw new SheetError(`sheet: ${file}: cannot be read`, 1);
  }
  if (png.length < 24 || !png.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new SheetError(`sheet: ${file}: not a PNG`, 1);
  }
  return png;
}

/** A diagram drawn as `grafical render` draws it at scale 2: refused, and so not drawn, when it has defects. */
function renderGrafical(file: string, m: Measurer): Buffer {
  const d = loadDiagram(file);
  const refusal = (codes: string[]) =>
    new SheetError(`sheet: ${file}: render refused (${codes.join(", ")})`, 1);
  if (isReport(d)) throw refusal(d.errors.map((e) => e.code));
  const scene = layout(d, m);
  const defects = inspect(d, m);
  if (defects.length > 0) throw refusal(defects.map((x) => x.code));
  return Buffer.from(renderPng(renderSvg(scene), 2));
}

/** Every distinct file of the sheet, read or drawn once. */
export async function loadPictures(spec: SheetSpec): Promise<Map<string, Picture>> {
  const files = [...new Set(spec.rows.flatMap((r) => r.cells.map((c) => c.file)))];
  const kind = (f: string) => extname(f).toLowerCase();
  const bad = files.find((f) => kind(f) !== ".png" && kind(f) !== ".grafical");
  if (bad !== undefined) throw new SheetError(`sheet: ${bad}: not a .png or .grafical file`, 1);
  const m = files.some((f) => kind(f) === ".grafical") ? await createMeasurer() : undefined;
  const pictures = new Map<string, Picture>();
  for (const f of files) {
    const png = kind(f) === ".png" ? readPng(f) : renderGrafical(f, m as Measurer);
    pictures.set(f, { png, ...unitsOf(png) });
  }
  return pictures;
}

/** Where a blind sheet's key goes: beside it, `a.png` keyed in `a.key.txt`. */
export function keyPath(out: string): string {
  return `${out.slice(0, out.length - extname(out).length)}.key.txt`;
}

/** Makes the sheet. Returns the line to print: the output path, its pixel size and the key's path. */
export async function runSheet(args: string[]): Promise<string> {
  const spec = parseSheet(args);
  const pictures = await loadPictures(spec);
  const sheet = layoutSheet(spec, pictures);
  const png = Buffer.from(renderPng(sheetSvg(sheet, pictures), 2));
  mkdirSync(dirname(spec.out), { recursive: true });
  writeFileSync(spec.out, png);
  const { w, h } = unitsOf(png);
  const said = `${spec.out} ${w * 2}x${h * 2} px`;
  if (!spec.blind) return said;
  const keyFile = keyPath(spec.out);
  writeFileSync(keyFile, `${sheet.key.join("\n")}\n`);
  return `${said}, key ${keyFile}`;
}
