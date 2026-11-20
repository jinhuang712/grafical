// Texts (specs/decisions, "A text is the picture's own words, and a note is words about one object"): words of the
// picture's own, 12 px in the colour of a group's label, with no box unless the agent gave a fill or a border. A text
// in a cell takes room as a node does, so the placement treats it as a node of the box its words need; a text at a side
// or at the foot is placed around the drawing by the layout.

import type { Rect } from "../../core/geometry.ts";
import type { Diagram } from "../../model/objects/diagram.ts";
import { members } from "../../model/objects/layer.ts";
import type { DiagramNode } from "../../model/objects/node.ts";
import type { Look } from "../../model/objects/style.ts";
import type { DiagramText } from "../../model/objects/text.ts";
import type { PlacedText, SceneText } from "../../scene/index.ts";
import { TEXT } from "../../style/geometry.ts";
import type { TypeRamp } from "../../style/themes.ts";
import type { Line, Measurer } from "../../text/types.ts";
import { lineHeight, placeLines } from "../base/lines.ts";
import { lookOf } from "../base/space.ts";

/** The words of a text, wrapped, and the box they take. */
export interface TextBox {
  lines: Line[];
  w: number;
  h: number;
  look?: Look;
  /** A fill or a border draws a box with room inside it. */
  boxed: boolean;
}

/** What a measure may lie past a step and still round down to it: float error, never a real pixel. */
const ROUNDING_SLACK = 1e-9;
/** A text's box snaps to 8 px across, as a node's width does, so that centres stay on the 4 px grid. */
const BOX_STEP_ACROSS = 8;
/** A text's box snaps to 4 px down, the grid every height in the layout keeps. */
const BOX_STEP_DOWN = 4;

const ceilTo = (x: number, step: number) => Math.ceil(x / step - ROUNDING_SLACK) * step;

/** Whether a look draws a box around the words. */
function boxes(look: Look | undefined): boolean {
  return (
    look !== undefined &&
    (look.fill !== undefined || look.border !== undefined || (look.borderWidth ?? 0) > 0)
  );
}

/** A text's words wrapped to `room` px, and the box they take: 8 px wider across and 4 px on the grid down. */
export function measureText(
  d: Diagram,
  t: DiagramText,
  m: Measurer,
  T: TypeRamp,
  room: number = TEXT.wrap,
): TextBox {
  const look = lookOf(d, t);
  const boxed = boxes(look);
  const lines = m.wrap(t.text, T.text, room);
  const ink = Math.max(0, ...lines.map((l) => l.width));
  const pad = boxed ? 2 * TEXT.pad : 0;
  return {
    lines,
    w: ceilTo(ink + pad, BOX_STEP_ACROSS),
    h: ceilTo(lines.length * lineHeight("text", m, T) + pad, BOX_STEP_DOWN),
    ...(look === undefined ? {} : { look }),
    boxed,
  };
}

/** Where a text's box is seated: the sort of place, and its top left corner. */
export interface TextSeat {
  place: SceneText["place"];
  x: number;
  y: number;
}

/** What a text's words are set with, and whether they are set at all: a layout without text leaves them out. */
export interface TextSetting {
  m: Measurer;
  T: TypeRamp;
  withText: boolean;
}

/** The scene's text for a box at its seat. */
export function seatText(
  t: DiagramText,
  box: TextBox,
  seat: TextSeat,
  setting: TextSetting,
): SceneText {
  const { place, x, y } = seat;
  const { m, T, withText } = setting;
  const rect: Rect = { x, y, w: box.w, h: box.h };
  const pad = box.boxed ? TEXT.pad : 0;
  const words: PlacedText = withText
    ? placeLines("text", box.lines, { x: x + pad, top: y + pad, align: "start" }, m, T)
    : { role: "text", runs: [], bbox: { x: x + pad, y: y + pad, w: 0, h: 0 } };
  return {
    id: t.id,
    place,
    rect,
    ...(box.look === undefined ? {} : { look: box.look }),
    ...(box.boxed ? { boxed: true as const } : {}),
    text: words,
  };
}

/**
 * The diagram with each text of a cell as a node of its layer, in the order the layer's order gives, of the box its words
 * need: placement keeps its gaps and the router its edges clear of it as of any node. It has no edge, so no port is made for it.
 */
export function withCellTexts(
  d: Diagram,
  size: (t: DiagramText) => { w: number; h: number },
): Diagram {
  const cell = (d.texts ?? []).filter((t) => t.layer !== undefined);
  if (cell.length === 0) return d;
  const byId = new Map(cell.map((t) => [t.id, t]));
  return {
    ...d,
    layers: d.layers.map((l) => {
      if (!cell.some((t) => t.layer === l.id)) return l;
      const nodes = new Map(l.nodes.map((n) => [n.id, n]));
      const held = members(l).flatMap((id): DiagramNode[] => {
        const node = nodes.get(id);
        if (node !== undefined) return [node];
        const t = byId.get(id);
        if (t === undefined) return [];
        return [{ id: t.id, label: t.text, kind: "service", size: "m", box: size(t) }];
      });
      // Lanes run as columns: a text joins the lane of the member before it, or of the one after it, so that it stands
      // within a lane and splits none (specs/decisions, "Lanes run one way").
      const laned = held.map((n, k) => {
        if (n.box === undefined) return n;
        const near = held
          .slice(0, k)
          .reverse()
          .concat(held.slice(k + 1));
        const lane = near.find((x) => x.box === undefined)?.lane;
        return lane === undefined ? n : { ...n, lane };
      });
      return { ...l, nodes: laned };
    }),
  };
}
