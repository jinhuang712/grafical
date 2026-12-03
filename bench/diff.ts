// `pnpm bench diff <ref>`: what an engine change does to every picture we have.
// Lays out two corpora with the engine at <ref> and with the working tree, and
// prints key=value records (specs/decisions, "Records over prose"). No model calls, no cost.
//   fixtures  test/fixtures/*.grafical
//   fuzz      seeds 1..N of test/fuzz/gen.ts (--seeds <n>; by default 2000 when the code that draws
//             changed since <ref>, and a sample of 200 when it did not)
// Each engine lays out the fuzz diagrams its own generator draws, since two engines may hold a diagram
// in memory in two forms. A generator fits each diagram to its engine: a label with no place is
// shortened or dropped, so `label-blocked` stays near 0 whatever an engine does. What tells two
// engines apart there is how many labels each one's own generator had to fit, in the `fitted` record.

import { execFile, execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { renderPng } from "../src/render/index.ts";
import { createMeasurer } from "../src/text/index.ts";
import { generate } from "../test/fuzz/gen.ts";

export const CORPORA = ["fixtures", "fuzz"] as const;
export type Corpus = (typeof CORPORA)[number];

/** One diagram to lay out: a file read by the engine under test, or a fuzz seed its own generator draws. */
export interface Item {
  id: string;
  file?: string;
  seed?: number;
  /** Wanted as a picture if it changes. */
  render: boolean;
}

/** What one engine made of one item. */
export type Measure =
  | { id: string; error: string }
  | {
      id: string;
      /** A hash of the scene, to tell whether anything moved. */
      hash: string;
      bends: number;
      crossings: number;
      width: number;
      height: number;
      /** One `owner:code` per defect. */
      defects: string[];
    };

const ok = (x: Measure | undefined): x is Extract<Measure, { hash: string }> =>
  x !== undefined && "hash" in x;

/** `owner:code` to count. */
export function countDefects(found: string[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const f of found) out.set(f, (out.get(f) ?? 0) + 1);
  return out;
}

/** Orders two keys by their code units, the same on every machine. */
function byKey([a]: [string, number], [b]: [string, number]): number {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

const sorted = (m: Map<string, number>) => [...m].sort(byKey);

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** A name made safe for a key=value record. */
const word = (s: string) => (/^[^\s=]+$/.test(s) ? s : JSON.stringify(s));

/** `a:1,b:2`, or `none`. */
function listOf(m: Map<string, number>): string {
  const xs = sorted(m).filter(([, n]) => n !== 0);
  return xs.length === 0 ? "none" : xs.map(([k, n]) => `${k}:${n}`).join(",");
}

export interface Totals {
  bends: number;
  crossings: number;
  width: number;
  height: number;
  defects: Map<string, number>;
}

export interface Summary {
  corpus: string;
  laidOut: number;
  changed: number;
  /** Items one engine laid out and the other refused or threw on. */
  errors: number;
  before: Totals;
  after: Totals;
  /** One record line per changed item. */
  items: string[];
  /** Ids of the changed items, in order. */
  changedIds: string[];
}

const emptyTotals = (): Totals => ({
  bends: 0,
  crossings: 0,
  width: 0,
  height: 0,
  defects: new Map(),
});

/** Adds one item's measure to a corpus's totals. */
function addTo(t: Totals, x: Extract<Measure, { hash: string }>): void {
  t.bends += x.bends;
  t.crossings += x.crossings;
  t.width += x.width;
  t.height += x.height;
  for (const [k, n] of countDefects(x.defects)) t.defects.set(k, (t.defects.get(k) ?? 0) + n);
}

/** The change of each defect from one engine to the other, where it is not zero. */
function defectDeltas(was: string[], now: string[]): string {
  const before = countDefects(was);
  const after = countDefects(now);
  const delta = new Map<string, number>();
  for (const k of new Set([...before.keys(), ...after.keys()]))
    delta.set(k, (after.get(k) ?? 0) - (before.get(k) ?? 0));
  const deltas = sorted(delta).filter(([, n]) => n !== 0);
  return deltas.length === 0 ? "none" : deltas.map(([k, n]) => `${k}:${signed(n)}`).join(",");
}

/** The record of one changed item: how each number moved. */
function itemRecord(
  corpus: string,
  b: Extract<Measure, { hash: string }>,
  a: Extract<Measure, { hash: string }>,
): string {
  return [
    `item corpus=${corpus}`,
    `name=${word(a.id)}`,
    `bends=${signed(a.bends - b.bends)}`,
    `crossings=${signed(a.crossings - b.crossings)}`,
    `width=${signed(a.width - b.width)}`,
    `height=${signed(a.height - b.height)}`,
    `defects=${defectDeltas(b.defects, a.defects)}`,
  ].join(" ");
}

/** Compares the two engines' measurements of one corpus, item by item. */
export function summarize(corpus: string, before: Measure[], after: Measure[]): Summary {
  const s: Summary = {
    corpus,
    laidOut: 0,
    changed: 0,
    errors: 0,
    before: emptyTotals(),
    after: emptyTotals(),
    items: [],
    changedIds: [],
  };
  const byId = new Map(before.map((x) => [x.id, x]));
  for (const a of after) {
    const b = byId.get(a.id);
    if (!ok(a) || !ok(b)) {
      s.errors++;
      continue;
    }
    s.laidOut++;
    addTo(s.before, b);
    addTo(s.after, a);
    if (a.hash === b.hash) continue;
    s.changed++;
    s.changedIds.push(a.id);
    s.items.push(itemRecord(corpus, b, a));
  }
  return s;
}

/** The corpus record, then one record per changed item. */
export function formatSummary(s: Summary): string[] {
  return [
    [
      `corpus=${s.corpus}`,
      `laid_out=${s.laidOut}`,
      `changed=${s.changed}`,
      `errors=${s.errors}`,
      `bends_before=${s.before.bends}`,
      `bends_after=${s.after.bends}`,
      `crossings_before=${s.before.crossings}`,
      `crossings_after=${s.after.crossings}`,
      `width_before=${s.before.width}`,
      `width_after=${s.after.width}`,
      `height_before=${s.before.height}`,
      `height_after=${s.after.height}`,
      `defects_before=${listOf(s.before.defects)}`,
      `defects_after=${listOf(s.after.defects)}`,
    ].join(" "),
    ...s.items,
  ];
}

/** What one engine's generator made of the fuzz seeds, or nothing from a generator that does not count. */
export interface Fitted {
  /** The labels made, over all seeds. */
  labels: number;
  /** One sort per label that found no place: `label`, `step`, `wall`, `note` or `group`. */
  fitted: string[];
}

/** The generator's name of a fitted label, such as `label a-b`, to its sort. */
export const sortOf = (name: string) => name.slice(0, name.indexOf(" "));

/** How many labels each engine's generator fitted, of how many, by sort. */
export function formatFitted(before: Fitted | undefined, after: Fitted | undefined): string {
  const labels = (x: Fitted | undefined) => (x === undefined ? "unknown" : `${x.labels}`);
  const sorts = (x: Fitted | undefined) =>
    x === undefined ? "unknown" : listOf(countDefects(x.fitted));
  return [
    "fitted corpus=fuzz",
    `labels_before=${labels(before)}`,
    `labels_after=${labels(after)}`,
    `fitted_before=${sorts(before)}`,
    `fitted_after=${sorts(after)}`,
  ].join(" ");
}

/** The main checkout, whose node_modules the engine at <ref> borrows when this is a linked worktree. */
export function mainCheckout(cwd: string): string {
  const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], {
    cwd,
    encoding: "utf8",
  }).trim();
  return dirname(common);
}

/** The corpus' diagrams and, for the fuzz seeds, what the working tree's generator fitted. */
async function corpusItems(
  corpus: Corpus,
  o: { cwd: string; seeds: number },
): Promise<{ items: Item[]; fitted?: Fitted }> {
  if (corpus === "fixtures") {
    const dir = join(o.cwd, "test", "fixtures");
    const items = readdirSync(dir)
      .filter((f) => f.endsWith(".grafical"))
      .sort()
      .map((f) => ({ id: f.replace(/\.grafical$/, ""), file: join(dir, f), render: true }));
    return { items };
  }
  const m = await createMeasurer();
  const items: Item[] = [];
  const fitted: Fitted = { labels: 0, fitted: [] };
  for (let seed = 1; seed <= o.seeds; seed++) {
    const g = generate(seed, m);
    items.push({ id: `seed-${seed}`, seed, render: false });
    fitted.labels += g.labels;
    fitted.fitted.push(...g.fitted.map(sortOf));
  }
  return { items, fitted };
}

/**
 * Runs the generator of the engine under `root` over the seeds, in a child of its own so that it
 * works while this process generates. A generator from before the count, or one that does not
 * run, gives nothing.
 */
function fittedAt(root: string, seeds: number, tmp: string): Promise<Fitted | undefined> {
  const out = join(tmp, "fitted.out.json");
  return promisify(execFile)("node", [
    join(import.meta.dirname, "diff-fitted.ts"),
    root,
    `${seeds}`,
    out,
  ]).then(
    () => (JSON.parse(readFileSync(out, "utf8")) as Fitted | null) ?? undefined,
    () => undefined,
  );
}

/** How much output the measuring child may print: 256 MiB in bytes. */
const MAX_BUFFER = 268_435_456;

/** Runs the measuring child for the engine under `root`. */
function measure(
  root: string,
  items: Item[],
  tmp: string,
  tag: string,
  svgDir?: string,
): Measure[] {
  const manifest = join(tmp, `${tag}.manifest.json`);
  const out = join(tmp, `${tag}.out.json`);
  writeFileSync(manifest, JSON.stringify(items));
  execFileSync(
    "node",
    [
      join(import.meta.dirname, "diff-measure.ts"),
      root,
      manifest,
      out,
      ...(svgDir ? [svgDir] : []),
    ],
    { stdio: ["ignore", "inherit", "inherit"], maxBuffer: MAX_BUFFER },
  );
  return JSON.parse(readFileSync(out, "utf8")) as Measure[];
}

/** The scale of the PNGs of `--render`: two pixels to one unit, so that a thin line shows. */
const RENDER_SCALE = 2;

/** Writes a before and an after PNG into `<render>/<corpus>/` for each changed item. */
function renderChanged(o: {
  render: string;
  corpus: string;
  tmp: string;
  items: Item[];
  ids: string[];
}): void {
  mkdirSync(join(o.render, o.corpus), { recursive: true });
  for (const id of o.ids) {
    const i = o.items.findIndex((x) => x.id === id);
    for (const side of ["before", "after"]) {
      const svg = readFileSync(join(o.tmp, `${o.corpus}-${side}`, `${i}.svg`), "utf8");
      const name = id.replace(/[^\w.-]+/g, "_");
      writeFileSync(join(o.render, o.corpus, `${name}.${side}.png`), renderPng(svg, RENDER_SCALE));
    }
  }
}

/** The code that decides a picture, and the generator of the fuzz seeds: a change there may move one. */
const DRAWING = [
  "src/layout",
  "src/render",
  "src/shapes",
  "src/text",
  "src/theme",
  "test/fuzz/gen.ts",
];
/** The seeds of a change that may move a picture. */
const ALL_SEEDS = 2000;
/** The sample of a change that draws nothing, such as a series that only moves code (AGENTS.md, What done means). */
const SAMPLE_SEEDS = 200;

/** How many fuzz seeds a diff against `ref` lays out, and why: as asked, or by whether the code that draws changed. */
export function seedsFor(
  ref: string,
  cwd: string,
  asked: string | undefined,
): { seeds: number; why: string } {
  if (asked !== undefined) return { seeds: Number(asked), why: "asked" };
  const git = (args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  const changed =
    git(["diff", "--name-only", ref, "--", ...DRAWING]) !== "" ||
    git(["ls-files", "--others", "--exclude-standard", "--", ...DRAWING]) !== "";
  return changed
    ? { seeds: ALL_SEEDS, why: "drawing-changed" }
    : { seeds: SAMPLE_SEEDS, why: "drawing-same" };
}

export interface DiffOptions {
  ref: string;
  seeds: number;
  /** Why it lays out that many seeds. */
  why: string;
  renderDir?: string | undefined;
  /** The working tree. */
  cwd: string;
}

/** Runs the whole comparison and returns the records to print. */
export async function runDiff(o: DiffOptions): Promise<string[]> {
  const main = mainCheckout(o.cwd);
  const tmp = mkdtempSync(join(tmpdir(), "grafical-diff-"));
  const old = join(tmp, "ref");
  const sha = execFileSync("git", ["rev-parse", "--short", `${o.ref}^{commit}`], {
    cwd: o.cwd,
    encoding: "utf8",
  }).trim();
  execFileSync("git", ["worktree", "add", "--detach", old, o.ref], { cwd: o.cwd, stdio: "ignore" });
  try {
    const modules = join(main, "node_modules");
    if (existsSync(modules)) symlinkSync(modules, join(old, "node_modules"));
    const lines = [`diff ref=${o.ref} sha=${sha} seeds=${o.seeds} seeds_why=${o.why}`];
    const render = o.renderDir ? resolve(o.renderDir) : undefined;
    for (const corpus of CORPORA) {
      const fittedBefore = corpus === "fuzz" ? fittedAt(old, o.seeds, tmp) : undefined;
      const { items, fitted } = await corpusItems(corpus, { cwd: o.cwd, seeds: o.seeds });
      const svgs = (side: string) =>
        render && corpus !== "fuzz" ? join(tmp, `${corpus}-${side}`) : undefined;
      const before = measure(old, items, tmp, `${corpus}-before`, svgs("before"));
      const after = measure(o.cwd, items, tmp, `${corpus}-after`, svgs("after"));
      const s = summarize(corpus, before, after);
      lines.push(...formatSummary(s));
      if (corpus === "fuzz") lines.push(formatFitted(await fittedBefore, fitted));
      if (render && corpus !== "fuzz")
        renderChanged({ render, corpus, tmp, items, ids: s.changedIds });
    }
    return lines;
  } finally {
    execFileSync("git", ["worktree", "remove", "--force", old], { cwd: o.cwd, stdio: "ignore" });
    rmSync(tmp, { recursive: true, force: true });
  }
}
