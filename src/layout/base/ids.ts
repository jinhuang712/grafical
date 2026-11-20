// The order of ids, the same on any machine. Pure.

/** Two ids compared by their UTF-16 code units, as `<` compares strings: never by locale. */
export function cmpIds(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}
