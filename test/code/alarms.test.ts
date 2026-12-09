// The hard limits of the bar in CONTRIBUTING that Biome checks in src: a function over 100 lines, a file over 500
// lines and a bare number, as biome.alarm.json sets them. None may stand, so the test fails on the first.

import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "../..");

/** What Biome finds past a hard limit, as "<rule> <path>: <message>". */
function alarms(): string[] {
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
  const { diagnostics } = JSON.parse(out) as {
    diagnostics: { category: string; message: string; location: { path: string } }[];
  };
  // A suppression the main configuration needs looks unused to this one, which turns on the bar's rules alone.
  return diagnostics
    .filter((d) => d.category.startsWith("lint/"))
    .map((d) => `${d.category} ${d.location.path}: ${d.message}`);
}

describe("the code's alarms", () => {
  it("are none: no function, file or number in src passes a hard limit", () => {
    expect(alarms()).toEqual([]);
  });
});
