// The tables of attributes miss nothing (specs/decisions, "An attribute is declared once, and its order is its
// block's"): every flag a noun's `--set` takes is the line of an entry with its help, and every entry of a sort that
// has a line in `show` is shown by its table, in the head or in the tail of the line. What still runs against this
// is held as one record in test/code/tables.txt, "help <noun> <flag>" or "shown <sort> <flag>". The list can only
// shrink: a record that is not there fails, and so does a record there that holds no more. After a clean-up, the
// commit saves the shorter list with
//   UPDATE_TABLES=1 pnpm test test/code/tables.test.ts
// which refuses to save while a record is new.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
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

const SAVED = join(import.meta.dirname, "tables.txt");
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

/** The objects of each sort that has a line in `show`, with what their labels hold of their attributes. */
const SHOWN: Record<string, (d: Diagram) => readonly object[]> = {
  diagram: (d) => [d],
  layer: (d) => d.layers.map((x) => andLabel(x, labelOf(d, x.id))),
  node: (d) => everyNode(d),
  edge: (d) => d.edges.map((x) => andLabel(x, labelOf(d, x.id))),
  group: (d) => (d.groups ?? []).map((x) => andLabel(x, labelOf(d, x.id))),
  lane: (d) => (d.lanes ?? []).map((x) => andLabel(x, labelOf(d, x.id))),
  column: (d) => (d.columns ?? []).map((x) => andLabel(x, labelOf(d, x.id))),
  wall: (d) => (d.walls ?? []).map((x) => andLabel(x, labelOf(d, x.id))),
  text: (d) => d.texts ?? [],
  label: (d) => d.labels ?? [],
  legend: (d) => legendOf(d.legend),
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
 * The entries of each sort with a line in `show` that no line shows: an entry an object of the diagrams holds must be
 * in the `show` of its diagram as its table says it, and an entry no object holds is not shown.
 */
function unshown(): string[] {
  const shown = new Set<string>();
  for (const d of diagrams()) {
    const out = showDiagram(d);
    for (const [sort, objects] of Object.entries(SHOWN)) {
      for (const t of TABLES[sort] ?? []) {
        for (const o of objects(d)) {
          for (const k of Object.keys(t.fields)) {
            const v = (o as Record<string, unknown>)[k];
            if (v === undefined) continue;
            const words = t.head({ [k]: v }) + t.show({ [k]: v });
            if (out.includes(words)) shown.add(`${sort} ${k}`);
          }
        }
      }
    }
  }
  return Object.keys(SHOWN).flatMap((sort) =>
    (TABLES[sort] ?? []).flatMap((t) =>
      Object.entries(t.fields)
        .filter(([k]) => !shown.has(`${sort} ${k}`))
        .map(([k, a]) => `shown ${sort} ${a.name ?? k}`),
    ),
  );
}

describe("the tables of attributes", () => {
  it("give every flag its help and show every attribute, but for the records saved in test/code/tables.txt", () => {
    const now = [...unhelped(), ...unshown()].sort();
    const saved = readFileSync(SAVED, "utf8").split("\n").filter(Boolean);
    const fresh = now.filter((r) => !saved.includes(r));
    if (process.env.UPDATE_TABLES && fresh.length === 0) {
      writeFileSync(SAVED, `${now.join("\n")}\n`);
      return;
    }
    expect({ new: fresh, gone: saved.filter((r) => !now.includes(r)) }).toEqual({
      new: [],
      gone: [],
    });
  });
});
