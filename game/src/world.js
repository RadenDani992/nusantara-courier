// The Senja Archipelago in three dimensions: six procedural islands,
// their landmarks, the golden delivery route and every seeded palm,
// house and lantern. World logic runs in the old map's pixel space
// (5600 x 3800); the renderer scales it down by twenty, so one 3D unit
// is twenty map pixels and a courier crossing the strait really sails.

export const WORLD_W = 5600;
export const WORLD_H = 3800;
export const SCALE = 1 / 20;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Value noise with smooth interpolation: the grain of hills, beaches
// and the procedural ground texture all come from this one field.
function hash2(x, y) {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(
    lerp(hash2(xi, yi), hash2(xi + 1, yi), u),
    lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}
export const fbm = (x, y) =>
  noise2(x, y) * 0.55 + noise2(x * 2.13, y * 2.13) * 0.3 +
  noise2(x * 4.41, y * 4.41) * 0.15;

export const ISLANDS = [
  { id: 'kampung', name: 'Kampung Senja', cx: 1120, cy: 2580, rx: 780, ry: 540, theme: 'village', peak: 2.9 },
  { id: 'mercusuar', name: 'Mercusuar Karang', cx: 2980, cy: 2980, rx: 570, ry: 430, theme: 'lighthouse', peak: 3.7 },
  { id: 'pasar', name: 'Pasar Terapung Muara', cx: 4280, cy: 2820, rx: 540, ry: 390, theme: 'market', peak: 1.5 },
  { id: 'rempah', name: 'Pulau Rempah', cx: 2880, cy: 1720, rx: 450, ry: 330, theme: 'spice', peak: 3.1 },
  { id: 'wayang', name: 'Gerbang Wayang', cx: 1680, cy: 1020, rx: 720, ry: 500, theme: 'terraces', peak: 4.7 },
  { id: 'gunung', name: 'Gunung Api Larat', cx: 4320, cy: 1080, rx: 840, ry: 610, theme: 'volcano', peak: 12.5 },
];

// How deep inside an island a point is: <0.82 dry land, <1 beach,
// <1.14 shallows. The rim wobbles so no island is a perfect ellipse.
export function islandDepth(x, y) {
  let best = 99;
  for (const isle of ISLANDS) {
    const dx = (x - isle.cx) / isle.rx;
    const dy = (y - isle.cy) / isle.ry;
    const ang = Math.atan2(dy, dx);
    const wobble = 1 + 0.055 * Math.sin(ang * 5 + isle.cx * 0.01)
      + 0.03 * Math.sin(ang * 9 + isle.cy * 0.013);
    best = Math.min(best, Math.hypot(dx, dy) / wobble);
  }
  return best;
}
export const isLand = (x, y) => islandDepth(x, y) < 0.96;
export const inWorld = (x, y) => x > 80 && x < WORLD_W - 80 && y > 80 && y < WORLD_H - 80;

// Terrain height in 3D units. Each island rises from a sandy rim;
// the volcano is a real cone with a glowing crater bowl, and the
// wayang island is cut into rice terraces.
export function heightAt(x, y) {
  let h = -3.4;
  for (const isle of ISLANDS) {
    const dx = (x - isle.cx) / isle.rx;
    const dy = (y - isle.cy) / isle.ry;
    const ang = Math.atan2(dy, dx);
    const wobble = 1 + 0.055 * Math.sin(ang * 5 + isle.cx * 0.01)
      + 0.03 * Math.sin(ang * 9 + isle.cy * 0.013);
    const d = Math.hypot(dx, dy) / wobble;
    let ih;
    if (isle.theme === 'volcano') {
      const cone = Math.pow(Math.max(0, 1 - d), 1.25) * isle.peak;
      const crater = -2.6 * Math.exp(-(d * d) / 0.012);
      const ridges = (fbm(x * 0.004, y * 0.004) - 0.5) * 2.4 * Math.max(0, 1 - d);
      ih = cone + crater + ridges + 0.25;
    } else if (isle.theme === 'terraces') {
      const base = Math.pow(Math.max(0, 1 - d), 1.35) * isle.peak;
      const steps = Math.floor(base / 0.55) * 0.55 + smooth(0.35, 0.55, base % 0.55) * 0.55;
      ih = lerp(base, steps, 0.72) + (fbm(x * 0.006, y * 0.006) - 0.5) * 0.35 + 0.22;
    } else {
      const base = Math.pow(Math.max(0, 1 - d), 1.5) * isle.peak;
      ih = base + (fbm(x * 0.005 + isle.cx, y * 0.005) - 0.5) * 0.85 * Math.min(1, base + 0.3) + 0.2;
    }
    if (d > 1) ih = Math.min(ih, 0.2 - (d - 1) * 6.5);
    h = Math.max(h, ih);
  }
  return h;
}

// Map pixels -> 3D ground position (x east, z south, y up).
export const to3D = (x, y) => [(x - WORLD_W / 2) * SCALE, (y - WORLD_H / 2) * SCALE];

export const LANDMARKS = [
  { id: 'pos', name: 'Kantor Pos Kampung Senja', short: 'Kantor Pos', x: 980, y: 2420, icon: '✉' },
  { id: 'mercusuar', name: 'Mercusuar Karang', short: 'Mercusuar', x: 2980, y: 2820, icon: '🗼' },
  { id: 'pasar', name: 'Pasar Terapung Muara', short: 'Pasar Terapung', x: 4280, y: 2820, icon: '🏮' },
  { id: 'rempah', name: 'Kebun Rempah', short: 'Kebun Rempah', x: 2880, y: 1660, icon: '🌶' },
  { id: 'wayang', name: 'Gerbang Wayang', short: 'Gerbang Wayang', x: 1680, y: 940, icon: '🎭' },
  { id: 'gunung', name: 'Pos Gunung Api Larat', short: 'Gunung Api', x: 4320, y: 1330, icon: '🌋' },
];
export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

// Ten legs: pick up, walk or sail, deliver. Each leg names its cargo
// and the person waiting, so the route reads as a story across the map.
export const TASKS = [
  { kind: 'pickup', at: 'pos', cargo: 'Paket surat berstempel emas', who: 'Bu Pos Sari', reward: 0 },
  { kind: 'deliver', at: 'mercusuar', cargo: 'Paket surat berstempel emas', who: 'Pak Lampu, penjaga mercusuar', reward: 30 },
  { kind: 'pickup', at: 'mercusuar', cargo: 'Botol pesan dari kapal jauh', who: 'Pak Lampu', reward: 0 },
  { kind: 'deliver', at: 'pasar', cargo: 'Botol pesan dari kapal jauh', who: 'Juragan Pasar Terapung', reward: 35 },
  { kind: 'pickup', at: 'pasar', cargo: 'Karung cengkeh wangi', who: 'Juragan Pasar', reward: 0 },
  { kind: 'deliver', at: 'wayang', cargo: 'Karung cengkeh wangi', who: 'Dalang Wira di Gerbang Wayang', reward: 45 },
  { kind: 'pickup', at: 'wayang', cargo: 'Wayang kulit Arjuna', who: 'Dalang Wira', reward: 0 },
  { kind: 'deliver', at: 'gunung', cargo: 'Wayang kulit Arjuna', who: 'Penjaga Pos Gunung Api', reward: 50 },
  { kind: 'pickup', at: 'gunung', cargo: 'Batu kawah hangat', who: 'Penjaga Pos Gunung', reward: 0 },
  { kind: 'deliver', at: 'pos', cargo: 'Batu kawah hangat', who: 'Bu Pos Sari — festival senja!', reward: 60 },
];

export const DOCKS = [
  { island: 'kampung', x: 1780, y: 2920 },
  { island: 'mercusuar', x: 2520, y: 3160 },
  { island: 'pasar', x: 3920, y: 3040 },
  { island: 'rempah', x: 2520, y: 1900 },
  { island: 'wayang', x: 2280, y: 1300 },
  { island: 'gunung', x: 3680, y: 1420 },
];

export const REEFS = [
  { x: 2220, y: 3060, r: 150 }, { x: 3560, y: 2620, r: 170 },
  { x: 2320, y: 1500, r: 140 }, { x: 3380, y: 1420, r: 160 },
  { x: 1200, y: 1760, r: 150 }, { x: 4860, y: 1980, r: 180 },
];

const rng = makeRng(20261226);
function scatterOnIsland(isle, count, maxDepth, minDepth = 0) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard++ < count * 60) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * maxDepth;
    const x = isle.cx + Math.cos(a) * isle.rx * r;
    const y = isle.cy + Math.sin(a) * isle.ry * r;
    const d = islandDepth(x, y);
    if (d > minDepth && d < maxDepth && heightAt(x, y) > 0.32) {
      out.push({ x, y, seed: rng() * 10, s: 0.8 + rng() * 0.55, rot: rng() * Math.PI * 2 });
    }
  }
  return out;
}

// Palms hug the beaches, broadleaf trees fill the interiors, pines
// climb the volcano's lower slopes.
export const PALMS = ISLANDS.flatMap((isle, i) =>
  scatterOnIsland(isle, [46, 26, 14, 24, 30, 18][i], 0.97, 0.62));
export const TREES = ISLANDS.flatMap((isle, i) =>
  scatterOnIsland(isle, [34, 12, 4, 40, 26, 30][i], 0.8));
export const HOUSES = [
  ...scatterOnIsland(ISLANDS[0], 16, 0.72),
  ...scatterOnIsland(ISLANDS[3], 6, 0.7),
  ...scatterOnIsland(ISLANDS[4], 8, 0.66),
].filter((h) => LANDMARKS.every((l) => dist(h.x, h.y, l.x, l.y) > 210));
export const LANTERNS = ISLANDS.flatMap((isle, i) =>
  scatterOnIsland(isle, [14, 8, 18, 8, 12, 6][i], 0.92));
export const ROCKS = [
  ...REEFS.flatMap((r) => Array.from({ length: 7 }, () => ({
    x: r.x + (rng() - 0.5) * r.r * 1.5, y: r.y + (rng() - 0.5) * r.r * 1.5,
    seed: rng() * 10, s: 0.7 + rng() * 1.3, rot: rng() * 6.28, reef: true,
  }))),
  ...ISLANDS.flatMap((isle) => scatterOnIsland(isle, 9, 0.98, 0.7)),
];
export const STALLS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2 + 0.35;
  const isle = ISLANDS[2];
  return {
    x: isle.cx + Math.cos(a) * isle.rx * 0.55,
    y: isle.cy + Math.sin(a) * isle.ry * 0.55,
    hue: i % 5, seed: i * 2.9, rot: -a,
  };
});
// Spice garden rows on Pulau Rempah: neat dotted lines of chili red.
export const SPICE_ROWS = Array.from({ length: 90 }, (_, i) => {
  const row = Math.floor(i / 15), col = i % 15;
  return { x: 2620 + col * 38 + (row % 2) * 19, y: 1520 + row * 52, seed: i * 1.3 };
});

export const SHELLS = (() => {
  const out = [];
  let guard = 0;
  while (out.length < 24 && guard++ < 6000) {
    const x = 220 + rng() * (WORLD_W - 440);
    const y = 220 + rng() * (WORLD_H - 440);
    const d = islandDepth(x, y);
    if (d > 0.8 && d < 1.2 && out.every((s) => dist(s.x, s.y, x, y) > 330)) {
      out.push({ x, y, taken: false, seed: rng() * 10 });
    }
  }
  return out;
})();

export const NPC_SEEDS = [
  { island: 0, name: 'Nenek Rara', color: [0.89, 0.34, 0.18], line: 'Perahu di dermaga timur, nak!' },
  { island: 0, name: 'Bimo', color: [0.16, 0.62, 0.56], line: 'Kerang emas di pantai, coba cari!' },
  { island: 0, name: 'Sinta', color: [0.91, 0.77, 0.42], line: 'Angin barat bikin perahu ngebut.' },
  { island: 1, name: 'Tio', color: [0.27, 0.49, 0.61], line: 'Karang pink itu lambat, hati-hati.' },
  { island: 2, name: 'Mak Ijah', color: [0.61, 0.36, 0.9], line: 'Cengkeh paling wangi di sini!' },
  { island: 2, name: 'Rudi', color: [0.95, 0.37, 0.71], line: 'Lampion pasar nyala saat senja.' },
  { island: 4, name: 'Laras', color: [0, 0.73, 0.98], line: 'Dalang menunggu di gerbang.' },
  { island: 5, name: 'Pak Bara', color: [0.94, 0.28, 0.44], line: 'Gunungnya batuk kecil saja, aman.' },
  { island: 3, name: 'Dewi', color: [0.02, 0.84, 0.63], line: 'Rempah di sini harum sekali.' },
];
