import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { writeDiagram } from "../../src/objects/io.ts";
import { withLabel } from "../../src/objects/labels.ts";
import type { Op } from "../../src/operations/ops.ts";
import { applyOps } from "../../src/pipeline/apply.ts";
import { nested } from "../fixtures/diagrams.ts";
import { runMain, runTyped, tempDir } from "./sandbox.ts";

const dir = tempDir("groups");

const run = (...args: string[]) => runTyped(dir, args);
const read = (f: string) => readFileSync(join(dir, f), "utf8");

// The example is taken from `grafical new --help` as printed, so the help cannot drift from the tool.
async function helpExample(): Promise<string[][]> {
  return (await run("diagram", "set", "--help")).out
    .split("\n")
    .map((l) => l.slice(2))
    .filter((l) => l.startsWith("grafical -f orders.grafical "))
    .map((l) => [...l.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? (m[2] as string)));
}

describe("grouped diagrams", () => {
  it("builds the example of new --help one command at a time, and show lists the groups", async () => {
    const commands = await helpExample();
    expect(commands.length).toBeGreaterThan(10);
    for (const words of commands) {
      // The words after grafical, as a caller types them.
      const r = await runMain(dir, words.slice(1));
      expect(r.code, `${words.join(" ")}: ${r.out}${r.err}`).toBe(0);
      // A write, or the render that ends the example.
      expect(r.out).toMatch(/^(WRITTEN|OK)\n/);
    }
    const text = read("orders.grafical");
    expect(text).toContain('subtitle: "Two services coupled');
    expect(text).toMatch(
      /<group> order-desk \{\n}\n[\s\S]*<label> order-desk-label \{\n {2}on: @order-desk\n {2}text: "order-desk"\n/,
    );
    const s = await run("show", "orders.grafical");
    expect(s.out).toContain('subtitle "Two services coupled only by the shared orders database."');
    expect(s.out).toContain('group order-desk "order-desk": gateway, checkout');
    expect(s.out).toContain('group shipping "shipping": events, dispatcher');
    expect(s.out).toContain("group=shipping");
    expect((await run("check", "orders.grafical")).code).toBe(0);
  });

  it("group and diagram commands change the file, and report errors", async () => {
    const f = "g.grafical";
    await run("diagram", "set", f, "--title", "G", "--subtitle", "S", "--caption", "N");
    await run("layer", "set", f, "r1", "--label", "R1");
    await run("layer", "set", f, "r2", "--label", "R2");
    await run("layer", "set", f, "r3", "--label", "R3");
    await run("node", "set", f, "a", "--layer", "r1", "--label", "A");
    await run("node", "set", f, "b", "--layer", "r2", "--label", "B");
    await run("node", "set", f, "c", "--layer", "r3", "--label", "C");
    // The nodes have no edges: the warnings were there before, so a write that keeps them prints only their number.
    expect((await run("group", "set", f, "g", "--label", "G")).out).toBe(
      "WRITTEN\n<changes>\n  MADE group=g\n</changes>\n<warnings>\n  new=0 cleared=0 total=3\n</warnings>\n",
    );
    expect((await run("node", "set", f, "a,b", "--group", "g")).out).toMatch(
      /^WRITTEN\n<changes>\n {2}CHANGED node=a fields=group\n {2}CHANGED node=b fields=group\n<\/changes>\n/,
    );
    expect((await run("node", "set", f, "c", "--group", "g")).code).toBe(0);
    // Leaving the middle layer: the node still spans it (specs/decisions, "Layers unseen, groups as systems").
    expect((await run("node", "set", f, "b", "--group", "-")).code).toBe(0);
    expect((await run("node", "set", f, "b", "--group", "g")).code).toBe(0);
    expect((await run("node", "set", f, "a", "--group", "zz")).out).toContain("unknown-group");
    expect((await run("group", "set", f, "g", "--label", "Renamed")).code).toBe(0);
    // Its members leave with it, which the group the command names caused.
    expect((await run("group", "remove", f, "g")).out).toMatch(
      /^WRITTEN\n<changes>\n {2}REMOVED group=g\n {2}CHANGED node=a fields=group by=group:g\n {2}CHANGED node=b fields=group by=group:g\n {2}CHANGED node=c fields=group by=group:g\n<\/changes>\n/,
    );
    expect(read(f)).not.toContain("group");
    expect((await run("diagram", "set", f, "--subtitle", "-")).code).toBe(0);
    expect((await run("diagram", "set", f, "--caption", "Not shown: y.")).code).toBe(0);
    const t = read(f);
    expect(t).not.toContain("subtitle");
    expect(t).toContain('caption: "Not shown: y."');
    expect((await run("diagram", "set", f, "--caption", "-")).code).toBe(0);
    expect(read(f)).not.toContain("note");
  });

  it("lane commands change the file, and a group joins a lane whole", async () => {
    const f = "orders.grafical";
    expect((await run("lane", "set", f, "desk", "--label", "Desk team")).code).toBe(0);
    expect((await run("node", "set", f, "gateway,checkout", "--lane", "desk")).code).toBe(0);
    expect(read(f)).toMatch(
      /<lane> desk \{[\s\S]*<label> desk-label \{\n {2}on: @desk\n {2}text: "Desk team"\n/,
    );
    expect((await run("lane", "set", f, "desk", "--label", "Order desk team")).code).toBe(0);
    expect((await run("show", f)).out).toContain(
      'lane desk "Order desk team" (columns): gateway, checkout',
    );
    const mixed = await run("layer", "set", f, "row-store", "--lane", "desk");
    expect(mixed.code).toBe(1);
    expect(mixed.out).toContain("lane-mixed");
    expect((await run("node", "set", f, "gateway,checkout", "--lane", "-")).code).toBe(0);
    expect((await run("lane", "remove", f, "desk")).out).toMatch(
      /^WRITTEN\n<changes>\n {2}REMOVED lane=desk\n<\/changes>\n/,
    );
    expect(read(f)).not.toContain("lane");
  });

  it('check reports the counts, in text and JSON, with no threshold (specs/decisions, "Records over prose")', async () => {
    const f = "big.grafical";
    const ops: Op[] = [
      { op: "diagram.set", title: "Big" },
      { op: "layer.set", ids: ["row"], label: "Row" },
    ];
    for (let i = 0; i < 17; i++) {
      ops.push({
        op: "node.set",
        ids: [`n${i}`],
        layer: "row",
        label: `N${i}`,
        type: "queue",
        last: true,
      });
    }
    const big = applyOps(null, ops);
    if ("errors" in big) throw new Error(JSON.stringify(big.errors));
    writeFileSync(join(dir, f), writeDiagram(big.diagram));
    const w = await run("check", f);
    expect(w.code).toBe(0);
    expect(w.out).toMatch(
      /^OK\n<counts>\n {2}nodes=17 edges=0 crossings=0 bends=0 .*fullest=row:17 .*\n<\/counts>\n/,
    );
    // No warning of too many nodes: only the facts, each node with no edges.
    expect(w.out.match(/^ {2}WARNING .*$/gm)).toEqual(Array(17).fill("  WARNING lonely-node"));
    expect(w.out).not.toMatch(/hint|too many/);
    const c = await run("check", f, "--json");
    expect(c.code).toBe(0);
    const body = JSON.parse(c.out);
    expect(body.outcome).toBe("OK");
    expect(body.counts.nodes).toBe(17);
  });

  it('group copy writes the copy, and prints its refusals as blocks (specs/decisions, "A group copy holds its inside")', async () => {
    const f = "copy.grafical";
    await run("diagram", "set", f, "--title", "Copy");
    for (const words of [
      ["layer", "set", f, "r1", "--label", "R1"],
      ["layer", "set", f, "r2", "--label", "R2"],
      ["node", "set", f, "lb", "--layer", "r1", "--label", "LB"],
      ["node", "set", f, "web", "--layer", "r2", "--label", "Web"],
      ["group", "set", f, "zone", "--label", "Zone A"],
      ["node", "set", f, "web", "--group", "zone"],
      ["edge", "set", f, "lb-web", "--from", "lb", "--to", "web"],
    ])
      expect((await run(...words)).code, words.join(" ")).toBe(0);
    const args = ["group", "copy", f, "zone", "zone-b", "--label", "Zone B", "--suffix", "-b"];
    const missing = await run(...args);
    expect(missing.code).toBe(1);
    expect(missing.out).toBe(
      [
        "REFUSED",
        "<problems>",
        "  ERROR missing-field",
        "    description: The operation lacks a field it needs, such as a node's place in a layer that has nodes.",
        '    source: grafical -f copy.grafical group --copy zone zone-b --label "Zone B" --suffix -b',
        "    detail:",
        "      field: place",
        "      allowed: zone",
        "    next: -",
        "</problems>",
        "",
      ].join("\n"),
    );
    // The copy and what it holds, which the command made through the copy it names.
    expect((await run(...args, "--after", "zone", "--outside")).out).toBe(
      [
        "WRITTEN",
        "<changes>",
        "  MADE group=zone-b",
        "  MADE node=web-b by=group:zone-b",
        "  MADE edge=lb-web-b by=group:zone-b",
        "</changes>",
        "<warnings>",
        "  new=0 cleared=0 total=0",
        "</warnings>",
        "",
      ].join("\n"),
    );
    expect((await run("show", f)).out).toContain(
      'layer r2 "R2": web "Web" service group=zone | web-b',
    );
    expect((await run(...args, "--after", "zone")).out).toContain(
      '  ERROR duplicate-id\n    description: The id is taken.\n    source: grafical -f copy.grafical group --copy zone zone-b --label "Zone B" --suffix -b --after zone\n    detail:\n      field: into\n      found: zone-b\n',
    );
  });

  it("the help teaches the grouped style", async () => {
    const help =
      (await run("--help")).out +
      (await run("diagram", "set", "--help")).out +
      (await run("group", "set", "--help")).out;
    for (const w of ["group --set", "subtitle", "sublabel"]) {
      expect(help).toContain(w);
    }
  });
});

const longVpc = withLabel(nested, "vpc", { text: "virtual private cloud network" });

describe('groups inside groups on the command line (specs/decisions, "Every layered diagram type")', () => {
  it("label set says where a group's label sits, and show prints it (specs/decisions, \"A region's label sits at a fraction of a side\")", async () => {
    const f = "titled.grafical";
    writeFileSync(join(dir, f), writeDiagram(nested));
    expect((await run("label", "set", f, "vpc", "--at", "1")).code).toBe(0);
    expect(read(f)).toContain("side: top");
    expect((await run("show", f)).out).toContain("title=1,top,inside");
    expect((await run("label", "set", f, "vpc", "--at", "-")).code).toBe(0);
    expect(read(f)).not.toContain("titleAt");
    const wrong = await run("label", "set", f, "vpc", "--at", "middle");
    expect(wrong.code).not.toBe(0);
    expect(wrong.err + wrong.out).toContain("bad-type");
    // An edge runs out of the vpc's last layer under the left of its foot, where its long label would sit: the router
    // keeps the edge off a stated place where it can, and this one it cannot.
    writeFileSync(join(dir, f), writeDiagram(longVpc));
    const before = read(f);
    const blocked = await run("label", "set", f, "vpc", "--at", "0", "--side", "bottom");
    expect(blocked.code).not.toBe(0);
    expect(blocked.out).toContain(
      "  DEFECT title-blocked\n    description: An edge runs where a region's title or a column's heading sits: the router could not keep it off a stated place, or no seat was clear.\n",
    );
    expect(blocked.out).toContain(
      "    detail:\n      owner: agent\n      group: vpc\n      edge: db-backup\n      place: 0 bottom inside\n      clear: 0.5 top inside, ",
    );
    expect(blocked.out).toMatch(
      /\n {4}next: node --move, edge --remove, label --set\n<\/problems>\n$/,
    );
    expect(read(f)).toBe(before);
  });

  it("adds, moves and removes a group inside another, and show names where each sits", async () => {
    writeFileSync(join(dir, "shop.grafical"), writeDiagram(nested));
    const f = "shop.grafical";
    expect((await run("group", "set", f, "zone", "--label", "zone b", "--in", "region")).code).toBe(
      0,
    );
    expect((await run("show", f)).out).toContain('group zone "zone b" in=region: (empty)');
    expect((await run("node", "set", f, "backup", "--group", "zone")).code).toBe(0);
    expect((await run("group", "set", f, "public", "--in", "region")).code).toBe(0);
    expect((await run("show", f)).out).toContain(
      'group public "public subnet" in=region: lb, servers',
    );
    expect((await run("group", "remove", f, "private", "--out")).code).toBe(0);
    expect(read(f)).not.toContain("group: private");
    const deep = await run("group", "set", f, "rack", "--label", "rack", "--in", "zone");
    expect(deep.code).toBe(0);
    const tooDeep = await run("group", "set", f, "shelf", "--label", "shelf", "--in", "rack");
    expect(tooDeep.code).not.toBe(0);
    expect(tooDeep.err + tooDeep.out).toContain("group-too-deep");
  });
});
