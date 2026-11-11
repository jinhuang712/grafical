// grafical's library surface. The command line in src/cli is built on it.

export { check } from "./check/index.ts";
export type { Defect, DefectCode, OpError } from "./errors.ts";
export { layout } from "./layout/index.ts";
export type { Column } from "./model/objects/column.ts";
export {
  type Diagram,
  type DiagramTitle,
  FORMAT_VERSION,
  SIZINGS,
  type Sizing,
} from "./model/objects/diagram.ts";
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
} from "./model/objects/edge.ts";
export { GROUP_KINDS, type Group, type GroupKind } from "./model/objects/group.ts";
export {
  GROUP_TITLES,
  type GroupTitle,
  LABEL_ALIGNS,
  LABEL_PLACES,
  type LabelAlign,
  type LabelPlace,
} from "./model/objects/label.ts";
export type { Lane } from "./model/objects/lane.ts";
export { LAYER_LOOKS, type Layer, type LayerLook } from "./model/objects/layer.ts";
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
} from "./model/objects/legend.ts";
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
} from "./model/objects/mark.ts";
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
} from "./model/objects/node.ts";
export type { Note } from "./model/objects/note.ts";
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
} from "./model/objects/style.ts";
export { type DiagramText, TEXT_PLACES, type TextPlace, textPlace } from "./model/objects/text.ts";
export { SHAPE_KINDS, type Shape, type TypeDef } from "./model/objects/type.ts";
export type { Wall } from "./model/objects/wall.ts";
export { renderPng, renderSvg } from "./render/index.ts";
export type * from "./scene.ts";
export { createMeasurer, createStubMeasurer } from "./text/index.ts";
export type * from "./text/types.ts";
