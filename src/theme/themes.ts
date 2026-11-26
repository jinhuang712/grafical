// Themes and stylesheets (specs/decisions, "A stylesheet is a .grafical file, and the built-in ones form a library").
// A theme is every value of the look: paint (colours, strokes, radii) and the type ramp. The built-in themes are
// stylesheets in presets/, and a stylesheet an agent writes starts from one of them and overrides some of its values.
// A diagram names its stylesheet; layout and rendering read the result.
//
// Layout stays pure: it never reads a file of the diagram's. The command line reads a diagram's
// stylesheet and hands it in with provideStylesheet() before laying out. The operations ask a theme for the names it
// gives, but a stylesheet is another file, so the pipeline hands them the themes it read as `Themes`.

import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { OpError } from "../core/errors.ts";
import type { Style } from "../objects/classes/style.ts";
import type { Diagram } from "../objects/diagram.ts";
import { WEIGHT_LEVEL } from "../objects/edges/edge.ts";
import { STYLESHEET_SUFFIX } from "../objects/file/fields.ts";
import { closest } from "../objects/file/suggest.ts";
import { everyNode } from "../objects/places.ts";
import type { TextStyle } from "../text/types.ts";
import type { Declared } from "./declared.ts";
import { declaredOf, edgeWidth, type Paint } from "./paint.ts";
import { readSheet, themeFrom } from "./stylesheet.ts";

/** What a text of the picture is, which sets its type size: every text the layout places takes one. */
export type TextRole =
  | "title"
  | "subtitle"
  | "note"
  | "text"
  | "legend"
  | "group-label"
  | "group-sublabel"
  | "layer-label"
  | "lane-label"
  | "node-label"
  | "node-sublabel"
  | "edge-label";

export type TypeRamp = Record<TextRole, TextStyle>;

/** The diagram's spacing the stylesheet gives, in pixels (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
export interface Space {
  marginTop: number;
  marginRight: number;
  marginBottom: number;
  marginLeft: number;
  rowGap: number;
  columnGap: number;
}

export interface Theme {
  /** A built-in theme's name, or the stylesheet path as the diagram names it. */
  name: string;
  /** One line on what it looks like, for a built-in theme. */
  about?: string;
  paint: Paint;
  type: TypeRamp;
  space: Space;
  /** The styles the stylesheet names, in their order: they come before the diagram's own. */
  styles: Style[];
}

const PRESETS = fileURLToPath(new URL("./presets/", import.meta.url));

/** What a stylesheet with no base may set: nothing, until it declares its types. */
const NOTHING: Declared = { node: {}, edge: {}, group: {} };

/**
 * The built-in themes, each read from its stylesheet in presets/, a base before what builds on it. Each sets the types
 * its base declares and may declare more.
 */
function presets(): Record<string, Theme> {
  const texts = new Map<string, string>();
  for (const f of readdirSync(PRESETS)
    .filter((x) => x.endsWith(STYLESHEET_SUFFIX))
    .sort()) {
    texts.set(f.slice(0, -STYLESHEET_SUFFIX.length), readFileSync(`${PRESETS}${f}`, "utf8"));
  }
  const out: Record<string, Theme> = {};
  const build = (name: string): Theme => {
    const done = out[name];
    if (done !== undefined) return done;
    const s = readSheet(texts.get(name) as string, {
      declares: true,
      of: (base) => (base === undefined ? NOTHING : declaredOf(build(base).paint)),
    });
    if (Array.isArray(s))
      throw new Error(`presets/${name}${STYLESHEET_SUFFIX}: ${JSON.stringify(s)}`);
    const t = themeFrom(s, s.base === undefined ? undefined : build(s.base));
    out[name] = {
      name,
      ...(s.about === undefined ? {} : { about: s.about }),
      paint: t.paint as Paint,
      type: t.type as TypeRamp,
      space: t.space as Space,
      styles: t.styles,
    };
    return out[name];
  };
  for (const name of [...texts.keys()]) build(name);
  return out;
}

export const THEMES: Record<string, Theme> = presets();

export const DEFAULT_THEME = THEMES.default as Theme;
/** The default theme's paint and type ramp. */
export const PAINT: Paint = DEFAULT_THEME.paint;
export const TYPE_RAMP: TypeRamp = DEFAULT_THEME.type;

// Stylesheets the command line has read, by the path the diagram names them by.
const provided = new Map<string, Theme>();

/** Keeps a stylesheet the command line has read, so that `themeOf` finds it by the path a diagram names it by. */
export function provideStylesheet(ref: string, theme: Theme): void {
  provided.set(ref, theme);
}

/** The theme a diagram names, or the default. A stylesheet must have been provided. */
export function themeOf(d: { stylesheet?: string }): Theme {
  if (d.stylesheet === undefined) return DEFAULT_THEME;
  return THEMES[d.stylesheet] ?? provided.get(d.stylesheet) ?? DEFAULT_THEME;
}

/** The themes a diagram may name, handed to the part that judges a diagram by the part that read them. */
export interface Themes {
  /** The names of the built-in stylesheets, in the order a refusal lists them. */
  builtIn: readonly string[];
  /** The theme of the stylesheet a diagram names, or of the default one when it names none. A write may change the stylesheet, so it is asked for by its name. */
  of(name: string | undefined): Theme;
}

/** The weight levels a theme has beyond thin and thick, in its stylesheet's order. */
export function weightLevels(theme: Theme): string[] {
  return Object.keys(theme.paint.edge.weights);
}

/** The stylesheets a diagram and its operations name that are files. */
export function stylesheetRefs(d: Diagram | null, named: (string | undefined)[]): string[] {
  const all = [d?.stylesheet, ...named].filter(
    (s): s is string => s !== undefined && !(s in THEMES),
  );
  return [...new Set(all)];
}

/**
 * Every style a diagram may mark, in the order that decides between them: the stylesheet's, then the diagram's own
 * (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). A style of the diagram with a
 * stylesheet style's name adds to it, as a second rule for one name does in CSS.
 */
export function stylesOf(d: { stylesheet?: string; styles?: Style[] }): Style[] {
  return [...themeOf(d).styles, ...(d.styles ?? [])];
}

/** Every object of a diagram that may mark styles on itself or on its labels. */
function styleMarkers(d: Diagram): { style?: string[]; labelStyle?: string[] }[] {
  return [
    d.style === undefined ? {} : { style: d.style },
    ...d.layers,
    ...everyNode(d),
    ...d.edges,
    ...(d.groups ?? []),
    ...(d.lanes ?? []),
    ...(d.columns ?? []),
  ];
}

/** The error for a style name that neither the diagram nor its stylesheet gives, with the names it could be. */
function unknownStyle(name: string, field: string, known: Set<string>, index: number): OpError {
  return {
    code: "unknown-style",
    index,
    field,
    found: name,
    facts: { near: closest(name, [...known]), allowed: [...known] },
  };
}

/**
 * An error for each style an object marks that neither the diagram nor its stylesheet names. Run after the
 * stylesheet is provided, because the file is read before its stylesheet.
 */
export function unknownStyles(d: Diagram, index = 0): OpError[] {
  const known = new Set(stylesOf(d).map((s) => s.id));
  const marked = styleMarkers(d).flatMap((o) => [...(o.style ?? []), ...(o.labelStyle ?? [])]);
  // A style the legend explains must be there too (specs/decisions, "The legend says only what the agent named").
  const explained = (d.legend?.styles ?? []).map((x) => x.id);
  return [
    ...marked
      .filter((name) => !known.has(name))
      .map((name) => unknownStyle(name, "style", known, index)),
    ...explained
      .filter((name) => !known.has(name))
      .map((name) => unknownStyle(name, "legend.styles", known, index)),
  ];
}

/** A stylesheet's text as a theme named `ref`, or an error for each block or value at fault. Its base is default unless it names a built-in one. */
export function parseStylesheet(text: string, ref: string): Theme | OpError[] {
  // A stylesheet of the agent's sets only the types its base declares; an unknown base is refused below.
  const s = readSheet(text, {
    declares: false,
    of: (base) => declaredOf((THEMES[base ?? "default"] ?? DEFAULT_THEME).paint),
  });
  if (Array.isArray(s)) return s;
  const base = THEMES[s.base ?? "default"];
  if (base === undefined) {
    return [
      {
        code: "bad-stylesheet",
        index: 0,
        field: "stylesheet.base",
        found: s.base as string,
        facts: { allowed: Object.keys(THEMES) },
      },
    ];
  }
  const t = themeFrom(s, base);
  return {
    name: ref,
    paint: t.paint as Paint,
    type: t.type as TypeRamp,
    space: t.space as Space,
    styles: t.styles,
  };
}

/**
 * An error for each edge weight, and each width the legend names, that is a level the
 * diagram's stylesheet lacks (specs/decisions, "Edge weights", "The legend says only what the agent named").
 * Run after the stylesheet is provided, because the file is read before its stylesheet.
 */
export function unknownWeights(d: Diagram, index = 0): OpError[] {
  const P = themeOf(d).paint;
  const allowed = ["thin", "thick", ...Object.keys(P.edge.weights)];
  const errors: OpError[] = [];
  d.edges.forEach((e) => {
    if (typeof e.weight !== "string" || edgeWidth(e, P) !== undefined) return;
    errors.push({
      code: "unknown-weight",
      index,
      field: `edge ${e.id}.weight`,
      found: e.weight,
      facts: { edge: e.id, near: closest(e.weight, allowed), allowed },
    });
  });
  // The legend may name a level only the stylesheet has (specs/decisions, "The legend says only what the agent named").
  for (const { id: key } of d.legend?.weights ?? []) {
    if (!WEIGHT_LEVEL.test(key) || key === "thin" || edgeWidth({ weight: key }, P) !== undefined) {
      continue;
    }
    errors.push({
      code: "unknown-weight",
      index,
      field: "legend.weights",
      found: key,
      facts: { near: closest(key, allowed), allowed },
    });
  }
  return errors;
}
