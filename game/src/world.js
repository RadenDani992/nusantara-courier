// The Senja Archipelago: six islands, their landmarks, the delivery route,
// golden shells, reefs and every procedurally placed palm, house and lantern.
import { WORLD_W, WORLD_H, makeRng, dist } from './config.js';

export const ISLANDS = [
  { id: 'kampung', name: 'Kampung Senja', cx: 1120, cy: 2580, rx: 780, ry: 540, theme: 'village' },
  { id: 'mercusuar', name: 'Mercusuar Karang', cx: 2980, cy: 2980, rx: 570, ry: 430, theme: 'lighthouse' },
  { id: 'pasar', name: 'Pasar Terapung Muara', cx: 4280, cy: 2820, rx: 540, ry: 390, theme: 'market' },
  { id: 'rempah', name: 'Pulau Rempah', cx: 2880, cy: 1720, rx: 450, ry: 330, theme: 'spice' },
  { id: 'wayang', name: 'Gerbang Wayang', cx: 1680, cy: 1020, rx: 720, ry: 500, theme: 'terraces' },
  { id: 'gunung', name: 'Gunung Api Larat', cx: 4320, cy: 1080, rx: 840, ry: 610, theme: 'volcano' },
];

// How deep inside an island a point is: <0.82 dry land, <1 beach, <1.14 shallows.
export function islandDepth(x, y) {
  let best = 99;
  for (const isle of ISLANDS) {
    const dx = (x - isle.cx) / isle.rx;
    const dy = (y - isle.cy) / isle.ry;
    // A wobbled rim so no island is a perfect ellipse.
    const wobble = 1 + 0.055 * Math.sin(Math.atan2(dy, dx) * 5 + isle.cx * 0.01);
    best = Math.min(best, Math.hypot(dx, dy) / wobble);
  }
  return best;
}
export const isLand = (x, y) => islandDepth(x, y) < 0.94;
export const isBeach = (x, y) => islandDepth(x, y) < 1.02;
export const isShallow = (x, y) => islandDepth(x, y) < 1.16;
export const inWorld = (x, y) => x > 60 && x < WORLD_W - 60 && y > 60 && y < WORLD_H - 60;

export const LANDMARKS = [
  { id: 'pos', name: 'Kantor Pos Kampung Senja', short: 'Kantor Pos', x: 980, y: 2420, icon: '✉' },
  { id: 'mercusuar', name: 'Mercusuar Karang', short: 'Mercusuar', x: 2980, y: 2820, icon: '🗼' },
  { id: 'pasar', name: 'Pasar Terapung Muara', short: 'Pasar Terapung', x: 4280, y: 2820, icon: '🏮' },
  { id: 'rempah', name: 'Kebun Rempah', short: 'Kebun Rempah', x: 2880, y: 1660, icon: '🌶' },
  { id: 'wayang', name: 'Gerbang Wayang', short: 'Gerbang Wayang', x: 1680, y: 940, icon: '🎭' },
  { id: 'gunung', name: 'Pos Gunung Api Larat', short: 'Gunung Api', x: 4320, y: 1330, icon: '🌋' },
];
export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

// Ten legs: pick up, sail or walk, deliver. Each leg names its cargo and
// the person waiting, so the route reads as a story across the map.
export const TASKS = [
  { kind: 'pickup', at: 'pos', cargo: 'Paket surat berstempel emas', who: 'Bu Pos Sari', reward: 0, par: 40 },
  { kind: 'deliver', at: 'mercusuar', cargo: 'Paket surat berstempel emas', who: 'Pak Lampu, penjaga mercusuar', reward: 30, par: 75 },
  { kind: 'pickup', at: 'mercusuar', cargo: 'Botol pesan dari kapal jauh', who: 'Pak Lampu', reward: 0, par: 30 },
  { kind: 'deliver', at: 'pasar', cargo: 'Botol pesan dari kapal jauh', who: 'Juragan Pasar Terapung', reward: 35, par: 70 },
  { kind: 'pickup', at: 'pasar', cargo: 'Karung cengkeh wangi', who: 'Juragan Pasar', reward: 0, par: 30 },
  { kind: 'deliver', at: 'wayang', cargo: 'Karung cengkeh wangi', who: 'Dalang Wira di Gerbang Wayang', reward: 45, par: 110 },
  { kind: 'pickup', at: 'wayang', cargo: 'Wayang kulit Arjuna', who: 'Dalang Wira', reward: 0, par: 30 },
  { kind: 'deliver', at: 'gunung', cargo: 'Wayang kulit Arjuna', who: 'Penjaga Pos Gunung Api', reward: 50, par: 95 },
  { kind: 'pickup', at: 'gunung', cargo: 'Batu kawah hangat', who: 'Penjaga Pos Gunung', reward: 0, par: 30 },
  { kind: 'deliver', at: 'pos', cargo: 'Batu kawah hangat', who: 'Bu Pos Sari — festival senja!', reward: 60, par: 120 },
];

export const DOCKS = [
  { island: 'kampung', x: 1780, y: 2920 },
  { island: 'mercusuar', x: 2520, y: 3160 },
  { island: 'pasar', x: 3920, y: 3040 },
  { island: 'rempah', x: 2520, y: 1900 },
  { island: 'wayang', x: 2280, y: 1300 },
  { island: 'gunung', x: 3680, y: 1420 },
];

// Coral reefs: pretty, and they slow a careless boat right down.
export const REEFS = [
  { x: 2220, y: 3060, r: 150 }, { x: 3560, y: 2620, r: 170 },
  { x: 2320, y: 1500, r: 140 }, { x: 3380, y: 1420, r: 160 },
  { x: 1200, y: 1760, r: 150 }, { x: 4860, y: 1980, r: 180 },
];

// A gentle current through the middle strait pushes boats east.
export const CURRENT = { x: 2600, y: 2280, r: 620, pushX: 46, pushY: -10 };

const rng = makeRng(20261224);
function scatterOnIsland(isle, count, maxDepth) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard++ < count * 40) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * maxDepth;
    const x = isle.cx + Math.cos(a) * isle.rx * r;
    const y = isle.cy + Math.sin(a) * isle.ry * r;
    if (islandDepth(x, y) < maxDepth) out.push({ x, y, s: 0.8 + rng() * 0.55, seed: rng() * 10 });
  }
  return out;
}

// Decorations are generated once, seeded, so screenshots and play agree.
export const DECOR = (() => {
  const palms = [], houses = [], rocks = [], flowers = [], lanterns = [], spiceTrees = [];
  for (const isle of ISLANDS) {
    palms.push(...scatterOnIsland(isle, isle.theme === 'volcano' ? 18 : 40, 0.9));
    rocks.push(...scatterOnIsland(isle, 12, 1.0));
    flowers.push(...scatterOnIsland(isle, 64, 0.86));
    lanterns.push(...scatterOnIsland(isle, 13, 0.8));
    if (isle.theme === 'village') houses.push(...scatterOnIsland(isle, 19, 0.72));
    if (isle.theme === 'terraces') houses.push(...scatterOnIsland(isle, 8, 0.7));
    if (isle.theme === 'lighthouse') houses.push(...scatterOnIsland(isle, 5, 0.7));
    if (isle.theme === 'spice') spiceTrees.push(...scatterOnIsland(isle, 26, 0.84));
  }
  // Keep houses and palms clear of the landmark clearings.
  const clear = (p) => LANDMARKS.every((l) => dist(p.x, p.y, l.x, l.y) > 150);
  return {
    palms: palms.filter(clear), houses: houses.filter(clear),
    rocks, flowers, lanterns: lanterns.filter(clear), spiceTrees,
  };
})();

// Market boats ring the floating-market islet, awnings up, lanterns lit.
export const MARKET_BOATS = (() => {
  const out = [];
  const isle = ISLANDS[2];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.16;
    out.push({
      x: isle.cx + Math.cos(a) * isle.rx * 1.04,
      y: isle.cy + Math.sin(a) * isle.ry * 1.04,
      a: a + Math.PI / 2, hue: i % 5, seed: i * 1.7,
    });
  }
  return out;
})();

// Stalls crowd the market islet itself, so stepping ashore still feels
// like a market: awnings, crates of spice and fruit, hanging lanterns.
export const MARKET_STALLS = (() => {
  const out = [];
  const isle = ISLANDS[2];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.42;
    out.push({
      x: isle.cx + Math.cos(a) * isle.rx * 0.52,
      y: isle.cy + Math.sin(a) * isle.ry * 0.52,
      hue: i % 5, seed: i * 2.9,
    });
  }
  return out;
})();

// Twenty-four golden shells: some on beaches, some in the shallows,
// a few only reachable by boat. Worth coins and a satisfying chime.
export const SHELLS = (() => {
  const out = [];
  let guard = 0;
  while (out.length < 24 && guard++ < 4000) {
    const x = 200 + rng() * (WORLD_W - 400);
    const y = 200 + rng() * (WORLD_H - 400);
    const d = islandDepth(x, y);
    if (d > 0.78 && d < 1.22 && out.every((s) => dist(s.x, s.y, x, y) > 340)) {
      out.push({ x, y, taken: false, seed: rng() * 10 });
    }
  }
  return out;
})();

// Villagers wander their home island and say useful, cheerful things.
export const NPC_SEEDS = [
  { island: 0, name: 'Nenek Rara', color: '#e4572e', line: 'Perahu di dermaga timur, nak!' },
  { island: 0, name: 'Bimo', color: '#2a9d8f', line: 'Kerang emas di pantai, coba cari!' },
  { island: 0, name: 'Sinta', color: '#e9c46a', line: 'Angin barat bikin perahu ngebut.' },
  { island: 1, name: 'Tio', color: '#457b9d', line: 'Karang pink itu lambat, hati-hati.' },
  { island: 2, name: 'Mak Ijah', color: '#9b5de5', line: 'Cengkeh paling wangi di sini!' },
  { island: 2, name: 'Rudi', color: '#f15bb5', line: 'Lampion pasar nyala saat senja.' },
  { island: 4, name: 'Laras', color: '#00bbf9', line: 'Dalang menunggu di gerbang.' },
  { island: 5, name: 'Pak Bara', color: '#ef476f', line: 'Gunungnya batuk kecil saja, aman.' },
  { island: 3, name: 'Dewi', color: '#06d6a0', line: 'Rempah di sini harum sekali.' },
];
