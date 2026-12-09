// What grafical reports back to the caller (DESIGNS.md, "Every write is checked, and each defect has an owner", "The command line comes first, and it holds all an agent needs", DECISIONS.md, "Defects owned by who can fix them").

/**
 * What is there, as discrete values (DECISIONS.md, "Records over prose", "Refusals say what happened and which commands
 * can change it"): never a sentence, and never a command to run. The code says what happened; these say what is
 * there. They print in FACT_ORDER.
 */
export interface Facts {
  /** What the found id names: layer, node, group, lane or edge. */
  is?: string;
  /**
   * The type of the node or edge concerned, such as link, or the type of value a field takes: string, number, boolean,
   * array or object.
   */
  type?: string;
  /** The shape a type draws. */
  shape?: string;
  /** The closest existing ids, nearest first; none when nothing of the sort exists. */
  near?: readonly string[];
  /** What the found value most likely means, in the allowed words, most likely first. */
  likely?: readonly string[];
  /** The values or fields allowed. */
  allowed?: readonly string[];
  /** How many there are, and the limits grafical enforces. */
  count?: number;
  /** For text: how many lines it takes. */
  lines?: number;
  min?: number;
  max?: number;
  /** An unused id like the one given. */
  free?: string;
  /** The layer, group, node, edge, lane or wall it concerns. */
  layer?: string;
  group?: string;
  node?: string;
  edge?: string;
  /** Two edges it concerns, such as two that cross. */
  edges?: readonly string[];
  /** The two ends of the edge it concerns, from first. */
  ends?: readonly string[];
  lane?: string;
  wall?: string;
  /** A note, by what it is on. */
  note?: string;
  /** A text, by its id. */
  text?: string;
  /** The lanes it lies in; none for outside every lane. */
  lanes?: readonly string[];
  /** The nodes of that layer or group. */
  nodes?: readonly string[];
  /** The texts in the cells of that layer. */
  texts?: readonly string[];
  /** The layers an edge runs through without meeting a node of them. */
  layers?: readonly string[];
  /** The first and last layers a group's border covers, top to bottom. */
  top?: string;
  bottom?: string;
  /** The groups whose node an edge runs through. */
  groups?: readonly string[];
  /** The members of a group that a node stands between in one layer. */
  between?: readonly string[];
  /** The edges that run across a text. */
  across?: readonly string[];
  /** The node that a mark covers. */
  covers?: string;
  /** Another group, whose nodes would sit on both sides of a group's border. */
  beside?: string;
  /** How the lanes run: layers or columns. */
  run?: string;
  /** Where a group's label sits, as the agent stated it. */
  place?: string;
  /** The side an edge was drawn by. */
  drawn?: string;
  /** The places where no edge would come near that label. */
  clear?: readonly string[];
  /** The gutters an edge's label tried, each as the layers above and below it joined by a slash. */
  gutters?: readonly string[];
  /** Groups from the inside out, as they would nest. */
  chain?: readonly string[];
  /** The arguments a command takes, as its usage names them. */
  takes?: readonly string[];
  /** Where in the text, from 1. */
  line?: number;
  column?: number;
  /** Characters no bundled font can draw. */
  chars?: readonly string[];
  /** Pixels of one line that another shares. */
  shared?: number;
  /** Pixels along which two edges run close side by side. */
  over?: number;
  /** How often an edge bends, and the layers between the layers of its ends. */
  bends?: number;
  skip?: number;
}

/**
 * The keys of Facts, in the order they print: what it concerns first, then what is there, then what is allowed and
 * the limits.
 */
export const FACT_ORDER: readonly (keyof Facts)[] = [
  "likely",
  "near",
  "free",
  "is",
  "type",
  "shape",
  "node",
  "layer",
  "group",
  "edge",
  "edges",
  "ends",
  "lane",
  "wall",
  "note",
  "text",
  "nodes",
  "texts",
  "layers",
  "groups",
  "top",
  "bottom",
  "lanes",
  "between",
  "across",
  "covers",
  "beside",
  "chain",
  "run",
  "place",
  "drawn",
  "clear",
  "gutters",
  "allowed",
  "takes",
  "count",
  "lines",
  "min",
  "max",
  "line",
  "column",
  "chars",
  "shared",
  "over",
  "bends",
  "skip",
];

/**
 * Every code an operation error may carry. A code names the kind of problem, so that the agent and the harness
 * can tell one from another; what to change is in the error's own facts, never in a page to look up (DECISIONS.md,
 * "Help for the tool, guides for best practice").
 */
export const ERROR_CODES = [
  "align-same-layer",
  "alignment-conflict",
  "bad-file",
  "bad-id",
  "bad-line",
  "bad-mark",
  "bad-op",
  "bad-reference",
  "bad-revision",
  "bad-stylesheet",
  "bad-type",
  "bad-value",
  "bar-crossed",
  "bar-to-bar",
  "both-on-link",
  "column-lanes",
  "column-order",
  "conflicting-fields",
  "conflicting-position",
  "copy-conflict",
  "duplicate-id",
  "edge-blocked",
  "edge-inside",
  "empty-container",
  "empty-value",
  "file-exists",
  "file-not-found",
  "file-unreadable",
  "fixed-size",
  "group-across-lanes",
  "group-conflict",
  "group-cycle",
  "group-split",
  "group-too-deep",
  "invalid",
  "label-blocked",
  "lane-gap",
  "lane-mixed",
  "lane-to-lane",
  "layer-not-empty",
  "layer-too-small",
  "like-cycle",
  "mark-file-changed",
  "mark-file-not-found",
  "mark-file-outside",
  "mark-file-unread",
  "mark-file-unreadable",
  "mark-file-unsafe",
  "mark-not-drawn",
  "mark-style-on-picture",
  "mark-too-long",
  "missing-field",
  "newer-format",
  "no-diagram",
  "no-shared-layer",
  "no-trunk",
  "not-allowed",
  "not-in-git",
  "not-in-layer",
  "placed-elsewhere",
  "same-layer",
  "self-alignment",
  "solid-shape",
  "style-not-found",
  "text-in-bar",
  "title-blocked",
  "unknown-column",
  "unknown-edge",
  "unknown-field",
  "unknown-group",
  "unknown-lane",
  "unknown-layer",
  "unknown-legend",
  "unknown-node",
  "unknown-note",
  "unknown-op",
  "unknown-style",
  "unknown-text",
  "unknown-type",
  "unknown-wall",
  "unknown-weight",
  "wall-crossed",
  "wall-sides",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/**
 * The codes of a command line grafical cannot read: commander's refusals, in kebab case, and grafical's own. Each
 * exits 2 (DECISIONS.md, "Refusals say what happened and which commands can change it").
 */
export const USAGE_CODES = [
  "bad-port",
  "bad-scale",
  "conflicting-option",
  "excess-arguments",
  "invalid-argument",
  "missing-argument",
  "missing-mandatory-option-value",
  "no-folder",
  "option-missing-argument",
  "unknown-command",
  "unknown-guide",
  "unknown-option",
] as const;
export type UsageCode = (typeof USAGE_CODES)[number];

/**
 * The codes of a warning: written, exit 0, and a measured condition (DECISIONS.md, "Refusals say what happened and which
 * commands can change it", "An answer says what happened, and a write reports only what it changed"), in the order they
 * print: an edge with more than two bends (DECISIONS.md, "Who chose is punished"), the places the counts passing, across,
 * tight and crowded count (DECISIONS.md, "Composition counts"), a node no edge reaches, an edge alike from every node of
 * a group to one end (DECISIONS.md, "An edge from every node of a group is a warning"), and two edges that cross.
 */
export const WARNING_CODES = [
  "bent-edge",
  "passing-layer",
  "edge-across-group",
  "tight-edges",
  "crowded-label",
  "lonely-node",
  "node-aside",
  "edge-per-member",
  "crossing",
] as const;
export type WarningCode = (typeof WARNING_CODES)[number];

/**
 * A measured condition, which is written: its code and what is there. Its identity is its code and its facts, so
 * that a write reports only the warnings it brought and those it cleared (DECISIONS.md, "An answer says what
 * happened, and a write reports only what it changed").
 */
export interface Warning {
  code: WarningCode;
  facts: Facts;
}

/** An operation that cannot be applied. Nothing changes when one occurs. */
export interface OpError {
  /** Stable, machine-readable, such as "unknown-node" or "bad-value". */
  code: ErrorCode;
  /** 0 for the command's operation; -1 when no operation can be named as its cause. */
  index: number;
  /** The field at fault, such as "layer" or "type". */
  field?: string;
  /** The value at fault, as given; empty when it is missing. */
  found: string;
  facts?: Facts;
  /**
   * Found in the whole diagram the operation makes, so that the write path asks whether the file already had it
   * (DECISIONS.md, "Refusals say what happened and which commands can change it").
   */
  whole?: true;
  /**
   * For an error of the whole diagram: which of its checks found it, from 1, in the order they run. Each check runs
   * only when those before it found nothing, so a diagram refused by a later check has no error of an earlier one.
   */
  stage?: number;
  /** What caused it, as the report prints it: the command line, or what was in the file before. */
  source?: string;
}

export const DEFECT_CODES = [
  "overflow",
  "node-overlap",
  "edge-through-node",
  "label-collision",
  "step-collision",
  "edge-overlap",
  "text-crossing",
  "group-intruder",
  "lane-stray",
  "missing-glyph",
  "mark-covers",
  "wall-crossed",
  "needless-bend",
  "title-blocked",
  "bar-in-group",
  "label-blocked",
  "side-blocked",
  "via-blocked",
  "not-straight",
  "no-trunk",
  "bend-blocked",
  "stretch-blocked",
] as const;
export type DefectCode = (typeof DEFECT_CODES)[number];

/**
 * Who can fix a defect (DECISIONS.md, "Defects owned by who can fix them"). The agent can shorten a label or change a
 * character. Only the engine can move an edge or a node, so it must avoid the
 * rest itself.
 */
export type DefectOwner = "agent" | "engine";

export const DEFECT_OWNER: Record<DefectCode, DefectOwner> = {
  overflow: "agent",
  "missing-glyph": "agent",
  "mark-covers": "agent",
  // The router takes every edge a wall does not let through round it where it can; the agent's nodes leave this one no
  // way round: it allows the edge or moves one (DECISIONS.md, "Walls as space", "What a drawn thing keeps off follows
  // where its place comes from").
  "wall-crossed": "agent",
  "node-overlap": "engine",
  "edge-through-node": "engine",
  "label-collision": "engine",
  // A step's badge rides its edge, which only the engine places (DECISIONS.md, "Step badges ride the edge").
  "step-collision": "engine",
  "edge-overlap": "engine",
  "text-crossing": "engine",
  "group-intruder": "engine",
  "lane-stray": "engine",
  // One x would have served both ends of the edge (DECISIONS.md, "Who chose is punished").
  "needless-bend": "engine",
  // An edge runs where a group's title or a column's heading sits. A title at a stated place and a heading are fixed: the
  // router keeps edges off them where it can, and an edge it could not is the agent's (DECISIONS.md, "What a drawn
  // thing keeps off follows where its place comes from"). A title the engine seats moves no edge where no seat is clear
  // (DECISIONS.md, "A text the engine seats moves no node and no edge"). The agent states another place, or moves a node.
  "title-blocked": "agent",
  // A bar crosses a group where it would cover the group's title, and no title moves for a bar: the agent places the title
  // elsewhere or moves the layer (DECISIONS.md, "A layer with no node as one bar").
  "bar-in-group": "agent",
  // No seat is clear for a text the engine seats, an edge's label among them, and no edge moves for it (DECISIONS.md,
  // "A text the engine seats moves no node and no edge"); or the router could not keep an edge off a bar's label at its
  // stated fraction (DECISIONS.md, "What a drawn thing keeps off follows where its place comes from"). The agent
  // shortens or drops the text, states another place, or changes layers.
  "label-blocked": "agent",
  // The router has no route by a stated side, and takes no other: the agent changes the side or the layers
  // (DECISIONS.md, "An agent may state the side of an edge").
  "side-blocked": "agent",
  "via-blocked": "agent",
  "not-straight": "agent",
  "no-trunk": "agent",
  "bend-blocked": "agent",
  "stretch-blocked": "agent",
};

/**
 * A mechanical flaw in the laid-out picture. A write that leaves an agent-owned
 * defect fails. An engine-owned one is an engine bug: the write goes ahead, and
 * only `grafical check --all` reports it (DECISIONS.md, "Defects owned by who can fix them").
 */
export interface Defect {
  code: DefectCode;
  owner: DefectOwner;
  /** Ids of the elements involved. */
  elements: string[];
  /** For a defect in text: the field it is in, such as label, and the text. */
  field?: string;
  found?: string;
  /** What is there. */
  facts: Facts;
  /** What caused it, as for an error. */
  source?: string;
}
