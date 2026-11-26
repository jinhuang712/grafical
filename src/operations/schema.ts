// Validation of a diagram file (DESIGNS.md, "Every write is checked, and each defect has an owner", "What `grafical` cannot fully read, it refuses", specs/decisions, "Operations over whole-file rewrites").

import type { OpError } from "../core/errors.ts";
import { placeSteps } from "../objects/cells/place-steps.ts";
import { build, type Diagram, diagramSchema, FORMAT_VERSION } from "../objects/diagram.ts";
import { parseGrafical } from "../objects/io.ts";
import { badFileChoice, issuesToErrors } from "../objects/issues.ts";
import { everyNode } from "../objects/node.ts";
import { drawnKind } from "../objects/type.ts";
import { nodeTypes, type Paint, shapeDrawer } from "../style/paint.ts";
import type { Themes } from "../style/themes.ts";
import { checkAligns } from "./checks/aligns.ts";
import { checkColumns } from "./checks/columns.ts";
import { checkEnds } from "./checks/ends.ts";
import { checkGroups } from "./checks/groups.ts";
import { checkLanes } from "./checks/lanes.ts";
import { checkLegend } from "./checks/legend.ts";
import { likeProblems } from "./checks/likes.ts";
import { checkNotes } from "./checks/notes.ts";
import { fixedSizeProblems } from "./checks/sizes.ts";
import { steerProblems } from "./checks/steer.ts";
import { checkSteps } from "./checks/steps.ts";
import { checkStylesheet } from "./checks/stylesheet.ts";
import { checkTexts } from "./checks/texts.ts";
import { checkWalls } from "./checks/walls.ts";

/**
 * The rules a schema cannot state: unique ids across layers, nodes and edges,
 * edges that point at nodes, alignments across layers, and at most two emphases.
 * `index` is the operation index to put on each error.
 */
export function checkIntegrity(d: Diagram, themes: Themes, index = 0): OpError[] {
  // Rules that depend on layers see each node placed by steps in its layer, in the order the column grid gives it
  // there (specs/decisions, "Steps from another node").
  const placed = placeSteps(d).d;
  const layerOf = new Map(placed.layers.flatMap((l) => l.nodes.map((n) => [n.id, l.id] as const)));
  const paint = themes.of(d.stylesheet).paint;
  return [
    ...duplicateIds(d, index),
    ...checkGroups(d, index),
    ...checkSteps(d, index),
    ...checkLanes(placed, index),
    ...checkEnds(placed, index),
    ...checkColumns(d, index),
    ...checkWalls(placed, index),
    ...checkNotes(d, index),
    ...checkTexts(d, index),
    ...likeProblems(d, index),
    ...steerProblems(d, index),
    ...fixedSizeProblems(d, index, paint),
    ...checkStylesheet(d, themes.builtIn, index),
    ...checkLegend(d, index, nodeTypes(paint)),
    ...checkAligns(d, index, layerOf, everyNodeId(d)),
  ];
}

/** Every id the diagram gives, with where it sits and what it names, in the order of the diagram's lists. */
function everyId(d: Diagram): [id: string, where: string, is: string][] {
  const named = <T extends { id: string }>(
    list: readonly T[] | undefined,
    at: string,
    is: string,
  ) => (list ?? []).map((x, i): [string, string, string] => [x.id, `${at}[${i}].id`, is]);
  return [
    ...d.layers.flatMap((l, li): [string, string, string][] => [
      [l.id, `layers[${li}].id`, "layer"],
      ...named(l.nodes, `layers[${li}].nodes`, "node"),
    ]),
    ...named(d.nodes, "nodes", "node"),
    ...named(d.groups, "groups", "group"),
    ...named(d.lanes, "lanes", "lane"),
    ...named(d.columns, "columns", "column"),
    ...named(d.walls, "walls", "wall"),
    ...named(d.texts, "texts", "text"),
    ...named(d.edges, "edges", "edge"),
  ];
}

/** An id given twice, refused where it comes again, with what it first named. */
function duplicateIds(d: Diagram, index: number): OpError[] {
  const errors: OpError[] = [];
  const seen = new Map<string, string>();
  for (const [id, where, is] of everyId(d)) {
    const first = seen.get(id);
    if (first === undefined) seen.set(id, is);
    else
      errors.push({ code: "duplicate-id", index, field: where, found: id, facts: { is: first } });
  }
  return errors;
}

/** The ids of the nodes in the layers, then of those placed by steps. */
const everyNodeId = (d: Diagram): string[] => [
  ...d.layers.flatMap((l) => l.nodes.map((n) => n.id)),
  ...(d.nodes ?? []).map((n) => n.id),
];

/** Validates a parsed file, handed the themes the pipeline read. Returns the diagram, or every error found. */
export function validateDiagram(raw: unknown, themes: Themes): Diagram | OpError[] {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return [
      {
        code: "bad-file",
        index: 0,
        found: show(raw),
        facts: { allowed: ["grafical", "title", "layers", "edges"] },
      },
    ];
  }
  const newer = newerFormat(raw);
  if (newer !== undefined) return [newer];
  const named = (raw as { stylesheet?: unknown }).stylesheet;
  const paint = themes.of(typeof named === "string" ? named : undefined).paint;
  const kinds = unknownKinds(raw, nodeTypes(paint));
  const parsed = diagramSchema.safeParse(raw);
  if (!parsed.success) return [...issuesToErrors(parsed.error.issues, raw, 0), ...kinds];
  if (kinds.length > 0) return kinds;
  const diagram = drawTyped(build(parsed.data), paint);
  const errors = checkIntegrity(diagram, themes);
  return errors.length > 0 ? errors : diagram;
}

/** The diagram with each node whose own type chooses a shape drawn by the type of node the theme gives that shape. */
function drawTyped(diagram: Diagram, paint: Paint): Diagram {
  const drawer = shapeDrawer(paint);
  for (const n of everyNode(diagram)) {
    if (n.type !== undefined) n.kind = drawnKind(diagram, n.type, drawer);
  }
  return diagram;
}

/** The refusal of a file whose format is newer than this engine reads, or nothing. */
function newerFormat(raw: object): OpError | undefined {
  const version = (raw as { grafical?: unknown }).grafical;
  if (typeof version !== "number" || !Number.isInteger(version) || version <= FORMAT_VERSION) {
    return undefined;
  }
  // The file names the version `format` (specs/grafical-file.md).
  return {
    code: "newer-format",
    index: 0,
    field: "format",
    found: String(version),
    facts: { max: FORMAT_VERSION },
  };
}

/**
 * The refusal of each node whose type is no type of node of the theme, in the order of the file's lists, as the schema
 * refuses a value it does not list: the theme, and not the schema, gives the types of node.
 */
function unknownKinds(raw: object, nodes: string[]): OpError[] {
  const errors: OpError[] = [];
  const check = (list: unknown, at: PropertyKey[]) => {
    if (!Array.isArray(list)) return;
    list.forEach((n: unknown, j) => {
      const kind = (n as { kind?: unknown } | null)?.kind;
      if (typeof kind !== "string" || nodes.includes(kind)) return;
      errors.push(badFileChoice(raw, [...at, j, "kind"], nodes, 0));
    });
  };
  const { layers, nodes: placed } = raw as { layers?: unknown; nodes?: unknown };
  if (Array.isArray(layers)) {
    for (const [li, l] of layers.entries()) {
      check((l as { nodes?: unknown } | null)?.nodes, ["layers", li, "nodes"]);
    }
  }
  check(placed, ["nodes"]);
  return errors;
}

/** A diagram from the text of a .grafical file, handed the themes the pipeline read, or the errors that refuse it. */
export function readDiagram(text: string, themes: Themes): Diagram | OpError[] {
  const plain = parseGrafical(text);
  return Array.isArray(plain) ? plain : validateDiagram(plain, themes);
}

/** What a file that holds no diagram holds instead, as the refusal shows it. */
function show(v: unknown): string {
  if (v === null) return "null";
  if (Array.isArray(v)) return "a list";
  return String(v);
}
