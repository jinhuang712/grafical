// `grafical show`: a compact view of a diagram in the operations' own
// vocabulary (DESIGNS.md, "The command line comes first, and it holds all an agent needs"). One line per layer, then one line per edge.

import type { Diagram } from "../objects/diagram.ts";
import { copyOwn } from "../objects/file/style-attributes.ts";
import { kebab } from "../objects/file/write.ts";
import type { Label } from "../objects/label.ts";
import { labelOf, titleOf } from "../objects/labels.ts";
import type { Layer } from "../objects/layer.ts";
import { marksOf } from "../objects/marks.ts";
import { everyNode, orderIn } from "../objects/places.ts";
import { showColumns } from "./nouns/column.ts";
import { showDiagramHead } from "./nouns/diagram.ts";
import { showEdges } from "./nouns/edge.ts";
import { showGroups } from "./nouns/group.ts";
import { showLanes } from "./nouns/lane.ts";
import { showLayers } from "./nouns/layer.ts";
import { showLegend } from "./nouns/legend.ts";
import { showNodes } from "./nouns/node.ts";
import { showNotes } from "./nouns/note.ts";
import { showTexts } from "./nouns/text.ts";
import { showWalls } from "./nouns/wall.ts";

/** The whole diagram, a line for each object, in the order the nouns are made in. Each noun says its own lines. */
export function showDiagram(d: Diagram): string {
  const lines = [
    ...showDiagramHead(d),
    ...showLegend(d),
    ...showLayers(d),
    ...showNodes(d),
    ...showGroups(d),
    ...showLanes(d),
    ...showColumns(d),
    ...showWalls(d),
    ...showNotes(d),
    ...showTexts(d),
    ...showEdges(d),
  ];
  return `${lines.join("\n")}\n`;
}

/** A value with every key of every object in it as the file writes it, such as `border-width`: its values stay as they are. */
function inFileWords(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(inFileWords);
  if (v === null || typeof v !== "object") return v;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [kebab(k), inFileWords(x)]));
}

/** The diagram as `show --json` prints it, in the file's words (specs/decisions, "The file and the model in the code are one thing in two forms"). */
export const diagramJson = (d: Diagram): unknown => inFileWords(d);

/** What refers to an object: the edges that end at it, the nodes, layers, groups, notes and texts it holds or places. */
function refsTo(d: Diagram, id: string): string[] {
  const placedBy = (n: { group?: string; lane?: string; column?: string; align?: string }) => {
    const place = n as { from?: string };
    return (
      n.group === id || n.lane === id || n.column === id || n.align === id || place.from === id
    );
  };
  return [
    ...d.edges.filter((e) => e.from === id || e.to === id).map((e) => `edge ${e.id}`),
    ...everyNode(d)
      .filter(placedBy)
      .map((n) => `node ${n.id}`),
    ...d.layers.filter((l) => l.lane === id).map((l) => `layer ${l.id}`),
    ...(d.groups ?? []).filter((g) => g.in === id).map((g) => `group ${g.id}`),
    ...(d.notes ?? []).filter((n) => n.on === id).map(() => "note"),
    ...(d.texts ?? []).filter((t) => t.layer === id).map((t) => `text ${t.id}`),
  ];
}

/**
 * An object's facts with its place as a layer's facts held it: a node's layer goes, since a layer's line names its
 * nodes, and a layer's order across its nodes and texts comes last.
 */
function placeless(d: Diagram, sort: string, o: object): object {
  if (sort === "node") {
    const { layer: _layer, ...rest } = o as { layer?: string };
    return rest;
  }
  if (sort !== "layer") return o;
  const order = orderIn(d, o as Layer);
  return order === undefined ? o : { ...o, order };
}

/** A label's own look as the one fact `show` gives it, or nothing where the label holds none. */
function ownLookOf(l: Label): object | undefined {
  const look = {};
  copyOwn("label", l, look);
  return Object.keys(look).length > 0 ? look : undefined;
}

/** How `show` names a label's words among its owner's facts, and the fact of the owner they come after. */
const LABEL_FACTS: Record<string, { after: string; facts: [string, (l: Label) => unknown][] }> = {
  edge: {
    after: "type",
    facts: [
      ["label", (l) => l.text],
      ["labelAlign", (l) => l.align],
      ["labelStyle", (l) => l.style],
      ["labelLook", ownLookOf],
      ["seat", (l) => l.seat],
    ],
  },
  layer: {
    after: "id",
    facts: [
      ["label", (l) => l.text],
      ["labelAt", (l) => l.at],
    ],
  },
  group: {
    after: "id",
    facts: [
      ["label", (l) => l.text],
      ["sublabel", (l) => l.sublabel],
      ["titleAt", titleOf],
    ],
  },
  lane: {
    after: "id",
    facts: [
      ["label", (l) => l.text],
      ["labelAlign", (l) => l.align],
      ["labelAt", (l) => l.at],
    ],
  },
  column: {
    after: "id",
    facts: [
      ["label", (l) => l.text],
      ["labelAt", (l) => l.at],
    ],
  },
  wall: {
    after: "and",
    facts: [
      ["label", (l) => l.text],
      ["labelAlign", (l) => l.align],
    ],
  },
};

/** An object's facts with the words of its label among them, after the fact they follow. */
function withLabelFacts(d: Diagram, sort: string, o: object): object {
  const shown = LABEL_FACTS[sort];
  const label = labelOf(d, (o as { id: string }).id);
  if (shown === undefined || label === undefined) return o;
  const entries = Object.entries(o);
  const at = entries.findIndex(([k]) => k === shown.after) + 1;
  const words = shown.facts.map(([k, f]): [string, unknown] => [k, f(label)]);
  return Object.fromEntries([...entries.slice(0, at), ...words, ...entries.slice(at)]);
}

/** The facts of a node that come before its marks: the model held its marks after its group. */
const BEFORE_MARKS = new Set(["id", "text", "type", "layer", "sublabel", "textAlign", "group"]);

/** A node's facts with its marks among them, by their slots, where the node held them. */
function withMarkFacts(d: Diagram, sort: string, o: object): object {
  const marks = sort === "node" ? marksOf(d, (o as { id: string }).id) : undefined;
  if (marks === undefined) return o;
  const entries = Object.entries(o);
  const found = entries.findIndex(([k]) => !BEFORE_MARKS.has(k));
  const at = found < 0 ? entries.length : found;
  return Object.fromEntries([...entries.slice(0, at), ["marks", marks], ...entries.slice(at)]);
}

/**
 * One object and what refers to it (specs/decisions, "The file is blocks of attributes, and a reference carries @"), or
 * undefined when no object has the ID. Nobody searches the file as text: this is how an agent finds what touches a name.
 */
export function showObject(d: Diagram, id: string): string | undefined {
  // A fact goes by the name a command gives it, never the model's (specs/decisions, "One name for each thing, and a
  // name says what it is"): a number and not a step, border-width and not borderWidth.
  const word = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  const facts = (o: object) =>
    Object.entries(o)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `  ${word(k)}: ${JSON.stringify(v)}`);
  const nodes = everyNode(d);
  const kinds: [string, { id: string } | undefined][] = [
    ["node", nodes.find((x) => x.id === id)],
    ["edge", d.edges.find((x) => x.id === id)],
    ["layer", d.layers.find((x) => x.id === id)],
    ["group", d.groups?.find((x) => x.id === id)],
    ["lane", d.lanes?.find((x) => x.id === id)],
    ["column", d.columns?.find((x) => x.id === id)],
    ["wall", d.walls?.find((x) => x.id === id)],
    ["text", d.texts?.find((x) => x.id === id)],
  ];
  const found = kinds.find(([, o]) => o !== undefined);
  if (found === undefined) return undefined;
  const refs = refsTo(d, id);
  const [sort, object] = found;
  const head = [
    `${sort} ${id}`,
    ...facts(withMarkFacts(d, sort, withLabelFacts(d, sort, placeless(d, sort, object as object)))),
  ];
  const used = refs.length === 0 ? [] : ["used by:", ...refs.map((r) => `  ${r}`)];
  return `${[...head, ...used].join("\n")}\n`;
}
