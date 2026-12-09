// Turns a headless `stream-json` transcript (bench/transcript.ts) into the metrics of
// specs/benchmark.md.

import { type GraficalStats, graficalStats, type ToolCall } from "./grafical-calls.ts";
import { offToolCount } from "./off-tool.ts";
import { ratio } from "./ratio.ts";
import {
  bashCommand,
  type ToolUse,
  type TranscriptEvent,
  toolUses,
  type Usage,
} from "./transcript.ts";

export type StepKind = "draft" | "change";

/** Milliseconds in a second: the transcript reports times in milliseconds. */
const MS_PER_SECOND = 1000;

export interface Turn {
  /** The API message id. */
  id: string;
  uncachedInput: number;
  cacheWrite: number;
  cacheRead: number;
  /** As the stream reports it when the message starts: too low. The step total in `Metrics.tokens` is right. */
  output: number;
  /** cache reads ÷ (uncached input + cache writes + cache reads) */
  cacheHitRate: number;
}

export interface Metrics {
  sessionId: string | null;
  /** The model id the API reported, not the alias. */
  model: string | null;
  finished: boolean;
  isError: boolean;
  subtype: string | null;
  /** This step's own cost: the session total minus the previous step's session total. */
  costUsd: number;
  /** The session's running total, as `total_cost_usd` reports it. */
  sessionCostUsd: number;
  wallSeconds: number;
  /** This step's own API time (`duration_api_ms` is a running total on a resumed session). */
  apiSeconds: number;
  sessionApiSeconds: number;
  turns: number;
  toolCalls: Record<string, number>;
  toolCallTotal: number;
  tokens: {
    uncachedInput: number;
    cacheWrite: number;
    cacheRead: number;
    output: number;
    /** uncached input + cache writes + output */
    fresh: number;
    cacheHitRate: number;
  };
  perTurn: Turn[];
  /** Read calls on .png or .svg files. */
  imageReads: number;
  /** null for the raw arm. */
  grafical: GraficalStats | null;
  /** Hypothesis H4 audit, grafical and Mermaid arms: Bash commands that draw by other means than the arm's tool. */
  offTool: number | null;
  /** Change requests answered by redrawing the whole diagram. Always 0 for a draft. */
  regenerations: number;
}

/** The larger of the count so far and the count a later block reports; a missing count is zero. */
const grown = (was: number | undefined, now: number | undefined) => Math.max(was ?? 0, now ?? 0);

/** A turn's counts, each the larger of what an earlier block of the same message reported and this one's. */
function mergeTurn(id: string, u: Usage, prev: Turn | undefined): Turn {
  const uncachedInput = grown(prev?.uncachedInput, u.input_tokens);
  const cacheWrite = grown(prev?.cacheWrite, u.cache_creation_input_tokens);
  const cacheRead = grown(prev?.cacheRead, u.cache_read_input_tokens);
  const output = grown(prev?.output, u.output_tokens);
  return {
    id,
    uncachedInput,
    cacheWrite,
    cacheRead,
    output,
    cacheHitRate: ratio(cacheRead, uncachedInput + cacheWrite + cacheRead),
  };
}

/** One API call is one turn. Its content blocks may arrive as several events with one message id. */
export function perTurn(events: TranscriptEvent[]): Turn[] {
  const byId = new Map<string, Turn>();
  for (const e of events) {
    const u = e.message?.usage;
    if (e.type !== "assistant" || !u) continue;
    const id = e.message?.id ?? `event-${byId.size}`;
    byId.set(id, mergeTurn(id, u, byId.get(id)));
  }
  return [...byId.values()];
}

const SOURCE_EXT = /\.(svg|html?|dot|gv|mmd|puml|py|js|mjs|ts)$/i;
/** A command that removes a diagram file, to make it again. */
const REMOVES_DIAGRAM = /(^|[;&|\n]\s*)rm\s+(-\S+\s+)*\S*\.grafical\b/;

/** The arms of a chain: what each draws with. */
export type DrawingArm = "grafical" | "raw" | "mermaid";

/**
 * Change requests answered by redrawing the whole diagram. For grafical, a change step that removes the diagram
 * file, to make it again with `diagram --set`. For the raw and Mermaid arms, a heuristic: a Write of a diagram
 * source file in a change step (an Edit alone is a patch).
 */
export function regenerations(events: TranscriptEvent[], arm: DrawingArm, kind: StepKind): number {
  if (kind === "draft") return 0;
  const uses = toolUses(events);
  if (arm === "grafical") {
    const removes = uses.some((t) => REMOVES_DIAGRAM.test(bashCommand(t) ?? ""));
    return removes ? 1 : 0;
  }
  const rewrote = uses.some(
    (t) =>
      t.name === "Write" &&
      typeof t.input.file_path === "string" &&
      SOURCE_EXT.test(t.input.file_path),
  );
  return rewrote ? 1 : 0;
}

/**
 * One step's share of a session total. On a resumed session `total_cost_usd` and
 * `duration_api_ms` run on from the earlier steps, so the step's own part is the
 * difference. A total below the previous one means a new session: it is the step's own.
 */
export function stepTotal(sessionTotal: number, previous: number | undefined): number {
  if (previous === undefined || sessionTotal < previous) return sessionTotal;
  return sessionTotal - previous;
}

/** The token totals of a step: the turns' sums, with the output the result reports. */
function tokensOf(turns: Turn[], result: TranscriptEvent | undefined): Metrics["tokens"] {
  const sum = (k: "uncachedInput" | "cacheWrite" | "cacheRead" | "output") =>
    turns.reduce((a, t) => a + t[k], 0);
  const uncachedInput = sum("uncachedInput");
  const cacheWrite = sum("cacheWrite");
  const cacheRead = sum("cacheRead");
  // A streamed message reports its output tokens as they stood when it started,
  // so the per-turn sum undercounts. The result event holds the step's real total.
  const output = result?.usage?.output_tokens ?? sum("output");
  return {
    uncachedInput,
    cacheWrite,
    cacheRead,
    output,
    fresh: uncachedInput + cacheWrite + output,
    cacheHitRate: ratio(cacheRead, uncachedInput + cacheWrite + cacheRead),
  };
}

/** How many Read calls open a .png or .svg picture. */
function imageReadCount(uses: ToolUse[]): number {
  return uses.filter(
    (t) =>
      t.name === "Read" &&
      typeof t.input.file_path === "string" &&
      /\.(png|svg)$/i.test(t.input.file_path),
  ).length;
}

/** The off-tool count of an arm that has a tool of its own to draw with; null for the raw arm. */
function offToolOf(events: TranscriptEvent[], arm: DrawingArm): number | null {
  if (arm === "grafical") return offToolCount(events);
  if (arm === "mermaid") return offToolCount(events, "mmdc");
  return null;
}

/** The session, the model and how the call ended. */
function sessionOf(
  init: TranscriptEvent | undefined,
  result: TranscriptEvent | undefined,
): Pick<Metrics, "sessionId" | "model" | "finished" | "isError" | "subtype"> {
  return {
    sessionId: result?.session_id ?? init?.session_id ?? null,
    model: init?.model ?? null,
    finished: result !== undefined,
    isError: result?.is_error === true,
    subtype: result?.subtype ?? null,
  };
}

/** The step's own cost and API time, and the session's running totals they come from. */
function timesOf(
  result: TranscriptEvent | undefined,
  previous: { costUsd: number; apiSeconds: number } | undefined,
): Pick<
  Metrics,
  "costUsd" | "sessionCostUsd" | "wallSeconds" | "apiSeconds" | "sessionApiSeconds"
> {
  const sessionCostUsd = result?.total_cost_usd ?? 0;
  const sessionApiSeconds = (result?.duration_api_ms ?? 0) / MS_PER_SECOND;
  return {
    costUsd: stepTotal(sessionCostUsd, previous?.costUsd),
    sessionCostUsd,
    wallSeconds: (result?.duration_ms ?? 0) / MS_PER_SECOND,
    apiSeconds: stepTotal(sessionApiSeconds, previous?.apiSeconds),
    sessionApiSeconds,
  };
}

/** The metrics of one step from its transcript. */
export function computeMetrics(
  events: TranscriptEvent[],
  o: {
    arm: DrawingArm;
    kind: StepKind;
    /** The step's commands of grafical, from the chain's log. Omit for an arm with none. */
    calls?: ToolCall[];
    /** The session's running totals after the previous step. Omit for a first step. */
    previous?: { costUsd: number; apiSeconds: number };
  },
): Metrics {
  const init = events.find((e) => e.type === "system" && e.subtype === "init");
  const result = [...events].reverse().find((e) => e.type === "result");
  const turns = perTurn(events);
  const uses = toolUses(events);
  const toolCalls: Record<string, number> = {};
  for (const t of uses) toolCalls[t.name] = (toolCalls[t.name] ?? 0) + 1;
  return {
    ...sessionOf(init, result),
    ...timesOf(result, o.previous),
    turns: result?.num_turns ?? turns.length,
    toolCalls,
    toolCallTotal: uses.length,
    tokens: tokensOf(turns, result),
    perTurn: turns,
    imageReads: imageReadCount(uses),
    grafical: o.arm === "grafical" ? graficalStats(o.calls ?? [], events) : null,
    offTool: offToolOf(events, o.arm),
    regenerations: regenerations(events, o.arm, o.kind),
  };
}
