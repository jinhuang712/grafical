import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dir, read, run, SINGLE } from "./cli.shared.ts";

describe("write commands", () => {
  it("builds tiny with single commands", () => {
    for (const args of SINGLE) {
      const r = run(...args);
      expect(r.code, `${args.join(" ")}: ${r.out}${r.err}`).toBe(0);
    }
    const single = read("single.grafical");
    expect(single.startsWith('<diagram> {\n  format: 1\n  title: "Tiny"\n}\n')).toBe(true);
  });

  it("says what a write did as JSON on one line", () => {
    const r = run(
      "node",
      "set",
      "single.grafical",
      "cache",
      "--layer",
      "storage",
      "--label",
      "Cache",
      "--last",
      "--json",
    );
    expect(r.code).toBe(0);
    // The new node has no edges yet: a warning the write brought, from the command (specs/decisions, "An answer says
    // what happened, and a write reports only what it changed").
    expect(r.out).toBe(
      `${JSON.stringify({
        outcome: "WRITTEN",
        changes: [{ action: "MADE", sort: "node", id: "cache" }],
        warnings: { new: 1, cleared: [], total: 1 },
        problems: [
          {
            kind: "WARNING",
            code: "lonely-node",
            description:
              "No edge reaches a node: none of its own, and none to its group, layer or lane.",
            source:
              "grafical -f single.grafical node --set cache --layer storage --label Cache --last --json",
            detail: { node: "cache" },
            next: ["node --remove", "edge --set"],
          },
        ],
      })}\n`,
    );
    const rm = run("node", "remove", "single.grafical", "cache", "--json");
    expect(JSON.parse(rm.out)).toEqual({
      outcome: "WRITTEN",
      changes: [{ action: "REMOVED", sort: "node", id: "cache" }],
      warnings: { new: 0, cleared: [{ code: "lonely-node", node: "cache" }], total: 0 },
    });
  });

  it("leaves the file untouched and exits 1 when an operation fails", () => {
    const before = read("single.grafical");
    const r = run("node", "set", "single.grafical", "x", "--layer", "servces", "--label", "X");
    expect(r.code).toBe(1);
    expect(r.out).toBe(
      [
        "REFUSED",
        "<problems>",
        "  ERROR unknown-layer",
        "    description: No layer has the id.",
        "    source: grafical -f single.grafical node --set x --layer servces --label X",
        "    detail:",
        "      field: layer",
        "      found: servces",
        "      near: services, storage, clients",
        "    next: layer --set",
        "</problems>",
        "",
      ].join("\n"),
    );
    expect(read("single.grafical")).toBe(before);
  });

  it("gives the error as JSON", () => {
    const before = read("single.grafical");
    const r = run(
      "edge",
      "set",
      "single.grafical",
      "api-nope",
      "--from",
      "api",
      "--to",
      "nope",
      "--json",
    );
    expect(r.code).toBe(1);
    const j = JSON.parse(r.out);
    expect(j.outcome).toBe("REFUSED");
    expect(j.changes).toBeUndefined();
    expect(j.problems[0]).toMatchObject({
      kind: "ERROR",
      code: "unknown-node",
      description: "No node has the id.",
      detail: { field: "to", found: "nope" },
      next: ["node --set"],
    });
    expect(j.problems[0].detail.op).toBeUndefined();
    expect(read("single.grafical")).toBe(before);
  });

  it("refuses an unknown type, with the type it most likely means", () => {
    const r = run(
      "node",
      "set",
      "single.grafical",
      "n",
      "--layer",
      "storage",
      "--label",
      "N",
      "--type",
      "db",
      "--last",
    );
    expect(r.code).toBe(1);
    expect(r.out).toContain("  ERROR unknown-type\n");
    expect(r.out).toContain("      field: type\n      found: db\n");
    expect(r.out).toContain("      likely: store\n");
    expect(r.out).toContain("      allowed: service, store, queue, external, actor,");
  });

  it("makes a file only with a title, and a missing file is an error", () => {
    expect(run("diagram", "set", "untitled.grafical", "--subtitle", "S").code).toBe(1);
    expect(existsSync(join(dir, "untitled.grafical"))).toBe(false);
    const r = run("show", "missing.grafical");
    expect(r.code).toBe(1);
    expect(r.out).toContain("file-not-found");
  });

  it("exits 2 on usage errors", () => {
    expect(run("node", "set", "single.grafical").code).toBe(2);
    expect(run("bogus").code).toBe(2);
    expect(run("render", "single.grafical", "--scale", "9").code).toBe(2);
    expect(run().code).toBe(2);
  });

  it("prints the parser's refusals as blocks", () => {
    const opt = run("show", "single.grafical", "--bogus");
    expect(opt.code).toBe(2);
    expect(opt.err).toBe(
      [
        "REFUSED",
        "<problems>",
        "  ERROR unknown-option",
        "    description: The command has no option of the name.",
        "    source: grafical -f single.grafical show --bogus",
        "    detail:",
        "      found: --bogus",
        "    next: -",
        "</problems>",
        "",
      ].join("\n"),
    );
    expect(run("bogus").err).toContain("  ERROR unknown-command\n");
    expect(run("show").err).toContain("  ERROR missing-argument\n");
    expect(run("show").err).toContain("    detail:\n      field: --file\n");
    expect(run("diagram", "set", "x.grafical").out).toContain("    detail:\n      field: title\n");
    // With --json a usage error is the same object as any refusal, on standard output.
    const json = run("show", "single.grafical", "--bogus", "--json");
    expect(json.code).toBe(2);
    expect(json.err).toBe("");
    expect(JSON.parse(json.out)).toEqual({
      outcome: "REFUSED",
      problems: [
        {
          kind: "ERROR",
          code: "unknown-option",
          description: "The command has no option of the name.",
          source: "grafical -f single.grafical show --bogus --json",
          detail: { found: "--bogus" },
          next: [],
        },
      ],
    });
    expect(JSON.parse(run("bogus", "--json").out).problems[0].code).toBe("unknown-command");
    // Past `--` the word is an argument and not the flag.
    expect(run("bogus", "--", "--json").err).toContain("  ERROR unknown-command\n");
    // Extra arguments are what was found, beside the arguments the command takes.
    const extra = run("node", "remove", "single.grafical", "api", "worker");
    expect(extra.err).toContain("  ERROR excess-arguments\n");
    expect(extra.err).toContain("    detail:\n      found: worker\n      takes: <ids>\n");
  });

  it("sets an edge again with no change, and node remove takes its edges", () => {
    run("diagram", "set", "e.grafical", "--title", "E");
    run("layer", "set", "e.grafical", "l", "--label", "L");
    run("node", "set", "e.grafical", "p", "--layer", "l", "--label", "P");
    run("node", "set", "e.grafical", "q", "--layer", "l", "--label", "Q", "--last");
    expect(run("edge", "set", "e.grafical", "p-q", "--from", "p", "--to", "q").out).toBe(
      [
        "WRITTEN",
        "<changes>",
        "  MADE edge=p-q",
        "</changes>",
        "<warnings>",
        "  new=0 cleared=2 total=0",
        "  CLEARED lonely-node node=p",
        "  CLEARED lonely-node node=q",
        "</warnings>",
        "",
      ].join("\n"),
    );
    // Run twice, a command changes nothing (specs/decisions, "One command is one write, and running it twice changes nothing").
    expect(run("edge", "set", "e.grafical", "p-q", "--from", "p", "--to", "q").out).toBe(
      "UNCHANGED\n",
    );
    const second = run(
      "edge",
      "set",
      "e.grafical",
      "p-q2",
      "--from",
      "p",
      "--to",
      "q",
      "--label",
      "again",
    );
    expect(second.out).toMatch(/^WRITTEN\n<changes>\n {2}MADE edge=p-q2\n<\/changes>\n/);
    const rm = run("node", "remove", "e.grafical", "q");
    // The edges go with q, and p is left with none: a warning this command brought.
    expect(rm.out).toBe(
      [
        "WRITTEN",
        "<changes>",
        "  REMOVED node=q",
        "  REMOVED edge=p-q by=node:q",
        "  REMOVED edge=p-q2 by=node:q",
        "</changes>",
        "<warnings>",
        "  new=1 cleared=0 total=1",
        "</warnings>",
        "<problems>",
        "  WARNING lonely-node",
        "    description: No edge reaches a node: none of its own, and none to its group, layer or lane.",
        "    source: grafical -f e.grafical node --remove q",
        "    detail:",
        "      node: p",
        "    next: node --remove, edge --set",
        "</problems>",
        "",
      ].join("\n"),
    );
  });

  it('edge number numbers an edge, show prints it, and no --n clears it (specs/decisions, "Step badges ride the edge")', () => {
    run("diagram", "set", "s.grafical", "--title", "S");
    run("layer", "set", "s.grafical", "a", "--label", "A");
    run("layer", "set", "s.grafical", "b", "--label", "B");
    run("node", "set", "s.grafical", "p", "--layer", "a", "--label", "P");
    run("node", "set", "s.grafical", "q", "--layer", "b", "--label", "Q");
    run("edge", "set", "s.grafical", "p-q", "--from", "p", "--to", "q", "--label", "read");
    const numbered = "WRITTEN\n<changes>\n  CHANGED edge=p-q fields=number\n</changes>\n";
    expect(run("edge", "set", "s.grafical", "p-q", "--number", "3").out).toMatch(
      new RegExp(`^${numbered}`),
    );
    expect(read("s.grafical")).toContain("number: 3");
    expect(run("show", "s.grafical").out).toContain("  p-q (p->q) [number 3] read");
    expect(run("show", "s.grafical", "--drawn").out).toMatch(/^ {2}edge id=p-q .* step=3$/m);
    const bad = run("edge", "set", "s.grafical", "p-q", "--number", "0");
    expect(bad.code).toBe(1);
    expect(bad.out).toContain("  ERROR bad-value\n");
    expect(bad.out).toContain(
      "    detail:\n      field: number\n      found: 0\n      min: 1\n      max: 99\n",
    );
    expect(run("edge", "set", "s.grafical", "p-q", "--number", "-").out).toMatch(
      new RegExp(`^${numbered}`),
    );
    expect(read("s.grafical")).not.toContain("step:");
    expect(run("show", "s.grafical", "--drawn").out).not.toContain("step=");
  });
});
