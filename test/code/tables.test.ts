// The tables of attributes miss nothing (DECISIONS.md, "An attribute is declared once, and its order is its
// block's"): every flag a noun's `--set` takes is the line of an entry with its help, and every entry of a sort that
// has a line in `show` is shown by its table, in the head or in the tail of the line.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NOUNS } from "../../src/cli/nouns/index.ts";
import { place } from "../../src/cli/nouns/shared.ts";
import { showDiagram } from "../../src/cli/show.ts";
import { TYPE_ATTRIBUTES } from "../../src/objects/classes/type.ts";
import { DIAGRAM_ATTRIBUTES, type Diagram } from "../../src/objects/diagram.ts";
import { EDGE_ATTRIBUTES, EDGE_HEAD } from "../../src/objects/edges/edge.ts";
import { STYLE_ATTRIBUTES } from "../../src/objects/file/style-attributes.ts";
import { andLabel, labelOf } from "../../src/objects/labels.ts";
import { LEGEND_ENTRY, legendOf } from "../../src/objects/legend/legend.ts";
import { MARK_ATTRIBUTES } from "../../src/objects/nodes/mark.ts";
import { NODE_ATTRIBUTES, NODE_HEAD } from "../../src/objects/nodes/node.ts";
import { everyNode } from "../../src/objects/places.ts";
import { COLUMN_ATTRIBUTES } from "../../src/objects/regions/column.ts";
import { GROUP_ATTRIBUTES } from "../../src/objects/regions/group.ts";
import { LANE_ATTRIBUTES } from "../../src/objects/regions/lane.ts";
import { LAYER_ATTRIBUTES } from "../../src/objects/regions/layer.ts";
import { WALL_ATTRIBUTES } from "../../src/objects/regions/wall.ts";
import { LABEL_ATTRIBUTES } from "../../src/objects/texts/label.ts";
import { NOTE_ATTRIBUTES } from "../../src/objects/texts/note.ts";
import { TEXT_ATTRIBUTES } from "../../src/objects/texts/text.ts";
import { readDiagram } from "../../src/pipeline/apply.ts";

const FIXTURES = join(import.meta.dirname, "../fixtures");
/** A diagram whose objects hold nearly every attribute, beside the fixtures. */
const EVERY = join(import.meta.dirname, "tables.grafical");

/** What every table gives that this test reads: its entries, its help, and its words in `show`. */
interface Told {
  fields: Record<string, { name?: string | undefined }>;
  help: readonly (readonly [string, string])[];
  head(o: object): string;
  show(o: object): string;
}

/** Each table, as a sort's file gives it. */
const TABLES: Record<string, readonly Told[]> = {
  diagram: [DIAGRAM_ATTRIBUTES],
  layer: [LAYER_ATTRIBUTES],
  node: [NODE_HEAD, NODE_ATTRIBUTES],
  edge: [EDGE_HEAD, EDGE_ATTRIBUTES],
  group: [GROUP_ATTRIBUTES],
  lane: [LANE_ATTRIBUTES],
  column: [COLUMN_ATTRIBUTES],
  wall: [WALL_ATTRIBUTES],
  text: [TEXT_ATTRIBUTES],
  label: [LABEL_ATTRIBUTES],
  legend: [LEGEND_ENTRY],
  mark: [MARK_ATTRIBUTES],
  note: [NOTE_ATTRIBUTES],
  type: [TYPE_ATTRIBUTES],
  style: [STYLE_ATTRIBUTES],
} as unknown as Record<string, readonly Told[]>;

/**
 * An object of a sort that has a line in `show`, and where its words stand: on the line that starts with `line`, or
 * anywhere when it names none: a node's and a text's stand in their layer's line, and the diagram's on several lines.
 */
interface Shown {
  o: object;
  line?: string;
}

/** The start of an object's own line in `show`: an edge's names it first, and any other's names its sort. */
const lineOf = (d: Diagram, id: string): string =>
  d.edges.some((e) => e.id === id) ? id : `${sortOf(d, id)} ${id}`;

/** The sort of the region a label is on. */
function sortOf(d: Diagram, id: string): string {
  const regions: [string, readonly { id: string }[] | undefined][] = [
    ["layer", d.layers],
    ["group", d.groups],
    ["lane", d.lanes],
    ["column", d.columns],
    ["wall", d.walls],
  ];
  return regions.find(([, of]) => of?.some((x) => x.id === id))?.[0] ?? "";
}

/** Each object of a sort with its own line, which says its own words and those its label holds of them. */
const own =
  (of: (d: Diagram) => readonly { id: string }[] | undefined) =>
  (d: Diagram): Shown[] =>
    (of(d) ?? []).map((x) => ({ o: andLabel(x, labelOf(d, x.id)), line: lineOf(d, x.id) }));

/** The objects of each sort that has a line in `show`. A label's words stand on its owner's line. */
const SHOWN: Record<string, (d: Diagram) => readonly Shown[]> = {
  diagram: (d) => [{ o: d }],
  layer: own((d) => d.layers),
  node: (d) => everyNode(d).map((o) => ({ o })),
  edge: own((d) => d.edges),
  group: own((d) => d.groups),
  lane: own((d) => d.lanes),
  column: own((d) => d.columns),
  wall: own((d) => d.walls),
  text: (d) => (d.texts ?? []).map((o) => ({ o })),
  label: (d) => (d.labels ?? []).map((o) => ({ o, line: lineOf(d, o.on) })),
  legend: (d) => legendOf(d.legend).map((o) => ({ o })),
};

/** The flags that place an object among its siblings, which set no attribute. */
const PLACES = new Set(place("x", "").map(([flag]) => flag.split(" ")[0]));

/** The flags of each noun's `--set` that no table's help gives. */
function unhelped(): string[] {
  return NOUNS.flatMap((noun) => {
    const lines = new Set((TABLES[noun.name] ?? []).flatMap((t) => t.help.map(([f]) => f)));
    const set = noun.verbs.find((v) => v.verb === "set");
    const flags = [...(set?.flags ?? []), ...(set?.required ?? [])].map(([f]) => f);
    return flags
      .filter((f) => !lines.has(f) && !PLACES.has(f.split(" ")[0]))
      .map((f) => `help ${noun.name} ${f.split(" ")[0]}`);
  });
}

/** A diagram read from the file at `path`. */
const read = (path: string) => readDiagram(readFileSync(path, "utf8")) as Diagram;

/**
 * The diagrams of the fixtures, and one whose objects hold nearly every attribute; an edge of it is given the steering
 * no file of a few nodes can hold without a refusal, since `show` checks nothing.
 */
function diagrams(): Diagram[] {
  const every = read(EVERY);
  const steered = every.edges.find((e) => e.id === "c-d");
  if (steered !== undefined) Object.assign(steered, { with: "b-c", bendAt: 0.25, stretch: 1.5 });
  const files = readdirSync(FIXTURES).filter((f) => f.endsWith(".grafical"));
  return [every, ...files.map((f) => read(join(FIXTURES, f)))];
}

/**
 * What `show` leaves out: an entry that an object holds and its line does not say, and an entry that no object of the
 * diagrams holds, so that no line is seen to say it.
 */
function unshown(): string[] {
  const held = new Set<string>();
  const hidden = new Set<string>();
  for (const d of diagrams()) {
    const lines = showDiagram(d).split("\n");
    for (const [sort, objects] of Object.entries(SHOWN)) {
      for (const { entry, shown } of entriesOf(sort, objects(d), lines)) {
        held.add(`${sort} ${entry}`);
        if (!shown) hidden.add(`hidden ${sort} ${entry}`);
      }
    }
  }
  const never = Object.keys(SHOWN).flatMap((sort) =>
    (TABLES[sort] ?? []).flatMap((t) =>
      Object.entries(t.fields)
        .filter(([k]) => !held.has(`${sort} ${k}`))
        .map(([k, a]) => `shown ${sort} ${a.name ?? k}`),
    ),
  );
  return [...hidden, ...never];
}

/** Each entry that an object of a sort holds, and whether its words stand where that object's words belong. */
function entriesOf(
  sort: string,
  objects: readonly Shown[],
  lines: readonly string[],
): { entry: string; shown: boolean }[] {
  return (TABLES[sort] ?? []).flatMap((t) =>
    objects.flatMap(({ o, line }) =>
      Object.entries(o as Record<string, unknown>).flatMap(([k, v]) => {
        if (v === undefined || !(k in t.fields)) return [];
        const words = t.head({ [k]: v }) + t.show({ [k]: v });
        const on =
          line === undefined ? [lines.join("\n")] : lines.filter((l) => startsLine(l, line));
        return [{ entry: k, shown: on.some((l) => l.includes(words)) }];
      }),
    ),
  );
}

/** Whether a line of `show` is the one that starts with `start`, and not one whose ID only begins the same. */
function startsLine(l: string, start: string): boolean {
  const at = l.trimStart();
  return at.startsWith(start) && /^$|^[ :(]/.test(at.slice(start.length, start.length + 1));
}

describe("the tables of attributes", () => {
  it("give every flag its help and show every attribute", () => {
    expect([...unhelped(), ...unshown()]).toEqual([]);
  });
});
