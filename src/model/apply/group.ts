import type { OpError } from "../../errors.ts";
import { orderByColumns } from "../objects/column.ts";
import type { Diagram } from "../objects/diagram.ts";
import type { Edge } from "../objects/edge.ts";
import type { Group } from "../objects/group.ts";
import {
  GROUP_KINDS,
  groupChain,
  groupHeight,
  groupNodes,
  inGroup,
  innerGroups,
  MAX_GROUP_DEPTH,
} from "../objects/group.ts";
import { laneRun, orderByLanes } from "../objects/lane.ts";
import type { Layer } from "../objects/layer.ts";
import { type DiagramNode, everyNode } from "../objects/node.ts";
import { drawnKind } from "../objects/type.ts";
import type { OpOf } from "../ops.ts";
import { closest } from "../suggest.ts";
import { RESET } from "../words.ts";
import { follow } from "./like.ts";
import { findNode, missingNodes } from "./node.ts";
import { blockAt, oneOfPlaces, onePlace } from "./place.ts";
import {
  dupError,
  missingField,
  orNone,
  type Run,
  type State,
  touch,
  unusedKind,
} from "./shared.ts";
import { ownOf, styleOf } from "./style.ts";
import { unknownType } from "./type.ts";

// --- Groups (specs/decisions, "Every layered diagram type") ---

function setGroup(s: State, ids: readonly string[], group: string | undefined) {
  for (const id of ids) {
    const at = findNode(s.d, id);
    if (!at || at.node.group === group) continue;
    if (group === undefined) delete at.node.group;
    else at.node.group = group;
    touch(s, id);
  }
}

/** Sets the group a group sits in, or takes it out of every group. */
function setParent(s: State, id: string, parent: string | undefined) {
  const g = s.d.groups?.find((x) => x.id === id);
  if (g === undefined || g.in === parent) return;
  if (parent === undefined) delete g.in;
  else g.in = parent;
  touch(s, id);
}

/** A group that would sit more than three deep, with what is inside it, or inside itself. */
function nestError(
  d: Diagram,
  id: string,
  parent: string,
  i: number,
  field: string,
): OpError | undefined {
  const around = groupChain(d, parent);
  // The value at fault: the group it would sit in, or the group joining another.
  const found = field === "in" ? parent : id;
  if (around.includes(id)) {
    return {
      code: "group-cycle",
      index: i,
      field,
      found,
      facts: { chain: [id, ...around.slice(0, around.indexOf(id) + 1)] },
    };
  }
  const levels = around.length + groupHeight(d, id);
  if (levels <= MAX_GROUP_DEPTH) return undefined;
  return {
    code: "group-too-deep",
    index: i,
    field,
    found,
    facts: { count: levels, max: MAX_GROUP_DEPTH, chain: [id, ...around] },
  };
}

const isGroup = (d: Diagram, id: string) => (d.groups ?? []).some((x) => x.id === id);

export function addGroup(
  s: State,
  id: string,
  label: string,
  sublabel: string | undefined,
  parent: string | undefined,
  i: number,
): OpError[] {
  const d = s.d;
  const errors: OpError[] = [];
  const dup = dupError(d, id, i);
  if (dup) errors.push(dup);
  if (parent !== undefined && !isGroup(d, parent)) errors.push(unknownGroup(d, parent, i, "in"));
  if (errors.length > 0) return errors;
  const deep = parent === undefined ? undefined : nestError(d, id, parent, i, "in");
  if (deep) return [deep];
  const group: Group = { id, label };
  if (sublabel !== undefined) group.sublabel = sublabel;
  if (parent !== undefined) group.in = parent;
  d.groups = [...(d.groups ?? []), group];
  touch(s, id);
  return [];
}

/** Nodes, and groups that move inside this one with everything in them, join a group. */
export function joinGroup(
  s: State,
  group: string,
  members: readonly string[],
  i: number,
  groupField: string,
  memberField: string,
): OpError[] {
  const d = s.d;
  const g = d.groups?.find((x) => x.id === group);
  if (!g) return [unknownGroup(d, group, i, groupField)];
  const errors = missingNodes(
    d,
    members.filter((id) => !isGroup(d, id)),
    i,
    memberField,
  );
  if (errors.length > 0) return errors;
  for (const id of members) {
    if (!isGroup(d, id)) {
      setGroup(s, [id], g.id);
      continue;
    }
    const wrong = nestError(d, id, g.id, i, memberField);
    if (wrong) return [wrong];
    setParent(s, id, g.id);
  }
  return [];
}

/** Nodes or groups leave every group. */
export function leaveGroup(s: State, members: readonly string[]) {
  for (const id of members) {
    if (isGroup(s.d, id)) setParent(s, id, undefined);
    else setGroup(s, [id], undefined);
  }
}

export function removeGroup(s: State, id: string, out: boolean, i: number): OpError[] {
  const d = s.d;
  const groups = d.groups ?? [];
  const g = groups.find((x) => x.id === id);
  if (!g) return [unknownGroup(d, id, i, "id")];
  // Its nodes and inner groups move into the group around it, or out of every group.
  const into = out ? undefined : g.in;
  const members = everyNode(d)
    .filter((n) => n.group === g.id)
    .map((n) => n.id);
  for (const c of innerGroups(d, g.id)) setParent(s, c, into);
  d.groups = groups.filter((x) => x.id !== g.id);
  touch(s, g.id);
  setGroup(s, members, into);
  // The edges that end at the group go with it, as a node's do (specs/decisions, "Edges that end at containers").
  const gone = d.edges.filter((e) => e.from === g.id || e.to === g.id);
  d.edges = d.edges.filter((e) => e.from !== g.id && e.to !== g.id);
  touch(s, ...gone.map((e) => e.id));
  return [];
}

/** Sets the kind that draws a group: `group` is its default and is never written. */
export function setGroupKind(g: Group, kind: string): void {
  if (kind === "group") delete g.kind;
  else g.kind = kind as NonNullable<Group["kind"]>;
}

/**
 * A group's type (specs/decisions, "A type sets a shape and a dash, and one object cannot change them"): a built-in one, one of
 * the diagram's own group types, or `-` for the built-in type that draws it.
 */
function groupType(s: State, g: Group, id: string, raw: string, i: number): OpError[] {
  const d = s.d;
  if (raw === RESET) delete g.type;
  else if ((GROUP_KINDS as readonly string[]).includes(raw)) {
    delete g.type;
    setGroupKind(g, raw);
  } else {
    const kind = (d.types ?? []).some((x) => x.id === raw) ? drawnKind(d, raw) : undefined;
    if (kind === undefined || !(GROUP_KINDS as readonly string[]).includes(kind)) {
      return [unknownType(d, raw, i, GROUP_KINDS)];
    }
    g.type = raw;
    setGroupKind(g, kind);
  }
  touch(s, id);
  return [];
}

export const groupSet: Run<"group.set"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    const g = d.groups?.find((x) => x.id === id);
    if (g === undefined) {
      if (op.label === undefined) return [missingField("label", i)];
      const errors = addGroup(
        s,
        id,
        op.label,
        op.sublabel === undefined ? undefined : orNone(op.sublabel),
        op.in === undefined ? undefined : orNone(op.in),
        i,
      );
      if (errors.length > 0) return errors;
    } else {
      if (op.label !== undefined) {
        g.label = op.label;
        touch(s, id);
      }
      if (op.sublabel !== undefined) {
        if (op.sublabel === RESET) delete g.sublabel;
        else g.sublabel = op.sublabel;
        touch(s, id);
      }
      if (op.in !== undefined) {
        const parent = orNone(op.in);
        if (parent === undefined) {
          if (g.in !== undefined) leaveGroup(s, [id]);
        } else if (parent !== g.in) {
          const errors = joinGroup(s, parent, [id], i, "in", "id");
          if (errors.length > 0) return errors;
        }
      }
    }
    const group = d.groups?.find((x) => x.id === id) as Group;
    if (op.type !== undefined) {
      const errors = groupType(s, group, id, op.type, i);
      if (errors.length > 0) return errors;
    }
    if (op.style !== undefined) {
      const errors = styleOf(s, group, id, op.style, i);
      if (errors.length > 0) return errors;
    }
    ownOf(s, "group", group, id, op);
    if (op.like !== undefined) {
      const errors = follow(
        s,
        id,
        op.like,
        d.groups ?? [],
        (x) => unknownGroup(d, x, i, "like"),
        i,
      );
      if (errors.length > 0) return errors;
    }
  }
  return [];
};

/**
 * Puts groups, each with its inner groups, as one block in the order given: before or after another group, or first or
 * last among the groups and nodes beside them, in every layer they span (specs/decisions, "Every region that has an
 * order moves by the same four places").
 */
export function moveGroups(s: State, op: OpOf<"group.move">, i: number): OpError[] {
  const d = s.d;
  const groups = d.groups ?? [];
  const placeErrors = onePlace(op, i);
  if (placeErrors.length > 0) return placeErrors;
  for (const id of op.ids) {
    if (!groups.some((g) => g.id === id)) return [unknownGroup(d, id, i, "id")];
  }
  const ref = op.before ?? op.after;
  const field = op.before !== undefined ? "before" : "after";
  if (ref !== undefined && !groups.some((g) => g.id === ref))
    return [unknownGroup(d, ref, i, field)];
  const spans = (id: string) => (l: Layer) => l.nodes.some((n) => inGroup(d, n, id));
  // A group's borders are its own and its inner groups' (specs/decisions, "Every layered diagram type"), so a group
  // cannot go beside itself or a group around or inside it, and no group of one move holds another.
  for (const [k, id] of op.ids.entries()) {
    const held = op.ids.find((x, m) => m !== k && (x === id || groupChain(d, id).includes(x)));
    if (held !== undefined) {
      return [{ code: "bad-reference", index: i, field: "id", found: held, facts: { group: id } }];
    }
    if (ref === undefined) continue;
    if (groupChain(d, id).includes(ref) || groupChain(d, ref).includes(id)) {
      return [{ code: "bad-reference", index: i, field, found: ref, facts: { group: id } }];
    }
    if (!d.layers.some((l) => spans(id)(l) && spans(ref)(l))) {
      return [{ code: "no-shared-layer", index: i, field, found: ref, facts: { group: id } }];
    }
  }
  // First and last are among what lies in the same group: the group around the moved ones, or the whole layer.
  const around = groups.find((g) => g.id === op.ids[0])?.in;
  const stray = op.ids.find((id) => groups.find((g) => g.id === id)?.in !== around);
  if (ref === undefined && stray !== undefined) {
    return [
      { code: "bad-reference", index: i, field: "id", found: stray, facts: { group: stray } },
    ];
  }
  const scope = (n: DiagramNode) => around === undefined || inGroup(d, n, around);
  const anchor = ref === undefined ? undefined : (n: DiagramNode) => inGroup(d, n, ref);
  for (const l of d.layers) {
    const block = op.ids.flatMap((id) => l.nodes.filter((n) => inGroup(d, n, id)));
    if (block.length === 0) continue;
    const rest = l.nodes.filter((n) => !block.includes(n));
    const at = blockAt(l.nodes, block, rest, op, anchor, scope);
    const next = [...rest.slice(0, at), ...block, ...rest.slice(at)];
    if (next.some((n, k) => n !== l.nodes[k])) touch(s, ...block.map((n) => n.id));
    l.nodes = next;
  }
  return [];
}

/**
 * Copies a group, the groups inside it, its nodes and the edges between them, and with `outside` its edges to
 * everything else (specs/decisions, "A group copy holds its inside"). Each copied node joins its original's layer,
 * before or after the other group's borders there, as group.move puts them (specs/decisions, "The agent states every
 * order").
 */
export function copyGroup(s: State, op: OpOf<"group.copy">, i: number): OpError[] {
  const d = s.d;
  const groups = d.groups ?? [];
  const g = groups.find((x) => x.id === op.id);
  if (!g) return [unknownGroup(d, op.id, i, "id")];
  const inner = groups.filter((x) => x.id !== g.id && groupChain(d, x.id).includes(g.id));
  const groupMembers = groupNodes(d, g.id);
  const copyOf = new Map<string, string>([[g.id, op.into]]);
  for (const x of [...inner, ...groupMembers]) copyOf.set(x.id, `${x.id}${op.suffix}`);
  const mapped = (id: string) => copyOf.get(id) ?? id;
  const hosts = d.layers.filter((l) => l.nodes.some((n) => copyOf.has(n.id)));
  // The groups with a node in every layer of the copy, but those it would split.
  const sharing = groups
    .filter((x) => !inner.includes(x))
    .filter((x) => hosts.every((l) => l.nodes.some((n) => inGroup(d, n, x.id))))
    .map((x) => x.id);
  const set = (["before", "after"] as const).filter((k) => op[k] !== undefined);
  // The groups it may sit before or after.
  const refused = oneOfPlaces(set, i, () => ({ allowed: sharing }));
  if (refused !== undefined) return [refused];
  const field = set[0] as "before" | "after";
  const other = op[field] as string;
  if (!groups.some((x) => x.id === other)) return [unknownGroup(d, other, i, field)];
  // An alignment or a step to a node outside the group cannot hold for the node and its copy at once.
  const errors: OpError[] = [];
  for (const n of groupMembers) {
    for (const key of ["align", "from"] as const) {
      const to = n[key];
      if (to === undefined || copyOf.has(to)) continue;
      errors.push({
        code: "copy-conflict",
        index: i,
        field: key,
        found: to,
        facts: { node: n.id },
      });
    }
  }
  if (errors.length > 0) return errors;
  const inside = (end: string) => copyOf.has(end);
  const copiedEdges = d.edges.filter((e) =>
    op.outside === true ? inside(e.from) || inside(e.to) : inside(e.from) && inside(e.to),
  );
  const copies: Edge[] = copiedEdges.map((e) => {
    const from = mapped(e.from);
    const to = mapped(e.to);
    // A copied edge's id is its original's with the suffix, as every id the copy makes.
    return { ...structuredClone(e), id: `${e.id}${op.suffix}`, from, to };
  });
  const made = [
    op.into,
    ...inner.map((x) => mapped(x.id)),
    ...groupMembers.map((n) => mapped(n.id)),
  ];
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
  if (errors.length > 0) return errors;
  const unshared = hosts.find((l) => !l.nodes.some((n) => inGroup(d, n, other)));
  if (unshared !== undefined) {
    return [
      {
        code: "no-shared-layer",
        index: i,
        field,
        found: other,
        facts: { allowed: sharing, layer: unshared.id, group: g.id },
      },
    ];
  }
  const copyNode = (n: DiagramNode): DiagramNode => {
    const c = structuredClone(n);
    c.id = mapped(n.id);
    if (n.group !== undefined) c.group = mapped(n.group);
    if (n.align !== undefined) c.align = mapped(n.align);
    if (n.from !== undefined) c.from = mapped(n.from);
    return c;
  };
  for (const l of hosts) {
    const theirs = (n: DiagramNode) => inGroup(d, n, other);
    const at = field === "before" ? l.nodes.findIndex(theirs) : l.nodes.findLastIndex(theirs) + 1;
    l.nodes.splice(at, 0, ...l.nodes.filter((n) => copyOf.has(n.id)).map(copyNode));
  }
  const steppedNodes = (d.nodes ?? []).filter((n) => copyOf.has(n.id));
  if (steppedNodes.length > 0) d.nodes = [...(d.nodes ?? []), ...steppedNodes.map(copyNode)];
  const top: Group = { id: op.into, label: op.label };
  if (g.sublabel !== undefined) top.sublabel = g.sublabel;
  if (g.in !== undefined) top.in = g.in;
  if (g.titleAt !== undefined) top.titleAt = g.titleAt;
  if (g.kind !== undefined) top.kind = g.kind;
  if (g.type !== undefined) top.type = g.type;
  const nested = inner.map((x) => ({ ...x, id: mapped(x.id), in: mapped(x.in as string) }));
  d.groups = [...groups, top, ...nested];
  d.edges.push(...copies);
  // The copies keep their originals' lanes and columns. A place that their order would move is refused, not moved.
  const probe = structuredClone(d);
  const moved = new Set([...orderByLanes(probe), ...orderByColumns(probe)]);
  const key = laneRun(d) === "columns" ? "lane" : "column";
  const away = groupMembers.filter((n) => moved.has(mapped(n.id)));
  // The node whose own lane or column moves it, or else the first one moved.
  const original = away.find((n) => n[key] !== undefined) ?? away[0];
  if (original !== undefined) {
    return [
      {
        code: "copy-conflict",
        index: i,
        field: key,
        found: original[key] ?? "",
        facts: { node: original.id },
      },
    ];
  }
  touch(s, ...made, ...copies.map((e) => e.id));
  return [];
}

export function unknownGroup(d: Diagram, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-group",
    index: i,
    field,
    found: id,
    facts: {
      near: closest(
        id,
        (d.groups ?? []).map((g) => g.id),
      ),
    },
  };
}
