// The model's public surface: the types, file I/O, validation and operations.

export { type ApplyResult, applyOps } from "./apply/index.ts";
export { readDiagram, writeDiagram } from "./io.ts";
export * from "./objects/index.ts";
export * from "./ops.ts";
export { checkIntegrity, validateDiagram } from "./schema.ts";
export { closest, editDistance } from "./suggest.ts";
export { flagOf, listOf, numberOf, RESET } from "./words.ts";
