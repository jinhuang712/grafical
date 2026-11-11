import type { Facts } from "../../errors.ts";

import type { Diagram } from "../../model/objects/diagram.ts";
import { groupChain } from "../../model/objects/group.ts";
import type { GroupProblem } from "./types.ts";

export function groupConstraints(
  d: Diagram,
  rows: number[][],
  ids: string[],
  row: number[],
  chainOf: string[][],
  succ: number[][],
  reaches: (a: number, b: number) => boolean,
  cls: number[],
  links: number[][],
): GroupProblem[] {
  const problems: GroupProblem[] = [];
  const depth = (g: string) => groupChain(d, g).length;
  const groups = (d.groups ?? [])
    .map((g) => g.id)
    .map((g, k) => ({ g, k }))
    .sort((a, b) => depth(a.g) - depth(b.g) || a.k - b.k)
    .map((x) => x.g);
  const members = new Map<string, number[]>();
  chainOf.forEach((chain, i) => {
    for (const g of chain) {
      if (!groups.includes(g)) continue;
      const list = members.get(g) ?? [];
      list.push(i);
      members.set(g, list);
    }
  });
  const isIn = (i: number, g: string) => chainOf[i]?.includes(g) === true;
  /** Whether one of the two groups sits inside the other. */
  const nested = (a: string, b: string) =>
    groupChain(d, a).includes(b) || groupChain(d, b).includes(a);
  const added: { group: string; edges: [number, number][] }[] = [];
  const addEdge = (a: number, b: number, mine: [number, number][]): boolean => {
    if ((succ[a] ?? []).includes(b)) return true;
    if (reaches(cls[b] as number, cls[a] as number)) return false;
    succ[a]?.push(b);
    mine.push([a, b]);
    return true;
  };
  const undo = (mine: [number, number][]) => {
    for (const [a, b] of mine) {
      const list = succ[a] ?? [];
      const k = list.lastIndexOf(b);
      if (k >= 0) list.splice(k, 1);
    }
  };
  for (const g of groups) {
    const ms = members.get(g) ?? [];
    if (ms.length === 0) continue;
    const r0 = Math.min(...ms.map((i) => row[i] as number));
    const r1 = Math.max(...ms.map((i) => row[i] as number));
    const mine: [number, number][] = [];
    let failed: GroupProblem | undefined;
    // The layers the group's border covers, first and last, that a conflict names.
    const conflict = (at: Facts) =>
      conflictOf(g, { ...at, top: d.layers[r0]?.id ?? "", bottom: d.layers[r1]?.id ?? "" });
    for (let r = r0; r <= r1 && failed === undefined; r++) {
      const list = rows[r] ?? [];
      const at = list.map((i, k) => (isIn(i, g) ? k : -1)).filter((k) => k >= 0);
      if (at.length === 0) {
        // A layer inside the group's span with no member (specs/decisions, "Layers unseen, groups as systems"): the node spans it, so each
        // of its nodes sits wholly left or right of the node, the layer keeping its order.
        const layer = d.layers[r]?.id ?? "";
        const split = gapSplit(list, ms, g, rows, chainOf, links, reaches, cls);
        if (split === undefined) {
          failed = conflict({ layer: layer, nodes: list.map((i) => ids[i] as string) });
          break;
        }
        for (const [k, i] of list.entries()) {
          for (const m of ms) {
            if (k < split ? addEdge(i, m, mine) : addEdge(m, i, mine)) continue;
            failed = conflict({ layer: layer, node: ids[i] as string });
            break;
          }
          if (failed !== undefined) break;
        }
        continue;
      }
      const first = at[0] as number;
      const last = at[at.length - 1] as number;
      const stranger = list.slice(first, last + 1).find((i) => !isIn(i, g));
      if (stranger !== undefined) {
        const layer = d.layers[r]?.id ?? "";
        const s = ids[stranger] as string;
        // Groups nest: the facts name the innermost group whose members the node stands between, and its members
        // nearest the node on either side.
        const at0 = list.indexOf(stranger);
        const span = (h: string): [number, number] | undefined => {
          const k = list.map((i, x) => (isIn(i, h) ? x : -1)).filter((x) => x >= 0);
          return k.length > 0 ? [k[0] as number, k[k.length - 1] as number] : undefined;
        };
        const around = (d.groups ?? [])
          .map((x) => x.id)
          .filter((h) => {
            const sp = span(h);
            return !isIn(stranger, h) && sp !== undefined && sp[0] < at0 && at0 < sp[1];
          })
          .sort((a, b) => groupChain(d, a).length - groupChain(d, b).length);
        const inner = around[around.length - 1] ?? g;
        const members = list.map((i, x) => (isIn(i, inner) ? x : -1)).filter((x) => x >= 0);
        const left = members.filter((x) => x < at0).at(-1) ?? first;
        const right = members.find((x) => x > at0) ?? last;
        const between = [left, right].map((k) => ids[list[k] as number] as string);
        // A text is no node, so the facts name it as a text (specs/decisions, "A text is the picture's own words, and a
        // note is words about one object").
        const stands = (d.texts ?? []).some((t) => t.id === s) ? { text: s } : { node: s };
        failed = {
          code: "group-split",
          group: g,
          node: s,
          found: s,
          facts: { ...stands, layer: layer, group: inner, between },
        };
        break;
      }
      const left = list[first - 1];
      const right = list[last + 1];
      const layer = d.layers[r]?.id ?? "";
      for (const m of ms) {
        if (left !== undefined && !addEdge(left, m, mine)) {
          failed = conflict({ layer: layer, node: ids[left] as string });
          break;
        }
        if (right !== undefined && !addEdge(m, right, mine)) {
          failed = conflict({ layer: layer, node: ids[right] as string });
          break;
        }
      }
    }
    // Groups that share a layer keep the side they have in it.
    for (const other of added) {
      if (failed !== undefined) break;
      if (nested(g, other.group)) continue;
      const os = members.get(other.group) ?? [];
      let side = 0;
      for (const list of rows) {
        const a = list.findIndex((i) => isIn(i, g));
        const b = list.findIndex((i) => isIn(i, other.group));
        if (a >= 0 && b >= 0) {
          side = a < b ? -1 : 1;
          break;
        }
      }
      if (side === 0) continue;
      for (const m of ms) {
        for (const o of os) {
          const ok = side < 0 ? addEdge(m, o, mine) : addEdge(o, m, mine);
          if (!ok && failed === undefined) failed = conflict({ beside: other.group });
        }
      }
    }
    if (failed !== undefined) {
      undo(mine);
      problems.push(failed);
      continue;
    }
    added.push({ group: g, edges: mine });
  }
  return problems;
}

/**
 * Where a layer with no member of a group, inside the group's span, splits around the
 * node: the first `split` nodes go left of it, the rest right. Each node leans toward the
 * side of the group where the nodes it connects to sit, in layers that hold members; a
 * split no constraint forbids that agrees with most leanings wins, and with none,
 * every node goes right. Undefined when no split can hold.
 */
function gapSplit(
  list: number[],
  members: number[],
  g: string,
  rows: number[][],
  chainOf: string[][],
  links: number[][],
  reaches: (a: number, b: number) => boolean,
  cls: number[],
): number | undefined {
  const sideIn = (j: number): number => {
    for (const r of rows) {
      const k = r.indexOf(j);
      if (k < 0) continue;
      const at = r.map((i, x) => (chainOf[i]?.includes(g) ? x : -1)).filter((x) => x >= 0);
      if (at.length === 0 || chainOf[j]?.includes(g)) return 0;
      return k < (at[0] as number) ? -1 : k > (at[at.length - 1] as number) ? 1 : 0;
    }
    return 0;
  };
  const lean = list.map((i) => (links[i] ?? []).reduce((s, j) => s + sideIn(j), 0));
  let best: number | undefined;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (let split = 0; split <= list.length; split++) {
    const ok = list.every((i, k) =>
      members.every((m) =>
        k < split
          ? !reaches(cls[m] as number, cls[i] as number)
          : !reaches(cls[i] as number, cls[m] as number),
      ),
    );
    if (!ok) continue;
    const score = lean.reduce((s, v, k) => s + (k < split ? -v : v), 0);
    if (score > bestScore) {
      bestScore = score;
      best = split;
    }
  }
  return best;
}

/**
 * A node or another group that would lie left of group g's node in one layer and right of it in another: the node
 * covers every layer from its top member to its bottom one, which the facts name (`top`, `bottom`). The facts say
 * where: the layer and the node in it, or the layer whose nodes cannot all stand on one side, or the other group
 * (`beside`).
 */
function conflictOf(g: string, at: Facts): GroupProblem {
  const p: GroupProblem = {
    code: "group-conflict",
    group: g,
    found: at.beside ?? at.node ?? at.layer ?? "",
    facts: { group: g, ...at },
  };
  if (at.node !== undefined) p.node = at.node;
  return p;
}
