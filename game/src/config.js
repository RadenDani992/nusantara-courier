// Nusantara Courier — shared constants, palette and small math helpers.
// The whole archipelago is drawn procedurally on one canvas: no images,
// no fonts, no network. Sunset deepens into dusk as deliveries are made.

export const WORLD_W = 5600;
export const WORLD_H = 3800;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const angleTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);

// Deterministic seeded random so the world is the same every visit.
export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Colour helpers: mix two [r,g,b] triples and format for canvas.
export function mix(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}
export const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// Sunset (phase 0) to lantern dusk (phase 1) palette stops.
export const SKY = {
  waterTopSunset: [46, 110, 138], waterTopDusk: [24, 52, 92],
  waterBotSunset: [24, 74, 110], waterBotDusk: [13, 32, 66],
  sandSunset: [244, 205, 146], sandDusk: [196, 158, 118],
  grassSunset: [92, 168, 92], grassDusk: [52, 112, 78],
  grassDeepSunset: [58, 132, 76], grassDeepDusk: [34, 86, 60],
  glowSunset: [255, 176, 92], glowDusk: [255, 140, 84],
};

export const INK = '#2b1d3a';
export const PARCHMENT = '#fff3d6';
export const GOLD = '#ffc94d';
export const CORAL = '#ff7a59';
export const TEAL = '#2ec4b6';
