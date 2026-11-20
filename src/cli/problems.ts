// What a problem is, in grafical's words (specs/decisions, "Refusals say what happened and which commands can change it"):
// its code's sentence (codes.ts) and the commands that can change it, by name only, both fixed per code and never
// made for the case at hand, as one block with its source and detail.

import type { Defect, Facts, OpError, UsageCode, Warning } from "../core/errors.ts";
import type { Value } from "../core/records.ts";
import type { Diagram } from "../model/objects/diagram.ts";
import { everyNode } from "../model/objects/node.ts";
import { type Code, DESCRIPTIONS } from "./codes.ts";
import { ordered, typedIds } from "./detail.ts";
import { surfaceName } from "./surface.ts";

/** The commands that can change a problem, by name, in the order the help lists commands. */
type Next = readonly string[];

/**
 * For each code, the commands that can change it; for a code whose problem lies in different things, one list for
 * each, by what the problem is about (`variant`). Engine-owned defects and problems of a command or an operation's
 * own form name none.
 */
export const NEXT: Record<Code, Next | Readonly<Record<string, Next>>> = {
  "align-same-layer": ["node set", "node move"],
  "alignment-conflict": ["node set", "node move"],
  "bad-file": [],
  "bad-id": [],
  "bad-line": [],
  "bad-mark": [],
  "bad-op": [],
  "bad-port": [],
  "bad-reference": [],
  "bad-revision": [],
  "bad-scale": [],
  "bad-stylesheet": ["diagram set"],
  "bad-type": [],
  "bad-value": [],
  "bar-crossed": ["layer move", "node move", "edge set", "edge remove"],
  "bar-in-group": ["layer move", "node move", "label set"],
  "bar-to-bar": ["edge set", "edge remove"],
  "bent-edge": ["layer move", "node move"],
  "both-on-link": ["edge set"],
  "node-aside": ["node move"],
  "column-lanes": ["lane remove", "column remove"],
  "column-order": ["node set", "node move"],
  "conflicting-fields": [],
  "conflicting-option": [],
  "conflicting-position": {
    placed: [],
    stepped: ["node move"],
    align: ["node set", "node move"],
    column: ["node set", "node move"],
    lane: ["node set", "node move"],
  },
  "copy-conflict": ["node set", "node move"],
  "crowded-label": ["node move", "edge set"],
  crossing: ["layer move", "node move", "group move"],
  "duplicate-id": {
    layer: ["layer remove"],
    node: ["node remove"],
    group: ["group remove"],
    lane: ["lane remove"],
    wall: ["wall remove"],
    column: ["column remove"],
    edge: ["edge remove"],
    note: ["note remove"],
    text: ["text remove"],
    other: [],
  },
  "edge-blocked": ["node move", "edge set", "edge remove"],
  "edge-inside": ["edge set", "edge remove"],
  "edge-overlap": [],
  "edge-through-node": [],
  "empty-container": ["layer set", "node set", "edge set", "edge remove"],
  "empty-value": [],
  "excess-arguments": [],
  "file-exists": [],
  "file-not-found": ["diagram set"],
  "file-unreadable": [],
  "fixed-size": ["node set", "type set"],
  "group-across-lanes": ["layer set", "node set"],
  "group-conflict": ["node set", "node move"],
  "group-cycle": ["group set"],
  "like-cycle": ["node set", "edge set", "group set", "lane set"],
  "group-intruder": [],
  "group-split": ["node set", "node move", "text move"],
  "group-too-deep": ["group set", "group remove"],
  invalid: [],
  "invalid-argument": [],
  "side-blocked": ["layer move", "node move", "edge set"],
  "via-blocked": ["node move", "edge set"],
  "not-straight": ["node set", "node move", "edge set"],
  "no-trunk": ["node move", "edge set"],
  "bend-blocked": ["node move", "edge set"],
  "stretch-blocked": ["node move", "edge set"],
  "label-blocked": {
    edge: ["layer move", "node set", "node move", "edge set"],
    note: ["node move", "note set", "note remove"],
    wall: ["node move", "wall set"],
  },
  "label-collision": [],
  "lane-gap": ["layer set", "layer move"],
  "lane-mixed": ["layer set", "node set"],
  "lane-stray": [],
  "lane-to-lane": ["edge set", "edge remove"],
  "layer-not-empty": ["node move", "node remove", "text move", "text remove"],
  "layer-too-small": ["node set", "node move"],
  "edge-across-group": ["node move", "group move"],
  "edge-per-member": ["edge set", "edge remove"],
  "lonely-node": ["node remove", "edge set"],
  "mark-covers": ["node set", "mark set"],
  "mark-file-changed": ["mark set"],
  "mark-file-not-found": ["mark set"],
  "mark-file-outside": ["mark set"],
  "mark-file-unread": ["mark set"],
  "mark-file-unreadable": ["mark set"],
  "mark-file-unsafe": ["mark set"],
  "mark-not-drawn": ["mark set"],
  "mark-style-on-picture": [],
  "mark-too-long": [],
  "missing-argument": [],
  "missing-field": [],
  "missing-glyph": {
    title: ["diagram set"],
    subtitle: ["diagram set"],
    caption: ["diagram set"],
    legend: ["legend set"],
    group: ["group set"],
    lane: ["lane set"],
    wall: ["wall set"],
    "on-note": ["note set"],
    text: ["text set"],
    layer: ["layer set"],
    node: ["node set", "mark set"],
    edge: ["edge set"],
  },
  "missing-mandatory-option-value": [],
  "needless-bend": [],
  "newer-format": [],
  "no-diagram": ["diagram set"],
  "no-folder": [],
  "no-shared-layer": ["node move"],
  "node-overlap": [],
  "not-allowed": ["diagram set"],
  "not-in-git": [],
  "not-in-layer": [],
  "placed-elsewhere": {
    layer: ["layer move"],
    node: ["node move"],
    column: ["column move"],
    text: ["text move"],
  },
  "option-missing-argument": [],
  overflow: {
    node: ["node set"],
    lane: ["lane set"],
    note: ["note set"],
  },
  "passing-layer": ["layer move", "node move"],
  "same-layer": ["node set", "node move"],
  "self-alignment": ["node set"],
  "step-anchor": ["node move"],
  "step-blocked": ["node move"],
  "step-collision": [],
  "step-cycle": ["node move"],
  "style-not-found": ["diagram set"],
  "text-crossing": [],
  "text-in-bar": ["layer set", "edge set", "edge remove", "text move", "text remove"],
  "tight-edges": ["layer move", "node move"],
  "title-blocked": {
    group: ["node move", "edge remove", "label set"],
    column: ["node move", "edge remove", "column set", "label set"],
  },
  "unknown-column": ["column set"],
  "unknown-command": [],
  "unknown-edge": ["edge set"],
  "unknown-field": [],
  "unknown-group": ["group set"],
  "unknown-guide": [],
  "unknown-lane": ["lane set"],
  "unknown-layer": ["layer set"],
  "unknown-legend": ["legend set"],
  "unknown-style": ["style set"],
  "unknown-type": ["type set"],
  "unknown-node": ["node set"],
  "unknown-note": ["note set"],
  "unknown-op": [],
  "unknown-text": ["text set"],
  "unknown-option": [],
  "unknown-wall": ["wall set"],
  // An edge or a legend names a weight its stylesheet lacks: another stylesheet, or another weight for the edge, or no
  // entry in the legend.
  "unknown-weight": {
    edge: ["diagram set", "edge set"],
    legend: ["diagram set", "legend set"],
  },
  "wall-crossed": ["node move", "edge remove", "wall set"],
  "wall-sides": ["node move", "wall remove"],
};

/** What a place elsewhere is of: a node, a layer, a text or a column. */
function placedVariant(facts: Facts): string {
  if (facts.node !== undefined) return "node";
  if (facts.layer !== undefined) return "layer";
  if (facts.text !== undefined) return "text";
  return "column";
}

/** A node moved by steps that keeps an alignment, a column or a lane can lose that, or not move by steps. */
function positionVariant(facts: Facts, field: string | undefined): string {
  if (facts.node === undefined) return "placed";
  return field?.startsWith("from,") ? field.slice("from,".length) : "stepped";
}

/** Whose text a blocked or overflowing text is: a note's, or that of the object it names. */
function textVariant(facts: Facts, field: string | undefined, of?: string): string {
  return facts.is === "note" || field === "note" ? "note" : (of ?? facts.is ?? "node");
}

/** Where a missing glyph is: the diagram's own words by field, a note on an object, or the object. */
function glyphVariant(field: string | undefined, of?: string): string {
  if (of === undefined) return field === "text" ? "legend" : (field ?? "title");
  return field === "note" ? "on-note" : of;
}

/** For each code with variants, what a problem of it is about. */
const VARIANTS: Partial<
  Record<Code, (facts: Facts, field: string | undefined, of?: string) => string>
> = {
  "placed-elsewhere": (facts) => placedVariant(facts),
  // A group's title, or a column's heading.
  "title-blocked": (_facts, _field, of) => (of === "column" ? "column" : "group"),
  "unknown-weight": (facts) =>
    facts.edge !== undefined || facts.edges !== undefined ? "edge" : "legend",
  "conflicting-position": positionVariant,
  "duplicate-id": (facts) => facts.is ?? "other",
  "label-blocked": textVariant,
  overflow: textVariant,
  "missing-glyph": (_facts, field, of) => glyphVariant(field, of),
};

/** What a problem with variants is about: the key of its list in NEXT. */
export function variantOf(
  code: Code,
  facts: Facts,
  field: string | undefined,
  of?: string,
): string {
  return VARIANTS[code]?.(facts, field, of) ?? "";
}

/** The commands that can change a problem. */
export function nextOf(code: Code, facts: Facts, field?: string, of?: string): Next {
  const n = NEXT[code];
  const named = Array.isArray(n)
    ? n
    : (n as Record<string, Next>)[variantOf(code, facts, field, of)];
  return (named ?? []).map(surfaceName);
}

/** The kinds of problem (specs/decisions, "Refusals say what happened and which commands can change it"). */
export type Kind = "error" | "defect" | "warning";

/** One problem as grafical prints it: its kind and code, its code's sentence, its source, its facts, and next. */
export interface Block {
  kind: Kind;
  code: Code;
  description: string;
  /** What caused it: the command line, or what was already in the file. */
  source?: string;
  detail: Record<string, Value>;
  next: readonly string[];
}

/** What each id of a diagram names, by the key its facts take: layer, node, group, lane, edge, wall or column. */
export function kindsOf(d: Diagram): Map<string, string> {
  const sorts: [string, { id: string }[] | undefined][] = [
    ["layer", d.layers],
    ["node", everyNode(d)],
    ["group", d.groups],
    ["lane", d.lanes],
    ["wall", d.walls],
    ["column", d.columns],
    ["edge", d.edges],
    ["text", d.texts],
  ];
  const out = new Map<string, string>();
  for (const [kind, list] of sorts) for (const x of list ?? []) out.set(x.id, kind);
  return out;
}

/** An operation's error as a block of the answer: its code, what it is about and its facts. */
export function errorBlock(e: OpError): Block {
  const facts = e.facts ?? {};
  return {
    kind: "error",
    code: e.code,
    description: DESCRIPTIONS[e.code],
    ...(e.source !== undefined ? { source: e.source } : {}),
    detail: {
      ...(e.field !== undefined && e.field !== "" ? { field: e.field } : {}),
      ...(e.found !== "" ? { found: e.found } : {}),
      ...ordered(facts),
    },
    next: nextOf(e.code, facts, e.field),
  };
}

/** A defect as a block of the answer: its code, what it is about, its facts and the commands that can act. */
export function defectBlock(d: Defect, kinds: ReadonlyMap<string, string>): Block {
  const first = d.elements[0];
  return {
    kind: "defect",
    code: d.code,
    description: DESCRIPTIONS[d.code],
    ...(d.source !== undefined ? { source: d.source } : {}),
    detail: {
      owner: d.owner,
      ...(d.field !== undefined ? { field: d.field } : {}),
      ...(d.found !== undefined && d.found !== "" ? { found: d.found } : {}),
      ...ordered(d.facts, typedIds(d, kinds)),
    },
    // An engine-owned defect is grafical's bug: no command of the agent's is the way to change it.
    next:
      d.owner === "engine"
        ? []
        : nextOf(d.code, d.facts, d.field, first === undefined ? undefined : kinds.get(first)),
  };
}

/** A command line that grafical cannot read, as a block. */
export function usageBlock(
  code: UsageCode,
  given: { field?: string; found?: Value },
  facts: Facts = {},
): Block {
  return {
    kind: "error",
    code,
    description: DESCRIPTIONS[code],
    detail: {
      ...(given.field !== undefined ? { field: given.field } : {}),
      ...(given.found !== undefined ? { found: given.found } : {}),
      ...ordered(facts),
    },
    next: nextOf(code, facts),
  };
}

/**
 * A measured condition, as a warning block, with its source: the command that a write's new warning came from, or
 * the file for a warning that `check` and `render` find.
 */
export function warningBlock(w: Warning, source: string): Block {
  return {
    kind: "warning",
    code: w.code,
    description: DESCRIPTIONS[w.code],
    source,
    detail: ordered(w.facts),
    next: nextOf(w.code, w.facts),
  };
}
