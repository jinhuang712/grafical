// A type: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in apply/type.ts and its difference in diff/type.ts.

import { z } from "zod";
import { nodeId } from "../fields.ts";
import { type Block, type Read, take, value } from "../file/read.ts";
import { block, num, ref } from "../file/write.ts";
import { ID, many, resettable } from "../words.ts";
import type { Diagram } from "./diagram.ts";
import { EDGE_KINDS } from "./edge.ts";
import { GROUP_KINDS } from "./group.ts";
import { NODE_KINDS } from "./node.ts";
import { lookFields } from "./style.ts";

/** The shapes a type may choose (specs/decisions, "A type sets a shape and a dash, and one object cannot change them"), with the kind that draws each. */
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

export const shapeField = z.enum(Object.keys(SHAPE_KINDS) as [Shape, ...Shape[]]).optional();

export const typeSchema = z.strictObject({
  id: nodeId,
  base: nodeId,
  shape: shapeField,
  ...lookFields,
});

/** A type of a parsed file, as the model holds it. */
export function buildType(s: z.output<typeof typeSchema>): TypeDef {
  return Object.fromEntries(
    Object.entries(s).filter(([, v]) => v !== undefined),
  ) as unknown as TypeDef;
}

// What a type is drawn as (specs/decisions, "A type holds attributes", "A type sets a shape and a dash, and one object cannot change them"): the kind that
// draws it, the sort of object it is for and the types an object has. Pure.

/** The built-in kinds of each sort of object a type may be made for. */
export const KINDS_OF = { node: NODE_KINDS, edge: EDGE_KINDS, group: GROUP_KINDS } as const;
export type TypeSort = keyof typeof KINDS_OF;

/** The sort of object a built-in kind draws, or undefined for a name that is no kind. */
export function sortOfKind(kind: string): TypeSort | undefined {
  for (const [sort, kinds] of Object.entries(KINDS_OF)) {
    if ((kinds as readonly string[]).includes(kind)) return sort as TypeSort;
  }
  return undefined;
}

/** The diagram's own type of this id, or undefined for a built-in kind or an unknown name. */
export function typeOf(d: Pick<Diagram, "types">, id: string): TypeDef | undefined {
  return d.types?.find((x) => x.id === id);
}

/** The kind that draws a type: its shape's, or its base's. A built-in kind draws itself. */
export function drawnKind(d: Pick<Diagram, "types">, id: string): string {
  const t = typeOf(d, id);
  if (t === undefined) return id;
  return t.shape === undefined ? drawnKind(d, t.base) : SHAPE_KINDS[t.shape];
}

/** The built-in kind at the end of a type's chain of bases: the sort of object the type is for. */
export function baseKind(d: Pick<Diagram, "types">, id: string): string {
  const t = typeOf(d, id);
  return t === undefined ? id : baseKind(d, t.base);
}

/** Every type a diagram names: the built-in kinds, then its own types. */
export function typeNames(d: Pick<Diagram, "types">): string[] {
  return [...NODE_KINDS, ...EDGE_KINDS, ...GROUP_KINDS, ...(d.types ?? []).map((x) => x.id)].filter(
    (x, i, all) => all.indexOf(x) === i,
  );
}

/** The sort of object a type, built in or of the diagram's own, is for; undefined for a name that is no type. */
export function sortOfType(d: Pick<Diagram, "types">, id: string): TypeSort | undefined {
  if (!typeNames(d).includes(id)) return undefined;
  return sortOfKind(baseKind(d, id));
}

/**
 * The types an object has: its own type and the types it is based on, down to the built-in kind; an object with no
 * type of its own has its kind (a group's absent kind is `group`).
 */
export function typesOf(d: Pick<Diagram, "types">, o: { type?: string; kind?: string }): string[] {
  if (o.type === undefined) return [o.kind ?? "group"];
  const out: string[] = [];
  for (
    let at: string | undefined = o.type;
    at !== undefined && !out.includes(at);
    at = typeOf(d, at)?.base
  ) {
    out.push(at);
  }
  return out;
}

export const TYPE_ATTRS = ["base", "shape", "fill", "border", "border-width", "color"];

export function writeTypes(d: Diagram): string[] {
  return (d.types ?? []).map((s) =>
    block("type", s.id, [
      ["base", ref(s.base)],
      ["shape", s.shape],
      ["fill", s.fill],
      ["border", s.border],
      ["border-width", num(s.borderWidth)],
      ["color", s.color],
    ]),
  );
}

export function readTypes(r: Read): Record<string, unknown>[] {
  return r.types.map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    take(
      b,
      {
        base: "base",
        shape: "shape",
        fill: "fill",
        border: "border",
        "border-width": "borderWidth",
        color: "color",
      },
      o,
    );
    return o;
  });
}

/** The kind that draws a type: its shape's, or its base's. */
function kindOf(types: Block[], id: string): string {
  const seen = new Set<string>();
  let at = id;
  for (;;) {
    const b = types.find((x) => x.id === at);
    if (b === undefined || seen.has(at)) return at;
    seen.add(at);
    const shape = b.attrs.get("shape");
    if (typeof shape === "string") return SHAPE_KINDS[shape as Shape] ?? at;
    at = value(b.attrs.get("base") as string) as string;
  }
}

/** An object's type: `kind` for the kind that draws it, and `type` when an agent defined it. */
export function typed(b: Block, types: Block[], o: Record<string, unknown>): void {
  const v = b.attrs.get("type");
  if (typeof v !== "string") return;
  const id = value(v) as string;
  o.kind = kindOf(types, id);
  if (types.some((x) => x.id === id)) o.type = id;
}

/** The operations on a type, by name, as the command line takes them. */
export const TYPE_OPS = {
  "type.set": many(ID, {
    base: ID,
    shape: resettable(shapeField),
    fill: resettable(lookFields.fill),
    border: resettable(lookFields.border),
    borderWidth: resettable(lookFields.borderWidth, true),
    color: resettable(lookFields.color),
  }),
  "type.remove": many(ID, {}),
};
