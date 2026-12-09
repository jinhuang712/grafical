// Marks through the command line (DESIGNS.md, "The same file gives the same picture on any machine", DECISIONS.md, "Marks of any kind"): an emoji, text, an SVG and a
// PNG file; a changed or unsafe file is refused; the same file gives the same SVG.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { runTyped, tempDir } from "./sandbox.ts";

const dir = tempDir("marks");
beforeAll(async () => {
  writeFileSync(
    join(dir, "warn.svg"),
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#d33"/></svg>',
  );
  // A 1 x 1 PNG.
  writeFileSync(
    join(dir, "dot.png"),
    Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    ),
  );
  for (const args of [
    ["diagram", "set", "d.grafical", "--title", "Marks"],
    ["layer", "set", "d.grafical", "top", "--label", "Services"],
    ["node", "set", "d.grafical", "billing", "--layer", "top", "--label", "Billing"],
  ]) {
    await run(...args);
  }
});

const run = (...args: string[]) => runTyped(dir, args);
const read = (f: string) => readFileSync(join(dir, f), "utf8");
/** --file for an .svg or .png, --text for the rest. */
const as = (value: string) => (/\.(svg|png)$/.test(value) ? "--file" : "--text");
const mark = (slot: string, value?: string) =>
  value === undefined
    ? run("mark", "remove", "d.grafical", `billing:${slot}`)
    : run("mark", "set", "d.grafical", `billing:${slot}`, as(value), value);

describe("grafical mark --set", () => {
  it("puts an emoji in a corner and draws it as an image, not as text", async () => {
    expect((await mark("top-left", "⚠️")).code).toBe(0);
    expect(read("d.grafical")).toMatch(/slot: top-left\n\s+text: "⚠️"/);
    expect((await run("show", "d.grafical")).out).toContain('mark.top-left="⚠️"');
    expect((await run("render", "d.grafical", "--svg", "o.svg")).code).toBe(0);
    const svg = read("o.svg");
    expect(svg).toContain("<image ");
    expect(svg).toContain("data:image/svg+xml;base64,");
    expect(svg).not.toContain("⚠");
  });

  it("binds an SVG file with its hash, and a PNG file too", async () => {
    expect((await mark("top-right", "warn.svg")).code).toBe(0);
    expect((await mark("bottom-left", "dot.png")).code).toBe(0);
    const file = read("d.grafical");
    expect(file).toMatch(/file: "warn\.svg"\n\s+hash: "[0-9a-f]{64}"/);
    expect(file).toMatch(/file: "dot\.png"\n\s+hash: "[0-9a-f]{64}"/);
    await run("render", "d.grafical", "--svg", "o.svg");
    expect(read("o.svg")).toContain("data:image/png;base64,");
  });

  it('gives the same SVG bytes every time (DESIGNS.md, "The same file gives the same picture on any machine")', async () => {
    await run("render", "d.grafical", "--svg", "a.svg");
    await run("render", "d.grafical", "--svg", "b.svg");
    expect(read("a.svg")).toBe(read("b.svg"));
  });

  it("refuses to load a diagram whose file changed, and names the command that sets the slot again", async () => {
    writeFileSync(
      join(dir, "warn.svg"),
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24"/></svg>',
    );
    const r = await run("show", "d.grafical");
    expect(r.code).toBe(1);
    expect(r.out).toContain("  ERROR mark-file-changed\n");
    expect(r.out).toContain("warn.svg");
    // Another slot's command does not get past it, but setting this slot again accepts the file.
    expect((await mark("top-left", "!")).code).toBe(1);
    expect((await mark("top-right", "warn.svg")).code).toBe(0);
    expect((await run("show", "d.grafical")).code).toBe(0);
  });

  it("refuses a missing file, an SVG with a script, and a file outside the folder", async () => {
    writeFileSync(
      join(dir, "bad.svg"),
      '<svg xmlns="http://www.w3.org/2000/svg"><script>x</script></svg>',
    );
    writeFileSync(
      join(dir, "ext.svg"),
      '<svg xmlns="http://www.w3.org/2000/svg"><image href="http://x/y.png"/></svg>',
    );
    const fresh = "e.grafical";
    for (const args of [
      ["diagram", "set", fresh, "--title", "E"],
      ["layer", "set", fresh, "top", "--label", "L"],
      ["node", "set", fresh, "n", "--layer", "top", "--label", "N"],
    ]) {
      await run(...args);
    }
    const put = (v: string) => run("mark", "set", fresh, "n:top-left", as(v), v);
    expect((await put("nope.svg")).out).toContain("  ERROR mark-file-not-found\n");
    expect((await put("bad.svg")).out).toContain("  ERROR mark-file-unsafe\n");
    expect((await put("ext.svg")).out).toContain("  ERROR mark-file-unsafe\n");
    expect((await put("../warn.svg")).out).toContain("  ERROR mark-file-outside\n");
    expect((await put("/etc/x.svg")).out).toContain("  ERROR mark-file-outside\n");
    expect(read(fresh)).not.toContain("marks");
  });

  it("refuses a text over 6 characters, and the left slot on a diamond", async () => {
    const fresh = "f.grafical";
    for (const args of [
      ["diagram", "set", fresh, "--title", "F"],
      ["layer", "set", fresh, "top", "--label", "L"],
      ["node", "set", fresh, "q", "--layer", "top", "--label", "Q", "--type", "decision"],
    ]) {
      await run(...args);
    }
    expect((await run("mark", "set", fresh, "q:top-left", "--text", "TOOLONG")).out).toContain(
      "  ERROR mark-too-long\n",
    );
    expect((await run("mark", "set", fresh, "q:left", "--text", "!")).out).toContain(
      "allowed: top-left, top-right, bottom-left, bottom-right\n",
    );
  });

  it("draws a text mark on the background it is given, with text that reads on it", async () => {
    const f = "g.grafical";
    for (const args of [
      ["diagram", "set", f, "--title", "G"],
      ["layer", "set", f, "top", "--label", "L"],
      ["node", "set", f, "n", "--layer", "top", "--label", "N"],
    ]) {
      await run(...args);
    }
    expect(
      (await run("mark", "set", f, "n:top-left", "--text", "P0", "--bg", "#d1242f")).code,
    ).toBe(0);
    expect(
      (await run("mark", "set", f, "n:top-right", "--text", "NEW", "--bg", "#f5c542")).code,
    ).toBe(0);
    expect((await run("show", f)).out).toContain("mark.top-left.bg=#d1242f");
    await run("render", f, "--svg", "g.svg");
    const svg = read("g.svg");
    expect(svg).toMatch(/rx="4" fill="#d1242f"/);
    expect(svg).toMatch(/rx="4" fill="#f5c542"/);
    // Light text on the red badge, dark text on the yellow one.
    expect(svg).toMatch(/fill="#ffffff"[^>]*>P0</);
    expect(svg).toMatch(/fill="#1f2328"[^>]*>NEW</);
    expect((await run("mark", "set", f, "n:left", "--text", "⚠️", "--bg", "#red")).out).toContain(
      "  ERROR mark-style-on-picture\n",
    );
    expect((await run("mark", "set", f, "n:left", "--text", "P1", "--bg", "pink")).out).toContain(
      "allowed: #red, #amber, #green, #blue, #purple, #gray, #rrggbb\n",
    );
    // A mark set again keeps what it does not name: only its background changes.
    expect((await run("mark", "set", f, "n:top-left", "--bg", "#blue")).code).toBe(0);
    expect((await run("show", f)).out).toContain("mark.top-left.bg=#blue");
    expect((await run("show", f)).out).toContain('mark.top-left="P0"');
  });

  it("draws the border, shape, text color and size a text mark is given", async () => {
    const f = "h.grafical";
    for (const args of [
      ["diagram", "set", f, "--title", "H"],
      ["layer", "set", f, "top", "--label", "L"],
      ["node", "set", f, "n", "--layer", "top", "--label", "N", "--size", "l"],
    ]) {
      await run(...args);
    }
    const put = (slot: string, text: string, ...rest: string[]) =>
      run("mark", "set", f, `n:${slot}`, "--text", text, ...rest);
    expect(
      (await put("top-left", "P0", "--bg", "#fff3bf", "--border", "#bf8700", "--shape", "pill"))
        .code,
    ).toBe(0);
    expect(
      (
        await put(
          "top-right",
          "NEW",
          "--bg",
          "#0969da",
          "--fg",
          "#ffd43b",
          "--size",
          "l",
          "--shape",
          "square",
        )
      ).code,
    ).toBe(0);
    await run("render", f, "--svg", "h.svg");
    const svg = read("h.svg");
    // Pill: the radius is half the height (20 px), less the border's inset. Square: no radius.
    expect(svg).toMatch(/rx="9\.25" fill="#fff3bf" stroke="#bf8700" stroke-width="1\.5"/);
    expect(svg).toMatch(/height="28" rx="0" fill="#0969da"/);
    expect(svg).toMatch(/fill="#ffd43b"[^>]*>NEW</);
    // No --fg: dark text on the pale badge.
    expect(svg).toMatch(/fill="#1f2328"[^>]*>P0</);
    expect((await run("show", f)).out).toContain("mark.top-left.border=#bf8700");
    expect((await run("show", f)).out).toContain("mark.top-right.size=l");
  });

  it("refuses a style on an emoji, and a shape that does not exist", async () => {
    const f = "h.grafical";
    expect((await run("mark", "set", f, "n:left", "--text", "⚠️", "--fg", "#red")).out).toContain(
      "  ERROR mark-style-on-picture\n",
    );
    expect(
      (await run("mark", "set", f, "n:left", "--text", "P0", "--shape", "star")).out,
    ).toContain("allowed: square, rounded, pill\n");
    expect((await run("mark", "set", f, "n:left", "--text", "P0", "--size", "xl")).out).toContain(
      "allowed: s, m, l\n",
    );
  });

  it("mark --remove clears a slot", async () => {
    expect((await mark("top-left")).code).toBe(0);
    expect(read("d.grafical")).not.toContain("top-left");
  });
});
