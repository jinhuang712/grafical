import type { OpError } from "../../errors.ts";
import { likelyType } from "../issues.ts";
import type { Diagram } from "../objects/diagram.ts";
import { EDGE_KINDS } from "../objects/edge.ts";
import { GROUP_KINDS } from "../objects/group.ts";
import { everyNode } from "../objects/node.ts";
import { drawnKind, KINDS_OF, sortOfKind } from "../objects/type.ts";
import { closest } from "../suggest.ts";
import { setGroupKind } from "./group.ts";
import { unname } from "./legend.ts";
import { missingField, type Run, touch } from "./shared.ts";
import { type Fields, merged } from "./style.ts";

const TYPE_FIELDS = ["base", "shape", "fill", "border", "borderWidth", "color"] as const;

/**
 * Sorts of node, edge or group of the diagram's own: a change reaches every object of the sort. A type keeps the sort of
 * object it was made for, and only a node's type chooses a shape, so that no object ever changes its sort.
 */
export const typeSet: Run<"type.set"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    const list = d.types ?? [];
    const now = list.find((x) => x.id === id);
    const type = {
      ...merged(now as unknown as Fields, op as Fields, TYPE_FIELDS),
      id,
    } as NonNullable<Diagram["types"]>[number];
    if (type.base === undefined) return [missingField("base", i)];
    const others = list.filter((x) => x.id !== id);
    const chainOf = (x: string): string[] => {
      const up = others.find((y) => y.id === x);
      return up === undefined ? [x] : [x, ...chainOf(up.base)];
    };
    const sort = sortOfKind(chainOf(type.base).at(-1) as string);
    if (sort === undefined || chainOf(type.base).includes(id)) {
      return [unknownType(d, type.base, i, [], "base")];
    }
    const was = now === undefined ? undefined : sortOfKind(chainOf(now.base).at(-1) as string);
    if (was !== undefined && was !== sort) {
      return [unknownType(d, type.base, i, KINDS_OF[was], "base")];
    }
    if (type.shape !== undefined && sort !== "node") {
      return [{ code: "unknown-field", index: i, field: "shape", found: "shape", facts: {} }];
    }
    const at = list.findIndex((x) => x.id === id);
    if (at >= 0) list[at] = type;
    else list.push(type);
    d.types = list;
    for (const o of [...everyNode(d), ...d.edges]) {
      if (o.type !== undefined) (o as { kind: string }).kind = drawnKind(d, o.type);
    }
    for (const g of d.groups ?? []) if (g.type !== undefined) setGroupKind(g, drawnKind(d, g.type));
    touch(s, id);
  }
  return [];
};

export const typeRemove: Run<"type.remove"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    if (!(d.types ?? []).some((x) => x.id === id)) return [unknownType(d, id, i, [], "id")];
    const left = (d.types ?? []).filter((x) => x.id !== id);
    if (left.some((x) => x.base === id)) return [unknownType(d, id, i, [], "id")];
    if (left.length > 0) d.types = left;
    else delete d.types;
    for (const o of [...everyNode(d), ...d.edges, ...(d.groups ?? [])]) {
      if (o.type === id) delete o.type;
    }
    unname(d, "type", id);
    touch(s, id);
  }
  return [];
};

export function unknownType(
  d: Diagram,
  id: string,
  i: number,
  kinds: readonly string[] = [],
  field = "type",
): OpError {
  // The diagram's own types of the sort asked for, or all of them when no sort is.
  const own = (d.types ?? [])
    .map((x) => x.id)
    .filter((x) => kinds.length === 0 || kinds.includes(drawnKind(d, x)));
  const sort = kinds === EDGE_KINDS ? "edge" : kinds === GROUP_KINDS ? "group" : "node";
  const likely = likelyType(id, kinds, own, sort);
  return {
    code: "unknown-type",
    index: i,
    field,
    found: id,
    facts: {
      near: closest(id, own, 3),
      ...(likely.length > 0 ? { likely } : {}),
      ...(kinds.length > 0 ? { allowed: [...kinds, ...own] } : {}),
    },
  };
}

/** Gives an object a defined type, whose base must be a kind of that sort of object. */
export function setType(
  d: Diagram,
  o: { kind: string; type?: string } | undefined,
  type: string,
  kinds: readonly string[],
  i: number,
): OpError[] {
  if (!(d.types ?? []).some((x) => x.id === type)) return [unknownType(d, type, i, kinds)];
  const kind = drawnKind(d, type);
  if (o === undefined || !kinds.includes(kind)) return [unknownType(d, type, i, kinds)];
  o.type = type;
  o.kind = kind;
  return [];
}
