// The objects' types and constants that the model and the library both export, listed once.

export type { Column } from "./column.ts";
export {
  type Diagram,
  type DiagramTitle,
  FORMAT_VERSION,
  SIZINGS,
  type Sizing,
} from "./diagram.ts";
export {
  DEFAULT_EDGE_KIND,
  EDGE_BENDS,
  EDGE_KINDS,
  EDGE_STRETCHES,
  type Edge,
  type EdgeBend,
  type EdgeKind,
  type EdgeStretch,
  type EdgeStyleName,
  type EdgeVia,
  STEP_NUMBER_MAX,
  VIA_SIDES,
  type ViaSide,
} from "./edge.ts";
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
export { GROUP_KINDS, type Group, type GroupKind } from "./group.ts";
export {
  GROUP_TITLES,
  type GroupTitle,
  LABEL_PLACES,
  type LabelPlace,
} from "./label.ts";
export type { Lane } from "./lane.ts";
export { LAYER_LOOKS, type Layer, type LayerLook } from "./layer.ts";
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
} from "./legend.ts";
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
} from "./mark.ts";
export { DEFAULT_NODE_KIND, type DiagramNode, type NodeKind } from "./node.ts";
export type { Note } from "./note.ts";
export type { Style } from "./style.ts";
export { type DiagramText, TEXT_PLACES, type TextPlace, textPlace } from "./text.ts";
export type { Shape, TypeDef } from "./type.ts";
export type { Wall } from "./wall.ts";
