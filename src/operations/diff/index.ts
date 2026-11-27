// The difference between two diagrams, as operations (specs/decisions, "Git as the history", "One command is one
// write, and running it twice changes nothing"). Applied to `before` one after another, each a write of its own, the
// operations give `after`, file for file. Each is placed so that it leaves a diagram the model accepts where an order
// can; a picture in between may still draw wrong, and that write refuses it, as the owner expects. Each fact that
// changed is said as the command that makes it. Pure.
//
// The order keeps every step valid and drawn as close to the end as it can be: the diagram's settings, types and
// styles, and the styles of what stays; edges that go; alignments of nodes that wait, then nodes, groups and lanes
// that go; members leave lanes, columns and groups where staying would block a move; layers, then nodes, in their new
// places; layers that go; the nodes' own facts; groups, lanes and columns, and who joins them; alignments; the edges
// that come, each made as it ends up, and their labels and numbers once every edge is drawn; walls and notes; last who
// follows whose look and the types and styles that went. Groups, lanes and edges keep creation order in the file, and
// an operation can only append one, so the ones that the new order puts out of step are removed and added again.

import type { Diagram } from "../../objects/diagram.ts";
import type { Op } from "../ops.ts";
import { nodesAttach } from "./attach.ts";
import { columnsGo, columnsJoin, columnsSay } from "./column.ts";
import { type Ctx, makeContext } from "./context.ts";
import { diagramCreated, diagramSettings, diagramStyled } from "./diagram.ts";
import { edgesCome, edgesGo } from "./edge.ts";
import { groupsGo, groupsJoin, groupsLeave, groupsSay } from "./group.ts";
import { labelsSay } from "./label.ts";
import { lanesJoin, lanesLeave, lanesMove, lanesSay } from "./lane.ts";
import { layersGo, layersMove, layersSay } from "./layer.ts";
import { legendGoes, legendSays } from "./legend.ts";
import { likesSay } from "./like.ts";
import { membersLeave, membersOf } from "./members.ts";
import { alignsClear, nodesFacts, nodesGo, nodesPlace, nodesWait } from "./node.ts";
import { notesCome, notesGo } from "./note.ts";
import { stylesGo, stylesKept, stylesOrder, stylesSet } from "./style.ts";
import { textsGo, textsSay } from "./text.ts";
import { typesGo, typesSet } from "./type.ts";
import { wallsCome, wallsGo } from "./wall.ts";

/** The diagram's settings, types and styles, and the styles of what stays, with what they would block gone first. */
function settingsSay(cx: Ctx): void {
  legendGoes(cx);
  // 1. Diagram settings.
  diagramSettings(cx);
  wallsGo(cx);
  notesGo(cx);
  typesSet(cx);
  stylesSet(cx);
  stylesOrder(cx);
  legendSays(cx);
  diagramStyled(cx);
  stylesKept(cx);
}

/** What goes: edges, texts, then nodes, groups and columns, with the nodes that wait and the alignments a move would break. */
function clearWay(cx: Ctx): void {
  // 2. Edges that go.
  edgesGo(cx);
  textsGo(cx);
  nodesWait(cx);
  // 3. Nodes, groups and lanes that go. Their edges went above.
  nodesGo(cx);
  groupsGo(cx);
  columnsGo(cx);
  alignsClear(cx);
}

/** Members leave where staying would block a move; then layers and nodes take their new places, and empty layers go. */
function placeAll(cx: Ctx): void {
  // 4. Layers in their new order. A layer added inside a layer lane joins it.
  groupsLeave(cx);
  lanesLeave(cx);
  layersMove(cx);
  layersSay(cx);
  // 5. Nodes in their new layers and places.
  nodesPlace(cx);
  nodesAttach(cx);
  // 6. Layers that go, now empty.
  layersGo(cx);
}

/** The nodes' own facts, then groups, lanes and columns and who joins them, then the alignments. */
function membershipsSay(cx: Ctx): void {
  // 7. The nodes' own facts. Accents go before others come, to stay within the limit.
  nodesFacts(cx);
  // 8. Groups and lanes, then who is in them: everyone leaves first, so that lanes
  // can change the way they run.
  groupsSay(cx);
  lanesSay(cx);
  lanesMove(cx);
  const m = membersOf(cx);
  membersLeave(m);
  columnsSay(cx);
  columnsJoin(cx, m);
  groupsJoin(cx, m);
  lanesJoin(cx, m);
  // Alignments and the first nodes to stand out, once memberships have put every layer in its order: a lane or a
  // column orders a layer on every write, so an alignment set earlier may not hold yet.
  cx.ops.push(...cx.ons);
}

/** The commands that turn `before` into `after`. With no `before`, they build `after` from nothing. */
function diffOps(before: Diagram | null, after: Diagram): Op[] {
  if (before === null) {
    const { created, empty } = diagramCreated(after);
    return [created, ...diffOps(empty, after)];
  }
  const cx = makeContext(before, after);
  settingsSay(cx);
  clearWay(cx);
  placeAll(cx);
  membershipsSay(cx);
  labelsSay(cx);
  // 9. Edges that come, each made as it ends up, and the facts of the edges that stay. Their weights come last.
  edgesCome(cx);
  wallsCome(cx);
  notesCome(cx);
  textsSay(cx);
  // 10. Who follows whose look, then the types and styles that went.
  likesSay(cx);
  typesGo(cx);
  stylesGo(cx);
  return cx.ops;
}

/**
 * Two commands in a row that set different attributes of the same objects, said as one: a node made and then marking
 * a style is one `node --set`. A command that places or moves is never joined to the one before it.
 */
function joinedSets(ops: Op[]): Op[] {
  const out: Op[] = [];
  for (const op of ops) {
    const last = out[out.length - 1] as Record<string, unknown> | undefined;
    const cur = op as Record<string, unknown>;
    const fields = (o: Record<string, unknown>) =>
      Object.keys(o).filter((k) => k !== "op" && k !== "ids");
    const sameIds = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
    if (
      last !== undefined &&
      last.op === cur.op &&
      String(cur.op).endsWith(".set") &&
      cur.op !== "diagram.set" &&
      sameIds(last.ids, cur.ids) &&
      fields(cur).every((k) => !(k in last)) &&
      !["first", "last", "before", "after", "layer", "attach"].some((k) => k in cur)
    ) {
      Object.assign(last, cur);
      continue;
    }
    out.push({ ...op });
  }
  return out;
}
/** The commands that turn `before` into `after`. With no `before`, they build `after` from nothing. */
export function diffDiagrams(before: Diagram | null, after: Diagram): Op[] {
  return joinedSets(diffOps(before, after));
}
