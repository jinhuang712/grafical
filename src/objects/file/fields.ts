import { z } from "zod";

export const ID_NODE = "ID_NODE";
/** A group copy's suffix: the characters of an id, and it may start with any of them. */
export const ID_SUFFIX = "ID_SUFFIX";
/** An edge weight that is neither a level name nor a width within the limits (specs/decisions, "Edge weights"). */
export const WEIGHT = "WEIGHT";
/** A step number that is not a whole number within the limits (specs/decisions, "Step badges ride the edge"). */
export const STEP_NUMBER = "STEP_NUMBER";

/** What the name of a stylesheet that is a file ends with: it is a .grafical file of its own. */
export const STYLESHEET_SUFFIX = ".grafical";

/**
 * Why a diagram may not name this stylesheet, as an error code: none for one of the built-in ones the engine hands
 * in, or a path to a file, which may lie anywhere.
 */
export function stylesheetProblem(
  style: string,
  builtIn: readonly string[],
): "bad-value" | undefined {
  if (builtIn.includes(style)) return undefined;
  return style.endsWith(STYLESHEET_SUFFIX) ? undefined : "bad-value";
}

/** The stylesheets a diagram may name, as a refusal lists them: the built-in ones, then any file. */
export function stylesheetsAllowed(builtIn: readonly string[]): string[] {
  return [...builtIn, `<name>${STYLESHEET_SUFFIX}`];
}

/** The characters of every id, an edge's too. */
const ID_RE = /^[a-z0-9][a-z0-9._-]*$/;

export const nodeId = z.string().regex(ID_RE, { message: ID_NODE });
/** What a group copy appends to every id it makes (specs/decisions, "A group copy holds its inside"). */
export const idSuffix = z.string().regex(/^[a-z0-9._-]+$/, { message: ID_SUFFIX });
export const text = z.string().min(1);

export const styleNames = z.array(nodeId).min(1).optional();

/** A side of a node that an edge leaves or enters by. */
export const EDGE_SIDES = ["top", "bottom", "left", "right"] as const;
export type EdgeSide = (typeof EDGE_SIDES)[number];

/** How a text's lines line up (specs/decisions, "An agent sets a label's breaks and its alignment"). */
export const LABEL_ALIGNS = ["left", "center", "right"] as const;
export type LabelAlign = (typeof LABEL_ALIGNS)[number];
