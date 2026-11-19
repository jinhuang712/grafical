// Line break opportunities (specs/decisions, "Bundled fonts"). Pure functions over characters.

const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}　-〿＀-￯]/u;
const ALNUM = /[\p{L}\p{N}]/u;

/** Must not start a line. */
const CLOSING = new Set([..."，。、：；！？）」』》】〕〉”’…‥·,.;:!?)]}%"]);
/** Must not end a line. */
const OPENING = new Set([..."（「『《【〔〈“‘([{"]);
/** A pair of these is never split. */
const JOINED = new Set([..."…—‥"]);
/** In Latin text a line may break after these. */
const AFTER = new Set([..."-_/"]);

/** Whether a character is a space or a tab: the characters a line may end in, which the caller trims. */
export function isSpace(ch: string): boolean {
  return ch === " " || ch === "\t";
}

/** Whether the rules forbid a break between two characters, whatever else is true. */
function forbidsBreak(prev: string, cur: string): boolean {
  if (isSpace(cur) || CLOSING.has(cur) || OPENING.has(prev)) return true;
  return JOINED.has(prev) && JOINED.has(cur);
}

/** Whether a break between two characters is wanted: after a space, beside a CJK character, or after a joiner between two letters or digits. */
function wantsBreak(prev: string, cur: string, before: string | undefined): boolean {
  if (isSpace(prev) || CJK.test(prev) || CJK.test(cur)) return true;
  if (!AFTER.has(prev)) return false;
  return before !== undefined && ALNUM.test(before) && ALNUM.test(cur);
}

/**
 * Indices i (0 < i < chars.length) where a line may break before chars[i].
 * Spaces stay with the text before the break, and the caller trims them.
 */
export function breakPoints(chars: string[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < chars.length; i++) {
    const prev = chars[i - 1] as string;
    const cur = chars[i] as string;
    if (forbidsBreak(prev, cur)) continue;
    if (wantsBreak(prev, cur, chars[i - 2])) out.push(i);
  }
  return out;
}
