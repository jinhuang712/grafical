// The grouped scene for the renderer tests: the target look with groups, a subtitle, a legend and a footnote.

import type { PlacedText, Scene, SceneNode } from "../../src/layout/scene/scene.ts";
import { EMPHASIS, node, placed, run } from "./scenes.ts";

/** What each role of text in this scene is set in: its face and its size. */
const SETTING = {
  title: { face: "inter-600", size: 18 },
  subtitle: { face: "inter-400", size: 12 },
  note: { face: "inter-400", size: 11 },
  legend: { face: "inter-400", size: 11 },
  "edge-label": { face: "inter-400", size: 11 },
  "node-label": { face: "inter-600", size: 13 },
  "node-sublabel": { face: "inter-400", size: 11 },
} as const;

/** The height of every node of this scene. */
const NODE_HEIGHT = 56;

/** A text of one run on the baseline `y`, set as its role is set, with a box `w` wide. */
function text(role: keyof typeof SETTING, s: string, x: number, y: number, w: number): PlacedText {
  const { face, size } = SETTING[role];
  return placed(role, [run(s, face, x, y, size)], { x, y: y - size, w, h: size + 4 });
}

/** A node as a row of the table below: its id, kind, box and the two texts with where each starts. */
type NodeRow = [
  id: string,
  kind: SceneNode["kind"],
  x: number,
  y: number,
  w: number,
  label: string,
  labelX: number,
  sub: string,
  subX: number,
  emphasis?: boolean,
];

const NODE_ROWS: NodeRow[] = [
  ["topics", "queue", 224, 96, 136, "upstream topics", 241.23, "6 broker topics", 252.89],
  ["callers", "actor", 820, 96, 160, "API callers", 866.66, "storefront, promotions", 842.03],
  ["admin", "service", 56, 224, 136, "admin HTTP", 85.42, ":7102, operators", 82.06],
  ["relay", "service", 224, 224, 136, "catalog-relay", 250.18, "tier 1, :7101", 264.04],
  ["handlers", "service", 664, 320, 136, "API handlers", 692.2, "gRPC, HTTP, no auth", 677.32],
  ["retry", "queue", 56, 320, 136, "catalog_retry_v1", 73.7, "re-sent when due", 78],
  ["lines", "queue", 224, 320, 136, "line topics", 259.84, "goods_v1, tickets_v1", 240.8],
  ["pipes", "service", 224, 416, 136, "line pipelines", 250.69, "goods 10, tickets 20", 240.12],
  ["mongo", "store", 440, 416, 144, "MongoDB catalog", 456.06, "goods_*, ticket_*", 469.42, true],
  ["repo", "service", 664, 416, 136, "service, repo", 690.4, "assemble, Find only", 681.5],
  ["geo", "external", 56, 552, 136, "geo-svc", 98.5, "region tree", 96.2],
  ["pg", "store", 224, 552, 136, "Postgres replicas", 232.4, "goods, tickets", 255.61],
];

/** The twelve nodes, each with a label and a sublabel. */
function groupedNodes(): SceneNode[] {
  return NODE_ROWS.map(([id, kind, x, y, w, label, labelX, sub, subX, emphasis]) =>
    node(
      id,
      kind,
      { x, y, w, h: NODE_HEIGHT },
      [text("node-label", label, labelX, y + 26, 90), text("node-sublabel", sub, subX, y + 42, 90)],
      emphasis === true ? EMPHASIS : undefined,
    ),
  );
}

/** A group's frame, the name it takes and the side it is on, and its members. */
interface GroupSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  name: string;
  nameW: number;
  side: string;
  sideX: number;
  members: string[];
}

const GROUP_SPECS: GroupSpec[] = [
  {
    id: "sync",
    x: 32,
    y: 184,
    w: 352,
    h: 312,
    name: "catalog-sync",
    nameW: 80,
    side: "write side",
    sideX: 136.71,
    members: ["admin", "relay", "retry", "lines", "pipes"],
  },
  {
    id: "api",
    x: 640,
    y: 280,
    w: 184,
    h: 216,
    name: "catalog-api",
    nameW: 80,
    side: "read side",
    sideX: 734.24,
    members: ["handlers", "repo"],
  },
];

/** The two groups, each labelled with its name and its side. */
function groupedGroups(): NonNullable<Scene["groups"]> {
  return GROUP_SPECS.map((g) => ({
    id: g.id,
    rect: { x: g.x, y: g.y, w: g.w, h: g.h },
    members: g.members,
    label: placed(
      "group-label",
      [
        run(g.name, "inter-600", g.x + 16, g.y + 24, 12),
        run(g.side, "inter-400", g.sideX, g.y + 24, 11),
      ],
      { x: g.x + 16, y: g.y + 12, w: g.nameW, h: 16 },
    ),
  }));
}

/** An edge: its ends, type and route, and a label as its text, where it starts, its baseline and its width. */
interface EdgeSpec {
  id: string;
  from: string;
  to: string;
  type: "call" | "async" | "data";
  route: [number, number][];
  label?: [text: string, x: number, y: number, w: number];
}

const EDGE_SPECS: EdgeSpec[] = [
  {
    id: "c1",
    from: "topics",
    to: "relay",
    type: "async",
    route: [
      [292, 152],
      [292, 224],
    ],
    label: ["consume", 300, 172, 54],
  },
  {
    id: "c2",
    from: "relay",
    to: "lines",
    type: "async",
    route: [
      [292, 280],
      [292, 320],
    ],
    label: ["by line", 300, 304, 40],
  },
  {
    id: "c3",
    from: "callers",
    to: "handlers",
    type: "call",
    route: [
      [900, 152],
      [900, 348],
      [800, 348],
    ],
  },
  {
    id: "c4",
    from: "handlers",
    to: "repo",
    type: "call",
    route: [
      [732, 376],
      [732, 416],
    ],
  },
  {
    id: "c5",
    from: "admin",
    to: "lines",
    type: "async",
    route: [
      [148, 280],
      [148, 300],
      [260, 300],
      [260, 320],
    ],
    label: ["resync", 178.43, 296, 36],
  },
  {
    id: "c6",
    from: "pipes",
    to: "retry",
    type: "async",
    route: [
      [224, 444],
      [124, 444],
      [124, 376],
    ],
    label: ["failed", 153.72, 438, 30],
  },
  {
    id: "c7",
    from: "retry",
    to: "lines",
    type: "async",
    route: [
      [192, 348],
      [224, 348],
    ],
  },
  {
    id: "c8",
    from: "pipes",
    to: "mongo",
    type: "call",
    route: [
      [360, 444],
      [440, 444],
    ],
    label: ["persist", 394.42, 438, 36],
  },
  {
    id: "c9",
    from: "repo",
    to: "mongo",
    type: "call",
    route: [
      [664, 444],
      [584, 444],
    ],
    label: ["Find", 600.8, 438, 24],
  },
  {
    id: "c10",
    from: "pipes",
    to: "geo",
    type: "call",
    route: [
      [292, 472],
      [292, 516],
      [124, 516],
      [124, 552],
    ],
  },
  {
    id: "c11",
    from: "pipes",
    to: "pg",
    type: "call",
    route: [
      [292, 472],
      [292, 552],
    ],
  },
];

/** The eleven edges, some of them labelled. */
function groupedEdges(): Scene["edges"] {
  return EDGE_SPECS.map(({ id, from, to, type, route, label }) => ({
    id,
    from,
    to,
    type,
    points: route.map(([x, y]) => ({ x, y })),
    ...(label ? { label: text("edge-label", ...label) } : {}),
  }));
}

/** The legend: a call and a Kafka message, each with a sample of its line. */
function groupedLegend(): NonNullable<Scene["legend"]> {
  return [
    {
      id: "type:call",
      rect: { x: 728, y: 29, w: 20, h: 14 },
      sample: { kind: "edge", stroke: "#6f7681", width: 1.25, head: true },
      label: text("legend", "call", 754, 40, 24),
    },
    {
      id: "type:async",
      rect: { x: 796, y: 29, w: 20, h: 14 },
      sample: { kind: "edge", stroke: "#6f7681", width: 1.25, dash: "5 3", head: true },
      label: text("legend", "Kafka message", 822, 40, 80),
    },
  ];
}

/** The target look (bench/targets/catalog-sync-grouped): groups, subtitle, legend, footnote. Fictional names. */
export function groupedScene(): Scene {
  return {
    width: 1024,
    height: 648,
    title: text("title", "catalog-sync and catalog-api", 32, 40, 300),
    subtitle: text(
      "subtitle",
      "Two Go services coupled only by the shared MongoDB catalog database.",
      32,
      62,
      440,
    ),
    note: text("note", "Not shown: retries, metrics.", 32, 632, 150),
    legend: groupedLegend(),
    layers: [],
    groups: groupedGroups(),
    nodes: groupedNodes(),
    edges: groupedEdges(),
  };
}
