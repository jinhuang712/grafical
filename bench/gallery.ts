// Builds the owner's blind rating gallery for one round (specs/benchmark.md).
//
//   pnpm bench gallery --round <name>
//
// Each chain of the round gets a random letter (A, B, ...). The pictures are
// copied under that letter into bench/runs/gallery-site/, with a manifest the
// rating page reads. Which arm each letter stands for is written only to
// bench/runs/<round>/gallery-key.json, which is never published: the owner
// rates blind, and the key is revealed after the round is rated.
//
// A round is one task drawn by every chain (E1 and E2: the draft and each change
// request), or several tasks, one draft each, when chains carry a task prefix
// (`<task>.<arm>-<model>-r<n>`): the scale briefs of E4, or E3's loose prompts,
// which the owner accepts or rejects. A letter stands for the same arm, model
// and run in every task of a round.

import { spawnSync } from "node:child_process";
import { randomInt } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { REPO, RUNS } from "./arms.ts";
import { loadChanges, loadIntents } from "./chain-script.ts";

export const SITE = join(RUNS, "gallery-site");

interface StepMetrics {
  step: string;
  arm: string;
  modelAlias: string;
  graficalCommit: string;
  diagramPng: boolean;
  diagramPngUpdated: boolean;
}

interface Picture {
  /** Path relative to the page. null when the step left no picture. */
  src: string | null;
  /** The step made no new picture: `src` is the previous step's, if any. */
  unchanged: boolean;
}

export interface GalleryTask {
  id: string;
  /** "look": a picture of a feature for the owner to accept or reject, made outside this builder. */
  kind: "draft" | "change" | "intent" | "look";
  title: string;
  /** The request as the agent saw it: a change step's, or an intent task's loose prompt. */
  request?: string;
  /** The brief of this task, when the round's tasks have different briefs. */
  brief?: string;
  /** Per diagram letter. For a change: the picture before and after it. */
  pictures: Record<string, { before?: Picture; after: Picture }>;
}

export interface GalleryRound {
  id: string;
  title: string;
  model: string;
  brief: string;
  diagrams: string[];
  tasks: GalleryTask[];
}

/** The items in a random order. */
export function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

function readMetrics(chainDir: string, step: string): StepMetrics | null {
  const file = join(chainDir, "steps", step, "metrics.json");
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as StepMetrics) : null;
}

/** The change request as the agent saw it: from prompt.txt, or from the changes file at the run's commit. */
function requestOf(chainDir: string, step: string, commit: string): string | undefined {
  const promptFile = join(chainDir, "steps", step, "prompt.txt");
  const id = step.replace(/^e2-/, "");
  if (existsSync(promptFile)) {
    const m = readFileSync(promptFile, "utf8").match(/Change request \d+ of \d+: (.*)/);
    if (m?.[1]) return m[1].trim();
  }
  const res = spawnSync("git", ["-C", REPO, "show", `${commit}:bench/changes/catalog-sync.yaml`], {
    encoding: "utf8",
  });
  if (res.status === 0) {
    const list = parse(res.stdout) as { id: string; request: string }[];
    return list.find((c) => c.id === id)?.request;
  }
  return loadChanges().find((c) => c.id === id)?.request;
}

/** `[<task>.]<arm>-<model>-r<n>`: the task, and the chain's identity across tasks. */
const CHAIN = /^(?:([\w-]+)\.)?((grafical|raw|mermaid)-.+-r\d+)$/;

function copyPicture(src: string, imgDir: string, round: string, name: string): string | null {
  if (!existsSync(src)) return null;
  copyFileSync(src, join(imgDir, name));
  return `img/${round}/${name}`;
}

/** A chain directory of a round: its name, its task prefix if it has one, and who drew it. */
interface RoundChain {
  dir: string;
  task: string | undefined;
  identity: string;
  arm: string;
}

/** The chain directories of a round. */
function chainsOf(roundDir: string): RoundChain[] {
  const chains = readdirSync(roundDir)
    .map((d) => CHAIN.exec(d))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({ dir: m[0], task: m[1], identity: m[2] as string, arm: m[3] as string }));
  if (chains.length === 0) throw new Error(`no chains in ${roundDir}`);
  return chains;
}

/** The code of the first blind letter. */
const FIRST_LETTER = "A".charCodeAt(0);

/** A random blind letter for each chain identity, in letter order. */
function assignLetters(chains: RoundChain[]): { identity: string; letter: string }[] {
  const identities = [...new Set(chains.map((c) => c.identity))].sort();
  const letters = shuffle(identities).map((identity, i) => ({
    identity,
    letter: String.fromCharCode(FIRST_LETTER + i),
  }));
  return letters.sort((a, b) => (a.letter < b.letter ? -1 : 1));
}

/** What building a gallery works with: where the pictures go, the letters, and what the metrics said. */
interface Build {
  round: string;
  roundDir: string;
  imgDir: string;
  letters: { identity: string; letter: string }[];
  /** The first model and commit that a step's metrics named. */
  seen: { model: string; commit: string };
}

/** Reads a step's metrics, and keeps the first model and commit they name. */
function note(b: Build, dir: string, step: string): StepMetrics | null {
  const m = readMetrics(dir, step);
  if (m) {
    b.seen.model ||= m.modelAlias;
    b.seen.commit ||= m.graficalCommit;
  }
  return m;
}

/** The tasks of one task drawn by every chain: the draft, then each change request it got. */
function singleTask(b: Build, chains: RoundChain[]): GalleryTask[] {
  const present = new Set(
    chains.flatMap((c) => {
      const steps = join(b.roundDir, c.dir, "steps");
      return existsSync(steps) ? readdirSync(steps) : [];
    }),
  );
  const steps = ["e1", ...loadChanges().map((c) => `e2-${c.id}`)].filter((s) => present.has(s));
  return steps.map((step, si) => {
    const pictures: GalleryTask["pictures"] = {};
    for (const { identity, letter } of b.letters) {
      const dir = join(b.roundDir, identity);
      const m = note(b, dir, step);
      const name = `${letter}-${step}.png`;
      const src = copyPicture(join(dir, "steps", step, "diagram.png"), b.imgDir, b.round, name);
      const after: Picture = { src, unchanged: !m?.diagramPngUpdated };
      const prev = si > 0 ? steps[si - 1] : undefined;
      pictures[letter] =
        prev === undefined ? { after } : { before: pictureBefore(b, letter, prev), after };
    }
    if (step === "e1") return { id: step, kind: "draft", title: "First draft", pictures };
    const request = requestOf(join(b.roundDir, b.letters[0]?.identity ?? ""), step, b.seen.commit);
    return {
      id: step,
      kind: "change",
      title: `Change ${si} of ${steps.length - 1}`,
      ...(request ? { request } : {}),
      pictures,
    };
  });
}

/** The picture a letter had before a change: the previous step's, when it was copied. */
function pictureBefore(b: Build, letter: string, prev: string): Picture {
  return existsSync(join(b.imgDir, `${letter}-${prev}.png`))
    ? { src: `img/${b.round}/${letter}-${prev}.png`, unchanged: false }
    : { src: null, unchanged: false };
}

/** The brief of a single-task round: the first chain's, or the public catalog-sync brief. */
function briefOf(b: Build): string {
  const first = join(b.roundDir, b.letters[0]?.identity ?? "", "brief.md");
  return existsSync(first)
    ? readFileSync(first, "utf8")
    : readFileSync(join(REPO, "bench", "briefs", "catalog-sync.md"), "utf8");
}

/** The tasks of a round with several: a scale brief, or a loose prompt, one draft each. */
function severalTasks(b: Build, prefixes: string[]): GalleryTask[] {
  const intents = new Map(loadIntents().map((t) => [t.id, t.request ?? ""]));
  return prefixes.map((task) => {
    const pictures: GalleryTask["pictures"] = {};
    let taskBrief: string | undefined;
    for (const { identity, letter } of b.letters) {
      const dir = join(b.roundDir, `${task}.${identity}`);
      const m = note(b, dir, "e1");
      const name = `${letter}-${task}.png`;
      const src = copyPicture(join(dir, "steps", "e1", "diagram.png"), b.imgDir, b.round, name);
      pictures[letter] = { after: { src, unchanged: !m?.diagramPngUpdated } };
      const briefFile = join(dir, "brief.md");
      if (taskBrief === undefined && existsSync(briefFile))
        taskBrief = readFileSync(briefFile, "utf8");
    }
    if (taskBrief === undefined) {
      const request = intents.get(task);
      return { id: task, kind: "intent", title: task, ...(request ? { request } : {}), pictures };
    }
    const heading = taskBrief.match(/^#\s+(.*)$/m)?.[1] ?? task;
    return { id: task, kind: "draft", title: heading, brief: taskBrief, pictures };
  });
}

/** Writes the round's manifest and adds the round to the index of the rating page. */
function writeManifest(manifest: GalleryRound): void {
  const roundsDir = join(SITE, "rounds");
  mkdirSync(roundsDir, { recursive: true });
  writeFileSync(join(roundsDir, `${manifest.id}.json`), `${JSON.stringify(manifest, null, 2)}\n`);
  const indexFile = join(roundsDir, "index.json");
  const index: { id: string; title: string }[] = existsSync(indexFile)
    ? (JSON.parse(readFileSync(indexFile, "utf8")) as { id: string; title: string }[])
    : [];
  const next = [
    ...index.filter((r) => r.id !== manifest.id),
    { id: manifest.id, title: manifest.title },
  ];
  writeFileSync(indexFile, `${JSON.stringify(next, null, 2)}\n`);
}

/**
 * Copies a round's pictures under blind letters into the rating site, writes the manifest the page
 * reads, and the key to the letters beside the round's runs. Returns the manifest.
 */
export function buildGallery(round: string, title: string): GalleryRound {
  const roundDir = join(RUNS, round);
  const chains = chainsOf(roundDir);
  const letters = assignLetters(chains);
  const imgDir = join(SITE, "img", round);
  mkdirSync(imgDir, { recursive: true });
  const key: Record<string, { chain: string; arm: string }> = {};
  for (const { identity, letter } of letters) {
    key[letter] = { chain: identity, arm: identity.split("-")[0] ?? "" };
  }
  const b: Build = { round, roundDir, imgDir, letters, seen: { model: "", commit: "" } };
  const prefixes = [...new Set(chains.flatMap((c) => (c.task ? [c.task] : [])))];
  const single = prefixes.length === 0;
  const tasks = single ? singleTask(b, chains) : severalTasks(b, prefixes);
  const brief = single ? briefOf(b) : "";
  writeFileSync(join(roundDir, "gallery-key.json"), `${JSON.stringify(key, null, 2)}\n`);
  const manifest: GalleryRound = {
    id: round,
    title,
    model: b.seen.model,
    brief,
    diagrams: letters.map((l) => l.letter),
    tasks,
  };
  writeManifest(manifest);
  return manifest;
}
