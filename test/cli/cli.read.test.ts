// The read commands of the command line on the tiny diagram: show, check, render, --try and the help.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { dir, read, run, SINGLE } from "./cli.shared.ts";

// The tiny diagram the write tests build, built here before the reads.
beforeAll(async () => {
  for (const args of SINGLE) await run(...args);
});

describe("read commands", () => {
  it("show prints a compact view", async () => {
    const r = await run("show", "single.grafical");
    expect(r.code).toBe(0);
    expect(r.out).toBe(
      [
        "OK",
        "<diagram>",
        '  diagram "Tiny"',
        '  layer clients "Clients": web "Web" actor',
        '  layer services "Services": api "API" service [style emphasis] | worker "Worker" service',
        '  layer storage "Storage": db "DB" store | mq "MQ" queue',
        "  edges:",
        "  web-api (web->api) call",
        "  api-db (api->db) [data]",
        "  api-mq (api->mq) [async]",
        "  mq-worker (mq->worker) [async]",
        "</diagram>",
        "",
      ].join("\n"),
    );
    expect(r.out.length).toBeLessThan(read("single.grafical").length);
  });

  it("check reports no defects on a good file", async () => {
    const r = await run("check", "single.grafical", "--json");
    expect(r.code).toBe(0);
    const body = JSON.parse(r.out);
    expect(body.outcome).toBe("OK");
    expect(body.problems).toBeUndefined();
    expect(body.counts.crossings).toBe(0);
  });

  it("render writes the svg and the png beside the file", async () => {
    const r = await run("render", "single.grafical");
    expect(r.code, r.out + r.err).toBe(0);
    expect(existsSync(join(dir, "single.svg"))).toBe(true);
    const png = readFileSync(join(dir, "single.png"));
    expect(Array.from(png.subarray(1, 4))).toEqual([0x50, 0x4e, 0x47]);
    expect(readFileSync(join(dir, "single.svg"), "utf8").startsWith("<svg")).toBe(true);
  });

  it('show --drawn prints the drawing as facts and counts (specs/decisions, "Records over prose")', async () => {
    const r = await run("show", "single.grafical", "--drawn");
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/^OK\n<drawing>\n {2}counts nodes=\d+ edges=\d+ crossings=\d+/);
    expect(r.out).toMatch(/^ {2}node id=api layer=\S+ place=\d+ of=\d+/m);
    expect(r.out).toMatch(
      /^ {2}edge id=api-db from=api to=db leaves=\w+ enters=\w+ bends=\d+ length=\d+/m,
    );
    expect(r.out).toMatch(
      /^ {2}gutter above=clients below=services edges=\d+ crossings=\d+ tight=\d+ crowded=\d+$/m,
    );
    expect(r.out).toMatch(/<\/drawing>\n$/);
    const json = JSON.parse((await run("show", "single.grafical", "--drawn", "--json")).out);
    expect(json.drawing.counts.nodes).toBeGreaterThan(0);
    expect(json.drawing.gutters).toHaveLength(2);
    expect(json.drawing.composition).toBeUndefined();
  });

  it('--try reports the counts before and after a command, and writes nothing (specs/decisions, "Records over prose")', async () => {
    const before = readFileSync(join(dir, "single.grafical"), "utf8");
    const r = await run("node", "set", "single.grafical", "api", "--label", "API service", "--try");
    expect(r.code).toBe(0);
    expect(r.out).toMatch(
      /^TRIED\n<changes>\n {2}CHANGED node=api fields=label\n<\/changes>\n<before>\n {2}nodes=\d+ edges=\d+ crossings=\d+.*\n<\/before>\n<after>\n {2}nodes=\d+.*\n<\/after>\n<delta>\n {2}nodes=0 edges=0 crossings=[-+]?\d+ .*\n<\/delta>\n$/,
    );
    expect(readFileSync(join(dir, "single.grafical"), "utf8")).toBe(before);
    const json = JSON.parse(
      (
        await run(
          "node",
          "set",
          "single.grafical",
          "api",
          "--label",
          "API service",
          "--try",
          "--json",
        )
      ).out,
    );
    expect(json.after.nodes).toBe(json.before.nodes);
    expect(json.delta.length).toBe(json.after.length - json.before.length);
    // A command it would refuse is refused as the write would refuse it.
    const bad = await run(
      "node",
      "set",
      "single.grafical",
      "nope",
      "--layer",
      "servces",
      "--label",
      "X",
      "--try",
    );
    expect(bad.code).toBe(1);
    expect(bad.out).toContain("unknown-layer");
    expect(readFileSync(join(dir, "single.grafical"), "utf8")).toBe(before);
    // Every command that writes takes it; a file it would make has no picture before it, and is refused.
    expect(
      (await run("edge", "set", "single.grafical", "web-api", "--number", "1", "--try")).code,
    ).toBe(0);
    expect((await run("diagram", "set", "other.grafical", "--title", "X", "--try")).code).toBe(1);
    expect(existsSync(join(dir, "other.grafical"))).toBe(false);
  });

  it("render with one flag writes only that file", async () => {
    const r = await run("render", "single.grafical", "--png", "only.png", "--scale", "1");
    expect(r.code).toBe(0);
    expect(existsSync(join(dir, "only.png"))).toBe(true);
    expect(r.out).toMatch(/^OK\n<files>\n {2}only.png\n<\/files>\n<counts>\n {2}nodes=/);
    // A flag with no path writes only that file, beside the diagram.
    const beside = await run("render", "single.grafical", "--png", "--scale", "1");
    expect(beside.code).toBe(0);
    expect(beside.out).toMatch(/^OK\n<files>\n {2}single.png\n<\/files>\n<counts>\n {2}nodes=/);
  });

  // No size limit while the help's correctness comes first (specs/decisions, "Help for the tool, guides for best practice").
  it("the help read before a draft is byte-stable", async () => {
    const a = await run("--help");
    const b = await run("--help");
    expect(a.code).toBe(0);
    expect(a.out).toBe(b.out);
    expect(a.out).toContain("--try");
  });
});
