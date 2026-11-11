import type { GroupTitle } from "./label.ts";
import type { Own } from "./style.ts";

/** The built-in types of a group (specs/decisions, "A group takes a type, and `boundary` draws a dashed frame"). */
export const GROUP_KINDS = ["group", "boundary"] as const;
export type GroupKind = (typeof GROUP_KINDS)[number];

/** A system drawn as one node around its member nodes, which may sit in several layers (specs/decisions, "Layers unseen, groups as systems"). */
export interface Group extends Own<"group"> {
  id: string;
  label: string;
  /** A second, quieter part of the label, such as "write side". */
  sublabel?: string;
  /** The group this one sits inside, drawn as a node within its node (specs/decisions, "Every layered diagram type"). */
  in?: string;
  /** Where its label sits. Absent: the engine seats it in the head. */
  titleAt?: GroupTitle;
  /** The kind that draws it. Absent: `group`, a solid frame. */
  kind?: Exclude<GroupKind, "group">;
  /** The type it is, when an agent defined it. `kind` then holds the kind that draws it. */
  type?: string;
  /** The object of its own sort whose look it follows (specs/decisions, "`like` follows an object's look and nothing else"). */
  like?: string;
  /** The styles it marks. */
  style?: string[];
}
