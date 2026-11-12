// The licenses of the runtime dependencies (CONTRIBUTING.md, "Before you start"): each is one the rule allows.
// pnpm reads them from the installed packages, the dependencies of dependencies included.

import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "../..");
/** MIT · ISC · BSD · MPL-2.0, as SPDX writes them. */
const ALLOWED = /^(MIT|ISC|0BSD|BSD-[23]-Clause|MPL-2\.0)$/;

describe("the runtime dependencies", () => {
  it("are each under a license the rule allows", () => {
    const out = execFileSync("pnpm", ["licenses", "list", "--prod", "--json"], {
      cwd: ROOT,
      encoding: "utf8",
    });
    const byLicense = JSON.parse(out) as Record<string, { name: string }[]>;
    const packages = Object.values(byLicense).flat();
    expect(packages.length).toBeGreaterThan(0);
    const refused = Object.entries(byLicense)
      .filter(([license]) => !ALLOWED.test(license))
      .flatMap(([license, list]) => list.map((p) => `${p.name}: ${license}`));
    expect(refused).toEqual([]);
  });
});
