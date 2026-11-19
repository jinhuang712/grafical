// What the fuzz generator does after a label finds no place: an agent's answer to a label-blocked or
// title-blocked refusal.

import { acrossTitle } from "../../src/check/index.ts";
import { layout } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/model/objects/diagram.ts";
import { GROUP_TITLES, type GroupTitle } from "../../src/model/objects/label.ts";
import type { Measurer } from "../../src/text/types.ts";
import { addTexts } from "./extras.ts";
import { rng, type Text } from "./random.ts";

/** Fits the labels, states and fits the group titles, and adds the texts, each with a stream of its own. */
export function fitAll(d: Diagram, seed: number, text: Text, m: Measurer): Set<string> {
  const fitted = new Set<string>();
  fitLabels(d, m, fitted);
  const titles = JSON.stringify(d.groups ?? []);
  // A stream of its own, so that a seed with no stated label place is the same diagram as before.
  addTitles(d, rng(seed ^ 0x27d4eb2f), m, fitted);
  // A title's place may move a node, and an edge with it.
  if (JSON.stringify(d.groups ?? []) !== titles) fitLabels(d, m, fitted);
  // A stream of its own, so that a seed with no text is the same diagram as before texts.
  const made = addTexts(d, rng(seed ^ 0x6a09e667), text);
  if (made) fitLabels(d, m, fitted);
  return fitted;
}

/**
 * As an agent does after a label-blocked refusal (specs/decisions, "A label moves no node and no edge"): an edge's
 * label that no gutter of its path holds, or a wall's that no place along its wall holds, shortens
 * to its first word, and a word, or a step's badge, that still finds no room is dropped; a note
 * whose card finds no place becomes a footnote. Each one it changes is named in `fitted`.
 */
function fitLabels(d: Diagram, m: Measurer, fitted: Set<string>): void {
  const shorten = (x: { label?: string }) => {
    if (x.label?.includes(" ") === true) x.label = x.label.split(" ")[0] as string;
    else delete x.label;
  };
  for (let pass = 0; pass < 8; pass++) {
    const s = layout(d, m);
    const edges = s.edges.filter((e) => e.blocked !== undefined);
    const walls = (s.walls ?? []).filter((w) => w.blocked === true);
    const notes = (s.notes ?? []).filter((x) => x.blocked === true);
    if (edges.length + walls.length + notes.length === 0) return;
    for (const b of edges) {
      const e = d.edges.find((x) => x.id === b.id);
      if (e === undefined) continue;
      if (e.label !== undefined) {
        fitted.add(`label ${e.id}`);
        shorten(e);
      } else if (e.step !== undefined) {
        fitted.add(`step ${e.id}`);
        delete e.step;
      }
    }
    for (const b of walls) {
      const w = d.walls?.find((x) => x.id === b.id);
      if (w?.label === undefined) continue;
      fitted.add(`wall ${w.id}`);
      shorten(w);
    }
    for (const b of notes) {
      const x = d.notes?.find((y) => y.on === b.on);
      if (x === undefined) continue;
      fitted.add(`note ${x.on}`);
      x.footnote = true;
    }
  }
}

/**
 * A stated place for each group's label in three seeds of ten (specs/decisions, "A region's label sits at a fraction of a side"),
 * a place of its own for each group. Then, as an agent does after a title-blocked refusal, a
 * label an edge runs across, stated or seated by the engine, moves to a place no edge comes near
 * (specs/decisions, "A label moves no node and no edge"), the first of the places in a random order, which picks
 * among those the refusal names clear as a random pick would; where none is, its text shortens
 * to one word, then to one letter, and the group is named in `fitted`.
 */
function addTitles(d: Diagram, r: () => number, m: Measurer, fitted: Set<string>): void {
  if (r() >= 0.7) {
    for (const g of d.groups ?? []) {
      g.titleAt = GROUP_TITLES[Math.floor(r() * GROUP_TITLES.length)] as GroupTitle;
    }
  }
  for (let pass = 0; pass < 12; pass++) {
    const scene = layout(d, m);
    const blocked = (d.groups ?? []).filter((g) => acrossTitle(scene, g.id).length > 0);
    if (blocked.length === 0) return;
    for (const g of blocked) {
      const was = g.titleAt;
      const order = GROUP_TITLES.filter((p) => p !== was)
        .map((p) => ({ p, k: r() }))
        .sort((a, b) => a.k - b.k);
      const clear = order.find(({ p }) => {
        g.titleAt = p;
        return acrossTitle(layout(d, m), g.id).length === 0;
      });
      if (clear !== undefined) continue;
      if (was === undefined) delete g.titleAt;
      else g.titleAt = was;
      fitted.add(`group ${g.id}`);
      g.label = g.label.includes(" ") ? (g.label.split(" ")[0] as string) : g.label.slice(0, 1);
    }
  }
}
