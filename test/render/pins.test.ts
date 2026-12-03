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
    svg: "c0247648507f6e796daa6f55d95b3f8ad599f7f52bd5b40f41bd1bd1a78425e9",
    png: "5d938086d23a903ef9239779f7f236455f2714ce46e5270afc58383ed3921e42",
  },
  lanesRows: {
    diagram: lanesLayers,
    svg: "49882b0d800262dd0f4c7e9456188ef5ab4bd936d747312ff09fa48f1ee4eb06",
    png: "f2026f1a1bada22f3de2c0e04f5248eb20c661ea8ca488845dc29ce296bca090",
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
    svg: "d13e7b6a79ec6407d06175556c67ef4f12d9d52fefb8082d138f57972c03a3ae",
    png: "f299207e620f36dfbde72c5779e452d9d5985736a247bab0b67ad7a16f8f7e6e",
  },
  lanesColumns: {
    diagram: lanesColumns,
    svg: "9773dce50aedf7e6ef36aa7577482d4cbf38c0d27a7be15029b53dd6b924987d",
    png: "6e9a9b466212b2ef3437d9f54aa8660cf76cebb7bca164d82b534ae254c412c0",
  },
  steps: {
    diagram: steps,
    svg: "26821742d7028b971cb5372791f3a9c4f6467886d4ed3d20710d97a96267cf23",
    png: "8bd7ed56051174fe36bd441b86cc4e4dd5014e050ef5d829622ab75da1dd6c12",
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
