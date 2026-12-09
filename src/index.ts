// grafical's library surface. The command line in src/cli is built on it.

export { check } from "./check/index.ts";
export type { DefectCode } from "./core/error-codes.ts";
export type { Defect, OpError } from "./core/errors.ts";
export type { Point, Rect } from "./core/geometry.ts";
export { layout } from "./layout/index.ts";
export type * from "./layout/scene/scene.ts";
export * from "./objects/index.ts";
export { renderPng, renderSvg } from "./render/index.ts";
export { createMeasurer, createStubMeasurer } from "./text/index.ts";
export type * from "./text/types.ts";
export type { TextRole } from "./theme/themes.ts";
