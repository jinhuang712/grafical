// Validation of a diagram file (DESIGNS.md, "Every write is checked, and each defect has an owner", "What `grafical` cannot fully read, it refuses", specs/decisions, "Operations over whole-file rewrites").

import type { OpError } from "../core/errors.ts";
import { placeAttached } from "../objects/attached.ts";
import { placeSteps } from "../objects/cells/place-steps.ts";
import {
  builtInType,
  misfits,
  sortOfKind,
  type TypeSort,
  typeAttrsOf,
} from "../objects/classes/type.ts";
import {
  build,
  type Diagram,
  FORMAT_VERSION,
  fileSchema,
  parseLabels,
} from "../objects/diagram.ts";
import { parseGrafical } from "../objects/io.ts";
import { badFileChoice, issuesToErrors } from "../objects/issues.ts";
import { everyNode, freeNodes, nodesIn } from "../objects/places.ts";
import { builtInTypes, typeKinds } from "../theme/paint.ts";
import type { Themes } from "../theme/themes.ts";
import { checkAligns } from "./checks/aligns.ts";
import { checkAttachments } from "./checks/attached.ts";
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
  const layerOf = new Map(
    placed.layers.flatMap((l) => nodesIn(placed, l).map((n) => [n.id, l.id] as const)),
  );
  const paint = themes.of(d.stylesheet).paint;
  return [
    ...duplicateIds(d, index),
    ...checkGroups(d, index),
    ...checkSteps(d, index),
    ...checkAttachments(d, index),
    ...checkLanes(placed, index),
    ...checkEnds(placed, index),
    ...checkColumns(d, index),
    // A wall parts the nodes as they are drawn, attached ones too.
    ...checkWalls(placeAttached(placed), index),
    ...checkNotes(d, index),
    ...checkTexts(d, index),
    ...likeProblems(d, index),
    ...steerProblems(d, index),
    ...fixedSizeProblems(d, index, paint),
    ...checkStylesheet(d, themes.builtIn, index),
    ...checkLegend(d, index, builtInTypes(paint)),
    ...checkAligns(d, index, layerOf, everyNodeId(d)),
  ];
}

/** Every id the diagram gives, with the object it names by its sort and ID, in the order of the diagram's lists. */
function everyId(d: Diagram): [id: string, where: string, is: string][] {
  const named = <T extends { id: string }>(list: readonly T[] | undefined, is: string) =>
    (list ?? []).map((x): [string, string, string] => [x.id, `${is} ${x.id}`, is]);
  return [
    ...d.layers.flatMap((l): [string, string, string][] => [
      [l.id, `layer ${l.id}`, "layer"],
      ...named(nodesIn(d, l), "node"),
    ]),
    ...named(freeNodes(d), "node"),
    ...named(d.groups, "group"),
    ...named(d.lanes, "lane"),
    ...named(d.columns, "column"),
    ...named(d.walls, "wall"),
    ...named(d.texts, "text"),
    ...named(d.edges, "edge"),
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

/** The ids of the nodes in the layers, then of those in no layer. */
const everyNodeId = (d: Diagram): string[] => everyNode(d).map((n) => n.id);

/** Validates a parsed file, handed the themes the pipeline read. Returns the diagram, or every error found. */
export function validateDiagram(raw: unknown, themes: Themes): Diagram | OpError[] {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return [
      {
        code: "bad-file",
        index: 0,
        found: show(raw),
        facts: { allowed: ["format", "title", "layers", "edges"] },
      },
    ];
  }
  const newer = newerFormat(raw);
  if (newer !== undefined) return [newer];
  const named = (raw as { stylesheet?: unknown }).stylesheet;
  const paint = themes.of(typeof named === "string" ? named : undefined).paint;
  const kinds = [
    ...unknownTypes(raw, typeKinds(paint)),
    ...misfitAttributes(raw, typeKinds(paint)),
  ];
  const diagram = built(raw);
  if (Array.isArray(diagram)) return [...diagram, ...kinds];
  if (kinds.length > 0) return kinds;
  const errors = checkIntegrity(diagram, themes);
  return errors.length > 0 ? errors : diagram;
}

/**
 * The diagram a parsed file holds, its labels each checked by the sort it is on, or the errors of every issue the
 * schemas find, in the order of the file's lists and then of its labels.
 */
function built(raw: object): Diagram | OpError[] {
  const parsed = fileSchema.safeParse(raw);
  const labels = parseLabels(raw);
  if (parsed.success && labels.issues.length === 0) return build(parsed.data, labels.labels);
  return issuesToErrors([...(parsed.error?.issues ?? []), ...labels.issues], raw, 0);
}

/** The refusal of a file whose format is newer than this engine reads, or nothing. */
function newerFormat(raw: object): OpError | undefined {
  const version = (raw as { format?: unknown }).format;
  if (typeof version !== "number" || !Number.isInteger(version) || version <= FORMAT_VERSION) {
    return undefined;
  }
  return {
    code: "newer-format",
    index: 0,
    field: "format",
    found: String(version),
    facts: { max: FORMAT_VERSION },
  };
}

/** The lists of a parsed file whose objects have a type, with the sort of each. */
const TYPED_LISTS: readonly [string, TypeSort][] = [
  ["nodes", "node"],
  ["groups", "group"],
  ["edges", "edge"],
];

/**
 * The refusal of each node, group and edge whose type's chain ends at no built-in type of its sort in the theme, in
 * the order of the file's lists, as the schema refuses a value it does not list: the theme, and not the schema, gives
 * the types.
 */
function unknownTypes(raw: object, kinds: Record<TypeSort, string[]>): OpError[] {
  const types = rawTypes(raw);
  return TYPED_LISTS.flatMap(([name, sort]) => {
    const list = (raw as Record<string, unknown>)[name];
    if (!Array.isArray(list)) return [];
    return list.flatMap((o: unknown, k) => {
      const type = (o as { type?: unknown } | null)?.type;
      if (typeof type !== "string" || kinds[sort].includes(builtInType(types, type))) return [];
      return [badFileChoice(raw, [name, k, "type"], kinds[sort], 0)];
    });
  });
}

/**
 * The refusal of each attribute of a type of the file that a type of its sort does not take, such as a head on a type
 * that ends in a built-in type of node, as the schema refuses a key it does not know (DESIGNS.md, "What `grafical`
 * cannot fully read, it refuses").
 */
function misfitAttributes(raw: object, kinds: Record<TypeSort, string[]>): OpError[] {
  const types = rawTypes(raw);
  return types.flatMap((t) => {
    const sort = sortOfKind(builtInType(types, t.id), kinds);
    if (sort === undefined) return [];
    return misfits(t as { [k: string]: unknown }, sort).map(
      (name): OpError => ({
        code: "unknown-field",
        index: 0,
        field: `type ${t.id}.${name}`,
        found: name,
        facts: { allowed: typeAttrsOf(sort) },
      }),
    );
  });
}

/** The types of a parsed file that name their ID and their base, as a type's chain reads them. */
function rawTypes(raw: object): { id: string; base: string }[] {
  const list = (raw as { types?: unknown }).types;
  if (!Array.isArray(list)) return [];
  return list.filter(
    (t): t is { id: string; base: string } =>
      typeof (t as { id?: unknown } | null)?.id === "string" &&
      typeof (t as { base?: unknown }).base === "string",
  );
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
