// Every code a problem may carry, and what happened, one fixed sentence per code (DECISIONS.md, "Refusals say what
// happened and which commands can change it"): it says what happened and never what to do.

import type { DefectCode, ErrorCode, UsageCode, WarningCode } from "../core/error-codes.ts";

/** Every code a problem may carry. */
export type Code = ErrorCode | DefectCode | UsageCode | WarningCode;

/**
 * What happened, one sentence per code. A code that is both an error and a defect has one sentence for both, and its
 * type holds every code, so none goes without.
 */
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
  "conflicting-position": "The operation gives a node or a text more than one place.",
  "copy-conflict":
    "A copied node's alignment, lane or column cannot hold for the copy where it is put.",
  "crowded-label": "An edge's label has less than 8 px of room on two or more sides.",
  crossing: "Two edges cross.",
  "duplicate-id": "The id is taken.",
  "edge-blocked":
    "An edge that ends at a group, layer or lane has no way to it: other nodes stand between its ends in their layer.",
  "edge-inside": "An edge joins a group, layer or lane and something inside it.",
  "edge-overlap": "Two edges run on top of each other, or an edge runs along a frame's side.",
  "edge-through-node": "An edge runs through a node or a text.",
  "empty-container": "An edge ends at a group or lane that holds no node.",
  "empty-value": "A field is empty, and it takes at least one value.",
  "excess-arguments": "The command was given more arguments than it takes.",
  "file-exists": "A file is already there.",
  "file-not-found": "No file is there.",
  "file-unreadable": "The file cannot be read.",
  "fixed-size": "A dot or a choice has one size, so it takes no multiple of its width or height.",
  "solid-shape":
    "A dot or a ring is too small to show a dash, so a type that draws one takes none.",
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
    "A text has no place clear of the edges and nodes around it: no seat was clear, or no edge could go round a bar's stated label.",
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
    "Every node of a group has an edge to the same end, or from it, alike in type, label, weight and arrowheads.",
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
  "step-collision": "An edge's step number touches a node, an edge, a text or another number.",
  "style-not-found": "No stylesheet is there.",
  "text-crossing": "An edge runs across a text.",
  "text-in-bar": "A text sits in a layer drawn as a bar, and a bar holds no text.",
  "tight-edges": "Two edges run side by side less than 12 px apart for more than 100 px.",
  "title-blocked":
    "An edge runs where a region's title or a column's heading sits: the router could not keep it off a stated place, or no seat was clear.",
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
