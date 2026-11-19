// The random stream of the fuzz generator, and the draws it makes from it.

/** mulberry32: a small, fast, seeded generator. Never Math.random (DESIGNS.md, "The same file gives the same picture on any machine"). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The draws a generator makes from a stream: an integer in a range, an item of a list, a chance. */
export function draws(r: () => number) {
  return {
    int: (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1)),
    pick: <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)] as T,
    chance: (p: number) => r() < p,
  };
}

/** A made-up text of `lo` to `hi` characters. */
export type Text = (lo: number, hi: number) => string;

const LATIN = "abcdefghijklmnopqrstuvwxyz";
const WORDS = ["read", "write", "sync", "publish", "consume", "fetch", "retry", "cache", "GET"];
const HANZI = "订单库存缓存同步读取写入消息队列重试价格目录用户服务数据查询更新删除通知日志";

/** The texts of a stream: now and then Chinese, otherwise Latin letters, some of them a known word first. */
export function textsFrom(r: () => number): Text {
  const { int, pick, chance } = draws(r);
  return (lo, hi) => {
    const len = int(lo, hi);
    if (chance(0.2)) {
      let s = "";
      for (let i = 0; i < len; i++) s += pick([...HANZI]);
      return s;
    }
    let s = chance(0.5) ? pick(WORDS) : "";
    while (s.length < len) {
      if (s.length > 0 && chance(0.2)) s += " ";
      else s += pick([...LATIN]);
    }
    return s.slice(0, len).trim() || "ab";
  };
}
