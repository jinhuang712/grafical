// The end of stage 1 (ROADMAP.md, "The MVP bar"; specs/benchmark.md):
// every experiment that runs, as parts the owner can run one at a time.
//
//   e1e2    E1 draft and the 8 E2 change requests: grafical, raw and Mermaid, Haiku, 3 runs
//   opus    E1 drafts on Opus, grafical and raw, 3 runs: a strong model beside drawing directly (GOALS.md, "Time", "Cost")
//   scale   E4 drafts on the 10-, 25- and 50-component briefs: all three arms, Haiku, 3 runs
//   intent  E3: the 10 loose prompts, grafical, Haiku, one run each; the owner accepts or rejects
//   mvp     the MVP bar: the private reference brief, grafical, Haiku, 3 runs, kept outside the repo
//   hints, nohints  phase 1d: five tasks with and without the engine's hints (specs/decisions, "Records over prose"),
//           grafical, Haiku, 3 runs, measured by their edges, not by a person
//   hints2  the same with `diagram improve` and the guide's step to run it
//   hints3  the same with improve taking only safe hints
//   hints4  the same with improve removed: the agent runs each hint itself
//   help    a prompt for each diagram type, the public brief and the 25-component brief,
//           the agent learning grafical from its help alone (specs/decisions, "Help for the tool, guides for best practice"), Haiku, 3 runs
//   brief   the public brief again, 6 runs, after the refusals learned to say how to fix
//   help2   the help round again, after the refusals and the help said how to fix
//   help3   again, after the kinds were named, layers took ids like row-users, and hints
//           tried layers and hubs, safe ones first, each naming the edges it untangles
//   records again, after the output became key=value records with no hints (specs/decisions, "Records over prose"), and
//           fan-outs bundled (specs/decisions, "Fan-outs of three bundle"), layers took one height and stores more room
//
// Every run gets the same prompt for every model: a prompt depends on the arm and
// the task only (specs/benchmark.md).

import { homedir } from "node:os";
import { join } from "node:path";
import { ALLOWED_TOOLS, ARMS, type Arm, chainName, RUNS, type Task } from "./arms.ts";
import {
  type Change,
  chainSteps,
  claudeArgs,
  loadChanges,
  loadIntents,
  reflectArgs,
} from "./chain-script.ts";

export const PARTS = [
  "e1e2",
  "opus",
  "scale",
  "intent",
  "mvp",
  "hints",
  "nohints",
  "hints2",
  "hints3",
  "hints4",
  "help",
  "brief",
  "help2",
  "help3",
  "records",
  "reflect",
] as const;
export type Part = (typeof PARTS)[number];

/** The private reference brief and its runs: git-ignored under .local/, never committed. */
export const PRIVATE = join(homedir(), "dev", "projects", "grafical", ".local", "grafical-private");

export interface Chain {
  arm: Arm;
  model: string;
  run: number;
  task?: Task;
  changes: Change[];
}

export interface PartPlan {
  part: Part;
  round: string;
  /** The parent of the round's directory. */
  runs: string;
  chains: Chain[];
  /** false: the grafical tool prints no hints (specs/decisions, "Records over prose"). */
  hints?: boolean;
}

/**
 * The hint comparison's tasks: the public brief and the 25-component brief, whose stage 1
 * drafts had the most crossing lines, the one loose prompt the owner rejected for a line,
 * and the two new types.
 */
function hintTasks(): Task[] {
  return [
    { id: "catalog-sync", brief: "catalog-sync.md" },
    { id: "scale-25", brief: "scale-25.md" },
    ...loadIntents().filter((t) => t.id === "password-reset"),
    ...loadIntents("types.yaml").filter((t) => t.id === "refund-flow" || t.id === "order-states"),
  ];
}

/** The help round's tasks: those of the type guide round (p1d-guides), and a scale brief. */
function helpTasks(): Task[] {
  return [
    { id: "catalog-sync", brief: "catalog-sync.md" },
    ...loadIntents("types.yaml"),
    { id: "scale-25", brief: "scale-25.md" },
  ];
}

/** The runs of a chain that most parts make: three, so that a cell has a mean and a range. */
const RUNS_OF_A_PART = 3;
/** The runs of the brief part: six, after the refusals learned to say how to fix. */
const RUNS_OF_BRIEF = 6;
/** The size of the small brief of the scale part, in components. */
const SMALL_SCALE = 10;
/** The size of the medium brief of the scale part, in components. */
const MEDIUM_SCALE = 25;
/** The size of the large brief of the scale part, in components. */
const LARGE_SCALE = 50;
const SCALE_SIZES = [SMALL_SCALE, MEDIUM_SCALE, LARGE_SCALE];

/** The runs 1 to n. */
const runsUpTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);

const SCALE: Task[] = SCALE_SIZES.map((n) => ({ id: `scale-${n}`, brief: `scale-${n}.md` }));
const CATALOG_SYNC: Task = { id: "catalog-sync", brief: "catalog-sync.md" };

/** What a part runs. The plan of a part is its chains: each task, then each arm, then each run. */
interface PartSpec {
  round: string;
  arms: Arm[];
  model: string;
  runs: number[];
  /** The tasks to draw; undefined stands for the public catalog-sync brief of E1 and E2. */
  tasks: () => (Task | undefined)[];
  /** The change requests after each draft, none by default. */
  changes?: () => Change[];
  /** Where the round's directory lives, under bench/runs by default. */
  runsDir?: string;
  /** false: the grafical tool prints no hints. */
  hints?: false;
}

/** A part of the grafical arm on Haiku, three runs of each task. */
const graficalOn = (round: string, tasks: () => (Task | undefined)[]): PartSpec => ({
  round,
  arms: ["grafical"],
  model: "haiku",
  runs: runsUpTo(RUNS_OF_A_PART),
  tasks,
});

const SPECS: Record<Part, PartSpec> = {
  e1e2: { ...graficalOn("stage1", () => [undefined]), arms: ARMS, changes: loadChanges },
  opus: {
    ...graficalOn("stage1-opus", () => [undefined]),
    arms: ["grafical", "raw"],
    model: "opus",
  },
  scale: { ...graficalOn("stage1-scale", () => SCALE), arms: ARMS },
  intent: { ...graficalOn("stage1-intent", loadIntents), runs: runsUpTo(1) },
  mvp: {
    ...graficalOn("stage1-mvp", () => [
      { id: "reference", briefFile: join(PRIVATE, "briefs", "reference.md") },
    ]),
    runsDir: join(PRIVATE, "runs"),
  },
  hints: graficalOn("p1d-hints", hintTasks),
  nohints: { ...graficalOn("p1d-nohints", hintTasks), hints: false },
  hints2: graficalOn("p1d-hints2", hintTasks),
  hints3: graficalOn("p1d-hints3", hintTasks),
  hints4: graficalOn("p1d-hints4", hintTasks),
  help: graficalOn("p1d-help", helpTasks),
  brief: {
    ...graficalOn("p1d-brief", () => [CATALOG_SYNC]),
    runs: runsUpTo(RUNS_OF_BRIEF),
  },
  help2: graficalOn("p1d-help2", helpTasks),
  help3: graficalOn("p1d-help3", helpTasks),
  records: graficalOn("p1e-records", helpTasks),
  // The same 33 tasks on everything built since p1e-records, each chain ending with a
  // reflection (bench/results/p1f-reflect.md says what it is for).
  reflect: graficalOn("p1f-reflect", helpTasks),
};

/** The chains and the round of a part. */
export function planPart(part: Part): PartPlan {
  const spec = SPECS[part];
  const changes = spec.changes?.() ?? [];
  const chains: Chain[] = [];
  for (const task of spec.tasks()) {
    for (const arm of spec.arms) {
      for (const run of spec.runs)
        chains.push({ arm, model: spec.model, run, ...(task ? { task } : {}), changes });
    }
  }
  return {
    part,
    round: spec.round,
    runs: spec.runsDir ?? RUNS,
    chains,
    ...(spec.hints === false ? { hints: false } : {}),
  };
}

/** Every claude call of a part, as the dry run prints it. */
export function partCommands(plan: PartPlan): { chain: string; step: string; argv: string[] }[] {
  return plan.chains.flatMap((c) => {
    const chain = chainName(c.arm, c.model, c.run, c.task);
    return [
      ...chainSteps(c.arm, c.changes, c.task).map((spec) => ({
        chain,
        step: spec.step,
        argv: claudeArgs({
          prompt: spec.prompt,
          model: c.model,
          tools: ALLOWED_TOOLS[c.arm],
          persist: true,
          ...(spec.step === "e1" ? {} : { resume: "<session-id-of-the-e1-draft>" }),
        }),
      })),
      {
        chain,
        step: "reflection",
        argv: reflectArgs(c.arm, c.model, "<session-id-of-the-e1-draft>"),
      },
    ];
  });
}

/** The dry run of a part: its chains, their calls and the most they can cost. */
export function formatPart(plan: PartPlan): string {
  const calls = partCommands(plan);
  const byChain = new Map<string, number>();
  for (const c of calls) byChain.set(c.chain, (byChain.get(c.chain) ?? 0) + 1);
  return [
    `# stage 1, part ${plan.part}: round ${plan.round} in ${plan.runs} (dry run: nothing is called)`,
    ...[...byChain].map(([chain, n]) => `${chain}: ${n} call${n === 1 ? "" : "s"}`),
    `chains: ${plan.chains.length}, claude calls: ${calls.length}, cost cap: $${calls.length} at most ($1 a call)`,
  ].join("\n");
}
