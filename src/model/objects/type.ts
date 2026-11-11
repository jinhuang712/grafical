/** The shapes a type may choose (specs/decisions, "A type may choose its shape"), with the kind that draws each. */
export const SHAPE_KINDS = {
  box: "service",
  round: "state",
  pill: "actor",
  cylinder: "store",
  diamond: "decision",
  "small-diamond": "choice",
  dot: "initial",
  ring: "final",
} as const;
export type Shape = keyof typeof SHAPE_KINDS;

/** A sort of node, edge or group an agent defines (specs/decisions, "A type holds attributes"). */
export interface TypeDef {
  id: string;
  /** A built-in kind or another type. */
  base: string;
  shape?: Shape;
  fill?: string;
  border?: string;
  borderWidth?: number;
  color?: string;
}
