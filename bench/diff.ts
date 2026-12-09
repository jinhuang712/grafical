// `pnpm bench diff <ref>`: what an engine change does to every picture we have.
// Lays out two corpora with the engine at <ref> and with the working tree, and
// prints key=value records (DECISIONS.md, "Records over prose"). No model calls, no cost.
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
import {
  type Fitted,
  formatFitted,
  formatSummary,
  type Measure,
  sortOf,
  summarize,
} from "./diff-summary.ts";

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

/** The signals that stop a run, after which its worktree at <ref> must not stay registered. */
const STOPS = ["SIGINT", "SIGTERM", "SIGHUP"] as const;

/** Removes the worktree at <ref> and the scratch folder once, whether the run ends or is stopped. */
function cleaner(cwd: string, old: string, tmp: string): () => void {
  let done = false;
  return () => {
    if (done) return;
    done = true;
    execFileSync("git", ["worktree", "remove", "--force", old], { cwd, stdio: "ignore" });
    rmSync(tmp, { recursive: true, force: true });
  };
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
  const clean = cleaner(o.cwd, old, tmp);
  // A stopped run cleans up, then stops as the signal asked, since `once` has taken the listener off.
  const stop = (signal: NodeJS.Signals) => {
    clean();
    process.kill(process.pid, signal);
  };
  for (const s of STOPS) process.once(s, stop);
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
    for (const s of STOPS) process.off(s, stop);
    clean();
  }
}
