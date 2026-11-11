// The model's public surface: the types, file I/O, validation and operations.

export { type ApplyResult, applyOps } from "./apply/index.ts";
export { readDiagram, writeDiagram } from "./io.ts";
export type { Column } from "./objects/column.ts";
export {
  type Diagram,
  type DiagramTitle,
  FORMAT_VERSION,
  SIZINGS,
  type Sizing,
} from "./objects/diagram.ts";
export {
  DEFAULT_EDGE_KIND,
  EDGE_BENDS,
  EDGE_KINDS,
  EDGE_SIDES,
  EDGE_STRETCHES,
  type Edge,
  type EdgeBend,
  type EdgeKind,
  type EdgeSide,
  type EdgeStretch,
  type EdgeStyleName,
  type EdgeVia,
  STEP_NUMBER_MAX,
  VIA_SIDES,
  type ViaSide,
} from "./objects/edge.ts";
export { GROUP_KINDS, type Group, type GroupKind } from "./objects/group.ts";
export {
  GROUP_TITLES,
  type GroupTitle,
  LABEL_ALIGNS,
  LABEL_PLACES,
  type LabelAlign,
  type LabelPlace,
} from "./objects/label.ts";
export type { Lane } from "./objects/lane.ts";
export { LAYER_LOOKS, type Layer, type LayerLook } from "./objects/layer.ts";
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
} from "./objects/legend.ts";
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
} from "./objects/mark.ts";
export {
  DEFAULT_NODE_KIND,
  DEFAULT_SIZE,
  type DiagramNode,
  NODE_KINDS,
  type NodeKind,
  SIZE_MULTIPLES,
  SIZE_STEPS,
  type SizeMultiple,
  type SizeStep,
} from "./objects/node.ts";
export type { Note } from "./objects/note.ts";
export {
  type Look,
  OWN_KEYS,
  type Own,
  type OwnSort,
  SIZE_KEYS,
  SPACING_KEYS,
  type SpacingKey,
  STYLE_KEYS,
  type Style,
  type StyleKey,
} from "./objects/style.ts";
export { type DiagramText, TEXT_PLACES, type TextPlace, textPlace } from "./objects/text.ts";
export { SHAPE_KINDS, type Shape, type TypeDef } from "./objects/type.ts";
export type { Wall } from "./objects/wall.ts";
export * from "./ops.ts";
export { checkIntegrity, validateDiagram } from "./schema.ts";
export { closest, editDistance } from "./suggest.ts";
