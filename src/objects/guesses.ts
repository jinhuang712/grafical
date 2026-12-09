// What an agent most likely meant by a value the engine does not know: the kinds that agents guess, and the kind each
// means, for a node, an edge and a group, and an allowed value a few letters off.

import type { Facts } from "../core/errors.ts";
import { closest, editDistance } from "./file/suggest.ts";
import { getPath } from "./file-fields.ts";

/** A found value counts as a misspelling of an allowed one when at most one letter in this many differs. */
const LETTERS_PER_SLIP = 3;

/** Kinds agents guess, and the kind each most likely means, for nodes and for edges. */
const NODE_GUESS: Record<string, string[]> = {
  // A flowchart's Start and End are terminals; a state machine's are initial and final.
  start: ["terminal", "initial"],
  end: ["terminal", "final"],
  process: ["service"],
  step: ["service"],
  task: ["service"],
  app: ["service"],
  database: ["store"],
  db: ["store"],
  cache: ["store"],
  topic: ["queue"],
  stream: ["queue"],
  user: ["actor"],
  person: ["actor"],
  question: ["decision"],
  condition: ["decision"],
  input: ["io"],
  output: ["io"],
  file: ["document"],
  report: ["document"],
  setup: ["preparation"],
  prepare: ["preparation"],
};
const EDGE_GUESS: Record<string, string> = {
  request: "call",
  sync: "call",
  message: "async",
  event: "async",
  flow: "data",
  sometimes: "optional",
  relation: "link",
  // How the edges of a kind look, given as the kind.
  solid: "call",
  dashed: "async",
  dotted: "optional",
  plain: "link",
};

// How a group is drawn, given as the look.
const GROUP_GUESS: Record<string, string> = {
  dashed: "boundary",
  solid: "group",
};

const GUESSES: Record<"node" | "edge" | "group", Record<string, string | string[]>> = {
  node: NODE_GUESS,
  edge: EDGE_GUESS,
  group: GROUP_GUESS,
};

/** What an unknown type likely meant: a guess agents make, or a built-in or own name a few letters off. */
export function likelyType(
  found: string,
  kinds: readonly string[],
  own: string[],
  sort: "node" | "edge" | "group",
): string[] {
  const guess = GUESSES[sort][found.toLowerCase()];
  if (guess !== undefined) return typeof guess === "string" ? [guess] : guess;
  return closest(found, [...kinds, ...own], 1);
}

/** The kinds of the values allowed, with the kind a guess agents make likely meant, for an edge, a group or a node. */
export function guessedKind(
  raw: unknown,
  path: readonly PropertyKey[],
  found: unknown,
  values: string[],
): Facts {
  const op = getPath(raw, ["op"]);
  const on = (sort: string) =>
    (typeof op === "string" && op.startsWith(`${sort}.`)) || path.includes(`${sort}s`);
  const key = typeof found === "string" ? found.toLowerCase() : undefined;
  const guesses = GUESSES[guessedSort(on)];
  const guess = key === undefined ? undefined : guesses[key];
  if (guess === undefined) return { allowed: values };
  return { allowed: values, likely: typeof guess === "string" ? [guess] : guess };
}

/** The sort a kind is guessed for: an edge's or a group's when the issue lies on one, and a node's otherwise. */
function guessedSort(on: (sort: string) => boolean): "node" | "edge" | "group" {
  if (on("edge")) return "edge";
  if (on("group")) return "group";
  return "node";
}

/** An allowed value a few letters from the one found, as its likely meaning: servise is service. */
export function nearValue(found: unknown, values: string[]): Facts {
  if (typeof found !== "string") return {};
  const [near] = closest(found, values, 1);
  if (near === undefined) return {};
  return editDistance(found, near) <= Math.max(1, Math.floor(found.length / LETTERS_PER_SLIP))
    ? { likely: [near] }
    : {};
}
