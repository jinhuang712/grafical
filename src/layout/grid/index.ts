// The column grid (specs/decisions, "Layers unseen, groups as systems", "Layout computed again on every change"): every node gets a column of one grid shared
// by all layers. Within a layer, columns follow node order. The facts decide the
// columns, deterministically, in four steps:
// 1. Order: each layer's nodes come left to right, each lane that runs as a column
//    takes a block of columns of its own (specs/decisions, "Lanes run one way"), and each group's members fill a
//    block of columns that no other node of the group's layers enters. These are
//    "left of" constraints between nodes.
// 2. Columns: nodes that share a column form a class. Alignment facts join
//    classes first, then nodes placed by steps (specs/decisions, "Steps from another node"): such a node joins the class of
//    the node it steps from at an offset, its steps across, so that a class may span
//    columns. Then edges between layers join their two ends, best edge first,
//    so that the edge becomes one straight vertical edge. An edge that skips layers
//    also reserves its column in the layers it passes, so that it runs through empty
//    space. A join must keep every constraint satisfiable, must not
//    put two nodes of one layer in one column, and must not widen the grid.
// 3. Packing: each class takes the leftmost column its constraints allow.
// 4. Balance: each class then moves, within its room, toward the columns of the
//    nodes it connects to.
// Pure: no measurement and no pixels. place.ts turns columns into x.

import { columnRanks } from "../../model/objects/column.ts";
import type { Diagram } from "../../model/objects/diagram.ts";
import { groupChain } from "../../model/objects/group.ts";
import { laneRanks, laneRun } from "../../model/objects/lane.ts";
import { stepOf } from "../../model/objects/node.ts";
import { wallRun, wallSplit } from "../../model/objects/wall.ts";
import { closest } from "../../model/suggest.ts";
import type { AlignmentProblem } from "../align.ts";
import { groupConstraints } from "./groups.ts";
import { type Cand, cellKey, cellOff, cellRow, cmp, FIRST, SLACK } from "./shared.ts";
import { balance, pack } from "./solve.ts";
import type { Grid, StepProblem } from "./types.ts";

export function buildGrid(d: Diagram): Grid {
  // Nodes in row-major order. A repeated id keeps its first place.
  const ids: string[] = [];
  const row: number[] = [];
  const ord: number[] = [];
  const index = new Map<string, number>();
  const rows: number[][] = [];
  d.layers.forEach((l, r) => {
    const list: number[] = [];
    for (const n of l.nodes) {
      if (index.has(n.id)) continue;
      const i = ids.length;
      index.set(n.id, i);
      ids.push(n.id);
      row.push(r);
      ord.push(list.length);
      list.push(i);
    }
    rows.push(list);
  });
  const N = ids.length;
  // Each node's offset from its class's column: 0 but for nodes placed by steps (specs/decisions, "Steps from another node").
  const off: number[] = new Array<number>(N).fill(0);
  // The groups around each node, innermost first (specs/decisions, "Every layered diagram type").
  const chainOf: string[][] = Array.from({ length: N }, () => []);
  const alignOf: (string | undefined)[] = [];
  // Nodes placed by steps, in layer order: the node, the node it steps from, its steps across.
  const steps: { s: number; a: number; dx: number }[] = [];
  for (const l of d.layers) {
    for (const n of l.nodes) {
      const i = index.get(n.id);
      if (i === undefined || (chainOf[i] ?? []).length > 0 || alignOf[i] !== undefined) continue;
      chainOf[i] = groupChain(d, n.group);
      alignOf[i] = n.align;
      const a = n.from === undefined ? undefined : index.get(n.from);
      if (a !== undefined && a !== i && !steps.some((x) => x.s === i)) {
        steps.push({ s: i, a, dx: stepOf(n).dx });
      }
    }
  }
  /** The outermost group around a node. */
  const outerOf = (i: number): string | undefined => chainOf[i]?.[(chainOf[i]?.length ?? 0) - 1];

  // The nodes each node connects to, in any layer.
  const links: number[][] = Array.from({ length: N }, () => []);
  for (const e of d.edges) {
    const u = index.get(e.from);
    const v = index.get(e.to);
    if (u === undefined || v === undefined || u === v) continue;
    links[u]?.push(v);
    links[v]?.push(u);
  }

  // Step 1: "left of" constraints, as node-level edges.
  const succ: number[][] = Array.from({ length: N }, () => []);
  for (const list of rows) {
    for (let k = 1; k < list.length; k++) succ[list[k - 1] as number]?.push(list[k] as number);
  }
  // Column lanes: every node of a lane, in any layer, lies left of every node of the
  // next lane. Layers are already in lane order (layout sorts them), so no cycle forms.
  if (laneRun(d) === "columns") {
    const ranks = laneRanks(d);
    const byRank = new Map<number, number[]>();
    for (let i = 0; i < N; i++) {
      const r = ranks.get(ids[i] as string) ?? 0;
      byRank.set(r, [...(byRank.get(r) ?? []), i]);
    }
    const order = [...byRank.keys()].sort((a, b) => a - b);
    for (let k = 1; k < order.length; k++) {
      for (const a of byRank.get(order[k - 1] as number) ?? []) {
        for (const b of byRank.get(order[k] as number) ?? []) {
          if (!(succ[a] ?? []).includes(b)) succ[a]?.push(b);
        }
      }
    }
  }
  const cls = Array.from({ length: N }, (_, i) => i);
  let stamp = 0;
  const seen = new Int32Array(N);
  /** Does any node of class a reach class b through the constraints? */
  const reaches = (a: number, b: number): boolean => {
    stamp++;
    const stack: number[] = [];
    for (let i = 0; i < N; i++) {
      if (cls[i] === a) {
        stack.push(i);
        seen[i] = stamp;
      }
    }
    while (stack.length > 0) {
      const i = stack.pop() as number;
      for (const j of succ[i] ?? []) {
        if (cls[j] === b) return true;
        if (seen[j] === stamp) continue;
        // A node reached means its whole class is reached.
        const c = cls[j] as number;
        for (let k = 0; k < N; k++) {
          if (cls[k] === c && seen[k] !== stamp) {
            seen[k] = stamp;
            stack.push(k);
          }
        }
      }
    }
    return false;
  };

  const groupProblems = groupConstraints(d, rows, ids, row, chainOf, succ, reaches, cls, links);
  // Columns (specs/decisions, "Columns beside layers"): every node of a column lies left of every node of a later column, in
  // every layer. Layers are already in column order, so only another fact can contradict it:
  // the first pair that cannot hold is refused.
  const ranks = columnRanks(d);
  if (ranks.size > 0) {
    const rankOf = new Map(
      d.layers.flatMap((l) =>
        l.nodes.flatMap((n) => {
          const r = n.column === undefined ? undefined : ranks.get(n.column);
          return r === undefined ? [] : [[n.id, r] as const];
        }),
      ),
    );
    let clash: [string, string] | undefined;
    for (const [a, ra] of rankOf) {
      for (const [b, rb] of rankOf) {
        const i = index.get(a);
        const j = index.get(b);
        if (rb <= ra || i === undefined || j === undefined || (succ[i] ?? []).includes(j)) continue;
        if (reaches(cls[j] as number, cls[i] as number)) {
          clash ??= [a, b];
          continue;
        }
        succ[i]?.push(j);
      }
    }
    if (clash !== undefined) {
      const column = d.layers.flatMap((l) => l.nodes).find((n) => n.id === clash[0])?.column ?? "";
      groupProblems.push({
        code: "column-order",
        group: column,
        found: clash[0],
        facts: { nodes: clash },
      });
    }
  }
  // Walls up and down (specs/decisions, "Walls as space"): every node left of a wall, in the layers it spans, lies left
  // of every node right of it, so that the wall's space can run between their columns.
  for (const w of d.walls ?? []) {
    const way = wallRun(d, w);
    const split = way?.run === "beside" ? wallSplit(d, way) : undefined;
    if (split === undefined || "layer" in split) continue;
    let clash: string[] | undefined;
    for (const a of split.left) {
      for (const b of split.right) {
        const i = index.get(a);
        const j = index.get(b);
        if (i === undefined || j === undefined || (succ[i] ?? []).includes(j)) continue;
        if (reaches(cls[j] as number, cls[i] as number)) {
          clash ??= [a, b];
          continue;
        }
        succ[i]?.push(j);
      }
    }
    if (clash !== undefined) {
      groupProblems.push({
        code: "wall-sides",
        group: w.id,
        found: w.id,
        facts: { wall: w.id, nodes: clash },
      });
    }
  }

  // Classes: members' cells, and reserved cells (cellKey).
  const cellsOf = (c: number, shift = 0): Set<number> => {
    const s = new Set<number>();
    for (let i = 0; i < N; i++) {
      if (cls[i] === c) s.add(cellKey(row[i] as number, (off[i] as number) + shift));
    }
    return s;
  };
  const reservedOf = new Map<number, Set<number>>();

  /** Joins b's class to a's, b in a's column. Within a class that spans columns, b's offset follows a's. */
  const tryJoin = (a: number, b: number): "joined" | "same" | "clash" => {
    const ca = cls[a] as number;
    const cb = cls[b] as number;
    if (ca === cb) return off[a] === off[b] ? "same" : "clash";
    const shift = (off[a] as number) - (off[b] as number);
    const ra = cellsOf(ca);
    const rb = cellsOf(cb, shift);
    for (const r of ra) if (rb.has(r)) return "clash";
    const res = new Set([
      ...(reservedOf.get(ca) ?? []),
      ...[...(reservedOf.get(cb) ?? [])].map((x) => x + shift),
    ]);
    for (const r of res) if (ra.has(r) || rb.has(r)) return "clash";
    if (reaches(ca, cb) || reaches(cb, ca)) return "clash";
    for (let i = 0; i < N; i++) {
      if (cls[i] !== cb) continue;
      cls[i] = ca;
      off[i] = (off[i] as number) + shift;
    }
    reservedOf.delete(cb);
    if (res.size > 0) reservedOf.set(ca, res);
    return "joined";
  };

  /**
   * The nodes in the way of joining b's class to a's, which tryJoin found to clash: those of b's column that would
   * stand in a cell of a's, or else those the order of the layers puts between the two columns, by the first chain of
   * "left of" and alignment from one to the other. None for a clash of offsets or of reserved cells.
   */
  const inTheWay = (a: number, b: number): string[] => {
    const ca = cls[a] as number;
    const cb = cls[b] as number;
    if (ca === cb) return [];
    const shift = (off[a] as number) - (off[b] as number);
    const cells = cellsOf(ca);
    const taken = ids.filter(
      (_, k) => cls[k] === cb && cells.has(cellKey(row[k] as number, (off[k] as number) + shift)),
    );
    if (taken.length > 0) return taken;
    const chain = (from: number, to: number): string[] => {
      const parent = new Map<number, number>();
      const queue: number[] = [];
      for (let k = 0; k < N; k++) {
        if (cls[k] !== from) continue;
        parent.set(k, -1);
        queue.push(k);
      }
      for (let q = 0; q < queue.length; q++) {
        const k = queue[q] as number;
        for (const x of succ[k] ?? []) {
          if (parent.has(x)) continue;
          parent.set(x, k);
          if (cls[x] === to) {
            const path: string[] = [];
            for (
              let y = parent.get(x) as number;
              y >= 0 && cls[y] !== from;
              y = parent.get(y) as number
            )
              path.unshift(ids[y] as string);
            return path;
          }
          // A node reached means its whole column is reached, through its alignments.
          for (let z = 0; z < N; z++) {
            if (z === x || cls[z] !== cls[x] || parent.has(z)) continue;
            parent.set(z, x);
            queue.push(z);
          }
          queue.push(x);
        }
      }
      return [];
    };
    const forward = chain(ca, cb);
    return forward.length > 0 ? forward : chain(cb, ca);
  };

  // Step 2a: alignment facts are joins that must hold.
  const alignProblems: AlignmentProblem[] = [];
  for (let i = 0; i < N; i++) {
    const t = alignOf[i];
    if (t === undefined) continue;
    const id = ids[i] as string;
    const j = index.get(t);
    if (t === id) {
      alignProblems.push({
        code: "self-alignment",
        node: id,
        target: t,
        found: t,
        facts: { node: id },
      });
    } else if (j === undefined) {
      alignProblems.push({
        code: "unknown-node",
        node: id,
        target: t,
        found: t,
        facts: { node: id, near: closest(t, ids) },
      });
    } else if (row[j] === row[i]) {
      alignProblems.push({
        code: "same-layer",
        node: id,
        target: t,
        found: t,
        facts: { node: id, layer: d.layers[row[i] as number]?.id ?? "" },
      });
    } else if (tryJoin(i, j) === "clash") {
      const layer = d.layers[row[i] as number]?.id ?? "";
      const way = inTheWay(i, j);
      alignProblems.push({
        code: "alignment-conflict",
        node: id,
        target: t,
        found: t,
        facts: { node: id, layer: layer, ...(way.length > 0 ? { nodes: way } : {}) },
      });
    }
  }

  // Step 2a, nodes placed by steps (specs/decisions, "Steps from another node"): each joins the class of the node it steps from,
  // its steps across right of it, the node stepped from first. The join must hold.
  const stepProblems: StepProblem[] = [];
  {
    const left = new Set(steps.map((x) => x.s));
    const order: typeof steps = [];
    for (let grew = true; grew; ) {
      grew = false;
      for (const x of steps) {
        if (!left.has(x.s) || left.has(x.a)) continue;
        order.push(x);
        left.delete(x.s);
        grew = true;
      }
    }
    for (const { s, a, dx } of order) {
      const block = stepJoin(a, s, dx);
      if (block === undefined) continue;
      stepProblems.push({
        code: "step-blocked",
        node: ids[s] as string,
        found: ids[s] as string,
        facts: { node: ids[block] as string, layer: d.layers[row[s] as number]?.id ?? "" },
      });
    }
  }

  /**
   * Joins node s to the class of node a, k columns right of it, or names the node in the way:
   * one of a's class in the cell, or a neighbour of s in its layer when the constraints
   * cannot hold. Classes that the join puts both left and right of a's class have their
   * place fixed by it: they join it, each where the constraints put it first.
   */
  function stepJoin(a: number, s: number, k: number): number | undefined {
    const ca = cls[a] as number;
    const cs = cls[s] as number;
    const list = rows[row[s] as number] ?? [];
    const at = list.indexOf(s);
    const near = k >= 0 ? [list[at - 1], list[at + 1]] : [list[at + 1], list[at - 1]];
    const neighbour = near.find((x) => x !== undefined) ?? a;
    if (ca === cs) return (off[s] as number) - (off[a] as number) === k ? undefined : neighbour;
    const shift = (off[a] as number) + k - (off[s] as number);
    const own = new Map<number, number>();
    for (let i = 0; i < N; i++) {
      if (cls[i] === ca) own.set(cellKey(row[i] as number, off[i] as number), i);
    }
    for (let i = 0; i < N; i++) {
      if (cls[i] !== cs) continue;
      const hit = own.get(cellKey(row[i] as number, (off[i] as number) + shift));
      if (hit !== undefined) return hit;
    }
    const savedCls = [...cls];
    const savedOff = [...off];
    const restore = () => {
      cls.splice(0, N, ...savedCls);
      off.splice(0, N, ...savedOff);
    };
    for (let i = 0; i < N; i++) {
      if (cls[i] !== cs) continue;
      cls[i] = ca;
      off[i] = (off[i] as number) + shift;
    }
    // The classes on a cycle through a's class: reached from it, and reaching it.
    const outs = new Map<number, Set<number>>();
    const ins = new Map<number, Set<number>>();
    for (let i = 0; i < N; i++) {
      for (const j of succ[i] ?? []) {
        const p = cls[i] as number;
        const q = cls[j] as number;
        if (p === q) continue;
        outs.set(p, (outs.get(p) ?? new Set()).add(q));
        ins.set(q, (ins.get(q) ?? new Set()).add(p));
      }
    }
    const reach = (next: Map<number, Set<number>>): Set<number> => {
      const seen = new Set([ca]);
      const stack = [ca];
      while (stack.length > 0) {
        for (const q of next.get(stack.pop() as number) ?? []) {
          if (seen.has(q)) continue;
          seen.add(q);
          stack.push(q);
        }
      }
      return seen;
    };
    const back = reach(ins);
    const ring = [...reach(outs)].filter((c) => back.has(c));
    // The least columns that keep every constraint among them, from 0.
    const p = new Map(ring.map((c) => [c, 0]));
    let settled = false;
    for (let round = 0; round <= ring.length && !settled; round++) {
      settled = true;
      for (let i = 0; i < N; i++) {
        const pi = p.get(cls[i] as number);
        if (pi === undefined) continue;
        for (const j of succ[i] ?? []) {
          const cj = cls[j] as number;
          const pj = p.get(cj);
          if (pj === undefined) continue;
          const want = pi + (off[i] as number) - (off[j] as number) + 1;
          if (want <= pj) continue;
          p.set(cj, want);
          settled = false;
        }
      }
    }
    if (!settled) {
      restore();
      return neighbour;
    }
    const base = p.get(ca) as number;
    const taken = new Map<number, number>();
    for (let i = 0; i < N; i++) {
      const pi = p.get(cls[i] as number);
      if (pi === undefined) continue;
      const o = (off[i] as number) + pi - base;
      const key = cellKey(row[i] as number, o);
      const other = taken.get(key);
      if (other !== undefined) {
        restore();
        return other === s ? i : other;
      }
      taken.set(key, i);
    }
    for (let i = 0; i < N; i++) {
      const pi = p.get(cls[i] as number);
      if (pi === undefined) continue;
      off[i] = (off[i] as number) + pi - base;
      cls[i] = ca;
    }
    return undefined;
  }

  /**
   * Keeps the column of node a's class empty in these layers, for a straight edge
   * through them. Each node of those layers takes the side its edges pull it to:
   * the median column of the nodes it connects to, or its own column if it has
   * none; the right side on a tie. Fails if a node of the class is in one of the
   * layers, or the sides cannot hold.
   */
  const reserveRows = (a: number, rs: number[], added: [number, number][]): boolean => {
    const c = cls[a] as number;
    const own = cellsOf(c);
    const cells = rs.map((r) => cellKey(r, off[a] as number));
    if (cells.some((x) => own.has(x))) return false;
    const packed = pack(N, cls, row, off, succ, reservedOf).col;
    const colOf = (x: number) => (packed.get(cls[x] as number) ?? 0) + (off[x] as number);
    const at = colOf(a);
    const pull = (x: number) => {
      const cs = (links[x] ?? []).map(colOf).sort((p, q) => p - q);
      if (cs.length === 0) return colOf(x);
      return (
        ((cs[Math.floor((cs.length - 1) / 2)] ?? 0) + (cs[Math.floor(cs.length / 2)] ?? 0)) / 2
      );
    };
    const before = (p: number, q: number): boolean => {
      if ((succ[p] ?? []).includes(q)) return true;
      if (reaches(cls[q] as number, cls[p] as number)) return false;
      succ[p]?.push(q);
      added.push([p, q]);
      return true;
    };
    for (const r of rs) {
      // The layer splits once: the nodes before the split go left of the column.
      // Splits are tried from the one that puts fewest nodes on the wrong side.
      const list = rows[r] ?? [];
      const packedSplit = list.filter((x) => colOf(x) < at).length;
      const splits = Array.from({ length: list.length + 1 }, (_, k) => ({
        k,
        wrong: list.filter((x, i) => i < k !== pull(x) < at).length,
      })).sort(
        (p, q) =>
          p.wrong - q.wrong ||
          Math.abs(p.k - packedSplit) - Math.abs(q.k - packedSplit) ||
          p.k - q.k,
      );
      let held = false;
      for (const { k } of splits) {
        const mark = added.length;
        const left = list[k - 1];
        const right = list[k];
        if ((left === undefined || before(left, a)) && (right === undefined || before(a, right))) {
          held = true;
          break;
        }
        for (const [p, q] of added.splice(mark)) {
          const l = succ[p] ?? [];
          l.splice(l.lastIndexOf(q), 1);
        }
      }
      if (!held) return false;
    }
    reservedOf.set(c, new Set([...(reservedOf.get(c) ?? []), ...cells]));
    return true;
  };

  // A node outside every group that two or more groups use is where they meet,
  // like the shared store between a write side and a read side. It is not lined
  // up under either, and balance puts it between them.
  const shared = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (outerOf(i) !== undefined) continue;
    const gs = new Set<string>();
    for (const j of links[i] ?? []) {
      const g = outerOf(j);
      if (g !== undefined) gs.add(g);
    }
    if (gs.size >= 2) shared[i] = 1;
  }
  // It takes a column of its own between the leftmost and the rightmost group it
  // joins: right of every member of the one, left of every member of the other.
  // Sides come from the order so far; constraints that would make a cycle are dropped.
  {
    const packed0 = pack(N, cls, row, off, succ, reservedOf).col;
    const colOf = (i: number) => (packed0.get(cls[i] as number) ?? 0) + (off[i] as number);
    const membersOf = new Map<string, number[]>();
    for (let i = 0; i < N; i++) {
      const g = outerOf(i);
      if (g === undefined) continue;
      const list = membersOf.get(g) ?? [];
      list.push(i);
      membersOf.set(g, list);
    }
    const mean = (g: string) => {
      const ms = membersOf.get(g) ?? [];
      return ms.reduce((t, m) => t + colOf(m), 0) / Math.max(1, ms.length);
    };
    for (let i = 0; i < N; i++) {
      if (shared[i] === 0) continue;
      const gs = [...new Set((links[i] ?? []).map((j) => outerOf(j)))]
        .filter((g): g is string => g !== undefined)
        .sort((a, b) => mean(a) - mean(b) || cmp(a, b));
      const mine: [number, number][] = [];
      const add = (a: number, b: number): boolean => {
        if ((succ[a] ?? []).includes(b)) return true;
        if (reaches(cls[b] as number, cls[a] as number)) return false;
        succ[a]?.push(b);
        mine.push([a, b]);
        return true;
      };
      const ok =
        (membersOf.get(gs[0] as string) ?? []).every((m) => add(m, i)) &&
        (membersOf.get(gs[gs.length - 1] as string) ?? []).every((m) => add(i, m));
      if (ok) continue;
      for (const [a, b] of mine) {
        const list = succ[a] ?? [];
        list.splice(list.lastIndexOf(b), 1);
      }
    }
  }

  // Step 2b: edges, best first.
  const maxRow = Math.max(0, ...rows.map((l) => l.length));
  const limit = Math.max(maxRow, pack(N, cls, row, off, succ, reservedOf).columns) + SLACK;
  const partners = new Map<string, number[]>();
  const edgeKey = (a: number, r: number) => `${a}:${r}`;
  const pairs: { u: number; v: number; key: string }[] = [];
  const sorted = [...d.edges].sort((x, y) => cmp(x.id, y.id));
  for (const e of sorted) {
    const u = index.get(e.from);
    const v = index.get(e.to);
    if (u === undefined || v === undefined || u === v || row[u] === row[v]) continue;
    pairs.push({ u, v, key: e.id });
    for (const [a, b] of [
      [u, v],
      [v, u],
    ] as const) {
      const k = edgeKey(a, row[b] as number);
      const list = partners.get(k);
      if (list === undefined) partners.set(k, [b]);
      else if (!list.includes(b)) list.push(b);
    }
  }
  // An edge stated straight takes its column before any other (specs/decisions, "An edge is steered by facts and never by coordinates").
  const first = new Set(
    d.edges
      .filter((e) => e.straight === true)
      .flatMap((e) => [`${e.from}|${e.to}`, `${e.to}|${e.from}`]),
  );
  const joinable = pairs.filter(({ u, v }) => shared[u] === 0 && shared[v] === 0);
  const cands: Cand[] = joinable.map(({ u, v, key }) => {
    const span = Math.abs((row[u] as number) - (row[v] as number));
    let score = span === 1 ? 10 : Math.max(1, 6 - span);
    for (const [a, b] of [
      [u, v],
      [v, u],
    ] as const) {
      const list = [...(partners.get(edgeKey(a, row[b] as number)) ?? [])].sort(
        (x, y) => (ord[x] as number) - (ord[y] as number),
      );
      if (list.length === 1) score += 4;
      if (list[Math.floor((list.length - 1) / 2)] === b) score += 2;
    }
    if (first.has(`${ids[u]}|${ids[v]}`)) score += FIRST;
    return { u, v, score, key };
  });
  // A node with a straight edge above it (up) or below it (down).
  const up = new Uint8Array(N);
  const down = new Uint8Array(N);
  const live = [...cands];
  while (live.length > 0) {
    let best = -1;
    let bestScore = Number.NEGATIVE_INFINITY;
    live.forEach((c, k) => {
      const [hi, lo] = (row[c.u] as number) < (row[c.v] as number) ? [c.u, c.v] : [c.v, c.u];
      const s = c.score + (up[hi] ? 3 : 0) + (down[lo] ? 3 : 0);
      if (s > bestScore) {
        best = k;
        bestScore = s;
      }
    });
    const c = live.splice(best, 1)[0] as Cand;
    const [hi, lo] = (row[c.u] as number) < (row[c.v] as number) ? [c.u, c.v] : [c.v, c.u];
    const reserve: number[] = [];
    for (let r = (row[hi] as number) + 1; r < (row[lo] as number); r++) reserve.push(r);
    const saved = [...cls];
    const savedOff = [...off];
    const savedRes = new Map([...reservedOf].map(([k, v]) => [k, new Set(v)]));
    const added: [number, number][] = [];
    const restore = () => {
      cls.splice(0, N, ...saved);
      off.splice(0, N, ...savedOff);
      reservedOf.clear();
      for (const [k, v] of savedRes) reservedOf.set(k, v);
      for (const [a, b] of added) {
        const list = succ[a] ?? [];
        list.splice(list.lastIndexOf(b), 1);
      }
    };
    const res = tryJoin(hi, lo);
    if (res === "clash" || (res === "same" && reserve.length === 0)) continue;
    if (reserve.length > 0 && !reserveRows(hi, reserve, added)) {
      restore();
      continue;
    }
    if (pack(N, cls, row, off, succ, reservedOf).columns > limit) {
      restore();
      continue;
    }
    down[hi] = 1;
    up[lo] = 1;
  }

  // Steps 3 and 4.
  const packed = pack(N, cls, row, off, succ, reservedOf);
  const colOfClass = packed.col;
  balance(N, cls, row, off, succ, reservedOf, colOfClass, pairs, packed.columns, shared);

  // Columns in use, renumbered from 0. A class that spans columns, for steps, keeps the
  // columns between its nodes, so that a step stays one column.
  const nodeCol = (i: number) => (colOfClass.get(cls[i] as number) ?? 0) + (off[i] as number);
  const inUse = new Set<number>();
  for (let i = 0; i < N; i++) inUse.add(nodeCol(i));
  for (const c of new Set(cls)) {
    const os = cls.flatMap((x, i) => (x === c ? [off[i] as number] : []));
    const at = colOfClass.get(c) ?? 0;
    for (let o = Math.min(...os) + 1; o < Math.max(...os); o++) inUse.add(at + o);
  }
  const used = [...inUse].sort((a, b) => a - b);
  const renum = new Map(used.map((c, i) => [c, i]));
  const col = new Map<string, number>();
  for (let i = 0; i < N; i++) col.set(ids[i] as string, renum.get(nodeCol(i)) ?? 0);
  const reserved = new Map<number, Set<number>>();
  for (const [c, res] of reservedOf) {
    for (const key of res) {
      const k = renum.get((colOfClass.get(c) ?? 0) + cellOff(key));
      if (k === undefined) continue;
      const set = reserved.get(k) ?? new Set<number>();
      set.add(cellRow(key));
      reserved.set(k, set);
    }
  }
  const sharedIds = new Set<string>();
  for (let i = 0; i < N; i++) if (shared[i] === 1) sharedIds.add(ids[i] as string);
  return {
    col,
    columns: used.length,
    reserved,
    alignProblems,
    groupProblems,
    stepProblems,
    shared: sharedIds,
  };
}

/**
 * Group constraints: in each layer of a group's layers, its members are one block,
 * the nodes left of the block come before every member, and the nodes right of it
 * after every member. A group's members are its inner groups' nodes too, and the
 * outer groups come first (specs/decisions, "Every layered diagram type"). Groups that share layers, neither inside the other,
 * keep their side of each other. A group whose constraints cannot hold with the
 * ones before it is reported, and its constraints are left out.
 */

export type { Grid, GroupCode, GroupProblem, StepProblem } from "./types.ts";
