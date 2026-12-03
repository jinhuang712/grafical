import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { EdgeSide } from "../../objects/file/fields.ts";
import { closest } from "../../objects/file/suggest.ts";
import { among } from "../../objects/members.ts";
import { dropMember, membersIn, orderMembers } from "../../objects/places.ts";
import { type DiagramText, TEXT_ATTRIBUTES } from "../../objects/texts/text.ts";
import type { OpOf } from "../ops.ts";
import { unknownLayer } from "./find.ts";
import { oneOfPlaces, type Place, placed, placeOf, resolveSlot, type Slot } from "./place.ts";
import {
  badValue,
  dupError,
  elsewhere,
  holds,
  missingField,
  type Run,
  type State,
  settled,
  touch,
} from "./shared.ts";

// --- Texts (specs/decisions, "A text is the picture's own words, and a note is words about one object") ---

/** The refusal of a text the diagram does not hold, with the ids nearest to it. */
function unknownText(d: Diagram, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-text",
    index: i,
    field,
    found: id,
    facts: {
      near: closest(
        id,
        (d.texts ?? []).map((x) => x.id),
      ),
    },
  };
}

/** The place an operation gives a text: a cell, a side with a fraction, or the foot (specs/decisions, "A text is the picture's own words, and a note is words about one object"). */
interface TextAt extends Place {
  layer?: string | undefined;
  side?: string | undefined;
  at?: string | undefined;
  foot?: string | undefined;
}

/** The places an operation names: at most one may be. A fraction alone moves a text along its side. */
function textPlaces(p: TextAt): string[] {
  const out: string[] = [];
  if (p.layer !== undefined || placed(p)) out.push("layer");
  if (p.side !== undefined) out.push("side");
  else if (p.at !== undefined) out.push("at");
  if (p.foot !== undefined) out.push("foot");
  return out;
}

/** Puts a text in the place the operation gives; the text leaves the place it had. */
function placeText(s: State, x: DiagramText, p: TextAt, i: number): OpError[] {
  const named = textPlaces(p);
  const refused = oneOfPlaces(named, i, () => ({ allowed: ["layer", "side", "foot"] }));
  if (refused !== undefined) return [refused];
  const errors = placerOf(named[0])(s.d, x, p, i);
  if (errors.length > 0) return errors;
  touch(s, x.id);
  return [];
}

/** What puts a text in the place it names: the foot, a cell of a layer, or a side. */
function placerOf(
  kind: string | undefined,
): (d: Diagram, x: DiagramText, p: TextAt, i: number) => OpError[] {
  if (kind === "foot") return toFoot;
  if (kind === "layer") return toCell;
  return toSide;
}

/** Puts a text at the foot of the picture. */
function toFoot(d: Diagram, x: DiagramText, p: TextAt, i: number): OpError[] {
  if (p.foot !== "on") return [badValue("foot", p.foot ?? "", ["on"], i)];
  leaveCell(d, x);
  delete x.side;
  delete x.at;
  x.foot = true;
  return [];
}

/** Puts a text in a cell of a layer, at its place among the layer's members; one already there with no place stays. */
function toCell(d: Diagram, x: DiagramText, p: TextAt, i: number): OpError[] {
  const layerId = p.layer ?? x.layer;
  if (layerId === undefined) return [missingField("layer", i)];
  const layer = d.layers.find((l) => l.id === layerId);
  if (layer === undefined) return [unknownLayer(d, layerId, i, "layer")];
  const stays = x.layer === layerId && !placed(p);
  const rest = membersIn(d, layer)
    .filter((id) => id !== x.id)
    .map((id) => ({ id }));
  const slot: Slot = stays
    ? { at: membersIn(d, layer).indexOf(x.id) }
    : resolveSlot(d, { list: rest, layer: layer.id, pos: p, self: x.id, noun: "text" }, i);
  if ("error" in slot) return [slot.error];
  leaveCell(d, x);
  delete x.side;
  delete x.at;
  delete x.foot;
  x.layer = layerId;
  const ids = rest.map((r) => r.id);
  ids.splice(slot.at, 0, x.id);
  orderMembers(d, layer, ids);
  return [];
}

/** Puts a text at a fraction of a side; a fraction alone moves it along the side it has. */
function toSide(d: Diagram, x: DiagramText, p: TextAt, i: number): OpError[] {
  const side = (p.side ?? x.side) as EdgeSide | undefined;
  if (side === undefined) return [badValue("at", p.at ?? "", ["a text at a side"], i)];
  const at = p.at === undefined ? (x.at ?? 0) : Number(p.at);
  leaveCell(d, x);
  delete x.foot;
  x.side = side;
  x.at = at;
  return [];
}

/** A text leaves the layer whose order lists it. */
function leaveCell(d: Diagram, x: DiagramText) {
  if (x.layer === undefined) return;
  const layer = d.layers.find((l) => l.id === x.layer);
  if (layer !== undefined) dropMember(d, layer, x.id);
  delete x.layer;
}

/** The place an operation gives the text at `k` of its ids: the same side or foot for each, or a cell, each after the one before. */
function textAtOf(op: TextAt, k: number, ids: readonly string[]): TextAt {
  const out: TextAt = {};
  if (op.layer !== undefined || placed(op))
    Object.assign(out, placeOf(op, k, ids), { layer: op.layer });
  if (op.side !== undefined) out.side = op.side;
  if (op.at !== undefined) out.at = op.at;
  if (op.foot !== undefined) out.foot = op.foot;
  return out;
}

/** Sets the words and place of each text `text --set` names, and adds the ones that do not exist yet. */
export const textSet: Run<"text.set"> = (s, op, i) => {
  for (const [k, id] of op.ids.entries()) {
    const given = textAtOf(op, k, op.ids);
    const x = s.d.texts?.find((y) => y.id === id);
    const errors =
      x === undefined ? createText(s, op, { id, given }, i) : changeText(s, op, { x, given }, i);
    if (errors.length > 0) return errors;
  }
  return [];
};

/** Adds the text `id` with its words at the place given, which it needs. */
function createText(
  s: State,
  op: OpOf<"text.set">,
  at: { id: string; given: TextAt },
  i: number,
): OpError[] {
  const d = s.d;
  const { id } = at;
  if (op.text === undefined) return [missingField("text", i)];
  const dup = dupError(d, id, i);
  if (dup) return [dup];
  const made: DiagramText = { id, text: op.text };
  d.texts = [...(d.texts ?? []), made];
  const errors = placeText(s, made, at.given, i);
  if (errors.length > 0) return errors;
  return settled(s, id, TEXT_ATTRIBUTES.put(made, op, TEXT_ATTRIBUTES.own, among(d), i));
}

/** A text's words and the looks it holds itself, which `text --set` sets on a text that exists. */
const WORDS_AND_LOOKS = ["text", ...TEXT_ATTRIBUTES.own] as const;

/** Sets a text's words; a place `text --set` gives must be where the text already is, since `text --move` moves it. */
function changeText(
  s: State,
  op: OpOf<"text.set">,
  at: { x: DiagramText; given: TextAt },
  i: number,
): OpError[] {
  const { x, given } = at;
  const id = x.id;
  const moved = (y: State) =>
    placeText(y, y.d.texts?.find((z) => z.id === id) as DiagramText, given, i);
  if (textPlaces(given).length > 0 && !holds(s, moved)) return [elsewhere(id, "text", i)];
  return settled(s, id, TEXT_ATTRIBUTES.put(x, op, WORDS_AND_LOOKS, among(s.d), i));
}

/** Moves each text `text --move` names to the place it gives. */
export const textMove: Run<"text.move"> = (s, op, i) => {
  for (const [k, id] of op.ids.entries()) {
    const x = s.d.texts?.find((y) => y.id === id);
    if (x === undefined) return [unknownText(s.d, id, i, "id")];
    const errors = placeText(s, x, textAtOf(op, k, op.ids), i);
    if (errors.length > 0) return errors;
  }
  return [];
};

/** Removes a text, and the list of texts when it empties. */
export const textRemove = (s: State, id: string, i: number): OpError[] => {
  const x = s.d.texts?.find((y) => y.id === id);
  if (x === undefined) return [unknownText(s.d, id, i, "id")];
  leaveCell(s.d, x);
  s.d.texts = (s.d.texts ?? []).filter((y) => y !== x);
  if (s.d.texts.length === 0) delete s.d.texts;
  touch(s, id);
  return [];
};
