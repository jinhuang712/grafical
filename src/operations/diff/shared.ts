import type { Diagram } from "../../objects/diagram.ts";
import type { LabelAlign } from "../../objects/file/fields.ts";
import { OWN_KEYS, type OwnSort } from "../../objects/file/style-attributes.ts";
import { RESET } from "../../objects/file/words.ts";
import { labelsOf } from "../../objects/labels.ts";
import type { Op } from "../ops.ts";

/** A value as a command's flag says it, and a reset when there is none. */
export const str = (v: unknown) => (v === undefined ? RESET : String(v));
/** A list as a command's flag says it, comma-joined, and a reset when there is none. */
export const joined = (v: readonly string[] | undefined) => (v === undefined ? RESET : v.join(","));
/** A switch as a command's flag says it. */
export const onOff = (on: boolean | undefined) => (on === true ? "on" : "off");
/** The longest common subsequence of two lists of ids, as a set. */
export function lcs(a: readonly string[], b: readonly string[]): Set<string> {
  const n = a.length;
  const m = b.length;
  // t[i * w + j]: the length of the longest common subsequence of a[i..] and b[j..].
  const w = m + 1;
  const t = new Int32Array((n + 1) * w);
  const at = (i: number, j: number) => t[i * w + j] ?? 0;
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      t[i * w + j] = a[i] === b[j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
    }
  }
  const out = new Set<string>();
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.add(a[i] as string);
      i++;
      j++;
    } else if (at(i + 1, j) >= at(i, j + 1)) i++;
    else j++;
  }
  return out;
}
/**
 * The ids of `after` that keep their entry: the longest start of `after` whose
 * ids are in `before`, in `before`'s order. Every later one is added again.
 */
export function keptStart(before: readonly string[], after: readonly string[]): Set<string> {
  const kept = new Set<string>();
  let last = -1;
  for (const id of after) {
    const at = before.indexOf(id);
    if (at <= last) break;
    kept.add(id);
    last = at;
  }
  return kept;
}
/**
 * The flags of what an object holds of a style's attributes itself and did not hold so before, a reset for each it
 * held and no longer does (specs/decisions, "Every attribute of a style may be set on the object itself").
 */
export function ownFlags(sort: OwnSort, was: object | undefined, now: object | undefined) {
  const a = (was ?? {}) as Record<string, unknown>;
  const b = (now ?? {}) as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const k of OWN_KEYS[sort]) if (a[k] !== b[k]) out[k] = str(b[k]);
  return out;
}
/** A style list as `--style` takes it, when there is one. */
export const styleFlag = (style: readonly string[] | undefined) =>
  style === undefined || style.length === 0 ? {} : { style: style.join(",") };
/** What a type or a style held that it no longer does is reset, since `set` keeps what it does not name. */
export function resets(
  was: Record<string, unknown> | undefined,
  now: Record<string, unknown>,
  fields: readonly string[],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of fields) {
    if (now[f] !== undefined) out[f] = String(now[f]);
    else if (was?.[f] !== undefined) out[f] = RESET;
  }
  return out;
}
/** Whether two lists of ids hold the same ids in the same order, an absent list counting as an empty one. */
export const same = (x?: readonly string[], y?: readonly string[]) =>
  JSON.stringify(x ?? []) === JSON.stringify(y ?? []);
export type Noun = "node" | "edge" | "group" | "lane" | "layer" | "column";
/** The `--set` command of a noun that sets the given flags of one object. */
export const said = (noun: Noun, id: string, flags: Record<string, string>) =>
  ({ op: `${noun}.set`, ids: [id], ...flags }) as Op;
/** An object as a record of its fields, to read them by name. */
export const fields = (x: object) => x as Record<string, unknown>;
/** Says how a node's text lines up, for each node whose own differs: a node's text is its own and no label. */
export const aligns = <T extends { id: string; labelAlign?: LabelAlign }>(
  ops: Op[],
  was: T[],
  now: T[],
) => {
  for (const x of now) {
    if (was.find((y) => y.id === x.id)?.labelAlign === x.labelAlign) continue;
    ops.push({ op: "label.set", ids: [x.id], align: x.labelAlign ?? "center" });
  }
};
/**
 * The commands for how the labels on the objects `of` gives line up, where that changed: centred when a label states
 * no alignment. An object of `of` in `b` only is the one it was.
 */
export function labelAligns(
  ops: Op[],
  b: Diagram,
  a: Diagram,
  of: (d: Diagram) => readonly { id: string }[] | undefined,
): void {
  const had = new Set((of(b) ?? []).map((x) => x.id));
  const was = labelsOf(b);
  const now = labelsOf(a);
  for (const { id } of of(a) ?? []) {
    const align = now.get(id)?.align;
    if ((had.has(id) ? was.get(id)?.align : undefined) === align) continue;
    ops.push({ op: "label.set", ids: [id], align: align ?? "center" });
  }
}
