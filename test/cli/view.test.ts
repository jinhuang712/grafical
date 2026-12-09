import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { type Frame, startViewer, type ViewEvent } from "../../src/cli/view.ts";
import { changedParts, describeOp } from "../../src/cli/view-changes.ts";
import { windowSize } from "../../src/cli/view-window.ts";
import { runWrite } from "../../src/cli/write.ts";
import { layout } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/objects/diagram.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { applyOps } from "../../src/pipeline/apply.ts";
import { type Disk, diskAt } from "../../src/pipeline/disk.ts";
import type { Origin } from "../../src/pipeline/source.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { tiny } from "../fixtures/diagrams.ts";
import { tempDir } from "./sandbox.ts";

/** Where the writes of these tests come from: a command line. */
const here: Origin = { command: "grafical node label d.grafical api --label orders-svc" };

const m = await createMeasurer();
const dir = tempDir("view");
const disk = diskAt(dir);

function edited(d: Diagram, ...ops: Parameters<typeof applyOps>[1]): Diagram {
  const r = applyOps(d, ops);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r.diagram;
}

describe("changedParts", () => {
  it("marks nothing on the first picture or when nothing changed", () => {
    const scene = layout(tiny, m);
    expect(changedParts(undefined, scene)).toEqual([]);
    expect(changedParts(scene, layout(tiny, m))).toEqual([]);
  });

  it("marks a renamed node and nothing else", () => {
    const after = layout(edited(tiny, { op: "node.set", ids: ["api"], label: "orders-svc" }), m);
    const api = after.nodes.find((n) => n.id === "api");
    expect(changedParts(layout(tiny, m), after)).toEqual([api?.rect]);
  });

  it("marks a new node but not the nodes it pushed aside", () => {
    const before = layout(tiny, m);
    const after = layout(
      edited(tiny, {
        op: "node.set",
        ids: ["cache"],
        layer: "services",
        label: "cache",
        first: true,
      }),
      m,
    );
    const moved = after.nodes.filter((n) => {
      const was = before.nodes.find((b) => b.id === n.id);
      return was !== undefined && (was.rect.x !== n.rect.x || was.rect.y !== n.rect.y);
    });
    expect(moved.length).toBeGreaterThan(0);
    const cache = after.nodes.find((n) => n.id === "cache");
    expect(changedParts(before, after)).toEqual([cache?.rect]);
  });

  it("marks a new edge with a box around its route", () => {
    const after = layout(
      edited(tiny, { op: "edge.set", ids: ["web-worker"], from: "web", to: "worker" }),
      m,
    );
    const marks = changedParts(layout(tiny, m), after);
    const route = after.edges.find((e) => e.from === "web" && e.to === "worker")?.points ?? [];
    expect(marks).toHaveLength(1);
    for (const p of route) {
      expect(p.x).toBeGreaterThan(marks[0]?.x ?? Infinity);
      expect(p.y).toBeGreaterThan(marks[0]?.y ?? Infinity);
    }
  });
});

/** Reads the viewer's event stream one frame at a time. */
async function frames(url: string) {
  const ac = new AbortController();
  const res = await fetch(`${url}events`, { signal: ac.signal });
  const reader = (res.body as ReadableStream<Uint8Array>).getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  return {
    async next(): Promise<Frame> {
      while (!buffer.includes("\n\n")) {
        const { value, done } = await reader.read();
        if (done) throw new Error("the stream ended");
        buffer += decoder.decode(value, { stream: true });
      }
      const at = buffer.indexOf("\n\n");
      const message = buffer.slice(0, at);
      buffer = buffer.slice(at + 2);
      return JSON.parse(message.slice("data: ".length)) as Frame;
    },
    close: () => ac.abort(),
  };
}

describe("the list of changes and the window", () => {
  it("describes each change as the command that makes it", () => {
    expect(
      describeOp({
        op: "node.set",
        ids: ["search"],
        layer: "services",
        label: "search-api",
        after: "bff",
      }),
    ).toBe("node --set search --layer services --label search-api --after bff");
    expect(
      describeOp({
        op: "edge.set",
        ids: ["bff-search"],
        from: "bff",
        to: "search",
        label: "a query",
      }),
    ).toBe('edge --set bff-search --from bff --to search --label "a query"');
    expect(describeOp({ op: "layer.set", ids: ["web", "data"], lane: "webteam" })).toBe(
      "layer --set web,data --lane webteam",
    );
    expect(describeOp({ op: "diagram.set", stylesheet: "dark" })).toBe(
      "diagram --set --stylesheet dark",
    );
    expect(describeOp({ op: "group.remove", ids: ["g"], out: true })).toBe(
      "group --remove g --out",
    );
  });

  it("sizes the window to the picture, within a small laptop screen", () => {
    expect(windowSize()).toEqual({ width: 1200, height: 860 });
    expect(windowSize({ width: 776, height: 440 })).toEqual({ width: 1108, height: 541 });
    const huge = windowSize({ width: 3000, height: 1600 });
    expect(huge.width).toBeLessThanOrEqual(1440);
    expect(huge.height).toBeLessThanOrEqual(900);
    expect(windowSize({ width: 200, height: 100 })).toEqual({ width: 760, height: 520 });
  });
});

describe("startViewer", () => {
  it("serves the page and pushes a new picture when the file or its stylesheet changes", async () => {
    const file = join(dir, "live.grafical");
    writeFileSync(file, writeDiagram(tiny));
    const viewer = await startViewer(disk, file, 0);
    const stream = await frames(viewer.url);
    try {
      const page = await (await fetch(viewer.url)).text();
      expect(page).toContain("<title>live.grafical · grafical</title>");

      const first = await stream.next();
      expect(first.svg).toContain("orders-api");
      expect(first.changed).toEqual([]);
      expect(first.stale).toBe(false);
      const history = (first as Frame & { history: ViewEvent[] }).history;
      expect(history.map((e) => e.kind)).toEqual(["open"]);
      expect(history[0]?.lines[0]).toBe("live.grafical: 5 nodes, 5 edges");

      // An edit by another process, the way an agent makes it.
      expect(
        (await runWrite(disk, file, { op: "node.set", ids: ["api"], label: "orders-svc" }, here))
          .outcome,
      ).toBe("WRITTEN");
      const renamed = await stream.next();
      expect(renamed.svg).toContain("orders-svc");
      expect(renamed.changed).toHaveLength(1);
      expect(renamed.event).toMatchObject({
        kind: "change",
        lines: ["node --set api --label orders-svc"],
      });

      // A broken file keeps the last good picture and says why.
      writeFileSync(file, "format: 1\nlayers: [");
      const broken = await stream.next();
      expect(broken.stale).toBe(true);
      expect(broken.svg).toBe(renamed.svg);
      expect(broken.problems.join("\n")).toMatch(/ERROR/);
      expect(broken.event?.kind).toBe("error");

      // A change to the stylesheet alone redraws the picture.
      const sheet = join(dir, "house.grafical");
      writeFileSync(
        sheet,
        "<stylesheet> {\n  format: 1\n}\n\n<type> diagram {\n  fill: #fafafa\n}\n",
      );
      writeFileSync(file, writeDiagram({ ...tiny, stylesheet: "house.grafical" }));
      const styled = await stream.next();
      expect(styled.stale).toBe(false);
      expect(styled.svg).toContain("#fafafa");
      writeFileSync(
        sheet,
        "<stylesheet> {\n  format: 1\n}\n\n<type> diagram {\n  fill: #f0f0e8\n}\n",
      );
      const restyled = await stream.next();
      expect(restyled.svg).toContain("#f0f0e8");
      expect(restyled.event?.lines).toEqual(["the stylesheet changed"]);
    } finally {
      stream.close();
      await viewer.close();
    }
  });

  it("opens before the file exists and draws it once it is written", async () => {
    const file = join(dir, "later.grafical");
    const viewer = await startViewer(disk, file, 0);
    const stream = await frames(viewer.url);
    try {
      const waiting = await stream.next();
      expect(waiting.svg).toBe("");
      expect(waiting.stale).toBe(true);
      expect(waiting.problems.join("\n")).toContain("file-not-found");
      expect(
        (await runWrite(disk, file, { op: "diagram.set", title: "Later" }, here, "create")).outcome,
      ).toBe("WRITTEN");
      const drawn = await stream.next();
      expect(drawn.stale).toBe(false);
      expect(drawn.svg).toContain("Later");
    } finally {
      stream.close();
      await viewer.close();
    }
  });

  it("draws again on a change whose file the system does not name", async () => {
    const file = join(dir, "unnamed.grafical");
    let told: ((event: "rename" | "change", name: string | null) => void) | undefined;
    const deaf: Disk = {
      ...disk,
      watch: (folder, listener) => {
        told = listener;
        return disk.watch(folder, () => {});
      },
    };
    const viewer = await startViewer(deaf, file, 0);
    const stream = await frames(viewer.url);
    try {
      expect((await stream.next()).stale).toBe(true);
      writeFileSync(file, writeDiagram(tiny));
      told?.("rename", null);
      const drawn = await stream.next();
      expect(drawn.stale).toBe(false);
    } finally {
      stream.close();
      await viewer.close();
    }
  });

  it("answers 404 for anything but the page, the events and the fonts", async () => {
    const file = join(dir, "other.grafical");
    writeFileSync(file, writeDiagram(tiny));
    const viewer = await startViewer(disk, file, 0);
    try {
      expect((await fetch(`${viewer.url}nope`)).status).toBe(404);
      expect((await fetch(`${viewer.url}fonts/nope`)).status).toBe(404);
      expect((await fetch(`${viewer.url}fonts/inter-400`)).status).toBe(200);
    } finally {
      await viewer.close();
    }
  });
});
