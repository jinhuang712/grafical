import type { OpError } from "../../errors.ts";
import type { EdgeSide } from "../file/fields.ts";
import { closest } from "../file/suggest.ts";
import type { Diagram } from "../objects/diagram.ts";
import { members } from "../objects/layer.ts";
import type { DiagramText } from "../objects/text.ts";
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
  touch,
} from "./shared.ts";
import { ownOf } from "./style.ts";

// --- Texts (specs/decisions, "A text is the picture's own words, and a note is words about one object") ---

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
  const d = s.d;
  const named = textPlaces(p);
  const refused = oneOfPlaces(named, i, () => ({ allowed: ["layer", "side", "foot"] }));
  if (refused !== undefined) return [refused];
  const kind = named[0];
  if (kind === "foot") {
    if (p.foot !== "on") return [badValue("foot", p.foot ?? "", ["on"], i)];
    leaveCell(d, x);
    delete x.side;
    delete x.at;
    x.foot = true;
  } else if (kind === "layer") {
    const layerId = p.layer ?? x.layer;
    if (layerId === undefined) return [missingField("layer", i)];
    const layer = d.layers.find((l) => l.id === layerId);
    if (layer === undefined) return [unknownLayer(d, layerId, i, "layer")];
    const stays = x.layer === layerId && !placed(p);
    const rest = members(layer)
      .filter((id) => id !== x.id)
      .map((id) => ({ id }));
    const slot: Slot = stays
      ? { at: members(layer).indexOf(x.id) }
      : resolveSlot(d, rest, p, x.id, i, layer.id, "text");
    if ("error" in slot) return [slot.error];
    leaveCell(d, x);
    delete x.side;
    delete x.at;
    delete x.foot;
    x.layer = layerId;
    const ids = rest.map((r) => r.id);
    ids.splice(slot.at, 0, x.id);
    layer.order = ids;
  } else {
    const side = (p.side ?? x.side) as EdgeSide | undefined;
    if (side === undefined) return [badValue("at", p.at ?? "", ["a text at a side"], i)];
    const at = p.at === undefined ? (x.at ?? 0) : Number(p.at);
    leaveCell(d, x);
    delete x.foot;
    x.side = side;
    x.at = at;
  }
  touch(s, x.id);
  return [];
}

/** A text leaves the layer whose order lists it. */
function leaveCell(d: Diagram, x: DiagramText) {
  if (x.layer === undefined) return;
  const layer = d.layers.find((l) => l.id === x.layer);
  if (layer?.order !== undefined) layer.order = layer.order.filter((id) => id !== x.id);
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

export const textSet: Run<"text.set"> = (s, op, i) => {
  const d = s.d;
  for (const [k, id] of op.ids.entries()) {
    const given = textAtOf(op, k, op.ids);
    const x = d.texts?.find((y) => y.id === id);
    if (x === undefined) {
      if (op.text === undefined) return [missingField("text", i)];
      const dup = dupError(d, id, i);
      if (dup) return [dup];
      const made: DiagramText = { id, text: op.text };
      d.texts = [...(d.texts ?? []), made];
      const errors = placeText(s, made, given, i);
      if (errors.length > 0) return errors;
      ownOf(s, "text", made, id, op);
      continue;
    }
    const moved = (y: State) =>
      placeText(y, y.d.texts?.find((z) => z.id === id) as DiagramText, given, i);
    if (textPlaces(given).length > 0 && !holds(s, moved)) return [elsewhere(id, "text", i)];
    if (op.text !== undefined && op.text !== x.text) {
      x.text = op.text;
      touch(s, id);
    }
    ownOf(s, "text", x, id, op);
  }
  return [];
};

export const textMove: Run<"text.move"> = (s, op, i) => {
  for (const [k, id] of op.ids.entries()) {
    const x = s.d.texts?.find((y) => y.id === id);
    if (x === undefined) return [unknownText(s.d, id, i, "id")];
    const errors = placeText(s, x, textAtOf(op, k, op.ids), i);
    if (errors.length > 0) return errors;
  }
  return [];
};

export const textRemove = (s: State, id: string, i: number): OpError[] => {
  const x = s.d.texts?.find((y) => y.id === id);
  if (x === undefined) return [unknownText(s.d, id, i, "id")];
  leaveCell(s.d, x);
  s.d.texts = (s.d.texts ?? []).filter((y) => y !== x);
  if (s.d.texts.length === 0) delete s.d.texts;
  touch(s, id);
  return [];
};
