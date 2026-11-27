// `grafical show`: a compact view of a diagram in the operations' own
// vocabulary (DESIGNS.md, "The command line comes first, and it holds all an agent needs"). One line per layer, then one line per edge.

import type { Diagram } from "../objects/diagram.ts";
import { kebab } from "../objects/file/write.ts";
import { ATTRS } from "../objects/io.ts";
import { labelOf } from "../objects/labels.ts";
import { fileMarks } from "../objects/marks.ts";
import { markId } from "../objects/nodes/mark.ts";
import { everyNode, orderIn } from "../objects/places.ts";
import type { Layer } from "../objects/regions/layer.ts";
import { labelId } from "../objects/texts/label.ts";
import { noteId } from "../objects/texts/note.ts";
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

/** What refers to an object: the edges that end at it, the nodes, layers, groups and texts it holds or places. */
function refsTo(d: Diagram, id: string): string[] {
  const placedBy = (n: { group?: string; lane?: string; column?: string; align?: string }) => {
    const place = n as { from?: string; attach?: string };
    return (
      n.group === id ||
      n.lane === id ||
      n.column === id ||
      n.align === id ||
      place.from === id ||
      place.attach === id
    );
  };
  return [
    ...d.edges.filter((e) => e.from === id || e.to === id).map((e) => `edge ${e.id}`),
    ...everyNode(d)
      .filter(placedBy)
      .map((n) => `node ${n.id}`),
    ...d.layers.filter((l) => l.lane === id).map((l) => `layer ${l.id}`),
    ...(d.groups ?? []).filter((g) => g.in === id).map((g) => `group ${g.id}`),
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

/** An object's facts in the order of its block: its ID first, then its attributes, then what its block does not hold. */
function inBlockOrder(sort: string, o: object): [string, unknown][] {
  const attrs = ATTRS[sort] ?? [];
  const rank = (k: string) => {
    if (k === "id") return -1;
    const at = attrs.indexOf(kebab(k));
    return at < 0 ? attrs.length : at;
  };
  return Object.entries(o).sort(([a], [b]) => rank(a) - rank(b));
}

/** The blocks that sit on the object `id`, in the file's order of blocks: its label, its marks and its note. */
function blocksOn(d: Diagram, id: string): [string, string, object][] {
  const label = labelOf(d, id);
  return [
    ...(label === undefined ? [] : [["label", labelId(id), label] as [string, string, object]]),
    ...fileMarks(d)
      .filter((m) => m.on === id)
      .map((m): [string, string, object] => ["mark", markId(m.on, m.slot), m]),
    ...(d.notes ?? []).flatMap((n, k): [string, string, object][] =>
      n.on === id ? [["note", noteId(k), n]] : [],
    ),
  ];
}

/**
 * One object and what refers to it (specs/decisions, "The file is blocks of attributes, and a reference carries @"), or
 * undefined when no object has the ID. Nobody searches the file as text: this is how an agent finds what touches a name.
 */
export function showObject(d: Diagram, id: string): string | undefined {
  const facts = (sort: string, o: object) =>
    inBlockOrder(sort, o)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `  ${kebab(k)}: ${JSON.stringify(v)}`);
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
  const head = [`${sort} ${id}`, ...facts(sort, placeless(d, sort, object as object))];
  const blocks = blocksOn(d, id).flatMap(([s, at, o]) => [`${s} ${at}`, ...facts(s, o)]);
  const used = refs.length === 0 ? [] : ["used by:", ...refs.map((r) => `  ${r}`)];
  return `${[...head, ...blocks, ...used].join("\n")}\n`;
}
