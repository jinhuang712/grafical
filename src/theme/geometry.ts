// Geometry tokens: node sizes per size step and the steps a gutter grows by (specs/decisions, "Facts over coordinates", "Layout computed again on every change").
// How far apart things sit is the stylesheet's and the styles' (specs/decisions, "Styles set spacing as CSS does, and a later style wins").
// Owned by the layout. Every value is a multiple of 4, and every box width a
// multiple of 8, so that node centres and edges stay on the 4 px grid.
// The sizes follow the target picture: 136 x 56 nodes, 32 px between
// neighbours, 24 px of group padding.

import type { MarkShape, MarkSize } from "../model/objects/mark.ts";
import type { SizeStep } from "../model/objects/style.ts";

export const BOX: Record<SizeStep, { w: number; h: number }> = {
  s: { w: 112, h: 48 },
  m: { w: 136, h: 56 },
  l: { w: 184, h: 72 },
};

/**
 * Marks on a node (specs/decisions, "Marks of any kind"). A corner mark is centred on its corner: half its height lies
 * outside the node on each axis, whatever its size. The left mark takes a column inside
 * the box, which the text gives up.
 */
export const MARK = {
  /** Space between the left mark and the text. */
  leftGap: 8,
  /** The corner radius of a badge that is neither square nor a pill. */
  cornerRadius: 4,
};

/**
 * A mark's size steps (specs/decisions, "Marks of any kind"): its height, which is also a picture's width, the font size of a
 * text of one character and of several, and the space between a text and its badge's edge.
 */
export const MARK_STEP: Record<MarkSize, { h: number; one: number; many: number; padX: number }> = {
  s: { h: 16, one: 11, many: 9, padX: 4 },
  m: { h: 20, one: 14, many: 11, padX: 5 },
  l: { h: 28, one: 18, many: 14, padX: 7 },
};

/** The font size of a text mark: one character is larger than several. */
export function markTextSize(text: string, size: MarkSize = "m"): number {
  const n = [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text)].length;
  return n <= 1 ? MARK_STEP[size].one : MARK_STEP[size].many;
}

/** The corner radius of a badge of this shape and height. */
export function markRadius(shape: MarkShape, h: number): number {
  if (shape === "square") return 0;
  if (shape === "pill") return h / 2;
  return MARK.cornerRadius;
}

/** What a gutter adds past the row gap at its first step, in px. */
const GUTTER_GROW_1 = 16;
/** What a gutter adds at its second step, twice the first. */
const GUTTER_GROW_2 = 32;
/** What a gutter adds at its third step. */
const GUTTER_GROW_3 = 56;
/** What a gutter adds at its fourth and last step. */
const GUTTER_GROW_4 = 88;

/**
 * How a gutter grows past the row gap for the tracks it holds (specs/decisions, "Styles set spacing as CSS does, and a
 * later style wins"): it takes the smallest step its tracks fit in, each step the row gap plus one of these, and past
 * the last by the last increment.
 */
export const GUTTER_STEPS = [
  0,
  GUTTER_GROW_1,
  GUTTER_GROW_2,
  GUTTER_GROW_3,
  GUTTER_GROW_4,
] as const;

/** Vertical distance between neighbouring tracks in a gutter. */
export const TRACK_PITCH = 12;

/** The frame around the nodes: title, subtitle, legend and footnote. */
export const FRAME = {
  /** Space between the subtitle (or the title) and the first layer. */
  titleGap: 28,
  /** Space between the title's line box and the subtitle's. */
  subtitleGap: 4,
  /** Space between the last layer (or group box) and the footnote. */
  noteGap: 24,
  /** Least space between the title and the legend beside it. */
  legendGap: 48,
  /** The width of a legend's sample: a short edge, a shape, a frame or a swatch (specs/decisions, "A legend is a grid beside the title unless the agent states otherwise"). */
  legendSampleW: 20,
  /** The height of a legend's sample. */
  legendSampleH: 14,
  /** The corner radius of a legend sample that is a box, a frame or a swatch. */
  legendRadius: 3,
  /** Half the height of a store sample's elliptical lid and bottom. */
  legendLid: 3,
  /** Space between a sample and its words. */
  legendLabelGap: 6,
  /** Space between two columns of the legend, which line up across its rows (specs/decisions, "A legend is a grid beside the title unless the agent states otherwise"). */
  legendColumnGap: 18,
  /** Space between two rows of the legend. */
  legendRowGap: 8,
  /** Space between the subtitle (or the title) and a legend under it. */
  legendUnder: 14,
  /** Room inside a legend's frame, on every side (specs/decisions, "A legend is a grid beside the title unless the agent states otherwise"). */
  legendPad: 12,
  /** The corner radius of a legend's frame. */
  legendFrameRadius: 8,
  /** The subtitle and the footnote wrap at the content's width, but never narrower than this. */
  minTextWidth: 480,
  /**
   * Horizontal padding inside a node. Its text wraps to the box width minus twice
   * this, which is the room the checker allows (specs/decisions, "Defects owned by who can fix them"), so that an edge that fits is
   * never wrapped.
   */
  textPad: 8,
  /** Vertical padding inside a node, the room the checker allows above and below text (specs/decisions, "Defects owned by who can fix them"). */
  textPadY: 4,
  /** Lines a node label may take before it overflows. */
  labelLines: 2,
  /** Lines a sublabel may take before it overflows. */
  sublabelLines: 1,
  /**
   * Half the height of a store's elliptical lid and bottom: a store is drawn as a
   * cylinder in its node. Its text sits up to half this lower, below the lid.
   */
  storeLid: 7,
};

/** A layer drawn as a band, because an edge ends at it (specs/decisions, "Edges that end at containers"). */
export const BAND = {
  /** Space between the band's sides and the content's left and right edges. */
  padX: 16,
  /** Space between the band's top and the top of its layer, or of the group heads in it: the label sits in it. */
  head: 32,
  /** Space between the band's bottom and its layer, or the bottom of the groups that end in it. */
  pad: 16,
  /** Distance from the band's top to the top of the label's line box. */
  labelTop: 10,
  /** Distance from the band's left side to the label. */
  labelInset: 16,
};

/** A layer with no node that an edge ends at, drawn as one bar (specs/decisions, "Edges that end at containers"). */
export const BAR = {
  /** Height of the bar: one line of its label, with room above and below it. */
  h: 40,
  /** Width of the stand-in an edge meets inside the bar while it is routed. */
  standW: 32,
  /** Stand-ins nearer than this share one. */
  standGap: 16,
};

/** Walls: empty space between two sides (specs/decisions, "Walls as space"). */
export const WALL = {
  /** The space a wall adds where it runs, for each wall there. */
  space: 48,
  /** How far a wall reaches past the outermost nodes of its sides. */
  reach: 16,
  /** Space between a labelled wall's dashed line and the bottom of its label. */
  labelGap: 4,
  /** Least space between a wall's label and an edge that crosses the wall. */
  labelClear: 8,
  /** Widest the label of a wall up and down runs before it wraps: the wall grows to hold it. */
  labelWrap: 96,
};

/** An edge's step badge (specs/decisions, "Step badges ride the edge"). */
export const STEP = {
  /** Radius of the badge: two digits fit inside its ring. */
  r: 9,
  /** Space between the badge and its label's text beside it, on an edge up or down. */
  gap: 4,
  /** How much further from its edge a label's text stands when a badge rides the edge under it: past the badge, and clear of it. */
  lift: 7,
  /** Least space between the badge and an arrowhead of its own edge. */
  arrowClear: 2,
  /** Least space between the badge and anything else it keeps clear of. */
  clear: 2,
};

/** The nearer length of a note's dotted line, tried first, in px. */
const NOTE_GAP_NEAR = 16;
/** The farther length of a note's dotted line, tried when the nearer one finds no room, in px. */
const NOTE_GAP_FAR = 32;

/** Notes: callout cards and footnotes (specs/decisions, "Notes as callouts or footnotes"). */
export const NOTE = {
  /** Widest a note's text runs before it wraps. */
  wrap: 160,
  /** The most lines a note may take. */
  maxLines: 4,
  /** Space between a card's side and its text, across and down. */
  padX: 8,
  padY: 6,
  /** Space between a card and what it is about: the length of the dotted line. */
  gaps: [NOTE_GAP_NEAR, NOTE_GAP_FAR],
  /** Least space between a card and any other box, line or text. */
  clear: 8,
  /** Radius of a footnote's number. */
  badge: 8,
  /** Space between a number and the text it keys, and between two footnotes. */
  keyGap: 6,
};

/** Texts of the picture's own (specs/decisions, "A text is the picture's own words, and a note is words about one object"). */
export const TEXT = {
  /** Widest a text's words run before they wrap, in a cell and at a side. */
  wrap: 160,
  /** Room between the words and the box a fill or a border draws around them, on every side. */
  pad: 8,
  /** The corner radius of that box. */
  radius: 4,
  /** Space between the drawing and a text at its side, and between the texts of a side. */
  gap: 16,
  /** Space between two texts at the foot. */
  footGap: 8,
};

/** Lanes (specs/decisions, "Lanes run one way"). */
export const LANE = {
  /** Space between a lane's side and the content in it, across. */
  padX: 20,
  /** Space between a lane's top or bottom and the content in it, down. */
  pad: 16,
  /** Widest a layer lane's header may grow for its label; longer labels wrap. */
  headMax: 112,
  /** Space around a lane's label inside its header. */
  labelInset: 12,
  /** Distance from the header's top to the top of the label's line box. */
  labelTop: 10,
  /** Space kept between a column lane's side and any edge that runs beside it. */
  lineClear: 8,
};

/** A column's heading (specs/decisions, "Columns beside layers"). */
export const HEADING = {
  /** Space between the heading row and what lies below it. */
  gap: 16,
  /** How near an edge may come to a heading before the write is refused. */
  clear: 6,
};

/** System nodes (specs/decisions, "Layers unseen, groups as systems"). */
export const GROUP = {
  /** Space between a group's border and its members, left, right and below. */
  pad: 24,
  /** Space between a group's border top and the top of its first layer: the label sits in it. */
  head: 40,
  /** Distance from the node's top to the top of the label's line box. */
  labelTop: 12,
  /** Distance from the node's left side to the label. */
  labelInset: 16,
  /** Least space between a node and a node outside it. */
  clear: 16,
  /** Space between a group's label and its second, quieter part. */
  sublabelGap: 10,
  /** Least space between two nodes side by side. */
  gap: 24,
  /** Space kept between a group's label and any edge that passes it. */
  labelClear: 6,
  /** Space between a group's side and its label outside it (specs/decisions, "A region's label sits at a fraction of a side"). */
  outsideGap: 12,
};

/** Routing tokens (specs/decisions, "Our own gap router"). */
export const ROUTE = {
  /** Preferred distance between neighbouring ports on one node side. */
  portPitch: 16,
  /** Least distance between neighbouring ports, so that arrowheads stay apart. */
  portMin: 12,
  /** Least distance from a node corner to a port. */
  portInset: 16,
  /** Least distance from a node to a vertical track in the gap beside it. */
  gapPad: 8,
  /** Least run of an edge from a node to the first track of a gutter (specs/decisions, "The router draws clean edges and the agent makes their room"). */
  endRun: 16,
  /** Distance an edge keeps from the nodes of a layer it passes, where its corridor has room. */
  passClear: 24,
  /** Distance between neighbouring vertical tracks in a gap. */
  gapPitch: 12,
  /** Least horizontal space between two runs on one gutter track. */
  runSeparation: 12,
  /** Least sideways step of an edge that cannot run straight. */
  minJog: 12,
  /** Space between an edge label and its own edge. */
  labelGap: 4,
  /** Clearance kept between an edge label and any other edge. */
  labelClear: 4,
  /** Least space between two labels side by side, so that they do not read as one. */
  labelSpace: 24,
  /** Room a gutter adds on its side next to a layer that holds a store, past a cylinder's lid and base. */
  storeRoom: 8,
  /** This many unlabelled edges of one kind on a crowded node side share a trunk. */
  bundleMin: 2,
  /** This many unlabelled edges of one kind leaving one node side leave as one bundle, crowded or not (specs/decisions, "Fan-outs of three bundle"). */
  fanOut: 3,
  /** Space on each side of the label of an edge that runs sideways between neighbours. */
  sideLabelPad: 12,
  /** Space on each side of a label that sits on such an edge, so that the edge shows past it and its arrowhead. */
  onLabelPad: 20,
  /** Gap between a run and a label on the edge that comes into it, past a rounded corner. */
  throughGap: 8,
  /** Room a label on an edge keeps from the end of a gutter, for the edge's arrowhead. */
  onArrow: 12,
  /** A sideways edge with a wider label goes round through the gutter instead. */
  sideLabelMax: 200,
  /** Room on each side of an edge that runs through an otherwise empty column of a layer. */
  corridorPad: 16,
};
