// What grafical reports back to the caller (DESIGNS.md, "Every write is checked, and each defect has an owner", "The command line comes first, and it holds all an agent needs", DECISIONS.md, "Defects owned by who can fix them").

import type { DefectCode, DefectOwner, ErrorCode, WarningCode } from "./error-codes.ts";

/**
 * What is there, as discrete values (DECISIONS.md, "Records over prose", "Refusals say what happened and which commands
 * can change it"): never a sentence, and never a command to run. The code says what happened; these say what is
 * there. They print in FACT_ORDER.
 */
export interface Facts {
  /** What the found id names: layer, node, group, lane or edge. */
  is?: string;
  /**
   * The type of the node or edge concerned, such as link, or the type of value a field takes: string, number, boolean,
   * array or object.
   */
  type?: string;
  /** The shape a type draws. */
  shape?: string;
  /** The closest existing ids, nearest first; none when nothing of the sort exists. */
  near?: readonly string[];
  /** What the found value most likely means, in the allowed words, most likely first. */
  likely?: readonly string[];
  /** The values or fields allowed. */
  allowed?: readonly string[];
  /** How many there are, and the limits grafical enforces. */
  count?: number;
  /** For text: how many lines it takes. */
  lines?: number;
  min?: number;
  max?: number;
  /** An unused id like the one given. */
  free?: string;
  /** The layer, group, node, edge, lane or wall it concerns. */
  layer?: string;
  group?: string;
  node?: string;
  edge?: string;
  /** Two edges it concerns, such as two that cross. */
  edges?: readonly string[];
  /** The two ends of the edge it concerns, from first. */
  ends?: readonly string[];
  lane?: string;
  wall?: string;
  /** A note, by what it is on. */
  note?: string;
  /** A text, by its id. */
  text?: string;
  /** The lanes it lies in; none for outside every lane. */
  lanes?: readonly string[];
  /** The nodes of that layer or group. */
  nodes?: readonly string[];
  /** The texts in the cells of that layer. */
  texts?: readonly string[];
  /** The layers an edge runs through without meeting a node of them. */
  layers?: readonly string[];
  /** The first and last layers a group's border covers, top to bottom. */
  top?: string;
  bottom?: string;
  /** The groups whose node an edge runs through. */
  groups?: readonly string[];
  /** The members of a group that a node stands between in one layer. */
  between?: readonly string[];
  /** The edges that run across a text. */
  across?: readonly string[];
  /** The node that a mark covers. */
  covers?: string;
  /** Another group, whose nodes would sit on both sides of a group's border. */
  beside?: string;
  /** How the lanes run: layers or columns. */
  run?: string;
  /** Where a group's label sits, as the agent stated it. */
  place?: string;
  /** The side an edge was drawn by. */
  drawn?: string;
  /** The places where no edge would come near that label. */
  clear?: readonly string[];
  /** The gutters an edge's label tried, each as the layers above and below it joined by a slash. */
  gutters?: readonly string[];
  /** Groups from the inside out, as they would nest. */
  chain?: readonly string[];
  /** The arguments a command takes, as its usage names them. */
  takes?: readonly string[];
  /** Where in the text, from 1. */
  line?: number;
  column?: number;
  /** Characters no bundled font can draw. */
  chars?: readonly string[];
  /** Pixels of one line that another shares. */
  shared?: number;
  /** Pixels along which two edges run close side by side. */
  over?: number;
  /** How often an edge bends, and the layers between the layers of its ends. */
  bends?: number;
  skip?: number;
}

/**
 * The keys of Facts, in the order they print: what it concerns first, then what is there, then what is allowed and
 * the limits.
 */
export const FACT_ORDER: readonly (keyof Facts)[] = [
  "likely",
  "near",
  "free",
  "is",
  "type",
  "shape",
  "node",
  "layer",
  "group",
  "edge",
  "edges",
  "ends",
  "lane",
  "wall",
  "note",
  "text",
  "nodes",
  "texts",
  "layers",
  "groups",
  "top",
  "bottom",
  "lanes",
  "between",
  "across",
  "covers",
  "beside",
  "chain",
  "run",
  "place",
  "drawn",
  "clear",
  "gutters",
  "allowed",
  "takes",
  "count",
  "lines",
  "min",
  "max",
  "line",
  "column",
  "chars",
  "shared",
  "over",
  "bends",
  "skip",
];

/**
 * A measured condition, which is written: its code and what is there. Its identity is its code and its facts, so
 * that a write reports only the warnings it brought and those it cleared (DECISIONS.md, "An answer says what
 * happened, and a write reports only what it changed").
 */
export interface Warning {
  code: WarningCode;
  facts: Facts;
}

/** An operation that cannot be applied. Nothing changes when one occurs. */
export interface OpError {
  /** Stable, machine-readable, such as "unknown-node" or "bad-value". */
  code: ErrorCode;
  /** 0 for the command's operation; -1 when no operation can be named as its cause. */
  index: number;
  /** The field at fault, such as "layer" or "type". */
  field?: string;
  /** The value at fault, as given; empty when it is missing. */
  found: string;
  facts?: Facts;
  /**
   * Found in the whole diagram the operation makes, so that the write path asks whether the file already had it
   * (DECISIONS.md, "Refusals say what happened and which commands can change it").
   */
  whole?: true;
  /**
   * For an error of the whole diagram: which of its checks found it, from 1, in the order they run. Each check runs
   * only when those before it found nothing, so a diagram refused by a later check has no error of an earlier one.
   */
  stage?: number;
  /** What caused it, as the report prints it: the command line, or what was in the file before. */
  source?: string;
}

/**
 * A mechanical flaw in the laid-out picture. A write that leaves an agent-owned
 * defect fails. An engine-owned one is an engine bug: the write goes ahead, and
 * only `grafical check --all` reports it (DECISIONS.md, "Defects owned by who can fix them").
 */
export interface Defect {
  code: DefectCode;
  owner: DefectOwner;
  /** Ids of the elements involved. */
  elements: string[];
  /** For a defect in text: the field it is in, such as label, and the text. */
  field?: string;
  found?: string;
  /** What is there. */
  facts: Facts;
  /** What caused it, as for an error. */
  source?: string;
}
