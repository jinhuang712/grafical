// The sides of nodes and group boxes, as terms of their columns (specs/placement.md, "The column grid"):
// what each fact of the room between columns keeps apart.

import { GROUP } from "../base/sizes.ts";
import type { PNode } from "./across.ts";
import type { Across, Add, Borders, Term } from "./column-facts.ts";

/** The sides of nodes and group boxes, as terms of their columns. */
export function bordersOf(a: Across, add: Add): Borders {
  const { tree, title } = a;
  const leftEdge = (g: string): Term[] => {
    // The room its label takes, past its members and past its inner boxes alike.
    const room = title.strip(g).left + title.outRoom(g).left;
    return [
      ...(tree.membersOf.get(g) ?? []).map((m) => ({
        col: m.col,
        d: m.w / 2 + GROUP.pad * tree.levels(m, g) + room,
      })),
      ...tree
        .innerOf(g)
        .filter(title.grows)
        .flatMap((c) => leftEdge(c).map((t) => ({ col: t.col, d: t.d + GROUP.pad + room }))),
    ];
  };
  // Past each member by a box's padding per level, and past the label of the group and of each inner group.
  const rightEdge = (g: string): Term[] => {
    const room = title.strip(g).right + title.outRoom(g).right;
    return [
      ...(tree.membersOf.get(g) ?? []).flatMap((m) => [
        { col: m.col, d: m.w / 2 + GROUP.pad * tree.levels(m, g) + room },
        { col: m.col, d: -m.w / 2 - GROUP.pad * tree.levels(m, g) + title.labelSpan(g) },
      ]),
      ...tree
        .innerOf(g)
        .flatMap((c) => rightEdge(c).map((t) => ({ col: t.col, d: t.d + GROUP.pad + room }))),
    ];
  };
  const rightTerms = (n: PNode, other: PNode): Term[] => {
    const g = tree.outerOf(n, other);
    return g === undefined ? [{ col: n.col, d: n.w / 2 }] : rightEdge(g);
  };
  const leftTerms = (n: PNode, other: PNode): Term[] => {
    const g = tree.outerOf(n, other);
    return g === undefined ? [{ col: n.col, d: n.w / 2 }] : leftEdge(g);
  };
  const room = (x: string | undefined, y: string | undefined): number =>
    (x !== undefined && y !== undefined ? GROUP.gap : GROUP.clear) +
    (x === undefined ? 0 : a.spaces.group(x).right) +
    (y === undefined ? 0 : a.spaces.group(y).left);
  const keep = (rights: Term[], lefts: Term[], space: number) => {
    for (const r of rights) for (const s of lefts) add(r.col, s.col, r.d + space + s.d);
  };
  const keepApart = (p: PNode, q: PNode, space: number) =>
    keep(rightTerms(p, q), leftTerms(q, p), space);
  return { leftEdge, rightEdge, rightTerms, leftTerms, room, keep, keepApart };
}
