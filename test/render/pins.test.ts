// The determinism gate (GOALS.md, "Determinism"; DESIGNS.md, "The same file gives the same picture on any machine"), end to end: fixtures laid
// out with the real measurer give these SVG bytes and PNG pixels on every
// machine CI runs on, macOS and Linux. If the layout or the paint changes on
// purpose, look at the pictures (node test/debug/check-fixtures.ts), then update.

import { createHash } from "node:crypto";
import { PNG } from "pngjs";
import { describe, expect, it } from "vitest";
import { layout } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/objects/diagram.ts";
import { renderPng, renderSvg } from "../../src/render/index.ts";
import { createMeasurer } from "../../src/text/index.ts";
import {
  catalogSyncGrouped,
  flowchart,
  lanesColumns,
  lanesLayers,
  nested,
  stateMachine,
  steps,
} from "../fixtures/diagrams.ts";

const sha = (d: string | Uint8Array): string => createHash("sha256").update(d).digest("hex");
const pixels = (png: Uint8Array): string => sha(PNG.sync.read(Buffer.from(png)).data);

const PINS: Record<string, { diagram: Diagram; svg: string; png: string }> = {
  grouped: {
    diagram: catalogSyncGrouped,
    svg: "7f2c3f6bab18d3260ab38413fdecf2b1711c0a172f0863e8b2559eef53b68ed4",
    png: "88396f813d03a59d8906f954743c9bb7cb0a46e519ac829b6903fbcfee5338d1",
  },
  lanesRows: {
    diagram: lanesLayers,
    svg: "31c416f00e8f1c793bf5c607dcc81442a8d03de77e178b6084f4c7853d7652ef",
    png: "4c6d05666c1b0d496eb72d375935affe8d4fb0f80b0f41c9f4558e6d25d4b024",
  },
  flowchart: {
    diagram: flowchart,
    svg: "52ba1cd0560a295e2cc08aa3ff9b6294287ed49948676dee7021308ef33796df",
    png: "980b1b527c8800a68ff24cec8a3802d73cf107f3b1e3684b962744fbc568fd35",
  },
  stateMachine: {
    diagram: stateMachine,
    svg: "1ff1fcbecd0beef50f220bc7e42d0927f30e5297803d2b120a4bfcbbf4c92451",
    png: "cbc50c22acec75339568e95e3f9aac9b7cce0fc1c64e8e266cf90096d528c5d7",
  },
  nested: {
    diagram: nested,
    svg: "9d0541f593ad40ae4628442d96890bfe06df9fe852f3048c89cebf62baa0df21",
    png: "530f15556809940de9d792dfb2ac0972dc3728ae7aaada31d920121ce99737ca",
  },
  lanesColumns: {
    diagram: lanesColumns,
    svg: "9773dce50aedf7e6ef36aa7577482d4cbf38c0d27a7be15029b53dd6b924987d",
    png: "6e9a9b466212b2ef3437d9f54aa8660cf76cebb7bca164d82b534ae254c412c0",
  },
  steps: {
    diagram: steps,
    svg: "b879619e4df1997f0e36a254379fda1c59d20eb48046dcc1baaf7e452a25b0a8",
    png: "461eb09b15a86437a23d1e7643d99a8bbba4dc1b0ac19af2d9c60deeffab8e36",
  },
};

const m = await createMeasurer();

describe('the same file gives the same picture everywhere (DESIGNS.md, "The same file gives the same picture on any machine")', () => {
  for (const [name, pin] of Object.entries(PINS)) {
    it(`${name}: SVG bytes and PNG pixels`, () => {
      const svg = renderSvg(layout(pin.diagram, m));
      expect({ svg: sha(svg), png: pixels(renderPng(svg, 1)) }).toEqual({
        svg: pin.svg,
        png: pin.png,
      });
    });
  }
});
