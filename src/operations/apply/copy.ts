// Copying a group (specs/decisions, "A group copy holds its inside"): the copy, the groups inside it, its nodes and the
// edges between them, and with `outside` its edges to everything else.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { Edge } from "../../objects/edges/edge.ts";
import { labelOf, setLabel, titleOf, wordsOf } from "../../objects/labels.ts";
import { marksOf, putMark } from "../../objects/marks.ts";
import { groupNodes, inGroup } from "../../objects/members.ts";
import type { MarkSlot } from "../../objects/nodes/mark.ts";
import type { DiagramNode } from "../../objects/nodes/node.ts";
import { orderByColumns, orderByLanes } from "../../objects/order.ts";
import { freeNodes, nodesIn, orderNodes, putFree } from "../../objects/places.ts";
import { type Group, groupChain } from "../../objects/regions/group.ts";
import type { Layer } from "../../objects/regions/layer.ts";
import { laneRun } from "../../objects/runs.ts";
import type { OpOf } from "../ops.ts";
import { unknownGroup } from "./find.ts";
import { oneOfPlaces } from "./place.ts";
import { type State, touch, unusedKind } from "./shared.ts";

/** What a copy of group `g` takes: its inner groups, its nodes, the id of each copy and the layers that hold them. */
interface Copy {
  g: Group;
  inner: Group[];
  members: DiagramNode[];
  copyOf: Map<string, string>;
  hosts: Layer[];
}

/** Which side of which group the copy's nodes go on in each layer. */
interface CopyPlace {
  field: "before" | "after";
  other: string;
}

/**
 * Copies a group, the groups inside it, its nodes and the edges between them, and with `outside` its edges to
 * everything else (specs/decisions, "A group copy holds its inside"). Each copied node joins its original's layer,
 * before or after the other group's borders there, as group.move puts them (specs/decisions, "The agent states every
 * order").
 */
export function copyGroup(s: State, op: OpOf<"group.copy">, i: number): OpError[] {
  const d = s.d;
  const g = (d.groups ?? []).find((x) => x.id === op.id);
  if (!g) return [unknownGroup(d, op.id, i, "id")];
  const c = copyOf(d, g, op);
  const sharing = sharingGroups(d, c);
  const place = copyPlace(d, op, sharing, i);
  if ("code" in place) return [place];
  const tied = tiedOutside(c, i);
  if (tied.length > 0) return tied;
  const pairs = copiedEdges(d, c, op);
  const copies = pairs.map(([, e]) => e);
  const made = [
    op.into,
    ...c.inner.map((x) => mapped(c, x.id)),
    ...c.members.map((n) => mapped(c, n.id)),
  ];
  const taken = takenIds(d, made, copies, i);
  if (taken.length > 0) return taken;
  const unshared = c.hosts.find((l) => !nodesIn(d, l).some((n) => inGroup(d, n, place.other)));
  if (unshared !== undefined) {
    return [
      {
        code: "no-shared-layer",
        index: i,
        field: place.field,
        found: place.other,
        facts: { allowed: sharing, layer: unshared.id, group: g.id },
      },
    ];
  }
  placeCopies(d, c, place);
  putCopies(
    d,
    g,
    op,
    c.inner.map((x) => innerCopy(c, x)),
  );
  d.edges.push(...copies);
  copyLabels(d, [
    ...c.inner.map((x) => [x.id, mapped(c, x.id)] as const),
    ...pairs.map(([was, e]) => [was.id, e.id] as const),
  ]);
  const moved = movedCopy(d, c, i);
  if (moved !== undefined) return [moved];
  touch(s, ...made, ...copies.map((e) => e.id));
  return [];
}

/** The groups and nodes a copy of `g` holds, and the id each copy takes: the one named for `g`, the suffix for the rest. */
function copyOf(d: Diagram, g: Group, op: OpOf<"group.copy">): Copy {
  const inner = (d.groups ?? []).filter(
    (x) => x.id !== g.id && groupChain(d.groups, x.id).includes(g.id),
  );
  const members = groupNodes(d, g.id);
  const ids = new Map<string, string>([[g.id, op.into]]);
  for (const x of [...inner, ...members]) ids.set(x.id, `${x.id}${op.suffix}`);
  const hosts = d.layers.filter((l) => nodesIn(d, l).some((n) => ids.has(n.id)));
  return { g, inner, members, copyOf: ids, hosts };
}

/** The id of the copy of `id`, or `id` itself when the copy does not hold it. */
const mapped = (c: Copy, id: string) => c.copyOf.get(id) ?? id;

/** The groups with a node in every layer of the copy, but those it would split: the ones it may sit beside. */
function sharingGroups(d: Diagram, c: Copy): string[] {
  return (d.groups ?? [])
    .filter((x) => !c.inner.includes(x))
    .filter((x) => c.hosts.every((l) => nodesIn(d, l).some((n) => inGroup(d, n, x.id))))
    .map((x) => x.id);
}

/** The group the copy sits before or after, or the refusal of a place that names none, both or no such group. */
function copyPlace(
  d: Diagram,
  op: OpOf<"group.copy">,
  sharing: string[],
  i: number,
): CopyPlace | OpError {
  const set = (["before", "after"] as const).filter((k) => op[k] !== undefined);
  const refused = oneOfPlaces(set, i, () => ({ allowed: sharing }));
  if (refused !== undefined) return refused;
  const field = set[0] as "before" | "after";
  const other = op[field] as string;
  if (!(d.groups ?? []).some((x) => x.id === other)) return unknownGroup(d, other, i, field);
  return { field, other };
}

/** An alignment or a step to a node outside the group, which cannot hold for the node and its copy at once. */
function tiedOutside(c: Copy, i: number): OpError[] {
  const errors: OpError[] = [];
  for (const n of c.members) {
    for (const key of ["align", "from"] as const) {
      const to = n[key];
      if (to === undefined || c.copyOf.has(to)) continue;
      errors.push({
        code: "copy-conflict",
        index: i,
        field: key,
        found: to,
        facts: { node: n.id },
      });
    }
  }
  return errors;
}

/** Each copied edge with its original: those with both ends inside, or with `outside` one; a copy's id takes the suffix. */
function copiedEdges(d: Diagram, c: Copy, op: OpOf<"group.copy">): [Edge, Edge][] {
  const inside = (end: string) => c.copyOf.has(end);
  return d.edges
    .filter((e) =>
      op.outside === true ? inside(e.from) || inside(e.to) : inside(e.from) && inside(e.to),
    )
    .map((e) => [
      e,
      {
        ...structuredClone(e),
        id: `${e.id}${op.suffix}`,
        from: mapped(c, e.from),
        to: mapped(c, e.to),
      },
    ]);
}

/** The refusals of the ids the copy would make that are taken, or made twice; the first is the one `into` names. */
function takenIds(d: Diagram, made: string[], copies: Edge[], i: number): OpError[] {
  const errors: OpError[] = [];
  const seen = new Set<string>();
  for (const [k, id] of [...made, ...copies.map((e) => e.id)].entries()) {
    const kind = unusedKind(d, id);
    if (kind === undefined && !seen.has(id)) {
      seen.add(id);
      continue;
    }
    const is = kind === undefined ? {} : { is: kind };
    errors.push({
      code: "duplicate-id",
      index: i,
      field: k === 0 ? "into" : "suffix",
      found: id,
      facts: is,
    });
  }
  return errors;
}

/** A copy of node `n` whose group, alignment, steps and attachment point to the copies where they pointed inside. */
function copyNode(c: Copy, n: DiagramNode): DiagramNode {
  const out = structuredClone(n);
  out.id = mapped(c, n.id);
  if (n.group !== undefined) out.group = mapped(c, n.group);
  if (n.align !== undefined) out.align = mapped(c, n.align);
  if (n.from !== undefined) out.from = mapped(c, n.from);
  if (n.attach !== undefined) out.attach = mapped(c, n.attach);
  return out;
}

/** Puts each copied node in its original's layer, before the first or after the last node of the other group, with its original's marks. */
function placeCopies(d: Diagram, c: Copy, place: CopyPlace): void {
  const theirs = (n: DiagramNode) => inGroup(d, n, place.other);
  for (const l of c.hosts) {
    const nodes = nodesIn(d, l);
    const at = place.field === "before" ? nodes.findIndex(theirs) : nodes.findLastIndex(theirs) + 1;
    const copies = nodes.filter((n) => c.copyOf.has(n.id)).map((n) => copyNode(c, n));
    orderNodes(d, l, [...nodes.slice(0, at), ...copies, ...nodes.slice(at)]);
  }
  const free = freeNodes(d).filter((n) => c.copyOf.has(n.id));
  for (const n of free) putFree(d, copyNode(c, n));
  copyMarks(
    d,
    c.members.map((n) => [n.id, mapped(c, n.id)] as const),
  );
}

/**
 * Puts the copied group itself after the diagram's groups, then the copies of its inner groups: the copy has the label
 * the operation gives, and the original's sublabel, place, kind and type.
 */
function putCopies(d: Diagram, g: Group, op: OpOf<"group.copy">, inner: Group[]): void {
  const was = labelOf(d, g.id);
  const top: Group = { id: op.into };
  if (g.in !== undefined) top.in = g.in;
  d.groups = [...(d.groups ?? []), top, ...inner];
  setLabel(d, top.id, { text: op.label, sublabel: was?.sublabel });
  const title = titleOf(was);
  if (title !== undefined) setLabel(d, top.id, title);
  if (g.type !== undefined) top.type = g.type;
}

/** Gives each copy the label of its original, as `[original, copy]` pairs name them. */
function copyLabels(d: Diagram, pairs: readonly (readonly [string, string])[]): void {
  for (const [from, to] of pairs) {
    const label = labelOf(d, from);
    if (label !== undefined) setLabel(d, to, wordsOf(label));
  }
}

/** Gives each copied node the marks of its original, as `[original, copy]` pairs name them. */
function copyMarks(d: Diagram, pairs: readonly (readonly [string, string])[]): void {
  for (const [from, to] of pairs) {
    for (const [slot, mark] of Object.entries(marksOf(d, from) ?? {})) {
      putMark(d, to, slot as MarkSlot, structuredClone(mark));
    }
  }
}

/** The copy of an inner group, inside the copy of the group it sat in. */
const innerCopy = (c: Copy, x: Group): Group => ({
  ...x,
  id: mapped(c, x.id),
  in: mapped(c, x.in as string),
});

/**
 * The copies keep their originals' lanes and columns, and a place their order would move is refused, not moved: the
 * refusal names the node whose own lane or column moves it, or else the first one moved.
 */
function movedCopy(d: Diagram, c: Copy, i: number): OpError | undefined {
  const probe = structuredClone(d);
  const moved = new Set([...orderByLanes(probe), ...orderByColumns(probe)]);
  const key = laneRun(d) === "columns" ? "lane" : "column";
  const away = c.members.filter((n) => moved.has(mapped(c, n.id)));
  const original = away.find((n) => n[key] !== undefined) ?? away[0];
  if (original === undefined) return undefined;
  return {
    code: "copy-conflict",
    index: i,
    field: key,
    found: original[key] ?? "",
    facts: { node: original.id },
  };
}
