// What a problem is, in grafical's words (specs/decisions, "Refusals say what happened and which commands can change it"):
// one fixed sentence per code, which says what happened and never what to do, and the commands that can change it,
// by name only. Both are fixed per code, never made for the case at hand.

import {
  DEFECT_CODES,
  type Defect,
  type DefectCode,
  ERROR_CODES,
  type ErrorCode,
  FACT_ORDER,
  type Facts,
  type OpError,
  USAGE_CODES,
  type UsageCode,
  WARNING_CODES,
  type Warning,
  type WarningCode,
} from "../errors.ts";
import type { Diagram } from "../model/objects/diagram.ts";
import { everyNode } from "../model/objects/node.ts";
import type { Value } from "../records.ts";
import { surfaceName } from "./surface.ts";

/** Every code a problem may carry. */
export type Code = ErrorCode | DefectCode | UsageCode | WarningCode;
export const CODES: readonly Code[] = [
  ...new Set<Code>([...ERROR_CODES, ...DEFECT_CODES, ...USAGE_CODES, ...WARNING_CODES]),
];

/** What happened, one sentence per code. A code that is both an error and a defect has one sentence for both. */
export const DESCRIPTIONS: Record<Code, string> = {
  "align-same-layer":
    "A node is aligned with a node in its own layer, and an alignment joins two layers.",
  "alignment-conflict":
    "A node's alignment cannot hold together with the other alignments and the order of the layers.",
  "bad-file": "The diagram file holds something other than a diagram.",
  "bad-id": "An id holds a character that an id may not hold.",
  "bad-line": "A line of the file is not in the form grafical reads.",
  "bad-mark": "A mark is neither a text nor a file.",
  "bad-op": "The operation has no op field.",
  "bad-port": "The port is not a whole number within the limits.",
  "bad-reference": "A field names the thing the operation changes, or one it cannot be placed by.",
  "bad-revision": "git does not know the revision.",
  "bad-scale": "The scale is not a number within the limits.",
  "bad-stylesheet": "The stylesheet holds a block, an attribute or a value it does not take.",
  "bad-type": "A field holds a value of another type than the one it takes.",
  "bad-value": "A field holds a value that it does not take.",
  "bar-crossed": "An edge passes a layer with no nodes, drawn as a bar, without ending at it.",
  "bar-in-group": "A bar crosses a group where it would cover the group's title.",
  "bar-to-bar": "An edge joins two layers with no nodes, and a bar is met straight past a node.",
  "bent-edge": "An edge bends more than twice, mostly because it skips layers.",
  "both-on-link": "A link has no direction, so it takes no arrowheads.",
  "node-aside": "A node sits beside every node it connects to, so its edges reach across.",
  "column-lanes":
    "The diagram has columns and lanes that run as columns, and it may have one of them.",
  "column-order": "A node of a column would sit right of a node of a later column in some layer.",
  "conflicting-fields": "The operation gives two fields, and it takes one of them.",
  "conflicting-option": "The command was given two options, and it takes one of them.",
  "conflicting-position":
    "The operation gives a node or a text more than one place, or a place in a layer to a node placed by steps.",
  "copy-conflict":
    "A copied node's alignment, steps, lane or column cannot hold for the copy where it is put.",
  "crowded-label": "An edge's label has less than 8 px of room on two or more sides.",
  crossing: "Two edges cross.",
  "duplicate-id": "The id is taken.",
  "edge-blocked":
    "An edge that ends at a group, layer or lane has no way to it: other nodes stand between its ends in their layer.",
  "edge-inside": "An edge joins a group, layer or lane and something inside it.",
  "edge-overlap": "Two edges run on top of each other.",
  "edge-through-node": "An edge runs through a node or a text.",
  "empty-container": "An edge ends at a group or lane that holds no node.",
  "empty-value": "A field is empty, and it takes at least one value.",
  "excess-arguments": "The command was given more arguments than it takes.",
  "file-exists": "A file is already there.",
  "file-not-found": "No file is there.",
  "file-unreadable": "The file cannot be read.",
  "fixed-size": "A dot or a choice has one size, so it takes no multiple of its width or height.",
  "group-across-lanes": "A group's borders lie in more than one lane, and a group lies in one.",
  "group-conflict":
    "A group's border covers every layer from its top member to its bottom one, and a node or group there would sit on both sides of it.",
  "like-cycle": "Objects would follow each other's looks in a circle.",
  "group-cycle": "Groups would sit inside each other in a circle.",
  "group-intruder": "A node that is not a member lies inside a group's border.",
  "group-split":
    "A node or a text sits between members of the group in one layer, and a group's border cannot split around it.",
  "group-too-deep": "Groups would nest deeper than grafical draws.",
  invalid: "A field holds a value that is not valid there.",
  "invalid-argument": "An option holds a value that it does not take.",
  "via-blocked": "An edge does not pass the stated object on the stated side.",
  "not-straight": "An edge stated straight has a bend.",
  "no-trunk": "An edge cannot run along the trunk it names.",
  "bend-blocked": "An edge has no inner run to slide, or the slide meets something.",
  "stretch-blocked": "An edge has no detour to reach further, or the reach meets something.",
  "side-blocked":
    "No route leaves or enters by the stated side, and no edge takes another side unasked.",
  "label-blocked":
    "A text has no place clear of the edges and nodes around it, and no edge moves for a text.",
  "label-collision":
    "A label or a heading lies on a node, a bar, a text, an edge or another label.",
  "lane-gap":
    "A layer of no lane lies between layers of one lane, and a lane's layers are neighbours.",
  "lane-mixed": "The lanes hold layers and nodes, and lanes run one way: as layers or as columns.",
  "lane-stray": "A node lies outside its lane, or inside a lane it is not in.",
  "lane-to-lane": "An edge joins two lanes.",
  "layer-not-empty": "The layer still holds nodes or texts.",
  "layer-too-small": "The layer holds fewer than two nodes.",
  "edge-across-group": "An edge runs through the node of a group that holds neither of its ends.",
  "edge-per-member":
    "Every node of a group has an edge to the same end, or from it, alike in kind, label, weight and arrowheads.",
  "lonely-node": "No edge reaches a node: none of its own, and none to its group, layer or lane.",
  "mark-covers": "A node's mark covers its text or another node.",
  "mark-file-changed": "A mark's file changed after the mark was set.",
  "mark-file-not-found": "No file is there for the mark.",
  "mark-file-outside": "A mark's file lies outside the diagram's folder.",
  "mark-file-unread": "A mark names a file that the command line did not read.",
  "mark-file-unreadable": "A mark's file is not a PNG or an SVG that grafical can read.",
  "mark-file-unsafe": "A mark's SVG holds code or a reference to something outside it.",
  "mark-not-drawn": "The bundled emoji have no picture for the mark.",
  "mark-style-on-picture":
    "A mark that is a picture, an emoji or a file, takes a size and no style.",
  "mark-too-long": "A mark's text is longer than a mark holds.",
  "missing-argument": "The command lacks an argument it needs.",
  "missing-field":
    "The operation lacks a field it needs, such as a node's place in a layer that has nodes.",
  "missing-glyph": "A text holds characters that no bundled font can draw.",
  "missing-mandatory-option-value": "The command lacks an option it needs.",
  "needless-bend": "An edge bends where one straight run would join its nodes.",
  "newer-format": "The file was written by a newer grafical.",
  "no-diagram": "There is no diagram to apply the operation to.",
  "no-folder": "The file's folder is not there.",
  "no-shared-layer": "The group given has no node in a layer of the group being placed.",
  "node-overlap": "Two nodes, or a node and a text, overlap.",
  "not-allowed": "Only a new file can be made into a diagram.",
  "not-in-git": "The file is not in a git repository.",
  "not-in-layer": "A place names a node that is not in the layer.",
  "placed-elsewhere":
    "The object already sits elsewhere, and a place on --set places only a new object.",
  "option-missing-argument": "An option was given without its value.",
  overflow: "A text takes more room than its node, header or card holds.",
  "passing-layer":
    "An edge runs through a layer between its ends, among the layer's nodes, without meeting one of them.",
  "same-layer": "A node is aligned with a node that sits in its own layer.",
  "self-alignment": "A node is aligned with itself.",
  "step-anchor": "Other nodes are placed by steps from the node.",
  "step-blocked": "A node placed by steps lands where another node keeps its place.",
  "step-collision": "An edge's step number touches a node, an edge, a text or another number.",
  "step-cycle": "A node would be placed by steps from itself, through other nodes.",
  "style-not-found": "No stylesheet is there.",
  "text-crossing": "An edge runs across a text.",
  "text-in-bar": "A text sits in a layer drawn as a bar, and a bar holds no text.",
  "tight-edges": "Two edges run side by side less than 12 px apart for more than 100 px.",
  "title-blocked": "An edge runs where a region's title sits, and no edge moves for a title.",
  "unknown-column": "No column has the id.",
  "unknown-command": "No command has the name.",
  "unknown-edge": "No edge has the id.",
  "unknown-field": "The operation has a field that it does not take.",
  "unknown-group": "No group has the id.",
  "unknown-guide": "No guide has the name.",
  "unknown-lane": "No lane has the id.",
  "unknown-layer": "No layer has the id.",
  "unknown-legend": "No legend entry has the address.",
  "unknown-style": "No style has the id.",
  "unknown-type": "No type has the name, or it is a type of another sort of object.",
  "unknown-node": "No node has the id.",
  "unknown-note": "No note is on the id.",
  "unknown-op": "No operation has the name.",
  "unknown-text": "No text has the id.",
  "unknown-option": "The command has no option of the name.",
  "unknown-wall": "No wall has the id.",
  "unknown-weight": "No edge weight has the name.",
  "wall-crossed": "An edge runs through a wall that does not let it through.",
  "wall-sides": "A layer that the wall spans holds no node of a side, or a node between the sides.",
};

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

/** What a problem with variants is about: the key of its list in NEXT. */
export function variantOf(
  code: Code,
  facts: Facts,
  field: string | undefined,
  of?: string,
): string {
  switch (code) {
    case "placed-elsewhere":
      return facts.node !== undefined
        ? "node"
        : facts.layer !== undefined
          ? "layer"
          : facts.text !== undefined
            ? "text"
            : "column";
    case "title-blocked":
      // A group's title, or a column's heading.
      return of === "column" ? "column" : "group";
    case "unknown-weight":
      return facts.edge !== undefined || facts.edges !== undefined ? "edge" : "legend";
    case "conflicting-position":
      // A node moved by steps that keeps an alignment, a column or a lane can lose that, or not move by steps.
      if (facts.node === undefined) return "placed";
      return field?.startsWith("from,") ? field.slice("from,".length) : "stepped";
    case "duplicate-id":
      return facts.is ?? "other";
    case "label-blocked":
    case "overflow":
      return facts.is === "note" || field === "note" ? "note" : (of ?? facts.is ?? "node");
    case "missing-glyph":
      if (of === undefined) return field === "text" ? "legend" : (field ?? "title");
      return field === "note" ? "on-note" : of;
    default:
      return "";
  }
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
  const out = new Map<string, string>();
  for (const l of d.layers) out.set(l.id, "layer");
  for (const n of everyNode(d)) out.set(n.id, "node");
  for (const g of d.groups ?? []) out.set(g.id, "group");
  for (const x of d.lanes ?? []) out.set(x.id, "lane");
  for (const x of d.walls ?? []) out.set(x.id, "wall");
  for (const x of d.columns ?? []) out.set(x.id, "column");
  for (const e of d.edges) out.set(e.id, "edge");
  for (const x of d.texts ?? []) out.set(x.id, "text");
  return out;
}

/**
 * The keys that may name several things. Each holds a list, even of one; every other key holds one value
 * (specs/decisions, "Refusals say what happened and which commands can change it").
 */
const LISTS: ReadonlySet<keyof Facts> = new Set<keyof Facts>([
  "likely",
  "near",
  "edges",
  "ends",
  "nodes",
  "texts",
  "layers",
  "groups",
  "lanes",
  "between",
  "across",
  "chain",
  "clear",
  "gutters",
  "allowed",
  "takes",
  "chars",
]);
/** Where several ids of one kind go, by the key for one of them. */
const PLURAL: Readonly<Record<string, keyof Facts>> = {
  node: "nodes",
  edge: "edges",
  group: "groups",
  layer: "layers",
  lane: "lanes",
};

/** The facts in their order, as a block's detail. */
export function ordered(facts: Facts, typed: Record<string, string[]> = {}): Record<string, Value> {
  // A key for one thing takes one id; several of one kind go under the key for several.
  const ids: Record<string, string[]> = {};
  for (const [k, list] of Object.entries(typed)) {
    const key = list.length > 1 && !LISTS.has(k as keyof Facts) ? (PLURAL[k] ?? k) : k;
    ids[key] = [...new Set([...(ids[key] ?? []), ...list])];
  }
  const out: Record<string, Value> = {};
  for (const k of FACT_ORDER) {
    const own = facts[k];
    const mine = ids[k];
    if (mine === undefined) {
      if (own !== undefined) out[k] = own;
      continue;
    }
    // A typed key both names elements and holds a fact: both, the elements first.
    const more = own === undefined ? [] : Array.isArray(own) ? own : [String(own)];
    const all = [...new Set([...mine, ...more])];
    out[k] = LISTS.has(k) || all.length > 1 ? all : (all[0] as string);
  }
  return out;
}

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

/**
 * The ids a defect names, split by what each one is. The first id of a blocked text is whose text it is, and the
 * edges across it are `across`; a mark that covers a node names the node with the mark, then the node it covers; a
 * note is named by what it is on.
 */
function typedIds(d: Defect, kinds: ReadonlyMap<string, string>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const add = (key: string | undefined, id: string) => {
    if (key === undefined) return;
    const list = out[key] ?? [];
    if (!list.includes(id)) list.push(id);
    out[key] = list;
  };
  const [first, ...rest] = d.elements;
  if (first === undefined) return out;
  if (d.code === "label-blocked") {
    add(d.facts.is === "note" || d.facts.is === "wall" ? d.facts.is : "edge", first);
    for (const id of rest) add(kinds.get(id) === "edge" ? "across" : kinds.get(id), id);
    return out;
  }
  if (d.code === "mark-covers" && d.facts.is === "node") {
    add("node", first);
    for (const id of rest) add("covers", id);
    return out;
  }
  if (d.field === "note" && kinds.has(first)) {
    add("note", first);
    return out;
  }
  for (const id of d.elements) add(kinds.get(id), id);
  return out;
}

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
