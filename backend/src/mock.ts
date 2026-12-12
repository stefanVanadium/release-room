// Deterministic helpers: seeded RNG and url hash -> mock stats.
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** views / likes / botScore derived only from the url (same url -> same numbers). */
export function mockStats(url: string) {
  const rnd = mulberry32(hashString(url));
  const views = Math.round(300 + Math.pow(rnd(), 3) * 180000);
  const suspicious = rnd() < 0.12;
  const likeRatio = suspicious ? 0.3 + rnd() * 0.3 : 0.04 + rnd() * 0.12;
  const botScore = suspicious ? 70 + Math.floor(rnd() * 29) : Math.floor(rnd() * 32);
  return { views, likes: Math.round(views * likeRatio), botScore, flagged: botScore >= 70 };
}
