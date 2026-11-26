// The objects' types and constants that the model and the library both export, listed once.

export type { Style } from "./classes/style.ts";
export type { Shape, TypeDef } from "./classes/type.ts";
export {
  type Diagram,
  FORMAT_VERSION,
  SIZINGS,
  type Sizing,
} from "./diagram.ts";
export {
  DEFAULT_EDGE_KIND,
  EDGE_BENDS,
  EDGE_STRETCHES,
  type Edge,
  type EdgeBend,
  type EdgeKind,
  type EdgeStretch,
  type EdgeVia,
  STEP_NUMBER_MAX,
  VIA_SIDES,
  type ViaSide,
} from "./edges/edge.ts";
export { LABEL_ALIGNS, type LabelAlign } from "./file/fields.ts";
export {
  type Look,
  OWN_KEYS,
  type Own,
  type OwnSort,
  SIZE_KEYS,
  SPACING_KEYS,
  type SpacingKey,
  STYLE_KEYS,
  type StyleKey,
} from "./file/style-attributes.ts";
export {
  LEGEND_LISTS,
  LEGEND_PLACES,
  LEGEND_RUNS,
  type Legend,
  type LegendPlace,
  type LegendRun,
  type LegendSort,
  type LegendWords,
  weightKey,
} from "./legend/legend.ts";
export {
  DEFAULT_MARK_SHAPE,
  DEFAULT_MARK_SIZE,
  MARK_COLORS,
  MARK_SHAPES,
  MARK_SIZES,
  MARK_SLOTS,
  type Mark,
  type MarkShape,
  type MarkSize,
  type MarkSlot,
  type MarkStyle,
  markName,
  markStyle,
  markText,
} from "./nodes/mark.ts";
export { DEFAULT_NODE_KIND, type DiagramNode, type NodeKind } from "./nodes/node.ts";
export type { Column } from "./regions/column.ts";
export { DEFAULT_GROUP_KIND, type Group, type GroupKind } from "./regions/group.ts";
export type { Lane } from "./regions/lane.ts";
export { LAYER_LOOKS, type Layer, type LayerLook } from "./regions/layer.ts";
export type { Wall } from "./regions/wall.ts";
export {
  GROUP_TITLES,
  type GroupTitle,
  LABEL_PLACES,
  type LabelPlace,
} from "./texts/label.ts";
export type { Note } from "./texts/note.ts";
export { type DiagramText, TEXT_PLACES, type TextPlace, textPlace } from "./texts/text.ts";
