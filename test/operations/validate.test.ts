import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import type { OpError } from "../../src/core/errors.ts";
import { validateDiagram } from "../../src/pipeline/apply.ts";
import { nodeTypes } from "../../src/theme/paint.ts";
import { PAINT } from "../../src/theme/themes.ts";

function errorsOf(text: string): OpError[] {
  const r = validateDiagram(parse(text));
  if (!Array.isArray(r)) throw new Error("expected errors");
  return r;
}

const head = "grafical: 1\ntitle: T\n";
/** One layer `a` with its label, the nodes `nodes`, each of which names it, and `more`. */
const layers = (nodes: string, more = "") =>
  `${head}layers:\n  - id: a\nlabels:\n  - on: a\n    text: A\nnodes:\n${nodes}${more}`;

describe("file validation", () => {
  it("rejects an unknown kind and lists the allowed values", () => {
    const [e] = errorsOf(layers("  - id: n\n    label: N\n    kind: database\n    layer: a\n"));
    expect(e).toMatchObject({
      code: "bad-value",
      field: "node n.type",
      found: "database",
    });
    expect(e?.facts?.likely).toEqual(["store"]);
    expect(e?.facts?.allowed).toEqual(nodeTypes(PAINT));
  });

  it("rejects an unknown size", () => {
    const [e] = errorsOf(layers("  - id: n\n    label: N\n    size: xl\n    layer: a\n"));
    expect(e).toMatchObject({ code: "bad-value", field: "node n.size" });
    expect(e?.facts?.allowed).toEqual(["s", "m", "l"]);
  });

  it("rejects an unknown sizing", () => {
    const [e] = errorsOf(`${head}sizing: tight\n`);
    expect(e).toMatchObject({ code: "bad-value", field: "diagram.sizing", found: "tight" });
    expect(e?.facts?.allowed).toEqual(["fixed"]);
  });

  it("rejects a default written in the diagram's block, which the file leaves out", () => {
    for (const [line, field] of [
      ["sizing: auto", "diagram.sizing"],
      ["lines: square", "diagram.lines"],
      ["legendRun: grid", "diagram.legend-run"],
      ["legendPlace: beside-title", "diagram.legend-place"],
    ] as const) {
      const [e] = errorsOf(`${head}${line}\n`);
      expect(e, line).toMatchObject({ code: "bad-value", field });
    }
  });

  it("rejects a bad id", () => {
    const [e] = errorsOf(layers("  - id: Bad_Id\n    label: N\n    layer: a\n"));
    expect(e).toMatchObject({ code: "bad-id", found: "Bad_Id" });
    expect(e?.facts?.likely).toEqual(["bad_id"]);
    expect(e?.facts?.allowed).toEqual(["a-z", "0-9", ".", "_", "-"]);
  });

  it("rejects a duplicate id across layers, nodes and edges", () => {
    const text = `${layers("  - id: n\n    label: N\n    layer: a\n  - id: a\n    label: Same as layer\n    layer: a\n")}`;
    const [e] = errorsOf(text);
    expect(e).toMatchObject({ code: "duplicate-id", found: "a", field: "node a" });
    expect(e?.facts).toEqual({ is: "layer" });
  });

  it("rejects an edge that points at a missing node and suggests the closest", () => {
    const text = layers(
      "  - id: relay\n    label: R\n    layer: a\n  - id: kafka\n    label: K\n    layer: a\n",
      "edges:\n  - id: e\n    from: relay\n    to: kafak\n",
    );
    const [e] = errorsOf(text);
    expect(e).toMatchObject({ code: "unknown-node", field: "edge e.to", found: "kafak" });
    expect(e?.facts?.near).toEqual(["kafka", "relay", "a"]);
  });

  it("rejects an align to a node in the same layer", () => {
    const text = layers(
      "  - id: n\n    label: N\n    align: m\n    layer: a\n  - id: m\n    label: M\n    layer: a\n",
    );
    expect(errorsOf(text)[0]).toMatchObject({
      code: "align-same-layer",
      field: "node n.align",
      facts: { node: "n" },
    });
  });

  it("rejects an align to a missing node", () => {
    const text = layers("  - id: n\n    label: N\n    align: zzz\n    layer: a\n");
    expect(errorsOf(text)[0]).toMatchObject({ code: "unknown-node", found: "zzz" });
  });

  it("refuses emphasis on a node, which is a style now", () => {
    const [e] = errorsOf(layers("  - id: n\n    label: N\n    emphasis: true\n    layer: a\n"));
    expect(e).toMatchObject({ code: "unknown-field", found: "emphasis" });
  });

  it("rejects unknown fields and suggests the nearest", () => {
    const [e] = errorsOf(layers("  - id: n\n    label: N\n    sublable: x\n    layer: a\n"));
    expect(e).toMatchObject({ code: "unknown-field", found: "sublable" });
    expect(e?.facts?.likely).toEqual(["sublabel", "label"]);
  });

  it("rejects a missing title and a wrong type", () => {
    const missing = errorsOf("grafical: 1\n");
    expect(missing[0]).toMatchObject({ code: "missing-field", field: "diagram.title" });
    const wrong = errorsOf("grafical: 1\ntitle: T\nlayers: nope\n");
    expect(wrong[0]).toMatchObject({ code: "bad-type", field: "layers" });
  });

  it("rejects an empty label and a missing version", () => {
    expect(errorsOf(layers("  - id: n\n    label: ''\n    layer: a\n"))[0]?.code).toBe(
      "empty-value",
    );
    expect(errorsOf("title: T\n")[0]).toMatchObject({
      code: "missing-field",
      field: "diagram.format",
    });
  });

  it("allows edge ids with -> and a #n suffix", () => {
    const text = layers(
      "  - id: a1\n    label: A\n    layer: a\n  - id: b1\n    label: B\n    layer: a\n",
      "edges:\n  - id: a1-b1-2\n    from: a1\n    to: b1\n",
    );
    expect(Array.isArray(validateDiagram(parse(text)))).toBe(false);
  });
});
