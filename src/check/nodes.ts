// What lies where a node is: nodes that overlap, a mark over text or another node, an edge through a node, a node in
// a group it is not in, and a node out of its lane. Pure.

import {
  inset,
  rectInside,
  rectsOverlap,
  segmentCrossesRect,
  segmentsOf,
} from "../core/geometry.ts";
import type { Scene } from "../layout/scene/scene.ts";
import { type Thing, thingsOf } from "../layout/scene/things.ts";
import type { Found } from "./found.ts";

/** An edge may graze a node's rect by this much, at its ports. */
export const PORT_TOLERANCE = 4;
/** How far a text's box may reach under a corner mark before the mark covers it (DECISIONS.md, "Marks of any kind"). */
export const MARK_TEXT_SLACK = 3;

/** What is solid: the nodes, the texts in cells and the bars. */
const solidsOf = (scene: Scene): Thing[] => thingsOf(scene).filter((t) => t.what === "solid");

/** What is solid and lies within the picture's regions: a bar runs across them, and an edge may pass it. */
const heldSolids = (scene: Scene): Thing[] => solidsOf(scene).filter((t) => t.across !== true);

/** Each pair of solid boxes, nodes, texts in cells and bars, that overlap. */
export function checkNodeOverlap(scene: Scene, out: Found[]): void {
  const nodes = solidsOf(scene);
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i] as (typeof nodes)[number];
      const b = nodes[j] as (typeof nodes)[number];
      if (rectsOverlap(a.rect, b.rect)) {
        out.push({
          code: "node-overlap",
          elements: [a.id, b.id].sort(),
          facts: {},
        });
      }
    }
  }
}

/**
 * A mark must not cover text or another node (DECISIONS.md, "Marks of any kind"). A corner mark sticks out of its
 * node, so a long label or a close neighbour can meet it.
 */
export function checkMarkCovers(scene: Scene, out: Found[]): void {
  for (const n of scene.nodes) {
    for (const mark of n.marks ?? []) {
      // A text's box is taller and wider than its ink, so a few pixels of it may meet a mark.
      if (n.texts.some((t) => rectsOverlap(inset(t.bbox, MARK_TEXT_SLACK), mark.rect))) {
        out.push({
          code: "mark-covers",
          elements: [n.id],
          field: "mark",
          found: mark.slot,
          facts: { is: "label" },
        });
      }
      for (const other of solidsOf(scene)) {
        if (other.id === n.id || !rectsOverlap(other.rect, mark.rect)) continue;
        // The node with the mark first, then the node it covers.
        out.push({
          code: "mark-covers",
          elements: [n.id, other.id],
          field: "mark",
          found: mark.slot,
          facts: { is: other.sort },
        });
      }
    }
  }
}

/** Each edge that runs through something solid, its own ends included, past the grace of its ports: it may pass a bar. */
export function checkEdgeThroughNode(scene: Scene, out: Found[]): void {
  for (const e of scene.edges) {
    const segs = segmentsOf(e.points);
    for (const n of heldSolids(scene)) {
      // An edge meets its own end only at its port on the border: a run inside it is drawn over it too.
      const core = inset(n.rect, PORT_TOLERANCE);
      if (segs.some((s) => segmentCrossesRect(s, core))) {
        out.push({
          code: "edge-through-node",
          elements: [e.id, n.id],
          facts: {},
        });
      }
    }
  }
}

/** A node that is not a member lies inside a group's border (DECISIONS.md, "Layers unseen, groups as systems"). */
export function checkGroupIntruder(scene: Scene, out: Found[]): void {
  for (const g of scene.groups ?? []) {
    const members = new Set(g.members);
    for (const n of heldSolids(scene)) {
      if (members.has(n.id) || !rectsOverlap(n.rect, g.rect)) continue;
      out.push({
        code: "group-intruder",
        elements: [g.id, n.id],
        facts: {},
      });
    }
  }
}

/** Every node of a lane lies inside it, and no other node does (DECISIONS.md, "Lanes run one way"). */
export function checkLaneStray(scene: Scene, out: Found[]): void {
  for (const x of scene.lanes ?? []) {
    const members = new Set(x.members);
    for (const n of scene.nodes) {
      const member = members.has(n.id);
      if (member ? rectInside(n.rect, x.rect) : !rectsOverlap(n.rect, x.rect)) continue;
      out.push({
        code: "lane-stray",
        elements: [x.id, n.id],
        facts: { lane: member ? x.id : "none" },
      });
    }
  }
}
