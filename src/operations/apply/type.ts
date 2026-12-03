import type { OpError } from "../../core/errors.ts";
import {
  builtInType,
  misfits,
  sortOfKind,
  type TypeSort,
  typesOf,
} from "../../objects/classes/type.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { RESET } from "../../objects/file/words.ts";
import { everyNode } from "../../objects/places.ts";
import { stated, typeKinds } from "../../theme/paint.ts";
import { bothOnLink, paintOf, unknownType } from "./find.ts";
import { setGroupType } from "./group.ts";
import { unname } from "./legend.ts";
import { missingField, type Run, type State, touch } from "./shared.ts";

/** The fields a type of the diagram's own holds, which `type --set` merges into the ones it had. */
const TYPE_FIELDS = [
  "base",
  "shape",
  "radius",
  "dash",
  "head",
  "fill",
  "border",
  "borderWidth",
  "color",
] as const;

/** The fields of a type that hold numbers. */
const NUMBERS = new Set<string>(["radius", "borderWidth"]);

type Fields = Record<string, unknown>;

/** What a type held, with what the operation names: `-` takes an attribute away. */
function merged(now: Fields | undefined, op: Fields, fields: readonly string[]): Fields {
  const out: Fields = { ...(now ?? {}) };
  for (const f of fields) {
    const v = op[f];
    if (typeof v !== "string") continue;
    if (v === RESET) delete out[f];
    else out[f] = NUMBERS.has(f) ? Number(v) : v;
  }
  return out;
}

/** A type of the diagram's own. */
type DiagramType = NonNullable<Diagram["types"]>[number];

/**
 * Sorts of node, edge or group of the diagram's own: a change reaches every object of the sort. A type keeps the sort of
 * object it was made for, and states only what fits it, such as a shape for a node's, so that no object ever changes
 * its sort.
 */
export const typeSet: Run<"type.set"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    const list = d.types ?? [];
    const now = list.find((x) => x.id === id);
    const type = {
      ...merged(now as unknown as Fields, op as Fields, TYPE_FIELDS),
      id,
    } as DiagramType;
    const refused = typeRefusal(d, { type, now, kinds: typeKinds(paintOf(s)) }, i);
    if (refused !== undefined) return [refused];
    const at = list.findIndex((x) => x.id === id);
    const next = at >= 0 ? list.with(at, type) : [...list, type];
    const headless = bothHeadless(s, next, id, i, op as Fields);
    if (headless !== undefined) return [headless];
    d.types = next;
    touch(s, id);
  }
  return [];
};

/**
 * The refusal of an edge of the type `id` with arrowheads at both ends, where the types `next` leave its type with no
 * head, by its own `head: off` or by a new base, as `edge --set --both on` on such a type is refused.
 */
function bothHeadless(
  s: State,
  next: NonNullable<Diagram["types"]>,
  id: string,
  i: number,
  op: Fields,
): OpError | undefined {
  for (const e of s.d.edges) {
    if (e.both !== true || !typesOf(next, e).includes(id)) continue;
    const head = stated(paintOf(s), next, e.type, "head");
    if (head?.value !== "off") continue;
    const field = op.head !== undefined ? "head" : "base";
    return bothOnLink({ id: e.id, type: e.type }, i, field, String(op[field]));
  }
  return undefined;
}

/**
 * The refusal of a type as `type --set` leaves it: no base, a base that is no kind or that leads back to it, a base
 * of another sort than it had, or an attribute that does not fit its sort, such as a shape on a type of no node.
 */
function typeRefusal(
  d: Diagram,
  t: { type: DiagramType; now: DiagramType | undefined; kinds: Record<TypeSort, string[]> },
  i: number,
): OpError | undefined {
  const { type, now, kinds } = t;
  if (type.base === undefined) return missingField("base", i);
  const others = (d.types ?? []).filter((x) => x.id !== type.id);
  const chainOf = (x: string): string[] => {
    const up = others.find((y) => y.id === x);
    return up === undefined ? [x] : [x, ...chainOf(up.base)];
  };
  const sort = sortOfKind(chainOf(type.base).at(-1) as string, kinds);
  if (sort === undefined || chainOf(type.base).includes(type.id)) {
    return unknownType(d, type.base, i, undefined, "base");
  }
  const was = now === undefined ? undefined : sortOfKind(chainOf(now.base).at(-1) as string, kinds);
  if (was !== undefined && was !== sort) {
    return unknownType(d, type.base, i, { sort: was, kinds: kinds[was] }, "base");
  }
  const [misfit] = misfits(type, sort);
  return misfit === undefined
    ? undefined
    : { code: "unknown-field", index: i, field: misfit, found: misfit, facts: {} };
}

/**
 * Removes types of the diagram's own that no other type is based on; objects of a removed type take the built-in type
 * it started from.
 */
export const typeRemove: Run<"type.remove"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    if (!(d.types ?? []).some((x) => x.id === id)) return [unknownType(d, id, i, undefined, "id")];
    const left = (d.types ?? []).filter((x) => x.id !== id);
    if (left.some((x) => x.base === id)) return [unknownType(d, id, i, undefined, "id")];
    retype(d, id, builtInType(d.types, id));
    if (left.length > 0) d.types = left;
    else delete d.types;
    unname(d, "type", id);
    touch(s, id);
  }
  return [];
};

/** Gives every object of the type `id` the type `to`. */
function retype(d: Diagram, id: string, to: string): void {
  for (const o of [...everyNode(d), ...d.edges]) if (o.type === id) o.type = to;
  for (const g of d.groups ?? []) if (g.type === id) setGroupType(g, to);
}

/** Gives an object of the sort `sort` a defined type, whose base must be a kind the theme declares of that sort. */
export function setType(
  s: State,
  o: { type?: string } | undefined,
  type: string,
  sort: TypeSort,
  i: number,
): OpError[] {
  const d = s.d;
  const of = { sort, kinds: typeKinds(paintOf(s))[sort] };
  if (!(d.types ?? []).some((x) => x.id === type)) return [unknownType(d, type, i, of)];
  if (o === undefined || !of.kinds.includes(builtInType(d.types, type))) {
    return [unknownType(d, type, i, of)];
  }
  o.type = type;
  return [];
}
