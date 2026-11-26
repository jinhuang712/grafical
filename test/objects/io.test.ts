import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import type { Diagram } from "../../src/objects/index.ts";
import { FORMAT_VERSION } from "../../src/objects/index.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { readDiagram, validateDiagram } from "../../src/pipeline/apply.ts";
import { row } from "../fixtures/build.ts";

const FILE = `<diagram> {
  format: 1
  title: "Catalog sync"
}

<layer> ingest {
}

<layer> store {
}

<order> layers {
  of: @diagram
  axis: down
  items:
    @ingest
    @store
}

<order> ingest-order {
  of: @ingest
  axis: across
  items:
    @relay
    @kafka
}

<order> store-order {
  of: @store
  axis: across
  items:
    @db
}

<node> relay {
  type: @service
  text: "catalog-relay"
  sublabel: "tier 1, :7101"
  layer: @ingest
}

<node> kafka {
  type: @queue
  text: "Kafka"
  layer: @ingest
  size: l
  style: @emphasis
}

<node> db {
  type: @store
  text: "数据库"
  layer: @store
  align: @kafka
}

<edge> relay-kafka {
  from: @relay
  to: @kafka
  type: @async
}

<edge> kafka-db {
  from: @kafka
  to: @db
  type: @call
}

<label> ingest-label {
  on: @ingest
  text: "Ingest"
}

<label> store-label {
  on: @store
  text: "Store"
}

<label> relay-kafka-label {
  on: @relay-kafka
  text: "produce"
}
`;

describe("readDiagram and writeDiagram", () => {
  it("round-trips a canonical file byte for byte", () => {
    const d = readDiagram(FILE);
    expect(Array.isArray(d)).toBe(false);
    expect(writeDiagram(d as Diagram)).toBe(FILE);
  });

  it("is byte-stable across repeated reads and writes", () => {
    let text = FILE;
    for (let i = 0; i < 3; i++) text = writeDiagram(readDiagram(text) as Diagram);
    expect(text).toBe(FILE);
  });

  it("leaves out defaults and applies them when reading", () => {
    const d = validateDiagram(
      parse(
        "format: 1\ntitle: T\nlayers:\n  - id: a\nlabels:\n  - on: a\n    text: A\nnodes:\n  - id: n\n    text: N\n    layer: a\n",
      ),
    ) as Diagram;
    // No size: the engine sizes the node to its text (specs/decisions, "Nodes sized to their text").
    expect(row(d, 0)[0]).toEqual({ id: "n", text: "N", kind: "service", layer: "a" });
    const out = writeDiagram(d);
    expect(out).not.toContain("size");
    expect(out).not.toContain("emphasis");
    expect(out).not.toContain("align");
  });

  it("reads and writes a layer without a label", () => {
    const text =
      "format: 1\ntitle: T\nlayers:\n  - id: a\n    look: band\nnodes:\n  - id: n\n    text: N\n    layer: a\n";
    const d = validateDiagram(parse(text)) as Diagram;
    expect(d.labels).toBeUndefined();
    const out = writeDiagram(d);
    expect(out).not.toMatch(/label: undefined|id: a\n {4}label/);
    expect(readDiagram(out)).toEqual(d);
  });

  it("writes keys in the documented order", () => {
    const out = writeDiagram(readDiagram(FILE) as Diagram);
    const sorts = out.split("\n").filter((l) => l.startsWith("<"));
    expect(sorts.slice(0, 4)).toEqual([
      "<diagram> {",
      "<layer> ingest {",
      "<layer> store {",
      "<order> layers {",
    ]);
  });

  it("quotes labels that YAML would misread", () => {
    const d = readDiagram(FILE) as Diagram;
    const tricky = structuredClone(d);
    const first = row(tricky, 0)[0];
    if (first) first.text = "yes";
    const again = readDiagram(writeDiagram(tricky)) as Diagram;
    expect(row(again, 0)[0]?.text).toBe("yes");
  });

  it("writes an empty diagram", () => {
    const d: Diagram = { format: 1, title: "T", layers: [], edges: [] };
    const text = writeDiagram(d);
    expect(text).toBe('<diagram> {\n  format: 1\n  title: "T"\n}\n');
    expect(readDiagram(text)).toEqual(d);
  });

  it("refuses a newer format version", () => {
    const r = readDiagram(`<diagram> {\n  format: ${FORMAT_VERSION + 1}\n  title: "T"\n}\n`);
    expect(Array.isArray(r)).toBe(true);
    // The refusal names the field as the file writes it.
    expect(r).toMatchObject([{ code: "newer-format", field: "format" }]);
  });

  it("refuses a title that states its place or its side without the other, naming the one it lacks", () => {
    const head = `<diagram> {\n  format: 1\n  title: "T"\n`;
    expect(readDiagram(`${head}  title-at: 0.5\n}\n`)).toMatchObject([
      { code: "bad-value", field: "diagram.title-side" },
    ]);
    expect(readDiagram(`${head}  title-side: bottom\n}\n`)).toMatchObject([
      { code: "missing-field", field: "diagram.title-at" },
    ]);
    const both = readDiagram(`${head}  title-at: 0.5\n  title-side: bottom\n}\n`);
    expect(both).toMatchObject({ titleAt: 0.5, titleSide: "bottom" });
  });
});
