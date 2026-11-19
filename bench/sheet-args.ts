// The command line of `pnpm bench sheet` (bench/sheet.ts), read into a plain structure.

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

/** The four numbers of a crop: x, y, width and height. */
const CROP_PARTS = 4;

/** `x,y,w,h` as a crop: four numbers with a width and a height above 0. */
function parseCrop(text: string): Crop {
  const n = text.split(",").map((s) => (s.trim() === "" ? Number.NaN : Number(s)));
  const [x, y, w, h] = n;
  if (
    n.length !== CROP_PARTS ||
    n.some((v) => !Number.isFinite(v)) ||
    (w ?? 0) <= 0 ||
    (h ?? 0) <= 0
  ) {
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
