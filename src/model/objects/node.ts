import type { LabelAlign } from "./label.ts";
import type { Mark, MarkSlot } from "./mark.ts";
import type { Own } from "./style.ts";

export const NODE_KINDS = [
  "service",
  "store",
  "queue",
  "external",
  "actor",
  "state",
  "terminal",
  "decision",
  "initial",
  "final",
  "choice",
] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

export const SIZE_STEPS = ["s", "m", "l"] as const;
export type SizeStep = (typeof SIZE_STEPS)[number];

/** The multiples a node's width or height may take of the size it would otherwise have (specs/decisions, "A node's width and height take a multiple of its size"). */
export const SIZE_MULTIPLES = [0.75, 1.25, 1.5, 2] as const;
export type SizeMultiple = (typeof SIZE_MULTIPLES)[number];

export interface DiagramNode extends Own<"node"> {
  id: string;
  label: string;
  /** Absent: centred. */
  labelAlign?: LabelAlign;
  kind: NodeKind;
  /** Absent: the engine sizes the node to its text, unless the diagram's sizing is fixed (specs/decisions, "Nodes sized to their text"). */
  size?: SizeStep;
  /** A multiple of the width the node would otherwise have, over its styles (specs/decisions, "A node's width and height take a multiple of its size"). */
  width?: SizeMultiple;
  /** A multiple of the height the node would otherwise have, over its styles. */
  height?: SizeMultiple;
  /** A second, smaller edge, such as a port or a topic name. */
  sublabel?: string;
  /** The id of a node in another layer that this node sits directly above or below. */
  align?: string;
  /** The id of the group (system) this node belongs to (specs/decisions, "Layers unseen, groups as systems"). */
  group?: string;
  /** The lane this node lies in, when lanes run as columns (specs/decisions, "Lanes run one way"). */
  lane?: string;
  /** The column this node follows (specs/decisions, "Columns beside layers"). */
  column?: string;
  /** The type it is, when an agent defined it. `kind` then holds the kind that draws it. */
  type?: string;
  /** The object of its own sort whose look it follows (specs/decisions, "`like` follows an object's look and nothing else"). */
  like?: string;
  /** The styles it marks, a later one over an earlier one. */
  style?: string[];
  /** Marks in fixed slots, such as a warning at the top-left (specs/decisions, "Marks of any kind"). */
  marks?: Partial<Record<MarkSlot, Mark>>;
  /** The node a node in no layer is placed from, by the steps below (specs/decisions, "Steps from another node"). */
  from?: string;
  /** Steps down, up, left or right from `from`, each a cell of the column grid (specs/decisions, "Steps from another node"). */
  down?: number;
  up?: number;
  left?: number;
  right?: number;
  /** Layout only, never in a file: a text of a cell, laid out as a node of this box (specs/decisions, "A text sits in a cell, at a side of the picture or at its foot"). */
  box?: { w: number; h: number };
}

export const DEFAULT_NODE_KIND: NodeKind = "service";

export const DEFAULT_SIZE: SizeStep = "m";
