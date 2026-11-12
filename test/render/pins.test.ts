// The determinism gate (GOALS.md, "Determinism"; DESIGNS.md, "The same file gives the same picture on any machine"), end to end: fixtures laid
// out with the real measurer give these SVG bytes and PNG pixels on every
// machine CI runs on, macOS and Linux. If the layout or the paint changes on
// purpose, look at the pictures (node test/debug/check-fixtures.ts), then update.

import { createHash } from "node:crypto";
import { PNG } from "pngjs";
import { beforeAll, describe, expect, it } from "vitest";
import { layout } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/model/objects/diagram.ts";
import { renderPng, renderSvg } from "../../src/render/index.ts";
import { createMeasurer } from "../../src/text/index.ts";
import type { Measurer } from "../../src/text/types.ts";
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
    svg: "f72cb8b48aef920dbc63429d56f05739ac047334ce42ab62564b3f7b1348fc9c",
    png: "b89cccdab646558a7c0361afb62ae07824e4b91384af0d1043fc41fd61bb10c0",
  },
  lanesRows: {
    diagram: lanesLayers,
    svg: "7556a19d80d80d986371afe3e30131c3c2d1c2d077484bc92a25bf4f39d2b0be",
    png: "f2026f1a1bada22f3de2c0e04f5248eb20c661ea8ca488845dc29ce296bca090",
  },
  flowchart: {
    diagram: flowchart,
    svg: "52ba1cd0560a295e2cc08aa3ff9b6294287ed49948676dee7021308ef33796df",
    png: "980b1b527c8800a68ff24cec8a3802d73cf107f3b1e3684b962744fbc568fd35",
  },
  stateMachine: {
    diagram: stateMachine,
    svg: "30a9a3d38f5dfba5ca55a12595e275d3b454ed1a4554a8cada9f8b9230c56516",
    png: "492efcd8f1ab9b5233d625789ed25a74af5810303867940dacadfa448339b2bd",
  },
  nested: {
    diagram: nested,
    svg: "bc4141d966b1172aec62835b5d3954ddf0e20374b0a9260d7f60f3b3e14f55e0",
    png: "40acbe0ba429adbce64dfee9765d80e31ebe8827f2f5a2fd26049622dfd9a49e",
  },
  lanesColumns: {
    diagram: lanesColumns,
    svg: "38eb9316d23a4f3dfb029b137511660787570533a63eb8c595c829436ca84200",
    png: "6e9a9b466212b2ef3437d9f54aa8660cf76cebb7bca164d82b534ae254c412c0",
  },
  steps: {
    diagram: steps,
    svg: "921b539f57a756460bae79f45d1717f1165ef90ddf9ae5d12e7d767376bceebf",
    png: "8bd7ed56051174fe36bd441b86cc4e4dd5014e050ef5d829622ab75da1dd6c12",
  },
};

let m: Measurer;
beforeAll(async () => {
  m = await createMeasurer();
});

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
