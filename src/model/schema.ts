// Validation of a diagram file (DESIGNS.md, "Every write is checked, and each defect has an owner", "What `grafical` cannot fully read, it refuses", specs/decisions, "Operations over whole-file rewrites").

import type { OpError } from "../errors.ts";
import { placeSteps } from "../layout/steps.ts";
import { issuesToErrors } from "./issues.ts";
import { likeProblems } from "./like.ts";
import { checkColumns } from "./objects/column.ts";
import {
  build,
  checkStylesheet,
  type Diagram,
  diagramSchema,
  FORMAT_VERSION,
} from "./objects/diagram.ts";
import { steerProblems } from "./objects/edge.ts";
import { checkEnds } from "./objects/ends.ts";
import { checkGroups } from "./objects/group.ts";
import { checkLanes } from "./objects/lane.ts";
import { checkLegend } from "./objects/legend.ts";
import { checkAligns, checkSteps, fixedSizeProblems } from "./objects/node.ts";
import { checkNotes } from "./objects/note.ts";
import { checkTexts } from "./objects/text.ts";
import { checkWalls } from "./objects/wall.ts";

/**
 * The rules a schema cannot state: unique ids across layers, nodes and edges,
 * edges that point at nodes, alignments across layers, and at most two emphases.
 * `index` is the operation index to put on each error.
 */
export function checkIntegrity(d: Diagram, index = 0): OpError[] {
  const errors: OpError[] = [];
  // What each id first names: a layer, node, group, lane or edge.
  const seen = new Map<string, string>();
  const claim = (id: string, where: string, is: string) => {
    const first = seen.get(id);
    if (first !== undefined) {
      errors.push({
        code: "duplicate-id",
        index,
        field: where,
        found: id,
        facts: { is: first },
      });
    } else seen.set(id, is);
  };
  const nodeIds: string[] = [];
  d.layers.forEach((l, li) => {
    claim(l.id, `layers[${li}].id`, "layer");
    l.nodes.forEach((n, ni) => {
      claim(n.id, `layers[${li}].nodes[${ni}].id`, "node");
      nodeIds.push(n.id);
    });
  });
  (d.nodes ?? []).forEach((n, ni) => {
    claim(n.id, `nodes[${ni}].id`, "node");
    nodeIds.push(n.id);
  });
  // Rules that depend on layers see each node placed by steps in its layer (specs/decisions, "Steps from another node").
  const placed = placeSteps(d).d;
  const layerOf = new Map(placed.layers.flatMap((l) => l.nodes.map((n) => [n.id, l.id] as const)));
  (d.groups ?? []).forEach((g, gi) => {
    claim(g.id, `groups[${gi}].id`, "group");
  });
  (d.lanes ?? []).forEach((x, i) => {
    claim(x.id, `lanes[${i}].id`, "lane");
  });
  (d.columns ?? []).forEach((x, i) => {
    claim(x.id, `columns[${i}].id`, "column");
  });
  (d.walls ?? []).forEach((x, i) => {
    claim(x.id, `walls[${i}].id`, "wall");
  });
  (d.texts ?? []).forEach((x, i) => {
    claim(x.id, `texts[${i}].id`, "text");
  });
  d.edges.forEach((e, ei) => {
    claim(e.id, `edges[${ei}].id`, "edge");
  });
  errors.push(...checkGroups(d, index));
  errors.push(...checkSteps(d, index));
  errors.push(...checkLanes(placed, index));
  errors.push(...checkEnds(placed, index));
  errors.push(...checkColumns(d, index));
  errors.push(...checkWalls(placed, index));
  errors.push(...checkNotes(d, index));
  errors.push(...checkTexts(d, index));
  errors.push(...likeProblems(d, index));
  errors.push(...steerProblems(d, index));
  errors.push(...fixedSizeProblems(d, index));
  errors.push(...checkStylesheet(d, index));
  errors.push(...checkLegend(d, index));
  errors.push(...checkAligns(d, index, layerOf, nodeIds));
  return errors;
}

/** Validates a parsed file. Returns the diagram, or every error found. */
export function validateDiagram(raw: unknown): Diagram | OpError[] {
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
  const version = (raw as { grafical?: unknown }).grafical;
  if (typeof version === "number" && Number.isInteger(version) && version > FORMAT_VERSION) {
    return [
      {
        code: "newer-format",
        index: 0,
        // The file names the version `format` (specs/grafical-file.md).
        field: "format",
        found: String(version),
        facts: { max: FORMAT_VERSION },
      },
    ];
  }
  const parsed = diagramSchema.safeParse(raw);
  if (!parsed.success) return issuesToErrors(parsed.error.issues, raw, 0);
  const diagram = build(parsed.data);
  const errors = checkIntegrity(diagram);
  return errors.length > 0 ? errors : diagram;
}

function show(v: unknown): string {
  return v === null ? "null" : Array.isArray(v) ? "a list" : String(v);
}
