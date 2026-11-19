// The model's public surface: the types, file I/O, validation and operations.

export { closest, editDistance } from "./file/suggest.ts";
export { flagOf, listOf, numberOf, RESET } from "./file/words.ts";
export { readDiagram, writeDiagram } from "./io.ts";
export * from "./objects/index.ts";
export * from "./ops.ts";
export { checkIntegrity, validateDiagram } from "./schema.ts";
