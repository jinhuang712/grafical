import { z } from "zod";
import { nodeId, text } from "./fields.ts";

/** The words that reset an attribute. */
export const RESET = "-";

/** What a flag's words must be. */
export interface Words {
  /** The value the words stand for, checked as the file's field is. */
  check: z.ZodType;
  /** `-` resets the attribute. */
  reset: boolean;
  /** Words that read as a number are the number. */
  number: boolean;
  /** The words are a comma-separated list, each item checked. */
  list: boolean;
  /** The words mark styles: `a,b`, `+a`, `-a` or `-` (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
  marks: boolean;
}

/** A flag's words: their check, and how they read, none of the ways unless `how` says. */
export const words = (check: z.ZodType, how: Partial<Omit<Words, "check">> = {}): Words => ({
  check,
  reset: how.reset ?? false,
  number: how.number ?? false,
  list: how.list ?? false,
  marks: how.marks ?? false,
});

export const ID = words(nodeId);
export const TEXT = words(text);
export const ON_OFF = words(z.enum(["on", "off"]));
export const STYLE = words(nodeId, { marks: true });

/** Words that `-` may also take, to reset the attribute. */
export const resettable = (check: z.ZodType) => words(check, { reset: true });

/** Words that read as a number, or `-` to reset the attribute. */
export const resettableNumber = (check: z.ZodType) => words(check, { reset: true, number: true });

/** A place among an object's kind: first, last, or before or after one of them. */
export const PLACE = { first: z.boolean(), last: z.boolean(), before: ID, after: ID };

/** An operation's fields: a flag's words, the ids it names, or a switch without words. */
type Field = Words | z.ZodType;

/** Whether an operation's field takes words, rather than ids or a switch. */
export const isWords = (f: Field): f is Words => "check" in f && "marks" in f;

export interface Spec {
  fields: Record<string, Field>;
  /** The flags it cannot leave out. */
  required: readonly string[];
  /** How each of its ids is checked, for an operation on many objects. */
  ids?: Words;
}

/** An operation on the objects its ids name. */
export const many = <
  const F extends Record<string, Field>,
  const R extends readonly (keyof F)[] = [],
>(
  ids: Words,
  fields: F,
  required?: R,
) => ({ ids, fields, required: (required ?? []) as R });

/** An operation on one object, or on the whole diagram. */
export const one = <
  const F extends Record<string, Field>,
  const R extends readonly (keyof F)[] = [],
>(
  fields: F,
  required?: R,
) => ({ fields, required: (required ?? []) as R });

/** A field as its flag: bendAt is bend-at. */
export const flagOf = (field: string) => field.replace(/[A-Z]/g, (x) => `-${x.toLowerCase()}`);

/** Words that read as a number, as the number; other words as they are, for the check to refuse. */
export const numberOf = (v: string): number | string =>
  /^-?[0-9]+(\.[0-9]+)?$/.test(v) ? Number(v) : v;

/** A comma-separated list, with no empty item. */
export const listOf = (v: string): string[] =>
  v
    .split(",")
    .map((x) => x.trim())
    .filter((x) => x !== "");
