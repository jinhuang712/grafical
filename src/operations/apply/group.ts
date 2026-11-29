import type { OpError } from "../../core/errors.ts";
import { builtInType } from "../../objects/classes/type.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { RESET } from "../../objects/file/words.ts";
import { setLabel } from "../../objects/labels.ts";
import { inGroup } from "../../objects/members.ts";
import type { DiagramNode } from "../../objects/nodes/node.ts";
import { attachedNodes, everyNode, findNode, nodesIn, orderNodes } from "../../objects/places.ts";
import type { Group } from "../../objects/regions/group.ts";
import {
  DEFAULT_GROUP_KIND,
  groupChain,
  groupHeight,
  innerGroups,
  MAX_GROUP_DEPTH,
} from "../../objects/regions/group.ts";
import type { Layer } from "../../objects/regions/layer.ts";
import { groupTypes } from "../../theme/paint.ts";
import type { OpOf } from "../ops.ts";
import { missingNodes, paintOf, unknownGroup, unknownType } from "./find.ts";
import { follow } from "./like.ts";
import { blockAt, onePlace } from "./place.ts";
import {
  dupError,
  firstRefusal,
  missingField,
  optional,
  orNone,
  type Run,
  type State,
  touch,
} from "./shared.ts";
import { ownOf, styleOf } from "./style.ts";

// --- Groups (specs/decisions, "Every layered diagram type") ---

/** Puts nodes in a group, or takes them out of every group, and the nodes attached to them with them. */
function setGroup(s: State, ids: readonly string[], group: string | undefined) {
  const parts = attachedNodes(s.d);
  for (const id of ids) {
    const at = findNode(s.d, id);
    if (!at) continue;
    for (const n of [at.node, ...parts.filter((x) => x.attach === id)]) {
      if (n.group === group) continue;
      if (group === undefined) delete n.group;
      else n.group = group;
      touch(s, n.id);
    }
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
  const around = groupChain(d.groups, parent);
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
  const levels = around.length + groupHeight(d.groups, id);
  if (levels <= MAX_GROUP_DEPTH) return undefined;
  return {
    code: "group-too-deep",
    index: i,
    field,
    found,
    facts: { count: levels, max: MAX_GROUP_DEPTH, chain: [id, ...around] },
  };
}

/** Whether the diagram has the group `id`. */
const isGroup = (d: Diagram, id: string) => (d.groups ?? []).some((x) => x.id === id);

/** A new group's facts: its id, its words and the group it sits in. */
interface NewGroup {
  id: string;
  label: string;
  sublabel: string | undefined;
  parent: string | undefined;
}

/** Adds a group, inside another when it names one, or returns why it cannot be added. */
function addGroup(s: State, n: NewGroup, i: number): OpError[] {
  const d = s.d;
  const { id, parent } = n;
  const errors: OpError[] = [];
  const dup = dupError(d, id, i);
  if (dup) errors.push(dup);
  if (parent !== undefined && !isGroup(d, parent)) errors.push(unknownGroup(d, parent, i, "in"));
  if (errors.length > 0) return errors;
  const deep = parent === undefined ? undefined : nestError(d, id, parent, i, "in");
  if (deep) return [deep];
  const group: Group = { id };
  if (parent !== undefined) group.in = parent;
  d.groups = [...(d.groups ?? []), group];
  setLabel(d, id, { text: n.label, sublabel: n.sublabel });
  touch(s, id);
  return [];
}

/**
 * Nodes, and groups that move inside this one with everything in them, join a group. `field` names the operation's
 * field that gave the group; the members always come from `id`.
 */
export function joinGroup(
  s: State,
  group: string,
  members: readonly string[],
  i: number,
  field: string,
): OpError[] {
  const d = s.d;
  const g = d.groups?.find((x) => x.id === group);
  if (!g) return [unknownGroup(d, group, i, field)];
  const errors = missingNodes(
    d,
    members.filter((id) => !isGroup(d, id)),
    i,
    "id",
  );
  if (errors.length > 0) return errors;
  for (const id of members) {
    if (!isGroup(d, id)) {
      setGroup(s, [id], g.id);
      continue;
    }
    const wrong = nestError(d, id, g.id, i, "id");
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

/**
 * Removes a group and the edges that end at it. Its nodes and inner groups move into the group around it, or out of
 * every group with `out`.
 */
export function removeGroup(s: State, id: string, how: { out: boolean }, i: number): OpError[] {
  const d = s.d;
  const groups = d.groups ?? [];
  const g = groups.find((x) => x.id === id);
  if (!g) return [unknownGroup(d, id, i, "id")];
  const into = how.out ? undefined : g.in;
  const members = everyNode(d)
    .filter((n) => n.group === g.id)
    .map((n) => n.id);
  for (const c of innerGroups(d.groups, g.id)) setParent(s, c, into);
  d.groups = groups.filter((x) => x.id !== g.id);
  touch(s, g.id);
  setGroup(s, members, into);
  // The edges that end at the group go with it, as a node's do (specs/decisions, "Edges that end at containers").
  const gone = d.edges.filter((e) => e.from === g.id || e.to === g.id);
  d.edges = d.edges.filter((e) => e.from !== g.id && e.to !== g.id);
  touch(s, ...gone.map((e) => e.id));
  return [];
}

/** Sets a group's type: the default is never written. */
export function setGroupType(g: Group, type: string): void {
  if (type === DEFAULT_GROUP_KIND) delete g.type;
  else g.type = type;
}

/**
 * A group's type (specs/decisions, "A type sets a shape and a dash, and one object cannot change them"): a built-in one, one of
 * the diagram's own group types, or `-` for the built-in type that draws it.
 */
function groupType(s: State, g: Group, id: string, raw: string, i: number): OpError[] {
  const d = s.d;
  const kinds = groupTypes(paintOf(s));
  if (raw === RESET) {
    if (g.type !== undefined) setGroupType(g, builtInType(d.types, g.type));
  } else if (kinds.includes(raw)) setGroupType(g, raw);
  else {
    const own = (d.types ?? []).some((x) => x.id === raw);
    const kind = own ? builtInType(d.types, raw) : undefined;
    if (kind === undefined || !kinds.includes(kind)) {
      return [unknownType(d, raw, i, { sort: "group", kinds })];
    }
    g.type = raw;
  }
  touch(s, id);
  return [];
}

/** Sets the facts of each group `group --set` names, and adds the ones that do not exist yet. */
export const groupSet: Run<"group.set"> = (s, op, i) => {
  for (const id of op.ids) {
    const g = s.d.groups?.find((x) => x.id === id);
    const errors = firstRefusal([
      () => (g === undefined ? createGroup(s, op, id, i) : groupFacts(s, op, g, i)),
      () => groupLooks(s, op, id, i),
    ]);
    if (errors.length > 0) return errors;
  }
  return [];
};

/** Adds the group `group --set` names, which needs its label. */
function createGroup(s: State, op: OpOf<"group.set">, id: string, i: number): OpError[] {
  if (op.label === undefined) return [missingField("label", i)];
  const n = { id, label: op.label, sublabel: optional(op.sublabel), parent: optional(op.in) };
  return addGroup(s, n, i);
}

/** The facts `group --set` changes on a group that exists: its words and the group it sits in. */
function groupFacts(s: State, op: OpOf<"group.set">, g: Group, i: number): OpError[] {
  if (op.label !== undefined) {
    setLabel(s.d, g.id, { text: op.label });
    touch(s, g.id);
  }
  if (op.sublabel !== undefined) {
    setLabel(s.d, g.id, { sublabel: op.sublabel === RESET ? undefined : op.sublabel });
    touch(s, g.id);
  }
  if (op.in === undefined) return [];
  const parent = orNone(op.in);
  if (parent === undefined) {
    if (g.in !== undefined) leaveGroup(s, [g.id]);
    return [];
  }
  return parent === g.in ? [] : joinGroup(s, parent, [g.id], i, "in");
}

/** The type, style, own attributes and look to follow that `group --set` gives a group. */
function groupLooks(s: State, op: OpOf<"group.set">, id: string, i: number): OpError[] {
  const d = s.d;
  const group = d.groups?.find((x) => x.id === id) as Group;
  return firstRefusal([
    () => (op.type === undefined ? [] : groupType(s, group, id, op.type, i)),
    () => (op.style === undefined ? [] : styleOf(s, group, id, op.style, i)),
    () => {
      ownOf(s, "group", group, id, op);
      if (op.like === undefined) return [];
      return follow(
        s,
        id,
        op.like,
        { all: d.groups ?? [], unknown: (x) => unknownGroup(d, x, i, "like") },
        i,
      );
    },
  ]);
}

/**
 * Puts groups, each with its inner groups, as one block in the order given: before or after another group, or first or
 * last among the groups and nodes beside them, in every layer they span (specs/decisions, "Every noun is changed by
 * `--set`, `--move` and `--remove`").
 */
export function moveGroups(s: State, op: OpOf<"group.move">, i: number): OpError[] {
  const d = s.d;
  const groups = d.groups ?? [];
  const placeErrors = onePlace(op, i);
  if (placeErrors.length > 0) return placeErrors;
  const refused = unknownMoved(d, op, i) ?? wrongBeside(d, op, i);
  if (refused !== undefined) return [refused];
  // First and last are among what lies in the same group: the group around the moved ones, or the whole layer.
  const around = groups.find((g) => g.id === op.ids[0])?.in;
  const stray = op.ids.find((id) => groups.find((g) => g.id === id)?.in !== around);
  const ref = op.before ?? op.after;
  if (ref === undefined && stray !== undefined) {
    return [
      { code: "bad-reference", index: i, field: "id", found: stray, facts: { group: stray } },
    ];
  }
  placeBlocks(s, op, around);
  return [];
}

/** The refusal of a moved group, or of the group it goes before or after, that the diagram does not hold. */
function unknownMoved(d: Diagram, op: OpOf<"group.move">, i: number): OpError | undefined {
  const missing = op.ids.find((id) => !isGroup(d, id));
  if (missing !== undefined) return unknownGroup(d, missing, i, "id");
  const ref = op.before ?? op.after;
  const field = op.before !== undefined ? "before" : "after";
  if (ref !== undefined && !isGroup(d, ref)) return unknownGroup(d, ref, i, field);
  return undefined;
}

/**
 * A group's borders are its own and its inner groups' (specs/decisions, "Every layered diagram type"), so a group
 * cannot go beside itself or a group around or inside it, and no group of one move holds another. The group it goes
 * beside must share a layer with it.
 */
function wrongBeside(d: Diagram, op: OpOf<"group.move">, i: number): OpError | undefined {
  const ref = op.before ?? op.after;
  const field = op.before !== undefined ? "before" : "after";
  const spans = (id: string) => (l: Layer) => nodesIn(d, l).some((n) => inGroup(d, n, id));
  for (const [k, id] of op.ids.entries()) {
    const held = op.ids.find(
      (x, m) => m !== k && (x === id || groupChain(d.groups, id).includes(x)),
    );
    if (held !== undefined) {
      return { code: "bad-reference", index: i, field: "id", found: held, facts: { group: id } };
    }
    if (ref === undefined) continue;
    if (groupChain(d.groups, id).includes(ref) || groupChain(d.groups, ref).includes(id)) {
      return { code: "bad-reference", index: i, field, found: ref, facts: { group: id } };
    }
    if (!d.layers.some((l) => spans(id)(l) && spans(ref)(l))) {
      return { code: "no-shared-layer", index: i, field, found: ref, facts: { group: id } };
    }
  }
  return undefined;
}

/** Puts the moved groups' nodes as one block in each layer, among those in the group `around` or the whole layer. */
function placeBlocks(s: State, op: OpOf<"group.move">, around: string | undefined) {
  const d = s.d;
  const ref = op.before ?? op.after;
  const scope = (n: DiagramNode) => around === undefined || inGroup(d, n, around);
  const anchor = ref === undefined ? undefined : (n: DiagramNode) => inGroup(d, n, ref);
  for (const l of d.layers) {
    const nodes = nodesIn(d, l);
    const block = op.ids.flatMap((id) => nodes.filter((n) => inGroup(d, n, id)));
    if (block.length === 0) continue;
    const rest = nodes.filter((n) => !block.includes(n));
    const at = blockAt(nodes, block, rest, op, { anchor, scope });
    const next = [...rest.slice(0, at), ...block, ...rest.slice(at)];
    if (next.some((n, k) => n !== nodes[k])) touch(s, ...block.map((n) => n.id));
    orderNodes(d, l, next);
  }
}
