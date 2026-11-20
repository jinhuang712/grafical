import { cellKey } from "./shared.ts";
import { type Packed, pack } from "./solve.ts";

/** What a try that fails puts back: the classes, offsets and reserved cells as they were. */
export interface Snapshot {
  cls: number[];
  off: number[];
  reserved: Map<number, Set<number>>;
}

/** How joining one node's class to another's ends. */
export type JoinResult = "joined" | "same" | "clash";

/**
 * The grid while it is built. Nodes that share a column form a class; each node has an
 * offset from its class's column, 0 but for nodes placed by steps (specs/decisions, "Steps
 * from another node"). The "left of" constraints run between nodes, and a class may keep
 * cells empty for an edge that runs through them (cellKey).
 */
export class Classes {
  readonly n: number;
  readonly row: readonly number[];
  /** The class of each node. */
  readonly cls: number[];
  /** Each node's offset from its class's column. */
  readonly off: number[];
  /** The nodes each node lies left of. */
  readonly succ: number[][];
  /** The cells each class keeps empty. */
  readonly reservedOf = new Map<number, Set<number>>();
  private stamp = 0;
  private readonly seen: Int32Array;

  constructor(row: readonly number[]) {
    this.n = row.length;
    this.row = row;
    this.cls = Array.from({ length: this.n }, (_, i) => i);
    this.off = new Array<number>(this.n).fill(0);
    this.succ = Array.from({ length: this.n }, () => []);
    this.seen = new Int32Array(this.n);
  }

  /** The class of node i. */
  classOf(i: number): number {
    return this.cls[i] as number;
  }

  /** The offset of node i from its class's column. */
  offOf(i: number): number {
    return this.off[i] as number;
  }

  /** The nodes node i lies left of. */
  after(i: number): number[] {
    return this.succ[i] ?? [];
  }

  /** The column of node i, given the column of each class. */
  nodeCol(col: Map<number, number>, i: number): number {
    return (col.get(this.classOf(i)) ?? 0) + this.offOf(i);
  }

  /** Each class at the leftmost column its constraints allow. */
  pack(): Packed {
    return pack(this);
  }

  /** The cells of class c's nodes, their offsets moved by shift. */
  cellsOf(c: number, shift = 0): Set<number> {
    const s = new Set<number>();
    for (let i = 0; i < this.n; i++) {
      if (this.cls[i] === c) s.add(cellKey(this.row[i] as number, this.offOf(i) + shift));
    }
    return s;
  }

  /** Does any node of class a reach class b through the constraints? */
  reaches(a: number, b: number): boolean {
    this.stamp++;
    const stack = this.markClass(a, []);
    while (stack.length > 0) {
      const i = stack.pop() as number;
      for (const j of this.after(i)) {
        if (this.cls[j] === b) return true;
        // A node reached means its whole class is reached.
        if (this.seen[j] !== this.stamp) this.markClass(this.classOf(j), stack);
      }
    }
    return false;
  }

  /** Marks the nodes of class c seen, and puts those not seen before on the stack. */
  private markClass(c: number, stack: number[]): number[] {
    for (let k = 0; k < this.n; k++) {
      if (this.cls[k] !== c || this.seen[k] === this.stamp) continue;
      this.seen[k] = this.stamp;
      stack.push(k);
    }
    return stack;
  }

  /** Puts node a left of node b, whatever the other constraints say. */
  require(a: number, b: number): void {
    this.succ[a]?.push(b);
  }

  /**
   * Puts node a left of node b unless that closes a cycle, and records a new constraint in
   * added. False when it would close one.
   */
  before(a: number, b: number, added?: [number, number][]): boolean {
    if (this.after(a).includes(b)) return true;
    if (this.reaches(this.classOf(b), this.classOf(a))) return false;
    this.succ[a]?.push(b);
    added?.push([a, b]);
    return true;
  }

  /** Takes back the constraints that before recorded. */
  drop(added: [number, number][]): void {
    for (const [a, b] of added) {
      const list = this.after(a);
      const k = list.lastIndexOf(b);
      if (k >= 0) list.splice(k, 1);
    }
  }

  /** Moves every node of class from into class to, its offset moved by shift. */
  merge(from: number, to: number, shift: number): void {
    for (let i = 0; i < this.n; i++) {
      if (this.cls[i] !== from) continue;
      this.cls[i] = to;
      this.off[i] = this.offOf(i) + shift;
    }
  }

  /** Joins b's class to a's, b in a's column. Within a class that spans columns, b's offset follows a's. */
  join(a: number, b: number): JoinResult {
    const ca = this.classOf(a);
    const cb = this.classOf(b);
    if (ca === cb) return this.offOf(a) === this.offOf(b) ? "same" : "clash";
    const shift = this.offOf(a) - this.offOf(b);
    const res = new Set([
      ...(this.reservedOf.get(ca) ?? []),
      ...[...(this.reservedOf.get(cb) ?? [])].map((x) => x + shift),
    ]);
    if (this.joinClashes(ca, cb, shift, res)) return "clash";
    this.merge(cb, ca, shift);
    this.reservedOf.delete(cb);
    if (res.size > 0) this.reservedOf.set(ca, res);
    return "joined";
  }

  /**
   * Whether joining class cb, its offsets moved by shift, to class ca puts two nodes in one
   * cell, a node in a reserved cell, or a class on both sides of the other.
   */
  private joinClashes(ca: number, cb: number, shift: number, res: Set<number>): boolean {
    const ra = this.cellsOf(ca);
    const rb = this.cellsOf(cb, shift);
    for (const r of ra) if (rb.has(r)) return true;
    for (const r of res) if (ra.has(r) || rb.has(r)) return true;
    return this.reaches(ca, cb) || this.reaches(cb, ca);
  }

  /** The classes, offsets and reserved cells as they are now. */
  snapshot(): Snapshot {
    return {
      cls: [...this.cls],
      off: [...this.off],
      reserved: new Map([...this.reservedOf].map(([k, v]) => [k, new Set(v)])),
    };
  }

  /** Puts back the classes, offsets and reserved cells of a snapshot. */
  restore(s: Snapshot): void {
    this.cls.splice(0, this.n, ...s.cls);
    this.off.splice(0, this.n, ...s.off);
    this.reservedOf.clear();
    for (const [k, v] of s.reserved) this.reservedOf.set(k, v);
  }
}
