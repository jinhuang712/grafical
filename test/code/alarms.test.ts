// The code's alarms, held as one record each in test/code/alarms.txt: a function over 100 lines
// ("function <path> <lines>"), a file over 500 lines ("file <path> <lines>") and the bare numbers of a file
// ("numbers <path> <count>"), as Biome finds them with biome.alarm.json. The list can only shrink: anything
// worse than the baseline fails, and so does anything better, so that the baseline stays exact. After a
// clean-up, the commit saves the better records with
//   UPDATE_ALARMS=1 pnpm test test/code/alarms.test.ts
// which refuses to save while any record is worse than before.

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "../..");
const SAVED = join(import.meta.dirname, "alarms.txt");

type Kind = "function" | "file" | "numbers";
type Alarms = Map<string, number[]>; // "<kind> <path>" -> values, longest first

const LINES = /\((\d+)\)/;

function found(): Alarms {
  let out: string;
  try {
    out = execFileSync(
      join(ROOT, "node_modules/.bin/biome"),
      [
        "lint",
        "--config-path=biome.alarm.json",
        "--reporter=json",
        "--max-diagnostics=none",
        "src",
      ],
      { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 },
    );
  } catch (e) {
    // Biome exits 1 when it finds alarms; its report is still on stdout.
    out = (e as { stdout?: string }).stdout ?? "";
    if (!out.startsWith("{")) throw e;
  }
  const per = new Map<string, number[]>();
  const add = (k: string, v: number) => per.set(k, [...(per.get(k) ?? []), v]);
  const numbers = new Map<string, number>();
  const diagnostics = (
    JSON.parse(out) as {
      diagnostics: { category: string; message: string; location: { path: string } }[];
    }
  ).diagnostics;
  for (const d of diagnostics) {
    const p = d.location.path;
    if (d.category.endsWith("noMagicNumbers")) numbers.set(p, (numbers.get(p) ?? 0) + 1);
    else if (d.category.endsWith("noExcessiveLinesPerFunction"))
      add(`function ${p}`, Number(LINES.exec(d.message)?.[1]));
    else if (d.category.endsWith("noExcessiveLinesPerFile"))
      add(`file ${p}`, Number(LINES.exec(d.message)?.[1]));
  }
  for (const [p, n] of numbers) add(`numbers ${p}`, n);
  for (const v of per.values()) v.sort((a, b) => b - a);
  return per;
}

function parse(text: string): Alarms {
  const m: Alarms = new Map();
  for (const line of text.split("\n").filter(Boolean)) {
    const [kind, path, n] = line.split(" ") as [Kind, string, string];
    m.set(`${kind} ${path}`, [...(m.get(`${kind} ${path}`) ?? []), Number(n)]);
  }
  return m;
}

function render(m: Alarms): string {
  const lines: string[] = [];
  for (const key of [...m.keys()].sort()) {
    const [kind, path] = key.split(" ") as [Kind, string];
    for (const n of m.get(key) ?? []) lines.push(`${kind} ${path} ${n}`);
  }
  return `${lines.join("\n")}\n`;
}

/** Records of `now` that are worse than `saved`: a new key, one more value, or a larger value. */
function worse(now: Alarms, saved: Alarms): string[] {
  const bad: string[] = [];
  for (const [key, vs] of now) {
    const old = saved.get(key) ?? [];
    if (vs.length > old.length || vs.some((v, i) => v > (old[i] ?? 0))) {
      bad.push(`worse  ${key} now ${vs.join(",")} saved ${old.join(",") || "none"}`);
    }
  }
  return bad;
}

describe("the code's alarms", () => {
  it("are the ones saved in test/code/alarms.txt", () => {
    const now = found();
    const saved = parse(readFileSync(SAVED, "utf8"));
    if (process.env.UPDATE_ALARMS === "1") {
      const bad = worse(now, saved);
      if (saved.size > 0) expect(bad, `refusing to save:\n${bad.join("\n")}`).toEqual([]);
      writeFileSync(SAVED, render(now));
      return;
    }
    const a = render(now).split("\n").filter(Boolean);
    const b = render(saved).split("\n").filter(Boolean);
    const moved = [
      ...b.filter((l) => !a.includes(l)).map((l) => `saved  ${l}`),
      ...a.filter((l) => !b.includes(l)).map((l) => `now    ${l}`),
    ];
    const bad = worse(now, saved);
    expect(moved, `${bad.join("\n")}\n${moved.join("\n")}`).toEqual([]);
  });
});
