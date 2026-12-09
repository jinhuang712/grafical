// The codes of what grafical reports back (DESIGNS.md, "Every write is checked, and each defect has an owner",
// DECISIONS.md, "Refusals say what happened and which commands can change it"): the codes of an operation's error, of
// a command line it cannot read, of a warning and of a defect, and who can fix each defect.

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

/** Every code a defect may carry, in the order a report lists them (DECISIONS.md, "Defects owned by who can fix them"). */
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

/** Who can fix a defect of each code. */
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
