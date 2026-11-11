import type { ErrorCode, Facts, OpError } from "../../errors.ts";
import { edgeWidth, WEIGHT_MAX, WEIGHT_MIN } from "../../theme/paint.ts";
import { stylesOf, themeOf } from "../../theme/themes.ts";
import { orderByColumns } from "../columns.ts";
import { writeDiagram } from "../io.ts";
import { likelyType } from "../issues.ts";
import { drawnKind, typeNames } from "../kinds.ts";
import { orderByLanes } from "../lanes.ts";
import { parseEntryId, withList, withWords, wordsOf } from "../legend.ts";
import { type Follower, likeCircle } from "../like.ts";
import type { Diagram } from "../objects/diagram.ts";
import { EDGE_KINDS, type EdgeKind } from "../objects/edge.ts";
import { GROUP_KINDS } from "../objects/group.ts";
import type { Layer } from "../objects/layer.ts";
import { type Legend, type LegendSort, type LegendWords, weightKey } from "../objects/legend.ts";
import {
  DEFAULT_MARK_SHAPE,
  DEFAULT_MARK_SIZE,
  MARK_COLORS,
  type Mark,
  type MarkShape,
  type MarkSize,
  type MarkStyle,
} from "../objects/mark.ts";
import { type DiagramNode, NODE_KINDS, type NodeKind, type SizeStep } from "../objects/node.ts";
import { OWN_KEYS, type OwnSort } from "../objects/style.ts";
import { listOf, numberOf, type OpOf, RESET } from "../ops.ts";
import {
  graphemes,
  isEmoji,
  isMarkFile,
  legendWeightProblem,
  MARK_TEXT_MAX,
  markColor,
  markNameTooLong,
  weightValue,
} from "../schema.ts";
import { everyNode, STEP_KEYS } from "../steps.ts";
import { closest } from "../suggest.ts";
import { syncOrders } from "../texts.ts";
import { onePlace } from "./nodes.ts";
import { NUMBERS } from "./runs.ts";

export type ApplyResult = { diagram: Diagram; changed: string[] } | { errors: OpError[] };

export interface State {
  d: Diagram;
  changed: string[];
}

export function touch(s: State, ...ids: string[]) {
  for (const id of ids) if (!s.changed.includes(id)) s.changed.push(id);
}

/** A place among an object's kind: first, last, or before or after one of them. */
export interface Place {
  first?: boolean | undefined;
  last?: boolean | undefined;
  before?: string | undefined;
  after?: string | undefined;
}

type StepKey = (typeof STEP_KEYS)[number];
export type StepSet = Partial<Record<StepKey, number>>;

/** Where a node goes: a layer and a place in it, or steps from another node (specs/decisions, "Steps from another node"). */
export interface NodePlace extends Place, StepSet {
  id: string;
  layer?: string | undefined;
  from?: string | undefined;
}

/** A new node's facts. */
export interface NewNode extends NodePlace {
  label: string;
  type?: string | undefined;
  sublabel?: string | undefined;
  size?: SizeStep | undefined;
  align?: string | undefined;
}

/** Where the object at `k` of an operation's ids goes: the given place for the first, then each after the one before. */
export function placeOf(op: Place, k: number, ids: readonly string[]): Place {
  if (k > 0) return { after: ids[k - 1] };
  const out: Place = {};
  if (op.first === true) out.first = true;
  if (op.last === true) out.last = true;
  if (op.before !== undefined) out.before = op.before;
  if (op.after !== undefined) out.after = op.after;
  return out;
}

/** The layer and place an operation gives, which steps refuse beside them. */
export const given = (
  op: Place & { layer?: string | undefined },
): Place & { layer?: string | undefined } => ({
  layer: op.layer,
  first: op.first,
  last: op.last,
  before: op.before,
  after: op.after,
});

export const placed = (op: Place) =>
  op.first === true || op.last === true || op.before !== undefined || op.after !== undefined;

/** The steps an operation gives, as numbers. */
export function stepsGiven(op: Partial<Record<StepKey, string>>): StepSet {
  const out: StepSet = {};
  for (const k of STEP_KEYS) {
    const v = op[k];
    if (v !== undefined) out[k] = Number(v);
  }
  return out;
}

export const stepped = (op: { from?: string } & Partial<Record<StepKey, string>>) =>
  op.from !== undefined || STEP_KEYS.some((k) => op[k] !== undefined);

/** Words that may reset an attribute: none for `-`. */
export const orNone = (v: string): string | undefined => (v === RESET ? undefined : v);

export function unusedKind(d: Diagram, id: string): string | undefined {
  if (d.layers.some((l) => l.id === id)) return "layer";
  if ((d.groups ?? []).some((g) => g.id === id)) return "group";
  if ((d.lanes ?? []).some((x) => x.id === id)) return "lane";
  if ((d.walls ?? []).some((x) => x.id === id)) return "wall";
  if ((d.columns ?? []).some((x) => x.id === id)) return "column";
  if (everyNode(d).some((n) => n.id === id)) return "node";
  if (d.edges.some((e) => e.id === id)) return "edge";
  if ((d.texts ?? []).some((x) => x.id === id)) return "text";
  return undefined;
}

export function dupError(d: Diagram, id: string, i: number): OpError | undefined {
  const kind = unusedKind(d, id);
  if (kind === undefined) return undefined;
  let n = 2;
  while (unusedKind(d, `${id}-${n}`) !== undefined) n++;
  return {
    code: "duplicate-id",
    index: i,
    field: "id",
    found: id,
    facts: { is: kind, free: `${id}-${n}` },
  };
}

export function missingField(field: string, i: number): OpError {
  return { code: "missing-field", index: i, field, found: "" };
}

export function badValue(field: string, found: string, allowed: string[], i: number): OpError {
  return { code: "bad-value", index: i, field, found, facts: { allowed } };
}

/** A place on `set` for an object that sits elsewhere: the noun's `move` changes it. */
export function elsewhere(id: string, noun: string, i: number): OpError {
  return { code: "placed-elsewhere", index: i, field: "id", found: id, facts: { [noun]: id } };
}

/** Whether a move leaves the file as it is: a place on `set` that already holds. */
export function holds(s: State, move: (x: State) => OpError[]): boolean {
  const x: State = { d: structuredClone(s.d), changed: [] };
  if (move(x).length > 0) return false;
  orderByLanes(x.d);
  orderByColumns(x.d);
  syncOrders(x.d);
  return writeDiagram(x.d) === writeDiagram(s.d);
}

/** The fields that give a node its place in a layer (specs/decisions, "The agent states every order"). */
export const POSITION_FIELDS = ["first", "last", "before", "after"] as const;

/** The style fields of a text mark, in the order errors name them. */
const MARK_STYLE_FIELDS = ["bg", "fg", "border", "shape"] as const;

/** What a mark is made of, before it is checked. */
export interface MarkSpec {
  sha256?: string | undefined;
  bg?: string | undefined;
  fg?: string | undefined;
  border?: string | undefined;
  shape?: string | undefined;
  size?: string | undefined;
}

/**
 * The mark a spec makes, or its errors (specs/decisions, "Marks of any kind"). A style that holds its default is
 * left out, so the file shows only what was chosen. A picture, that is an emoji or a file, takes a size and nothing
 * else: it has its own colors and outline. `field` is the flag the mark came from.
 */
export function buildMark(
  spec: MarkSpec,
  mark: string,
  field: string,
  i: number,
): Mark | OpError[] {
  const bad = (code: ErrorCode, at: string, found: string, facts?: Facts): OpError[] => [
    { code, index: i, field: at, found, ...(facts === undefined ? {} : { facts }) },
  ];
  const size =
    spec.size === undefined || spec.size === DEFAULT_MARK_SIZE
      ? undefined
      : (spec.size as MarkSize);
  const picture = spec.sha256 !== undefined || isEmoji(mark);
  if (spec.sha256 === undefined && isMarkFile(mark)) {
    // The command line reads the file and fills in its hash before the operation gets here.
    return bad("mark-file-unread", field, mark);
  }
  if (spec.sha256 === undefined && graphemes(mark).length > MARK_TEXT_MAX) {
    return bad("mark-too-long", field, mark, { max: MARK_TEXT_MAX });
  }
  if (picture) {
    for (const f of MARK_STYLE_FIELDS) {
      const v = spec[f];
      if (v !== undefined) {
        return bad("mark-style-on-picture", f, v, { allowed: ["size"] });
      }
    }
    if (spec.sha256 !== undefined) {
      return { file: mark, sha256: spec.sha256, ...(size === undefined ? {} : { size }) };
    }
    return size === undefined ? mark : { text: mark, size };
  }
  const style: MarkStyle = {};
  for (const f of ["bg", "fg", "border"] as const) {
    const v = spec[f];
    if (v === undefined) continue;
    const hex = markColor(v);
    if (hex === undefined) {
      return bad("bad-value", f, v, { allowed: [...Object.keys(MARK_COLORS), "#rrggbb"] });
    }
    style[f] = hex;
  }
  if (spec.shape !== undefined && spec.shape !== DEFAULT_MARK_SHAPE)
    style.shape = spec.shape as MarkShape;
  if (size !== undefined) style.size = size;
  return Object.keys(style).length === 0 ? mark : { text: mark, ...style };
}

/** An entry's address the legend does not take: what the four sorts are. */
const legendAddress = (id: string, i: number): OpError =>
  badValue("id", id, ["type:<type>", "style:<style>", "weight:<level>", "mark:<text>"], i);

/**
 * What an entry's name must be for the legend to name it (specs/decisions, "A legend entry is named by the style or the
 * type it explains"): a type or a style the diagram or its stylesheet has, a weight its stylesheet has, or a mark's name
 * that a mark can have. The weight's key is as the legend writes it. An error names the address.
 */
function legendName(
  d: Diagram,
  at: { sort: LegendSort; id: string },
  i: number,
): OpError[] | string {
  const { sort, id } = at;
  if (sort === "type") {
    if (typeNames(d).includes(id)) return id;
    return [
      {
        code: "unknown-type",
        index: i,
        field: "id",
        found: id,
        facts: { near: closest(id, typeNames(d), 3) },
      },
    ];
  }
  if (sort === "style") return knownStyle(d, id) ? id : [unknownStyle(d, id, i, "id")];
  if (sort === "weight") {
    const weight = numberOf(id);
    if (!weightValue.safeParse(weight).success) {
      const facts = { allowed: ["thick", "heavy"], min: WEIGHT_MIN, max: WEIGHT_MAX };
      return [{ code: "bad-value", index: i, field: "id", found: id, facts }];
    }
    const key = weightKey(weight);
    const P = themeOf(d).paint;
    const levels = ["thick", ...Object.keys(P.edge.weights)];
    const facts = legendWeightProblem(key, levels);
    if (facts !== undefined)
      return [{ code: "bad-value", index: i, field: "id", found: key, facts }];
    if (typeof weight === "string" && edgeWidth({ weight }, P) === undefined) {
      return [
        {
          code: "unknown-weight",
          index: i,
          field: "id",
          found: key,
          facts: { near: closest(key, levels), allowed: levels },
        },
      ];
    }
    return key;
  }
  if (markNameTooLong(id)) {
    return [
      {
        code: "mark-too-long",
        index: i,
        field: "id",
        found: id,
        facts: { max: MARK_TEXT_MAX },
      },
    ];
  }
  return id;
}

/**
 * Sets one legend entry's words, or without text takes them away, and with them the entry (specs/decisions, "A
 * legend for widths and marks", "The legend says only what the agent named"). The entry is named by its address,
 * `type:<type>`, `style:<style>`, `weight:<level>` or `mark:<text>`, and an error names the address. A new entry takes
 * the last place of its list, and new words keep an entry's place (specs/decisions, "A legend's entries keep the order
 * the agent gives them").
 */
export function setLegend(s: State, id: string, text: string | undefined, i: number): OpError[] {
  const at = parseEntryId(id);
  if (at === undefined) return [legendAddress(id, i)];
  const name = legendName(s.d, at, i);
  if (typeof name !== "string") return name;
  const legend = withWords(s.d.legend, at.sort, name, text);
  if (legend === undefined) delete s.d.legend;
  else s.d.legend = legend;
  touch(s, "legend");
  return [];
}

/** The error for an entry the legend does not hold. */
function unknownLegend(id: string, i: number, field: string): OpError {
  return { code: "unknown-legend", index: i, field, found: id, facts: {} };
}

/**
 * Puts legend entries in the order given within their list: first or last, or before or after another entry of the
 * list (specs/decisions, "A legend's entries keep the order the agent gives them", "Every region that has an order
 * moves by the same four places"). One move holds the entries of one sort.
 */
export function moveLegend(s: State, op: OpOf<"legend.move">, i: number): OpError[] {
  const placeErrors = onePlace(op, i);
  if (placeErrors.length > 0) return placeErrors;
  const named = op.ids.map((id) => ({ id, at: parseEntryId(id) }));
  const first = named[0]?.at;
  for (const { id, at } of named) {
    if (at === undefined) return [legendAddress(id, i)];
    if (at.sort !== first?.sort) {
      return [badValue("id", id, [`${first?.sort}:<${first?.sort}>`], i)];
    }
  }
  const sort = (first as { sort: LegendSort }).sort;
  const list = wordsOf(s.d.legend, sort);
  const ref = op.before ?? op.after;
  const field = op.before !== undefined ? "before" : "after";
  const keyOf = (id: string) => (parseEntryId(id) as { id: string }).id;
  const names = named.map((x) => keyOf(x.id));
  for (const [k, id] of op.ids.entries()) {
    if (!list.some((x) => x.id === names[k])) return [unknownLegend(id, i, "id")];
    if (names.indexOf(names[k] as string) !== k) {
      return [{ code: "bad-reference", index: i, field: "id", found: id, facts: {} }];
    }
  }
  let anchor: string | undefined;
  if (ref !== undefined) {
    const at = parseEntryId(ref);
    if (at === undefined) return [legendAddress(ref, i)];
    if (at.sort !== sort) return [badValue(field, ref, [`${sort}:<${sort}>`], i)];
    if (names.includes(at.id)) {
      return [{ code: "bad-reference", index: i, field, found: ref, facts: {} }];
    }
    if (!list.some((x) => x.id === at.id)) return [unknownLegend(ref, i, field)];
    anchor = at.id;
  }
  const moved = names.map((n) => list.find((x) => x.id === n) as LegendWords);
  const others = list.filter((x) => !names.includes(x.id));
  const at =
    op.first === true
      ? 0
      : anchor === undefined
        ? others.length
        : others.findIndex((x) => x.id === anchor) + (op.after !== undefined ? 1 : 0);
  const next = [...others.slice(0, at), ...moved, ...others.slice(at)];
  if (next.some((x, k) => x !== list[k])) {
    s.d.legend = withList(s.d.legend, sort, next) as Legend;
    touch(s, "legend");
  }
  return [];
}

export function nodeIds(d: Diagram): string[] {
  return everyNode(d).map((n) => n.id);
}

/** Where a node is: its layer, or none for a node placed by steps (specs/decisions, "Steps from another node"), and the list that holds it. */
export interface Found {
  layer?: Layer;
  list: DiagramNode[];
  index: number;
  node: DiagramNode;
}

export function findNode(d: Diagram, id: string): Found | undefined {
  for (const layer of d.layers) {
    const index = layer.nodes.findIndex((n) => n.id === id);
    const node = layer.nodes[index];
    if (node) return { layer, list: layer.nodes, index, node };
  }
  const list = d.nodes ?? [];
  const index = list.findIndex((n) => n.id === id);
  const node = list[index];
  return node ? { list, index, node } : undefined;
}

/** Takes a node out of the list that holds it; the steps list goes when it empties. */
export function unlist(d: Diagram, at: Found) {
  at.list.splice(at.index, 1);
  if (d.nodes !== undefined && d.nodes.length === 0) delete d.nodes;
}

/** A fact about where a node is, on a node placed by steps (specs/decisions, "Steps from another node"): it goes back to a layer first. */
export function fromSteps(id: string, i: number, field: string, found: string): OpError {
  return {
    code: "conflicting-position",
    index: i,
    field,
    found,
    facts: { node: id },
  };
}

export function unknownNode(d: Diagram, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-node",
    index: i,
    field,
    found: id,
    facts: { near: closest(id, nodeIds(d)) },
  };
}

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

/** A type's built-in kind, when it names one. */
export function nodeKindOf(type: string | undefined): NodeKind | undefined {
  return (NODE_KINDS as readonly (string | undefined)[]).includes(type)
    ? (type as NodeKind)
    : undefined;
}
export function edgeKindOf(type: string | undefined): EdgeKind | undefined {
  return (EDGE_KINDS as readonly (string | undefined)[]).includes(type)
    ? (type as EdgeKind)
    : undefined;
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

export function unknownStyle(d: Diagram, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-style",
    index: i,
    field,
    found: id,
    facts: {
      near: closest(
        id,
        stylesOf(d).map((x) => x.id),
        3,
      ),
    },
  };
}

/** Whether the diagram or its stylesheet names a style (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
const knownStyle = (d: Diagram, name: string) => stylesOf(d).some((x) => x.id === name);

/**
 * The styles an object marks after `--style` (specs/decisions, "Styles set spacing as CSS does, and a later style
 * wins"): `a,b` marks exactly these, `+a` adds one, `-a` takes one away, and `-` clears them. Undefined: none.
 */
function marked(raw: string, now: readonly string[] | undefined): string[] | undefined {
  if (raw === RESET) return undefined;
  const items = listOf(raw);
  const signed = items.filter((x) => x.startsWith("+") || x.startsWith("-"));
  if (signed.length === 0) return [...new Set(items)];
  const out = [...(now ?? [])];
  for (const x of signed) {
    const name = x.slice(1);
    const at = out.indexOf(name);
    if (x.startsWith("+") && at < 0) out.push(name);
    if (x.startsWith("-") && at >= 0) out.splice(at, 1);
  }
  return out.length > 0 ? out : undefined;
}

/** The styles an object marks, after `--style`; every one it names must exist. */
export function markStyles(
  d: Diagram,
  raw: string,
  now: readonly string[] | undefined,
  i: number,
): string[] | undefined | OpError[] {
  const styles = marked(raw, now);
  for (const name of styles ?? []) {
    if (!knownStyle(d, name)) return [unknownStyle(d, name, i, "style")];
  }
  return styles;
}

/** Sets the styles an object marks, or takes them away. */
export function styleOf(
  s: State,
  o: { style?: string[] },
  id: string,
  raw: string,
  i: number,
): OpError[] {
  const styles = markStyles(s.d, raw, o.style, i);
  if (isStyleErrors(styles)) return styles;
  if (styles === undefined) delete o.style;
  else o.style = styles;
  touch(s, id);
  return [];
}

/**
 * What an object holds of a style's attributes itself, over the styles it marks; `-` gives one back to them
 * (specs/decisions, "Every attribute of a style may be set on the object itself").
 */
export function ownOf(s: State, sort: OwnSort, o: object, id: string, op: object): void {
  const given = op as Record<string, unknown>;
  const to = o as Record<string, unknown>;
  for (const k of OWN_KEYS[sort]) {
    const v = given[k];
    if (typeof v !== "string") continue;
    if (v === RESET) delete to[k];
    else to[k] = NUMBERS.has(k) ? Number(v) : v;
    touch(s, id);
  }
}

/** Whether an operation names any of a style's attributes a sort holds itself. */
export const namesOwn = (sort: OwnSort, op: object) =>
  OWN_KEYS[sort].some((k) => (op as Record<string, unknown>)[k] !== undefined);

export const isStyleErrors = (x: string[] | undefined | OpError[]): x is OpError[] =>
  Array.isArray(x) && x.length > 0 && typeof x[0] !== "string";

/** One object takes another of its sort as the look it follows, or lets go (specs/decisions, "`like` follows an object's look and nothing else"). */
export function follow(
  s: State,
  id: string,
  raw: string,
  all: readonly Follower[],
  unknown: (id: string) => OpError,
  i: number,
): OpError[] {
  const target = all.find((x) => x.id === id);
  if (target === undefined) return [{ ...unknown(id), field: "id" }];
  const like = orNone(raw);
  if (like === undefined) delete target.like;
  else {
    if (!all.some((x) => x.id === like)) return [unknown(like)];
    const chain = likeCircle(all, id, like);
    if (chain !== undefined) {
      return [{ code: "like-cycle", index: i, field: "like", found: like, facts: { chain } }];
    }
    target.like = like;
  }
  touch(s, id);
  return [];
}

export function unknownLayer(d: Diagram, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-layer",
    index: i,
    field,
    found: id,
    facts: {
      near: closest(
        id,
        d.layers.map((l) => l.id),
      ),
    },
  };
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

export function unknownLane(d: Diagram, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-lane",
    index: i,
    field,
    found: id,
    facts: {
      near: closest(
        id,
        (d.lanes ?? []).map((x) => x.id),
      ),
    },
  };
}

export function unknownEdge(d: Diagram, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-edge",
    index: i,
    field,
    found: id,
    facts: {
      near: closest(
        id,
        d.edges.map((e) => e.id),
      ),
    },
  };
}

export function conflicting(i: number, set: string[]): OpError {
  return {
    code: "conflicting-position",
    index: i,
    field: set.join(","),
    found: set.join(","),
    facts: { max: 1 },
  };
}

/** The refusal for a place that is wanted and not given; `field` names what is missing when it is not `place`. */
export function missingPlace(i: number, facts: Facts, field = "place"): OpError {
  return { code: "missing-field", index: i, field, found: "", facts };
}

/** The place flags a move or a set gives: those of first, last, before and after that are set. */
export function givenPlaces(place: Place): string[] {
  return POSITION_FIELDS.filter((f) => place[f] !== undefined && place[f] !== false);
}

/** What refuses a place that names more than one of its flags, or none: at most one may be, and one must be. */
export function oneOfPlaces(
  named: readonly string[],
  i: number,
  allowed: () => Facts,
): OpError | undefined {
  if (named.length > 1) return conflicting(i, [...named]);
  if (named.length === 0) return missingPlace(i, allowed());
  return undefined;
}

/** The errors for listed nodes that do not exist. */
export function missingNodes(
  d: Diagram,
  ids: readonly string[],
  i: number,
  field: string,
): OpError[] {
  return ids.filter((id) => !findNode(d, id)).map((id) => unknownNode(d, id, i, field));
}
