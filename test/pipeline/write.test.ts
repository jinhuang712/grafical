import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { writeDiagram } from "../../src/objects/io.ts";
import { diskAt } from "../../src/pipeline/disk.ts";
import { isReport } from "../../src/pipeline/pipeline.ts";
import type { Origin } from "../../src/pipeline/source.ts";
import { tryOp, write } from "../../src/pipeline/write.ts";
import { row } from "../fixtures/build.ts";
import { tiny } from "../fixtures/diagrams.ts";

const here: Origin = { command: "grafical node label d.grafical api --label orders-svc" };
const dir = mkdtempSync(join(tmpdir(), "grafical-pipeline-write-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const disk = diskAt(dir);

/** A fresh file holding the tiny diagram. */
function fileOf(name: string): string {
  const file = join(dir, name);
  writeFileSync(file, writeDiagram(tiny));
  return file;
}

describe("a write carried to its end", () => {
  it("writes the file and hands back the diagrams and the warnings before and after", async () => {
    const file = fileOf("written.grafical");
    const w = await write(disk, file, { op: "node.set", ids: ["api"], label: "orders-svc" }, here);
    if (isReport(w) || w.outcome !== "WRITTEN")
      throw new Error(`not written: ${JSON.stringify(w)}`);
    expect(w.base).toEqual(tiny);
    expect(readFileSync(file, "utf8")).toBe(writeDiagram(w.next));
    expect(Array.isArray(w.before) && Array.isArray(w.after)).toBe(true);
  });

  it("leaves a file it would not change untouched", async () => {
    const file = fileOf("unchanged.grafical");
    const was = statSync(file).mtimeMs;
    const label = row(tiny, 0)[0]?.text as string;
    const id = row(tiny, 0)[0]?.id as string;
    const w = await write(disk, file, { op: "node.set", ids: [id], label }, here);
    expect(w).toEqual({ outcome: "UNCHANGED" });
    expect(statSync(file).mtimeMs).toBe(was);
  });

  it("refuses with a report and writes nothing", async () => {
    const file = fileOf("refused.grafical");
    const text = readFileSync(file, "utf8");
    const w = await write(disk, file, { op: "node.set", ids: ["nowhere"], label: "x" }, here);
    expect(isReport(w)).toBe(true);
    expect(readFileSync(file, "utf8")).toBe(text);
  });

  it("measures a write with --try and writes nothing", async () => {
    const file = fileOf("tried.grafical");
    const text = readFileSync(file, "utf8");
    const t = await tryOp(disk, file, { op: "node.set", ids: ["api"], label: "orders-svc" }, here);
    if (isReport(t)) throw new Error("refused");
    expect(t.base).toEqual(tiny);
    expect(t.delta).toBeTypeOf("object");
    expect(readFileSync(file, "utf8")).toBe(text);
  });
});
