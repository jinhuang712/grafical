// What `pnpm bench diff` (bench/diff.ts) makes of the two engines' measurements: one summary per corpus, with how each
// number moved, as key=value records (DECISIONS.md, "Records over prose"), and how many labels each engine's generator fitted.

/** What one engine made of one item. */
export type Measure =
  | { id: string; error: string }
  | {
      id: string;
      /** A hash of the scene, to tell whether anything moved. */
      hash: string;
      bends: number;
      crossings: number;
      width: number;
      height: number;
      /** One `owner:code` per defect. */
      defects: string[];
    };

const ok = (x: Measure | undefined): x is Extract<Measure, { hash: string }> =>
  x !== undefined && "hash" in x;

/** `owner:code` to count. */
export function countDefects(found: string[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const f of found) out.set(f, (out.get(f) ?? 0) + 1);
  return out;
}

/** Orders two keys by their code units, the same on every machine. */
function byKey([a]: [string, number], [b]: [string, number]): number {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

const sorted = (m: Map<string, number>) => [...m].sort(byKey);

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** A name made safe for a key=value record. */
const word = (s: string) => (/^[^\s=]+$/.test(s) ? s : JSON.stringify(s));

/** `a:1,b:2`, or `none`. */
function listOf(m: Map<string, number>): string {
  const xs = sorted(m).filter(([, n]) => n !== 0);
  return xs.length === 0 ? "none" : xs.map(([k, n]) => `${k}:${n}`).join(",");
}

export interface Totals {
  bends: number;
  crossings: number;
  width: number;
  height: number;
  defects: Map<string, number>;
}

export interface Summary {
  corpus: string;
  laidOut: number;
  changed: number;
  /** Items one engine laid out and the other refused or threw on. */
  errors: number;
  before: Totals;
  after: Totals;
  /** One record line per changed item. */
  items: string[];
  /** Ids of the changed items, in order. */
  changedIds: string[];
}

const emptyTotals = (): Totals => ({
  bends: 0,
  crossings: 0,
  width: 0,
  height: 0,
  defects: new Map(),
});

/** Adds one item's measure to a corpus's totals. */
function addTo(t: Totals, x: Extract<Measure, { hash: string }>): void {
  t.bends += x.bends;
  t.crossings += x.crossings;
  t.width += x.width;
  t.height += x.height;
  for (const [k, n] of countDefects(x.defects)) t.defects.set(k, (t.defects.get(k) ?? 0) + n);
}

/** The change of each defect from one engine to the other, where it is not zero. */
function defectDeltas(was: string[], now: string[]): string {
  const before = countDefects(was);
  const after = countDefects(now);
  const delta = new Map<string, number>();
  for (const k of new Set([...before.keys(), ...after.keys()]))
    delta.set(k, (after.get(k) ?? 0) - (before.get(k) ?? 0));
  const deltas = sorted(delta).filter(([, n]) => n !== 0);
  return deltas.length === 0 ? "none" : deltas.map(([k, n]) => `${k}:${signed(n)}`).join(",");
}

/** The record of one changed item: how each number moved. */
function itemRecord(
  corpus: string,
  b: Extract<Measure, { hash: string }>,
  a: Extract<Measure, { hash: string }>,
): string {
  return [
    `item corpus=${corpus}`,
    `name=${word(a.id)}`,
    `bends=${signed(a.bends - b.bends)}`,
    `crossings=${signed(a.crossings - b.crossings)}`,
    `width=${signed(a.width - b.width)}`,
    `height=${signed(a.height - b.height)}`,
    `defects=${defectDeltas(b.defects, a.defects)}`,
  ].join(" ");
}

/** Compares the two engines' measurements of one corpus, item by item. */
export function summarize(corpus: string, before: Measure[], after: Measure[]): Summary {
  const s: Summary = {
    corpus,
    laidOut: 0,
    changed: 0,
    errors: 0,
    before: emptyTotals(),
    after: emptyTotals(),
    items: [],
    changedIds: [],
  };
  const byId = new Map(before.map((x) => [x.id, x]));
  for (const a of after) {
    const b = byId.get(a.id);
    if (!ok(a) || !ok(b)) {
      s.errors++;
      continue;
    }
    s.laidOut++;
    addTo(s.before, b);
    addTo(s.after, a);
    if (a.hash === b.hash) continue;
    s.changed++;
    s.changedIds.push(a.id);
    s.items.push(itemRecord(corpus, b, a));
  }
  return s;
}

/** The corpus record, then one record per changed item. */
export function formatSummary(s: Summary): string[] {
  return [
    [
      `corpus=${s.corpus}`,
      `laid_out=${s.laidOut}`,
      `changed=${s.changed}`,
      `errors=${s.errors}`,
      `bends_before=${s.before.bends}`,
      `bends_after=${s.after.bends}`,
      `crossings_before=${s.before.crossings}`,
      `crossings_after=${s.after.crossings}`,
      `width_before=${s.before.width}`,
      `width_after=${s.after.width}`,
      `height_before=${s.before.height}`,
      `height_after=${s.after.height}`,
      `defects_before=${listOf(s.before.defects)}`,
      `defects_after=${listOf(s.after.defects)}`,
    ].join(" "),
    ...s.items,
  ];
}

/** What one engine's generator made of the fuzz seeds, or nothing from a generator that does not count. */
export interface Fitted {
  /** The labels made, over all seeds. */
  labels: number;
  /** One sort per label that found no place: `label`, `step`, `wall`, `note` or `group`. */
  fitted: string[];
}

/** The generator's name of a fitted label, such as `label a-b`, to its sort. */
export const sortOf = (name: string) => name.slice(0, name.indexOf(" "));

/** How many labels each engine's generator fitted, of how many, by sort. */
export function formatFitted(before: Fitted | undefined, after: Fitted | undefined): string {
  const labels = (x: Fitted | undefined) => (x === undefined ? "unknown" : `${x.labels}`);
  const sorts = (x: Fitted | undefined) =>
    x === undefined ? "unknown" : listOf(countDefects(x.fitted));
  return [
    "fitted corpus=fuzz",
    `labels_before=${labels(before)}`,
    `labels_after=${labels(after)}`,
    `fitted_before=${sorts(before)}`,
    `fitted_after=${sorts(after)}`,
  ].join(" ");
}
