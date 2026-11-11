// The .grafical file (specs/grafical-file.md): objects as blocks with one attribute on each edge. It holds the same
// facts as the model, so reading builds the plain object that validateDiagram checks, and nothing is half read.

import type { OpError } from "../errors.ts";
import { LEGEND_SORTS } from "./legend.ts";
import { STEP_KEYS } from "./steps.ts";
import { members } from "./texts.ts";
import {
  type Diagram,
  type GroupTitle,
  LEGEND_LISTS,
  type LegendSort,
  MARK_SLOTS,
  type Mark,
  OWN_KEYS,
  type OwnSort,
  SHAPE_KINDS,
  type Shape,
} from "./types.ts";

const quote = (s: string) => JSON.stringify(s);
const ref = (id: string) => `@${id}`;

type Attr = [string, string | string[] | undefined];

/** A block: its sort, its ID and its attributes, in the order given. A list takes one item on each edge. */
function block(sort: string, id: string | undefined, attrs: Attr[]): string {
  const out = [`<${sort}>${id === undefined ? "" : ` ${id}`} {`];
  for (const [key, value] of attrs) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      out.push(`  ${key}:`, ...value.map((v) => `    ${v}`));
    } else out.push(`  ${key}: ${value}`);
  }
  out.push("}");
  return out.join("\n");
}

const opt = (v: string | undefined, f: (s: string) => string = ref) =>
  v === undefined ? undefined : f(v);
const flag = (v: boolean | undefined) => (v === true ? "true" : undefined);
const num = (v: number | undefined) => (v === undefined ? undefined : String(v));
const marks = (v: string[] | undefined) => (v === undefined ? undefined : v.map(ref).join(" "));

/** A field as the file names it: borderWidth is border-width. */
const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/**
 * What an object holds of a style's attributes itself, in the order of the `<style>` table (specs/decisions, "Every
 * attribute of a style may be set on the object itself"). It comes right before the object's `like` and `style`.
 */
function own(sort: OwnSort, o: object | undefined): Attr[] {
  const v = (o ?? {}) as Record<string, unknown>;
  return OWN_KEYS[sort].map((k): Attr => [kebab(k), v[k] === undefined ? undefined : String(v[k])]);
}

function markAttrs(m: Mark): Attr[] {
  if (typeof m === "string") return [["text", quote(m)]];
  if ("file" in m) {
    return [
      ["file", quote(m.file)],
      ["hash", quote(m.sha256)],
      ["size", m.size],
    ];
  }
  const o = m as unknown as Record<string, string | undefined>;
  return ["bg", "border", "fg", "shape", "size", "text"].map((k) => [
    k,
    o[k] === undefined ? undefined : quote(o[k] as string),
  ]);
}

/** The diagram as a .grafical file. Blocks run in the file's fixed order, one set of facts giving one set of bytes. */
export function writeGrafical(d: Diagram): string {
  const blocks: string[] = [];
  blocks.push(
    block("diagram", undefined, [
      ["format", String(d.grafical)],
      ["title", quote(d.title)],
      ["subtitle", opt(d.subtitle, quote)],
      ["caption", opt(d.caption, quote)],
      ["stylesheet", opt(d.stylesheet, quote)],
      ...own("diagram", d),
      ["style", marks(d.style)],
      ["lines", d.lines],
      ["title-at", d.titleAt === undefined ? undefined : String(d.titleAt.at)],
      ["title-side", d.titleAt?.side],
      ["legend-run", d.legendRun],
      ["legend-place", d.legendPlace],
      ["legend-frame", flag(d.legendFrame)],
      ["sizing", d.sizing === "fixed" ? "fixed" : undefined],
    ]),
  );
  for (const s of d.types ?? []) {
    blocks.push(
      block("type", s.id, [
        ["base", ref(s.base)],
        ["shape", s.shape],
        ["fill", s.fill],
        ["border", s.border],
        ["border-width", num(s.borderWidth)],
        ["color", s.color],
      ]),
    );
  }
  for (const s of d.styles ?? []) {
    blocks.push(
      block("style", s.id, [
        ["fill", s.fill],
        ["border", s.border],
        ["border-width", num(s.borderWidth)],
        ["color", s.color],
        ["margin-top", num(s.marginTop)],
        ["margin-right", num(s.marginRight)],
        ["margin-bottom", num(s.marginBottom)],
        ["margin-left", num(s.marginLeft)],
        ["row-gap", num(s.rowGap)],
        ["column-gap", num(s.columnGap)],
        ["size", s.size],
        ["width", num(s.width)],
        ["height", num(s.height)],
      ]),
    );
  }
  for (const l of d.layers) {
    blocks.push(
      block("layer", l.id, [
        ["lane", opt(l.lane)],
        ["look", l.look],
        ...own("layer", l),
        ["style", marks(l.style)],
      ]),
    );
  }
  for (const g of d.groups ?? [])
    blocks.push(
      block("group", g.id, [
        ["type", opt(g.type ?? g.kind)],
        ["in", opt(g.in)],
        ...own("group", g),
        ["like", opt(g.like)],
        ["style", marks(g.style)],
      ]),
    );
  for (const l of d.lanes ?? [])
    blocks.push(
      block("lane", l.id, [...own("lane", l), ["like", opt(l.like)], ["style", marks(l.style)]]),
    );
  for (const c of d.columns ?? [])
    blocks.push(block("column", c.id, [...own("column", c), ["style", marks(c.style)]]));
  for (const w of d.walls ?? []) {
    blocks.push(
      block("wall", w.id, [
        ["between", w.between.map(ref)],
        ["and", w.and.map(ref)],
        ["allow", w.allow !== undefined && w.allow.length > 0 ? w.allow.map(quote) : undefined],
      ]),
    );
  }
  if (d.layers.length > 0) {
    blocks.push(
      block("order", "layers", [
        ["of", "@diagram"],
        ["axis", "down"],
        ["items", d.layers.map((l) => ref(l.id))],
      ]),
    );
  }
  for (const l of d.layers) {
    if (members(l).length === 0) continue;
    blocks.push(
      block("order", `${l.id}-order`, [
        ["of", ref(l.id)],
        ["axis", "across"],
        ["items", members(l).map(ref)],
      ]),
    );
  }
  const nodes = [
    ...d.layers.flatMap((l) => l.nodes.map((n) => ({ n, layer: l.id as string | undefined }))),
    ...(d.nodes ?? []).map((n) => ({ n, layer: undefined })),
  ];
  for (const { n, layer } of nodes) {
    blocks.push(
      block("node", n.id, [
        ["type", ref(n.type ?? n.kind)],
        ["text", quote(n.label)],
        ["sublabel", opt(n.sublabel, quote)],
        ["text-align", n.labelAlign],
        ["layer", opt(layer)],
        ["group", opt(n.group)],
        ["lane", opt(n.lane)],
        ["column", opt(n.column)],
        ["align", opt(n.align)],
        ["from", opt(n.from)],
        ...STEP_KEYS.map((k): Attr => [k, num(n[k])]),
        ["size", n.size],
        ["width", num(n.width)],
        ["height", num(n.height)],
        ...own("node", n),
        ["like", opt(n.like)],
        ["style", marks(n.style)],
      ]),
    );
  }
  for (const e of d.edges) {
    blocks.push(
      block("edge", e.id, [
        ["from", ref(e.from)],
        ["to", ref(e.to)],
        ["type", ref(e.type ?? e.kind)],
        ["out", e.out],
        ["in", e.in],
        ["weight", e.weight === undefined ? undefined : String(e.weight)],
        ["both", flag(e.both)],
        ["pass", flag(e.pass)],
        ["number", num(e.step)],
        ["via", e.via === undefined ? undefined : `${ref(e.via.object)} ${e.via.side}`],
        ["straight", flag(e.straight)],
        ["with", opt(e.with)],
        ["bend-at", num(e.bendAt)],
        ["stretch", num(e.stretch)],
        ...own("edge", e),
        ["like", opt(e.like)],
        ["style", marks(e.style)],
      ]),
    );
  }
  const label = (
    id: string,
    on: string,
    text: string,
    sub?: string,
    title?: GroupTitle,
    seat?: string,
    align?: string,
    along?: number,
    style?: string[],
    look?: object,
  ) =>
    block("label", `${id}-label`, [
      ["on", ref(on)],
      ["text", quote(text)],
      ["sublabel", opt(sub, quote)],
      [
        "at",
        title !== undefined ? String(title.at) : along === undefined ? undefined : String(along),
      ],
      ["side", title?.side],
      ["place", title?.place],
      ["seat", seat],
      ["align", align],
      ...own("label", look),
      ["style", marks(style)],
    ]);
  for (const l of d.layers) {
    if (l.label === undefined) continue;
    const none = undefined;
    blocks.push(label(l.id, l.id, l.label, none, none, none, none, l.labelAt));
  }
  for (const g of d.groups ?? []) {
    blocks.push(label(g.id, g.id, g.label, g.sublabel, g.titleAt));
  }
  for (const l of d.lanes ?? []) {
    const none = undefined;
    blocks.push(label(l.id, l.id, l.label, none, none, none, l.labelAlign, l.labelAt));
  }
  for (const c of d.columns ?? []) {
    if (c.label === undefined) continue;
    blocks.push(label(c.id, c.id, c.label, undefined, undefined, undefined, undefined, c.labelAt));
  }
  for (const w of d.walls ?? []) {
    if (w.label === undefined) continue;
    blocks.push(label(w.id, w.id, w.label, undefined, undefined, undefined, w.labelAlign));
  }
  for (const e of d.edges) {
    if (e.label !== undefined) {
      const none = undefined;
      blocks.push(
        label(
          e.id,
          e.id,
          e.label,
          none,
          none,
          e.seat,
          e.labelAlign,
          none,
          e.labelStyle,
          e.labelLook,
        ),
      );
    }
  }
  for (const { n } of nodes) {
    for (const slot of MARK_SLOTS) {
      const m = n.marks?.[slot];
      if (m === undefined) continue;
      blocks.push(
        block("mark", `${n.id}-${slot}`, [["on", ref(n.id)], ["slot", slot], ...markAttrs(m)]),
      );
    }
  }
  (d.notes ?? []).forEach((n, i) => {
    blocks.push(
      block("note", `note-${i + 1}`, [
        ["on", ref(n.on)],
        ["text", quote(n.text)],
        ["align", n.labelAlign],
        ["footnote", flag(n.footnote)],
      ]),
    );
  });
  for (const t of d.texts ?? []) {
    blocks.push(
      block("text", t.id, [
        ["text", quote(t.text)],
        ["layer", opt(t.layer)],
        ["side", t.side],
        ["at", num(t.at)],
        ["foot", flag(t.foot)],
        ...own("text", t),
      ]),
    );
  }
  if (d.legend !== undefined && Object.keys(d.legend).length > 0) {
    // A type or a style is a reference; a weight or a mark, the text that names it. Each list keeps the agent's order.
    const lines = (sort: LegendSort, key: (id: string) => string): Attr => {
      const list = d.legend?.[LEGEND_LISTS[sort]] ?? [];
      return [
        LEGEND_LISTS[sort],
        list.length > 0 ? list.map((x) => `${key(x.id)} ${quote(x.text)}`) : undefined,
      ];
    };
    blocks.push(
      block("legend", undefined, [
        lines("type", ref),
        lines("style", ref),
        lines("weight", quote),
        lines("mark", quote),
      ]),
    );
  }
  return `${blocks.join("\n\n")}\n`;
}

export interface Block {
  sort: string;
  id: string | undefined;
  line: number;
  attrs: Map<string, string | string[]>;
  /** The line each attribute sits on. */
  at: Map<string, number>;
}

/** The file's names of what a sort holds of a style's attributes itself. */
const ownAttrs = (sort: OwnSort): string[] => OWN_KEYS[sort].map(kebab);

/** The attributes each sort may hold: anything else is refused (DESIGNS.md, "What grafical cannot fully read, it refuses"). */
const ATTRS: Record<string, readonly string[]> = {
  diagram: ["format", "title", "subtitle", "caption", "stylesheet", "style", "lines"].concat([
    "title-at",
    "title-side",
    "legend-run",
    "legend-place",
    "legend-frame",
    "sizing",
    ...ownAttrs("diagram"),
  ]),
  type: ["base", "shape", "fill", "border", "border-width", "color"],
  style: ["fill", "border", "border-width", "color"].concat([
    "margin-top",
    "margin-right",
    "margin-bottom",
    "margin-left",
    "row-gap",
    "column-gap",
    "size",
    "width",
    "height",
  ]),
  layer: ["lane", "look", "style", ...ownAttrs("layer")],
  group: ["type", "in", "like", "style", ...ownAttrs("group")],
  lane: ["like", "style", ...ownAttrs("lane")],
  column: ["style", ...ownAttrs("column")],
  wall: ["between", "and", "allow"],
  order: ["of", "axis", "items"],
  node: [
    "type",
    "text",
    "sublabel",
    "text-align",
    "layer",
    "group",
    "lane",
    "column",
    "align",
  ].concat(["from", ...STEP_KEYS, "size", "width", "height", "like", "style", ...ownAttrs("node")]),
  edge: ["from", "to", "type", "out", "in", "weight", "both", "pass", "number"].concat([
    "via",
    "straight",
    "with",
    "bend-at",
    "stretch",
    "like",
    "style",
    ...ownAttrs("edge"),
  ]),
  label: ["on", "text", "sublabel", "at", "side", "place", "seat", "align", "style"].concat(
    ownAttrs("label"),
  ),
  mark: ["on", "slot", "file", "hash", "bg", "border", "fg", "shape", "size", "text"],
  note: ["on", "text", "align", "footnote"],
  text: ["text", "layer", "side", "at", "foot", ...ownAttrs("text")],
  legend: Object.values(LEGEND_LISTS),
};

/** An edge the form cannot read, as the refusal of a file. */
function bad(text: string, line: number): OpError {
  return {
    code: "bad-line",
    index: 0,
    found: (text.split("\n")[line - 1] ?? "").trim(),
    facts: { line },
  };
}

export function parseBlocks(text: string): Block[] | OpError {
  const blocks: Block[] = [];
  const lines = text.split("\n");
  let at: Block | undefined;
  let list: string[] | undefined;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] as string;
    if (line.trim() === "") continue;
    if (at === undefined) {
      const m = /^<([a-z]+)>(?: (\S+))? \{$/.exec(line);
      if (m === null) return bad(text, i + 1);
      at = { sort: m[1] as string, id: m[2], line: i + 1, attrs: new Map(), at: new Map() };
      list = undefined;
      continue;
    }
    if (line === "}") {
      blocks.push(at);
      at = undefined;
      continue;
    }
    if (line.startsWith("    ") && list !== undefined) {
      list.push(line.slice(4));
      continue;
    }
    const m = /^ {2}([a-zA-Z-]+):(?: (.*))?$/.exec(line);
    if (m === null || at.attrs.has(m[1] as string)) return bad(text, i + 1);
    at.at.set(m[1] as string, i + 1);
    if (m[2] === undefined) {
      list = [];
      at.attrs.set(m[1] as string, list);
    } else {
      list = undefined;
      at.attrs.set(m[1] as string, m[2]);
    }
  }
  if (at !== undefined) return bad(text, at.line);
  return blocks;
}

/** A value as the plain object holds it: a reference's ID, text, a number or a word. */
export function value(v: string): unknown {
  if (v.startsWith("@")) return v.slice(1);
  if (v.startsWith('"')) return JSON.parse(v);
  if (v === "true") return true;
  if (/^-?[0-9]+(\.[0-9]+)?$/.test(v)) return Number(v);
  return v;
}

const list = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v.map((x) => value(x) as string) : undefined;

/** An object's styles, a later one over an earlier one. */
function styles(b: Block, o: Record<string, unknown>): void {
  const v = b.attrs.get("style");
  if (typeof v === "string") o.style = v.split(" ").map((x) => x.slice(1));
}

/** The kind that draws a type: its shape's, or its base's. */
function kindOf(types: Block[], id: string): string {
  const seen = new Set<string>();
  let at = id;
  for (;;) {
    const b = types.find((x) => x.id === at);
    if (b === undefined || seen.has(at)) return at;
    seen.add(at);
    const shape = b.attrs.get("shape");
    if (typeof shape === "string") return SHAPE_KINDS[shape as Shape] ?? at;
    at = value(b.attrs.get("base") as string) as string;
  }
}

/** An object's type: `kind` for the kind that draws it, and `type` when an agent defined it. */
function typed(b: Block, types: Block[], o: Record<string, unknown>): void {
  const v = b.attrs.get("type");
  if (typeof v !== "string") return;
  const id = value(v) as string;
  o.kind = kindOf(types, id);
  if (types.some((x) => x.id === id)) o.type = id;
}

function take(b: Block, map: Record<string, string>, o: Record<string, unknown>): void {
  for (const [key, field] of Object.entries(map)) {
    const v = b.attrs.get(key);
    if (typeof v === "string") o[field] = value(v);
  }
}

/** What a block holds of a style's attributes itself, as the model names them. */
function takeOwn(b: Block, sort: OwnSort, o: Record<string, unknown>): void {
  take(b, Object.fromEntries(OWN_KEYS[sort].map((k) => [kebab(k), k])), o);
}

/** The file's objects as the plain object of a diagram, for validateDiagram to check. */
export function parseGrafical(text: string): Record<string, unknown> | OpError[] {
  const blocks = parseBlocks(text);
  if (!Array.isArray(blocks)) return [blocks];
  const of = (sort: string) => blocks.filter((b) => b.sort === sort);
  const known = [
    "diagram",
    "type",
    "style",
    "layer",
    "group",
    "lane",
    "column",
    "wall",
    "order",
    "node",
    "edge",
    "label",
    "mark",
    "note",
    "text",
    "legend",
  ];
  const stray = blocks.find((b) => !known.includes(b.sort));
  if (stray !== undefined) return [bad(text, stray.line)];
  for (const b of blocks) {
    for (const [name, line] of b.at) {
      if (ATTRS[b.sort]?.includes(name)) continue;
      return [{ code: "unknown-field", index: 0, field: b.sort, found: name, facts: { line } }];
    }
  }
  // Only an edge's label holds a look of its own (specs/decisions, "A label may mark a style").
  const edgeIds = new Set(of("edge").map((b) => b.id));
  for (const b of of("label")) {
    const on = b.attrs.get("on");
    if (typeof on !== "string" || edgeIds.has(value(on) as string)) continue;
    for (const name of [...ownAttrs("label"), "style"]) {
      const line = b.at.get(name);
      if (line !== undefined) {
        return [{ code: "unknown-field", index: 0, field: "label", found: name, facts: { line } }];
      }
    }
  }
  const second = of("diagram")[1];
  if (second !== undefined) return [bad(text, second.line)];
  // A label or a mark that names nothing would be dropped (DESIGNS.md, "What grafical cannot fully read, it refuses").
  const everyId = new Set(blocks.map((b) => b.id));
  for (const b of [...of("label"), ...of("mark")]) {
    const on = b.attrs.get("on");
    if (typeof on !== "string" || !everyId.has(value(on) as string)) return [bad(text, b.line)];
  }
  const types = of("type");
  const root = of("diagram")[0];
  if (root === undefined) return [bad(text, 1)];
  const out: Record<string, unknown> = {};
  if (root.attrs.has("title-at")) {
    out.titleAt = { at: Number(root.attrs.get("title-at")), side: root.attrs.get("title-side") };
  }
  take(
    root,
    {
      format: "grafical",
      title: "title",
      subtitle: "subtitle",
      caption: "caption",
      stylesheet: "stylesheet",
      lines: "lines",
      "legend-run": "legendRun",
      "legend-place": "legendPlace",
      "legend-frame": "legendFrame",
      sizing: "sizing",
    },
    out,
  );
  takeOwn(root, "diagram", out);
  styles(root, out);

  const labels = new Map(of("label").map((b) => [value(b.attrs.get("on") as string) as string, b]));
  const named = (id: string, o: Record<string, unknown>) => {
    const b = labels.get(id);
    if (b === undefined) return;
    take(
      b,
      {
        text: "label",
        sublabel: "sublabel",
        align: "labelAlign",
      },
      o,
    );
  };
  /** A label along a head, which holds only its fraction. */
  const along = (id: string, o: Record<string, unknown>) => {
    const at = labels.get(id)?.attrs.get("at");
    if (at !== undefined) o.labelAt = Number(at);
  };
  const marksOn = new Map<string, Record<string, unknown>>();
  for (const b of of("mark")) {
    const on = value(b.attrs.get("on") as string) as string;
    const slot = b.attrs.get("slot") as string;
    const o: Record<string, unknown> = {};
    take(
      b,
      {
        file: "file",
        hash: "sha256",
        bg: "bg",
        border: "border",
        fg: "fg",
        shape: "shape",
        size: "size",
        text: "text",
      },
      o,
    );
    const keys = Object.keys(o);
    const onNode = marksOn.get(on) ?? {};
    onNode[slot] = keys.length === 1 && keys[0] === "text" ? o.text : o;
    marksOn.set(on, onNode);
  }
  const node = (b: Block) => {
    const o: Record<string, unknown> = { id: b.id };
    take(
      b,
      {
        text: "label",
        sublabel: "sublabel",
        "text-align": "labelAlign",
        group: "group",
        lane: "lane",
        column: "column",
        align: "align",
        from: "from",
        size: "size",
        width: "width",
        height: "height",
        like: "like",
        ...Object.fromEntries(STEP_KEYS.map((k) => [k, k])),
      },
      o,
    );
    takeOwn(b, "node", o);
    typed(b, types, o);
    styles(b, o);
    const onNode = marksOn.get(b.id as string);
    if (onNode !== undefined) o.marks = onNode;
    return o;
  };
  const nodes = of("node");
  const byId = new Map(nodes.map((b) => [b.id as string, b]));
  const textBlocks = new Map(of("text").map((b) => [b.id as string, b]));
  const orders = new Map(
    of("order").map((b) => [
      value(b.attrs.get("of") as string) as string,
      list(b.attrs.get("items")) ?? [],
    ]),
  );
  const layerBlocks = new Map(of("layer").map((b) => [b.id as string, b]));
  const ids = orders.get("diagram") ?? [];
  out.layers = ids.map((id) => {
    const b = layerBlocks.get(id);
    const o: Record<string, unknown> = { id };
    if (b !== undefined) {
      take(b, { lane: "lane", look: "look" }, o);
      takeOwn(b, "layer", o);
      styles(b, o);
    }
    named(id, o);
    along(id, o);
    const items = orders.get(id) ?? [];
    // A text in a cell is a member of the order too (specs/decisions, "A text sits in a cell, at a side of the picture or at its foot").
    if (items.some((n) => textBlocks.has(n))) o.order = items;
    o.nodes = items
      .filter((n) => !textBlocks.has(n))
      .map((n) => {
        const nb = byId.get(n);
        return nb === undefined ? { id: n } : node(nb);
      });
    return o;
  });
  // An order names every member of its region and nothing else (specs/grafical-file.md, "Position as a relation").
  for (const b of [...nodes, ...textBlocks.values()]) {
    const layer = b.attrs.get("layer");
    if (typeof layer !== "string") continue;
    const items = orders.get(value(layer) as string) ?? [];
    if (!items.includes(b.id as string)) return [bad(text, b.line)];
  }
  for (const [id, items] of orders) {
    if (id === "diagram") continue;
    for (const item of items) {
      const b = byId.get(item) ?? textBlocks.get(item);
      const layer = b?.attrs.get("layer");
      if (typeof layer !== "string" || value(layer) !== id) return [bad(text, 1)];
    }
  }
  const placed = nodes.filter((b) => !b.attrs.has("layer"));
  if (placed.length > 0) out.nodes = placed.map(node);
  out.groups = of("group").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    typed(b, types, o);
    take(b, { in: "in", like: "like" }, o);
    takeOwn(b, "group", o);
    styles(b, o);
    named(b.id as string, o);
    const title = labels.get(b.id as string)?.attrs;
    if (title?.has("at") === true) {
      o.titleAt = {
        at: Number(title.get("at")),
        side: title.get("side"),
        place: title.get("place"),
      };
    }
    return o;
  });
  out.lanes = of("lane").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    take(b, { like: "like" }, o);
    takeOwn(b, "lane", o);
    styles(b, o);
    named(b.id as string, o);
    along(b.id as string, o);
    return o;
  });
  out.columns = of("column").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    takeOwn(b, "column", o);
    styles(b, o);
    named(b.id as string, o);
    along(b.id as string, o);
    return o;
  });
  out.walls = of("wall").map((b) => {
    const o: Record<string, unknown> = {
      id: b.id,
      between: list(b.attrs.get("between")),
      and: list(b.attrs.get("and")),
    };
    const allow = list(b.attrs.get("allow"));
    if (allow !== undefined) o.allow = allow;
    named(b.id as string, o);
    return o;
  });
  out.notes = of("note").map((b) => {
    const o: Record<string, unknown> = {};
    take(b, { on: "on", text: "text", footnote: "footnote", align: "labelAlign" }, o);
    return o;
  });
  out.texts = of("text").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    take(b, { text: "text", layer: "layer", side: "side", at: "at", foot: "foot" }, o);
    takeOwn(b, "text", o);
    return o;
  });
  out.edges = of("edge").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    take(
      b,
      {
        from: "from",
        to: "to",
        weight: "weight",
        both: "both",
        pass: "pass",
        number: "step",
        straight: "straight",
        with: "with",
        "bend-at": "bendAt",
        stretch: "stretch",
        like: "like",
        out: "out",
        in: "in",
      },
      o,
    );
    const via = b.attrs.get("via");
    if (typeof via === "string") {
      const [object, side] = via.split(" ");
      o.via = { object: value(object as string), side };
    }
    takeOwn(b, "edge", o);
    typed(b, types, o);
    styles(b, o);
    named(b.id as string, o);
    const tag = labels.get(b.id as string);
    if (tag !== undefined) {
      const look: Record<string, unknown> = {};
      takeOwn(tag, "label", look);
      if (Object.keys(look).length > 0) o.labelLook = look;
    }
    const seat = labels.get(b.id as string)?.attrs.get("seat");
    if (seat !== undefined) o.seat = seat;
    const look = labels.get(b.id as string)?.attrs.get("style");
    if (typeof look === "string") o.labelStyle = look.split(" ").map((x) => x.slice(1));
    return o;
  });
  out.types = types.map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    take(
      b,
      {
        base: "base",
        shape: "shape",
        fill: "fill",
        border: "border",
        "border-width": "borderWidth",
        color: "color",
      },
      o,
    );
    return o;
  });
  out.styles = of("style").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    take(
      b,
      {
        fill: "fill",
        border: "border",
        "border-width": "borderWidth",
        color: "color",
        "margin-top": "marginTop",
        "margin-right": "marginRight",
        "margin-bottom": "marginBottom",
        "margin-left": "marginLeft",
        "row-gap": "rowGap",
        "column-gap": "columnGap",
        size: "size",
        width: "width",
        height: "height",
      },
      o,
    );
    return o;
  });
  const legend = of("legend")[0];
  if (legend !== undefined) {
    const o: Record<string, unknown> = {};
    for (const sort of LEGEND_SORTS) {
      const key = LEGEND_LISTS[sort];
      const lines = legend.attrs.get(key);
      if (!Array.isArray(lines)) continue;
      const keyPart = sort === "type" || sort === "style" ? "@(\\S+)" : '("(?:[^"\\\\]|\\\\.)*")';
      const entry = new RegExp(`^${keyPart} ("(?:[^"\\\\]|\\\\.)*")$`);
      const items: { id: string; text: string }[] = [];
      for (const [k, line] of lines.entries()) {
        const m = entry.exec(line);
        const at = (legend.at.get(key) ?? legend.line) + 1 + k;
        if (m === null) return [bad(text, at)];
        try {
          const id =
            sort === "type" || sort === "style" ? (m[1] as string) : JSON.parse(m[1] as string);
          items.push({ id, text: JSON.parse(m[2] as string) as string });
        } catch {
          return [bad(text, at)];
        }
      }
      o[key] = items;
    }
    out.legend = o;
  }
  return out;
}
