// Texts through the command line (specs/decisions, "A text sits in a cell, at a side of the picture or at its foot", "A text is the picture's own words, and a note is
// words about one object"): `text --set`, `--move` and `--remove`, a place stated as a fact, and the refusals that name their commands.

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { commandOrder } from "./commands.ts";

const MAIN = resolve(import.meta.dirname, "../../src/cli/main.ts");
vi.setConfig({ testTimeout: 60_000 });

let dir: string;
function g(...args: string[]) {
  const r = spawnSync("node", [MAIN, "-f", "d.grafical", ...args], { cwd: dir, encoding: "utf8" });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
const read = () => readFileSync(join(dir, "d.grafical"), "utf8");

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "grafical-texts-"));
  for (const args of [
    ["diagram", "--set", "--title", "Texts"],
    ["layer", "--set", "edge,app"],
    ["node", "--set", "web", "--label", "Web", "--layer", "edge"],
    ["node", "--set", "mobile", "--label", "Mobile", "--layer", "edge", "--last"],
    ["node", "--set", "cart", "--label", "Cart", "--layer", "app"],
    ["edge", "--set", "web-cart", "--from", "web", "--to", "cart"],
    ["edge", "--set", "mobile-cart", "--from", "mobile", "--to", "cart"],
  ]) {
    expect(g(...args).code).toBe(0);
  }
});
afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("grafical text", () => {
  it("has its three verbs in the help's order", () => {
    expect(commandOrder().filter((c) => c.startsWith("text "))).toEqual([
      "text --set",
      "text --move",
      "text --remove",
    ]);
  });

  it("makes a text in a cell, and says so", () => {
    const r = g(
      "text",
      "--set",
      "utc",
      "--text",
      "All times are UTC.",
      "--layer",
      "edge",
      "--after",
      "web",
    );
    expect(r.code).toBe(0);
    expect(r.out).toContain("WRITTEN\n");
    expect(r.out).toContain("  MADE text=utc\n");
    expect(read()).toContain("    @web\n    @utc\n    @mobile\n");
    expect(g("show").out).toContain(
      'layer edge: web "Web" service | text utc "All times are UTC." | mobile "Mobile" service',
    );
  });

  it("runs twice and changes nothing the second time", () => {
    const r = g(
      "text",
      "--set",
      "utc",
      "--text",
      "All times are UTC.",
      "--layer",
      "edge",
      "--after",
      "web",
    );
    expect(r.code).toBe(0);
    expect(r.out.startsWith("UNCHANGED\n")).toBe(true);
  });

  it("moves a text to a side, to the foot, and back into a cell", () => {
    expect(g("text", "--move", "utc", "--side", "bottom", "--at", "1").out).toContain(
      "CHANGED text=utc",
    );
    expect(read()).toContain(
      '<text> utc {\n  text: "All times are UTC."\n  side: bottom\n  at: 1\n}',
    );
    expect(g("text", "--move", "utc", "--foot", "on").code).toBe(0);
    expect(g("text", "--move", "utc", "--layer", "app", "--first").code).toBe(0);
    expect(read()).toContain("    @utc\n    @cart\n");
  });

  it("draws a box when a fill is given, and no box without one", () => {
    expect(g("text", "--set", "utc", "--fill", "#fbf6e6").code).toBe(0);
    expect(g("render", "--svg", join(dir, "o.svg")).code).toBe(0);
    expect(readFileSync(join(dir, "o.svg"), "utf8")).toContain('rx="4" fill="#fbf6e6"');
    expect(g("text", "--set", "utc", "--fill", "-").code).toBe(0);
    expect(g("render", "--svg", join(dir, "o.svg")).code).toBe(0);
    expect(readFileSync(join(dir, "o.svg"), "utf8")).not.toContain('rx="4"');
  });

  it("refuses two places at once and a new text with none, by their codes", () => {
    const two = g("text", "--set", "t2", "--text", "x", "--foot", "on", "--side", "top");
    expect(two.code).toBe(1);
    expect(two.out).toContain("ERROR conflicting-position");
    const none = g("text", "--set", "t2", "--text", "x");
    expect(none.code).toBe(1);
    expect(none.out).toContain("ERROR missing-field");
    expect(none.out).toContain("field: place");
    expect(read()).not.toContain("<text> t2");
  });

  it("refuses an edge that ends at a text, and a layer that holds one, and says which commands change them", () => {
    const edge = g("edge", "--set", "bad", "--from", "utc", "--to", "cart");
    expect(edge.code).toBe(1);
    expect(edge.out).toContain("ERROR unknown-node");
    const layer = g("layer", "--remove", "app");
    expect(layer.out).toContain("ERROR layer-not-empty");
    expect(layer.out).toContain("texts: utc");
    expect(layer.out).toContain("next: node --move, node --remove, text --move, text --remove");
    const dup = g("node", "--set", "utc", "--label", "x", "--layer", "app", "--last");
    expect(dup.out).toContain("ERROR duplicate-id");
    expect(dup.out).toContain("next: text --remove");
    expect(g("text", "--move", "nope", "--foot", "on").out).toContain("ERROR unknown-text");
    const elsewhere = g("text", "--set", "utc", "--foot", "on");
    expect(elsewhere.out).toContain("ERROR placed-elsewhere");
    expect(elsewhere.out).toContain("next: text --move");
  });

  it("brings no lonely-node warning, and show --drawn has its record", () => {
    const r = g("show", "--drawn");
    expect(r.out).not.toMatch(/lonely-node/);
    expect(r.out).toMatch(/text id=utc place=cell in=app at=- width=\d+ height=\d+ lines=\d+/);
  });

  it("is removed, with its block", () => {
    expect(g("text", "--remove", "utc").out).toContain("REMOVED text=utc");
    expect(read()).not.toContain("<text>");
    expect(g("layer", "--remove", "app").out).toContain("ERROR layer-not-empty");
  });

  it("has a help page that names its places, and the entry page names the noun", () => {
    const page = spawnSync("node", [MAIN, "text", "--set", "--help"], { encoding: "utf8" }).stdout;
    expect(page).toContain("--layer <layer>");
    expect(page).toContain("--side <side>");
    expect(page).toContain("--foot <on|off>");
    expect(page).toContain("--fill");
    expect(page).toContain("Where it sits, one of three:");
    const entry = spawnSync("node", [MAIN, "--help"], { encoding: "utf8" }).stdout;
    expect(entry).toMatch(/\n {2}text {1,}words of the picture's own/);
    const note = spawnSync("node", [MAIN, "note", "--set", "--help"], { encoding: "utf8" }).stdout;
    expect(note).toContain("(text --set)");
  });
});
