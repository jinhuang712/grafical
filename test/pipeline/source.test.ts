// What caused a problem (specs/decisions, "Refusals say what happened and which commands can change it"): the command line
// as typed, or what was already in the file.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Diagram } from "../../src/objects/diagram.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { putNode } from "../../src/objects/places.ts";
import type { Layer } from "../../src/objects/regions/layer.ts";
import { commandLine } from "../../src/pipeline/source.ts";
import { runTyped, tempDir } from "../cli/sandbox.ts";
import { labels, layered, row } from "../fixtures/build.ts";

const dir = tempDir("source");

const run = (...args: string[]) => runTyped(dir, args);

/** The source lines of an answer. */
const sources = (out: string) =>
  out
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("source: "))
    .map((l) => l.slice("source: ".length));

/** api and db in one layer, under web. */
const shop: Diagram = {
  format: 1,
  title: "Shop",
  ...layered([
    { id: "row-a", nodes: [{ id: "web", text: "web", type: "service" }] },
    {
      id: "row-b",
      nodes: [
        { id: "api", text: "api", type: "service" },
        { id: "db", text: "db", type: "store" },
      ],
    },
  ]),
  labels: labels({ "row-a": "A", "row-b": "B" }),
  edges: [],
};

function fresh(name: string, d: Diagram = shop): string {
  writeFileSync(join(dir, name), writeDiagram(d));
  return name;
}

const LONG =
  "a label far too long for any box to hold on two lines of text at any size grafical has";

describe("source", () => {
  it("of a single command is the command line as typed, quoted where a shell needs it", async () => {
    expect(commandLine(["node", "--set", "x", "--label", "order desk"])).toBe(
      'grafical node --set x --label "order desk"',
    );
    expect(commandLine(["edge", "--set", "a-b", "--label", "it's"])).toBe(
      `grafical edge --set a-b --label "it's"`,
    );
    const f = fresh("one.grafical");
    const r = await run("node", "set", f, "cache", "--layer", "row-b", "--label", "cache");
    expect(sources(r.out)).toEqual([
      "grafical -f one.grafical node --set cache --layer row-b --label cache",
    ]);
  });

  it("of a problem of the whole diagram the command makes is the command", async () => {
    const f = fresh("whole.grafical");
    expect(
      (
        await run(
          "node",
          "set",
          f,
          "cache",
          "--layer",
          "row-b",
          "--label",
          "cache",
          "--after",
          "api",
        )
      ).code,
    ).toBe(0);
    expect((await run("group", "set", f, "g", "--label", "order desk")).code).toBe(0);
    const r = await run("node", "set", f, "api,db", "--group", "g");
    expect(r.out).toContain("  ERROR group-split\n");
    expect(sources(r.out)).toEqual(["grafical -f whole.grafical node --set api,db --group g"]);
  });

  it("of a defect the command makes is the command", async () => {
    const f = fresh("defect.grafical");
    const r = await run("node", "set", f, "web", "--label", LONG);
    expect(r.out).toContain("  DEFECT overflow\n");
    expect(new Set(sources(r.out))).toEqual(
      new Set([`grafical -f defect.grafical node --set web --label "${LONG}"`]),
    );
  });

  it("of a warning a write brings is the command, in text and in --json", async () => {
    // sync-geo bends three times and passes a layer in this fixture, and other edges bend too: a write prints only the
    // warnings it brought (specs/decisions, "An answer says what happened, and a write reports only what it changed").
    const f = "bent.grafical";
    writeFileSync(
      join(dir, f),
      readFileSync(join(import.meta.dirname, "../fixtures/catalog-sync-help3.grafical"), "utf8"),
    );
    expect((await run("edge", "remove", f, "sync-geo")).code).toBe(0);
    const add = await run(
      "edge",
      "set",
      f,
      "sync-geo",
      "--from",
      "sync",
      "--to",
      "geo",
      "--label",
      "HTTP GET",
    );
    expect(add.code).toBe(0);
    expect(add.out).toMatch(
      /^WRITTEN\n<changes>\n {2}MADE edge=sync-geo\n<\/changes>\n<warnings>\n/,
    );
    const command =
      'grafical -f bent.grafical edge --set sync-geo --from sync --to geo --label "HTTP GET"';
    const warned = add.out.split("\n\n").filter((b) => b.includes("WARNING "));
    expect(warned.some((b) => b.includes("      edge: sync-geo\n"))).toBe(true);
    expect(new Set(sources(add.out))).toEqual(new Set([command]));
    // The warnings of the other edges were there before the write, so it does not print them.
    const all = (await run("check", f)).out;
    expect(sources(all).length).toBeGreaterThan(sources(add.out).length);
    await run("edge", "remove", f, "sync-geo");
    const json = JSON.parse(
      (await run("edge", "set", f, "sync-geo", "--from", "sync", "--to", "geo", "--json")).out,
    );
    const warnings = json.problems.filter((x: { kind: string }) => x.kind === "WARNING");
    expect(warnings.length).toBe(json.warnings.new);
    expect(warnings.length).toBeGreaterThan(0);
    for (const w of warnings)
      expect(w.source).toBe(
        "grafical -f bent.grafical edge --set sync-geo --from sync --to geo --json",
      );
  });

  it("of what the file had before the command is already in the file", async () => {
    const bad = structuredClone(shop);
    const web = row(bad, 0)[0];
    if (web === undefined) throw new Error("web");
    web.text = LONG;
    const f = fresh("had.grafical", bad);
    const before = readFileSync(join(dir, f), "utf8");
    const check = await run("check", f);
    expect(check.code).toBe(1);
    expect(new Set(sources(check.out))).toEqual(new Set(["already in the file"]));
    // A write that does not touch it is refused for it, and names it as the file's.
    const write = await run("diagram", "set", f, "--subtitle", "Orders");
    expect(write.code).toBe(1);
    expect(new Set(sources(write.out))).toEqual(new Set(["already in the file"]));
    expect(readFileSync(join(dir, f), "utf8")).toBe(before);
    // A file that cannot be read is the command's.
    expect(sources((await run("show", "missing.grafical")).out)).toEqual([
      "grafical -f missing.grafical show",
    ]);
  });

  it("of a stylesheet the command names is the command, and of a file it cannot read too", async () => {
    const f = fresh("sty.grafical");
    const sty = JSON.parse(
      (await run("diagram", "set", f, "--stylesheet", "missing.grafical", "--json")).out,
    );
    expect(sty.problems).toMatchObject([
      {
        code: "style-not-found",
        source: "grafical -f sty.grafical diagram --set --stylesheet missing.grafical --json",
      },
    ]);
    const missing = JSON.parse(
      (await run("node", "set", "nope.grafical", "x", "--label", "X", "--json")).out,
    );
    expect(missing.problems).toMatchObject([{ code: "file-not-found" }]);
  });

  // Found by the second review on 2026-10-18 (uw): a legend's weight that only a stylesheet had.
  it("of a weight the stylesheet a command takes away is that command, which the legend's commands can change", async () => {
    const f = fresh("uw.grafical");
    writeFileSync(
      join(dir, "w.grafical"),
      "<stylesheet> {\n  format: 1\n}\n\n<weight> critical {\n  width: 6.5\n}\n",
    );
    expect((await run("diagram", "set", f, "--stylesheet", "w.grafical")).code).toBe(0);
    expect((await run("legend", "set", f, "weight:critical", "--text", "Critical path")).code).toBe(
      0,
    );
    const r = JSON.parse((await run("diagram", "set", f, "--stylesheet", "default", "--json")).out);
    expect(r.problems).toMatchObject([
      {
        code: "unknown-weight",
        source: "grafical -f uw.grafical diagram --set --stylesheet default --json",
        detail: { field: "legend.weights", found: "critical" },
        next: ["diagram --set", "legend --set"],
      },
    ]);
  });

  it("of an error already in the file is the file's", async () => {
    // A node between two members of a group in one layer splits it, which only a write finds.
    const split = structuredClone(shop);
    const [api, db] = row(split, 1);
    if (api === undefined || db === undefined) throw new Error("row-b");
    const cache = { id: "cache", text: "cache", type: "store", layer: "row-b", group: "g" };
    putNode(split, cache, split.layers[1] as Layer, row(split, 1).length);
    api.group = "g";
    split.groups = [{ id: "g" }];
    split.labels = [...(split.labels ?? []), { on: "g", text: "g" }];
    const f = fresh("split.grafical", split);
    const r = JSON.parse((await run("node", "set", f, "web", "--label", "Web", "--json")).out);
    expect(r.problems).toMatchObject([
      { kind: "ERROR", code: "group-split", source: "already in the file" },
    ]);
    // check says what every write would say of the file, and draws nothing from it.
    const check = await run("check", f, "--json");
    expect(check.code).toBe(1);
    const report = JSON.parse(check.out);
    expect(report.outcome).toBe("REFUSED");
    expect(report.counts).toBeUndefined();
    expect(report.problems).toMatchObject([
      { kind: "ERROR", code: "group-split", source: "already in the file" },
    ]);
  });
});
