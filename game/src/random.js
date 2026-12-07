// Gol Kilat — a tiny seeded RNG so every match replays exactly.
// The whole simulation draws from one stream per match; give two runs
// the same seed and they produce the same bytes.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // float in [lo, hi)
    range(lo, hi) {
      return lo + next() * (hi - lo);
    },
    // integer in [lo, hi]
    int(lo, hi) {
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    // pick one element of an array
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    // a spread angle in radians, centred on 0
    spread(degrees) {
      const half = ((degrees * Math.PI) / 180) / 2;
      return (next() * 2 - 1) * half;
    },
  };
}
