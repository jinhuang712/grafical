// `grafical show`: a compact view of a diagram in the operations' own
// vocabulary (DESIGNS.md, "The command line comes first, and the help is the agent's only reference"). One line per layer, then one line per edge.

import type { Diagram } from "../model/objects/diagram.ts";
import type { Edge } from "../model/objects/edge.ts";
import { laneNodes, laneRun } from "../model/objects/lane.ts";
import { members } from "../model/objects/layer.ts";
import { entryId, legendOf } from "../model/objects/legend.ts";
import { MARK_SLOTS, markStyle, markText } from "../model/objects/mark.ts";
import type { DiagramNode } from "../model/objects/node.ts";
import { everyNode, STEP_KEYS } from "../model/objects/node.ts";
import { OWN_KEYS, type OwnSort } from "../model/objects/style.ts";
import type { DiagramText } from "../model/objects/text.ts";
import { wallRun } from "../model/objects/wall.ts";

/** A field as the command line names it: borderWidth is border-width. */
const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** What an object holds of a style's attributes itself, each as its flag and its value (specs/decisions, "Every attribute of a style may be set on the object itself"). */
function owned(sort: OwnSort, o: object | undefined, as = (k: string, v: unknown) => ` ${k}=${v}`) {
  const v = (o ?? {}) as Record<string, unknown>;
  return OWN_KEYS[sort]
    .filter((k) => v[k] !== undefined)
    .map((k) => as(kebab(k), v[k]))
    .join("");
}

/** The styles an object marks, in the order it marks them (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
const styled = (o: { style?: string[] }) =>
  o.style === undefined ? "" : ` [style ${o.style.join(",")}]`;

function nodeText(n: DiagramNode): string {
  let s = `${n.id} ${JSON.stringify(n.label)} ${n.kind}`;
  if (n.size !== undefined) s += ` size=${n.size}`;
  if (n.width !== undefined) s += ` width=${n.width}`;
  if (n.height !== undefined) s += ` height=${n.height}`;
  if (n.align !== undefined) s += ` align=${n.align}`;
  if (n.group !== undefined) s += ` group=${n.group}`;
  if (n.lane !== undefined) s += ` lane=${n.lane}`;
  if (n.column !== undefined) s += ` column=${n.column}`;
  if (n.sublabel !== undefined) s += ` sub=${JSON.stringify(n.sublabel)}`;
  if (n.labelAlign !== undefined) s += ` [label ${n.labelAlign}]`;
  if (n.from !== undefined) s += ` from=${n.from}`;
  for (const k of STEP_KEYS) if (n[k] !== undefined) s += ` ${k}=${n[k]}`;
  s += owned("node", n);
  s += styled(n);
  for (const slot of MARK_SLOTS) {
    const m = n.marks?.[slot];
    if (m === undefined) continue;
    s += ` mark.${slot}=${JSON.stringify(markText(m) ?? (m as { file: string }).file)}`;
    for (const [k, v] of Object.entries(markStyle(m))) s += ` mark.${slot}.${k}=${v}`;
  }
  return s;
}

/** A text, with the place it sits at unless a layer's line already says it (specs/decisions, "A text sits in a cell, at a side of the picture or at its foot"). */
function textText(t: DiagramText, cell: boolean): string {
  let s = `text ${t.id} ${JSON.stringify(t.text)}`;
  if (!cell && t.layer !== undefined) s += ` layer=${t.layer}`;
  if (t.side !== undefined) s += ` side=${t.side} at=${t.at ?? 0}`;
  if (t.foot === true) s += " foot=on";
  return s + owned("text", t);
}

function edgeText(e: Edge): string {
  let s = `${e.id} (${e.from}->${e.to})`;
  if (e.kind !== "call") s += ` [${e.kind}]`;
  if (e.both === true) s += " [both ends]";
  if (e.pass === true) s += " [passes bars]";
  if (e.seat !== undefined) s += " [label beside]";
  if (e.labelAlign !== undefined) s += ` [label ${e.labelAlign}]`;
  if (e.labelStyle !== undefined) s += ` [label style ${e.labelStyle.join(",")}]`;
  s += owned("label", e.labelLook, (k, v) => ` [label ${k} ${v}]`);
  if (e.out !== undefined) s += ` [out ${e.out}]`;
  if (e.in !== undefined) s += ` [in ${e.in}]`;
  if (e.weight !== undefined) s += ` [weight ${e.weight}]`;
  if (e.step !== undefined) s += ` [number ${e.step}]`;
  s += owned("edge", e, (k, v) => ` [${k} ${v}]`);
  s += styled(e);
  if (e.label !== undefined) s += ` ${e.label.includes("\n") ? JSON.stringify(e.label) : e.label}`;
  return s;
}

export function showDiagram(d: Diagram): string {
  const sizing = d.sizing === "fixed" ? " sizing=fixed" : "";
  const sheet = d.stylesheet === undefined ? "" : ` stylesheet=${d.stylesheet}`;
  const legendSet =
    (d.legendRun === undefined ? "" : ` legend-run=${d.legendRun}`) +
    (d.legendPlace === undefined ? "" : ` legend-place=${d.legendPlace}`) +
    (d.legendFrame === true ? " legend-frame=on" : "");
  const lines = [
    `diagram ${JSON.stringify(d.title)}${sheet}${sizing}${legendSet}${owned("diagram", d)}${styled(d)}`,
  ];
  if (d.subtitle !== undefined) lines.push(`subtitle ${JSON.stringify(d.subtitle)}`);
  if (d.caption !== undefined) lines.push(`caption ${JSON.stringify(d.caption)}`);
  for (const e of legendOf(d.legend)) {
    lines.push(`legend ${entryId(e.sort, e.id)} ${JSON.stringify(e.text)}`);
  }
  for (const l of d.layers) {
    const byId = new Map<string, string>([
      ...l.nodes.map((n) => [n.id, nodeText(n)] as const),
      ...(d.texts ?? []).map((t) => [t.id, textText(t, true)] as const),
    ]);
    const held = members(l).map((id) => byId.get(id) as string);
    const nodes = held.length > 0 ? held.join(" | ") : "(empty)";
    const lane = l.lane === undefined ? "" : ` lane=${l.lane}`;
    const look = l.look === undefined ? "" : ` look=${l.look}`;
    const label = l.label === undefined ? "" : ` ${JSON.stringify(l.label)}`;
    const at = l.labelAt === undefined ? "" : ` label-at=${l.labelAt}`;
    lines.push(
      `layer ${l.id}${label}${lane}${look}${at}${owned("layer", l)}${styled(l)}: ${nodes}`,
    );
  }
  if (d.layers.length === 0) lines.push("(no layers)");
  // Nodes in no layer, placed by steps from another node (specs/decisions, "Steps from another node").
  for (const n of d.nodes ?? []) lines.push(`node ${nodeText(n)}`);
  for (const g of d.groups ?? []) {
    const members = everyNode(d)
      .filter((n) => n.group === g.id)
      .map((n) => n.id);
    const sub = g.sublabel === undefined ? "" : ` sub=${JSON.stringify(g.sublabel)}`;
    const inner = (d.groups ?? []).filter((x) => x.in === g.id).map((x) => `group ${x.id}`);
    const where = g.in === undefined ? "" : ` in=${g.in}`;
    const type = (g.type ?? g.kind) === undefined ? "" : ` type=${g.type ?? g.kind}`;
    const t = g.titleAt;
    const title = t === undefined ? "" : ` title=${t.at},${t.side},${t.place}`;
    lines.push(
      `group ${g.id} ${JSON.stringify(g.label)}${sub}${type}${where}${title}${owned("group", g)}${styled(g)}: ${[...members, ...inner].join(", ") || "(empty)"}`,
    );
  }
  const run = laneRun(d);
  for (const x of d.lanes ?? []) {
    const members =
      run === "layers"
        ? d.layers.filter((l) => l.lane === x.id).map((l) => l.id)
        : laneNodes(d, x.id);
    const way = run === undefined ? "" : ` (${run})`;
    const at = x.labelAt === undefined ? "" : ` label-at=${x.labelAt}`;
    lines.push(
      `lane ${x.id} ${JSON.stringify(x.label)}${way}${at}${owned("lane", x)}${styled(x)}: ${members.join(", ") || "(empty)"}`,
    );
  }
  for (const c of d.columns ?? []) {
    const members = d.layers.flatMap((l) =>
      l.nodes.filter((n) => n.column === c.id).map((n) => n.id),
    );
    const label = c.label === undefined ? "" : ` ${JSON.stringify(c.label)}`;
    const at = c.labelAt === undefined ? "" : ` label-at=${c.labelAt}`;
    lines.push(
      `column ${c.id}${label}${at}${owned("column", c)}${styled(c)}: ${members.join(", ") || "(empty)"}`,
    );
  }
  for (const w of d.walls ?? []) {
    const label = w.label === undefined ? "" : ` ${JSON.stringify(w.label)}`;
    const way = wallRun(d, w)?.run;
    const allow = w.allow === undefined ? "" : ` allow=${w.allow.join(",")}`;
    lines.push(
      `wall ${w.id}${label}${way === undefined ? "" : ` (${way})`}: between=${w.between.join(",")} and=${w.and.join(",")}${allow}`,
    );
  }
  for (const x of d.notes ?? []) {
    lines.push(
      `note on=${x.on}${x.footnote === true ? " footnote" : ""}${x.labelAlign === undefined ? "" : ` [text ${x.labelAlign}]`} ${JSON.stringify(x.text)}`,
    );
  }
  for (const t of d.texts ?? []) if (t.layer === undefined) lines.push(textText(t, false));
  lines.push(d.edges.length > 0 ? "edges:" : "edges: (none)");
  for (const e of d.edges) lines.push(edgeText(e));
  return `${lines.join("\n")}\n`;
}

/** The model's names that a command calls otherwise. */
const COMMAND_WORD: Record<string, string> = { kind: "type", step: "number" };

/**
 * One object and what refers to it (specs/decisions, "The file is blocks of attributes, and a reference carries @"), or
 * undefined when no object has the ID. Nobody searches the file as text: this is how an agent finds what touches a name.
 */
export function showObject(d: Diagram, id: string): string | undefined {
  // A fact goes by the name a command gives it, never the model's (specs/decisions, "One name for each thing, and a
  // name says what it is"): a type and not a kind, a number and not a step, border-width and not borderWidth.
  const word = (k: string) => COMMAND_WORD[k] ?? k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  // An object of a type of the diagram's own is named by that type, and the kind that draws it is the type's.
  const facts = (o: object) =>
    Object.entries(o)
      .filter(([k, v]) => k !== "nodes" && v !== undefined)
      .filter(([k]) => k !== "kind" || (o as { type?: string }).type === undefined)
      .map(([k, v]) => `  ${word(k)}: ${JSON.stringify(v)}`);
  const nodes = everyNode(d);
  const kinds: [string, { id: string } | undefined][] = [
    ["node", nodes.find((x) => x.id === id)],
    ["edge", d.edges.find((x) => x.id === id)],
    ["layer", d.layers.find((x) => x.id === id)],
    ["group", d.groups?.find((x) => x.id === id)],
    ["lane", d.lanes?.find((x) => x.id === id)],
    ["column", d.columns?.find((x) => x.id === id)],
    ["wall", d.walls?.find((x) => x.id === id)],
    ["text", d.texts?.find((x) => x.id === id)],
  ];
  const found = kinds.find(([, o]) => o !== undefined);
  if (found === undefined) return undefined;
  const refs = [
    ...d.edges.filter((e) => e.from === id || e.to === id).map((e) => `edge ${e.id}`),
    ...nodes
      .filter((n) => {
        const place = n as { from?: string };
        return (
          n.group === id || n.lane === id || n.column === id || n.align === id || place.from === id
        );
      })
      .map((n) => `node ${n.id}`),
    ...d.layers.filter((l) => l.lane === id).map((l) => `layer ${l.id}`),
    ...(d.groups ?? []).filter((g) => g.in === id).map((g) => `group ${g.id}`),
    ...(d.notes ?? []).filter((n) => n.on === id).map(() => "note"),
    ...(d.texts ?? []).filter((t) => t.layer === id).map((t) => `text ${t.id}`),
  ];
  const [sort, object] = found;
  const head = [`${sort} ${id}`, ...facts(object as object)];
  const used = refs.length === 0 ? [] : ["used by:", ...refs.map((r) => `  ${r}`)];
  return `${[...head, ...used].join("\n")}\n`;
}
