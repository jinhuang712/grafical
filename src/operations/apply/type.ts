import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { everyNode, type NodeKind } from "../../objects/node.ts";
import { drawnKind, kindsOf, type Shape, sortOfKind } from "../../objects/type.ts";
import { nodeTypes, shapeDrawer } from "../../style/paint.ts";
import { paintOf, unknownType } from "./find.ts";
import { setGroupKind } from "./group.ts";
import { unname } from "./legend.ts";
import { missingField, type Run, type State, touch } from "./shared.ts";
import { type Fields, merged } from "./style.ts";

/** The fields a type of the diagram's own holds, which `type --set` merges into the ones it had. */
const TYPE_FIELDS = ["base", "shape", "fill", "border", "borderWidth", "color"] as const;

/** A type of the diagram's own. */
type DiagramType = NonNullable<Diagram["types"]>[number];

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
    } as DiagramType;
    const refused = typeRefusal(d, { type, now, nodes: nodeTypes(paintOf(s)) }, i);
    if (refused !== undefined) return [refused];
    const at = list.findIndex((x) => x.id === id);
    if (at >= 0) list[at] = type;
    else list.push(type);
    d.types = list;
    redrawTyped(d, shapeDrawer(paintOf(s)));
    touch(s, id);
  }
  return [];
};

/**
 * The refusal of a type as `type --set` leaves it: no base, a base that is no kind or that leads back to it, a base
 * of another sort than it had, or a shape on a type of no node.
 */
function typeRefusal(
  d: Diagram,
  t: { type: DiagramType; now: DiagramType | undefined; nodes: readonly NodeKind[] },
  i: number,
): OpError | undefined {
  const { type, now, nodes } = t;
  if (type.base === undefined) return missingField("base", i);
  const others = (d.types ?? []).filter((x) => x.id !== type.id);
  const chainOf = (x: string): string[] => {
    const up = others.find((y) => y.id === x);
    return up === undefined ? [x] : [x, ...chainOf(up.base)];
  };
  const sort = sortOfKind(chainOf(type.base).at(-1) as string, nodes);
  if (sort === undefined || chainOf(type.base).includes(type.id)) {
    return unknownType(d, type.base, i, [], "base");
  }
  const was = now === undefined ? undefined : sortOfKind(chainOf(now.base).at(-1) as string, nodes);
  if (was !== undefined && was !== sort) {
    return unknownType(d, type.base, i, kindsOf(nodes)[was], "base");
  }
  if (type.shape !== undefined && sort !== "node") {
    return { code: "unknown-field", index: i, field: "shape", found: "shape", facts: {} };
  }
  return undefined;
}

/** Every object with a type of the diagram's own takes the kind that type draws now, by the theme's `drawer`. */
function redrawTyped(d: Diagram, drawer: (shape: Shape) => NodeKind) {
  for (const o of [...everyNode(d), ...d.edges]) {
    if (o.type !== undefined) (o as { kind: string }).kind = drawnKind(d, o.type, drawer);
  }
  for (const g of d.groups ?? []) {
    if (g.type !== undefined) setGroupKind(g, drawnKind(d, g.type, drawer));
  }
}

/** Removes types of the diagram's own that no other type is based on; objects of a removed type lose it. */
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

/** Gives an object a defined type, whose base must be a kind of that sort of object. */
export function setType(
  s: State,
  o: { kind: string; type?: string } | undefined,
  type: string,
  kinds: readonly string[],
  i: number,
): OpError[] {
  const d = s.d;
  if (!(d.types ?? []).some((x) => x.id === type)) return [unknownType(d, type, i, kinds)];
  const kind = drawnKind(d, type, shapeDrawer(paintOf(s)));
  if (o === undefined || !kinds.includes(kind)) return [unknownType(d, type, i, kinds)];
  o.type = type;
  o.kind = kind;
  return [];
}
