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
    svg: "e08c1886f8653b91b1be2b093a388354edae91cbc9fcb0ea9ccdd08fcd705f91",
    png: "a21c1a17fbdfffeb87383e4bb9d8e7e187fc3d5eb0df27e3cc47f2aae5219733",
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
    svg: "7085e1a8b65c2fcef8f5ef4bc53df169409e1ce989297721e3d6163aaa763e45",
    png: "691a5ea61e92678a856f5e8201d25ff385a3fa4419940e8d4ca4549aaac8a3a7",
  },
  lanesColumns: {
    diagram: lanesColumns,
    svg: "9773dce50aedf7e6ef36aa7577482d4cbf38c0d27a7be15029b53dd6b924987d",
    png: "6e9a9b466212b2ef3437d9f54aa8660cf76cebb7bca164d82b534ae254c412c0",
  },
  steps: {
    diagram: steps,
    svg: "214da4c4788192e5f7df8802e0750ae641c51738a918fb781e85d59196098ab5",
    png: "5bb4d6ad6cb0b34c43deafd4c90a79146517a6b478ff353c7c6f5cf7d871093e",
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
