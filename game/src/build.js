// Everything visible is built here from primitives: the heightfield
// terrain with painted vertex colours, palms, stilt houses, the
// striped lighthouse, the split wayang gate, market stalls, docks,
// distant volcano silhouettes and the courier's perahu. No textures,
// no models, no network — just geometry and the sunset shader.

import { Builder, V3 } from './engine.js';
import {
  ISLANDS, LANDMARKS, DOCKS, PALMS, TREES, HOUSES, LANTERNS, ROCKS,
  STALLS, SPICE_ROWS, heightAt, islandDepth, to3D, clamp, lerp, fbm, makeRng,
} from './world.js';

const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const SAND = [0.93, 0.79, 0.55];
const SAND_WET = [0.78, 0.63, 0.44];
const GRASS = [0.26, 0.54, 0.29];
const GRASS_DEEP = [0.13, 0.4, 0.25];
const GRASS_DRY = [0.55, 0.58, 0.3];
const ROCK = [0.45, 0.4, 0.38];
const ASH = [0.32, 0.29, 0.3];
const LAVA = [1.0, 0.38, 0.1];
const SEABED = [0.35, 0.55, 0.5];
const WOOD = [0.45, 0.3, 0.18];
const WOOD_DARK = [0.32, 0.2, 0.12];
const CREAM = [0.96, 0.89, 0.76];
const TERRA = [0.72, 0.32, 0.2];
const BRICK = [0.62, 0.3, 0.22];
const GOLD = [1.0, 0.78, 0.3];
const LAMP = [1.0, 0.72, 0.32];

function ground(x, y) {
  const [gx, gz] = to3D(x, y);
  return [gx, heightAt(x, y), gz];
}

// The terrain: a dense heightfield whose vertex colours paint sand,
// grass, terrace water, rock and ash by height, slope and noise.
export function buildTerrain(gl) {
  const b = new Builder();
  const STEP = 3.0, X0 = -175, X1 = 175, Z0 = -125, Z1 = 125;
  const nx = Math.floor((X1 - X0) / STEP), nz = Math.floor((Z1 - Z0) / STEP);
  const px = (gx) => gx / 0.05 + 2800;
  const py = (gz) => gz / 0.05 + 1900;
  const heights = [];
  for (let j = 0; j <= nz; j++) {
    heights.push([]);
    for (let i = 0; i <= nx; i++) {
      heights[j].push(heightAt(px(X0 + i * STEP), py(Z0 + j * STEP)));
    }
  }
  const vertAt = (i, j) => {
    const gx = X0 + i * STEP, gz = Z0 + j * STEP;
    const h = heights[j][i];
    const hx = heights[j][Math.min(nx, i + 1)] - heights[j][Math.max(0, i - 1)];
    const hz = heights[Math.min(nz, j + 1)][i] - heights[Math.max(0, j - 1)][i];
    const n = V3.norm([-hx / (2 * STEP), 1, -hz / (2 * STEP)]);
    const wx = px(gx), wy = py(gz);
    const depth = islandDepth(wx, wy);
    const grain = fbm(wx * 0.004, wy * 0.004) * 0.7 + fbm(wx * 0.021, wy * 0.021) * 0.3;
    const slope = 1 - n[1];
    let col, glow = 0;
    if (h < -0.4) col = mix3(SEABED, [0.1, 0.3, 0.38], clamp((-h - 0.4) / 3, 0, 1));
    else if (h < 0.34) col = mix3(SAND_WET, SAND, clamp((h + 0.4) / 0.74, 0, 1));
    else {
      col = mix3(GRASS, GRASS_DEEP, clamp(grain * 1.3 - 0.15, 0, 1));
      col = mix3(col, GRASS_DRY, clamp((grain - 0.62) * 1.6, 0, 0.55));
      col = mix3(col, SAND, clamp((0.62 - h) * 2.2, 0, 1) * 0.8);
      // Rice-terrace shelves on the wayang island hold mirror water.
      const wayang = ISLANDS[4];
      const wd = Math.hypot((wx - wayang.cx) / wayang.rx, (wy - wayang.cy) / wayang.ry);
      if (wd < 0.92 && h > 0.7 && slope < 0.1) {
        col = mix3(col, [0.45, 0.72, 0.62], 0.55);
      }
      // The volcano: green skirts, ash cone, glowing crater seams.
      const gunung = ISLANDS[5];
      const gd = Math.hypot((wx - gunung.cx) / gunung.rx, (wy - gunung.cy) / gunung.ry);
      if (gd < 1.0) {
        col = mix3(col, ASH, clamp((h - 2.6) / 4.5, 0, 1));
        col = mix3(col, ROCK, clamp((h - 6) / 5, 0, 1) * 0.7);
        if (gd < 0.17) {
          const seam = fbm(wx * 0.02, wy * 0.02);
          col = mix3([0.16, 0.13, 0.13], LAVA, clamp((seam - 0.42) * 2.4, 0, 1));
          glow = clamp((seam - 0.45) * 2.2, 0, 1) * 1.6;
        }
      }
      col = mix3(col, ROCK, clamp((slope - 0.34) * 2.4, 0, 0.85));
    }
    if (depth > 1.02 && h > -0.4) col = mix3(col, SAND_WET, 0.5);
    return { p: [gx, h, gz], n, col, glow };
  };
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = vertAt(i, j), c = vertAt(i + 1, j);
      const d = vertAt(i, j + 1), e = vertAt(i + 1, j + 1);
      for (const v of [a, d, c, c, d, e]) b.vert(v.p, v.n, v.col, v.glow);
    }
  }
  return b.upload(gl);
}

export function buildWater(gl) {
  const b = new Builder();
  const R = 420;
  b.quad([-R, 0, -R], [-R, 0, R], [R, 0, R], [R, 0, -R], [1, 1, 1]);
  return b.upload(gl);
}

function palm(b, x, y, s, seed) {
  const [gx, gy, gz] = ground(x, y);
  const lean = Math.sin(seed * 7.3) * 0.16;
  b.push().translate(gx, gy - 0.1, gz).rotateZ(lean).rotateY(seed * 3.1);
  let px = 0, py = 0;
  const segs = 3, segH = 1.13 * s;
  for (let i = 0; i < segs; i++) {
    b.push().translate(px, py, 0).rotateZ(-0.07 * i);
    b.cyl(0.13 * s * (1 - i * 0.16), 0.11 * s * (1 - i * 0.16), segH, 6,
      mix3(WOOD, [0.55, 0.42, 0.3], i / segs));
    b.pop();
    px += Math.sin(0.07 * i) * segH * 0.9;
    py += Math.cos(0.07 * i) * segH;
  }
  b.push().translate(px, py, 0);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + seed;
    const droop = 0.55 + (i % 3) * 0.16;
    const len = 1.95 * s;
    const dir = [Math.cos(a), 0, Math.sin(a)];
    const mid = [dir[0] * len * 0.55, 0.42 * s, dir[2] * len * 0.55];
    const tip = [dir[0] * len, 0.42 * s - droop * s, dir[2] * len];
    const side = [-dir[2] * 0.26 * s, 0, dir[0] * 0.26 * s];
    const green = mix3([0.16, 0.5, 0.24], [0.35, 0.66, 0.3], (i % 4) / 3);
    b.quad([-side[0], 0, -side[2]], [side[0], 0, side[2]],
      [mid[0] + side[0] * 0.6, mid[1], mid[2] + side[2] * 0.6],
      [mid[0] - side[0] * 0.6, mid[1], mid[2] - side[2] * 0.6], green);
    b.tri([mid[0] - side[0] * 0.6, mid[1], mid[2] - side[2] * 0.6],
      [mid[0] + side[0] * 0.6, mid[1], mid[2] + side[2] * 0.6], tip, green);
  }
  for (let i = 0; i < 2; i++) {
    b.push().translate(Math.cos(i * 2.1) * 0.22 * s, -0.18 * s, Math.sin(i * 2.1) * 0.22 * s);
    b.box(0.21 * s, 0.21 * s, 0.21 * s, [0.42, 0.34, 0.16]);
    b.pop();
  }
  b.pop().pop();
}

function tree(b, x, y, s, seed, pine) {
  const [gx, gy, gz] = ground(x, y);
  b.push().translate(gx, gy - 0.1, gz).rotateY(seed * 5.7);
  b.cyl(0.16 * s, 0.1 * s, 1.5 * s, 5, WOOD_DARK);
  if (pine) {
    for (let i = 0; i < 3; i++) {
      b.push().translate(0, (1.1 + i * 0.85) * s, 0);
      b.cyl((1.25 - i * 0.32) * s, 0.05, 1.5 * s, 8,
        mix3([0.1, 0.36, 0.24], [0.18, 0.48, 0.3], i / 2));
      b.pop();
    }
  } else {
    const greens = [[0.15, 0.46, 0.24], [0.22, 0.56, 0.27], [0.32, 0.62, 0.3]];
    for (let i = 0; i < 2; i++) {
      b.push().translate(Math.cos(seed + i * 2.2) * 0.62 * s,
        (2.0 + i * 0.5) * s, Math.sin(seed + i * 2.2) * 0.55 * s)
        .scale(1, 0.78, 1);
      b.sphere((1.28 - i * 0.2) * s, 6, 4, greens[i % 3]);
      b.pop();
    }
  }
  b.pop();
}

function house(b, x, y, s, rot, wallCol, roofCol) {
  const [gx, gy, gz] = ground(x, y);
  b.push().translate(gx, gy, gz).rotateY(rot).scale(s, s, s);
  for (const [sx, sz] of [[-0.9, -0.7], [0.9, -0.7], [-0.9, 0.7], [0.9, 0.7]]) {
    b.push().translate(sx, 0.25, sz); b.box(0.14, 0.9, 0.14, WOOD_DARK); b.pop();
  }
  b.push().translate(0, 1.25, 0); b.box(2.3, 1.35, 1.9, wallCol); b.pop();
  b.push().translate(0, 1.92, 0); b.prism(2.9, 1.05, 2.5, roofCol); b.pop();
  b.push().translate(0.45, 1.1, 0.96); b.box(0.55, 1.1, 0.06, WOOD_DARK); b.pop();
  b.push().translate(-0.6, 1.45, 0.96); b.box(0.5, 0.5, 0.06, LAMP, 0.9); b.pop();
  b.push().translate(1.16, 1.45, 0.2); b.box(0.06, 0.5, 0.5, LAMP, 0.9); b.pop();
  b.pop();
}

function lantern(b, x, y, s = 1) {
  const [gx, gy, gz] = ground(x, y);
  b.push().translate(gx, Math.max(gy, -0.2), gz).scale(s, s, s);
  b.cyl(0.05, 0.04, 1.9, 5, WOOD_DARK);
  b.push().translate(0, 1.95, 0); b.box(0.36, 0.42, 0.36, LAMP, 1.5); b.pop();
  b.push().translate(0, 2.12, 0); b.cyl(0.3, 0.02, 0.22, 7, TERRA); b.pop();
  b.pop();
}

function dock(b, x, y) {
  const [gx, gz] = to3D(x, y);
  // Point the jetty away from the nearest island centre.
  let best = ISLANDS[0], bd = 1e9;
  for (const isle of ISLANDS) {
    const d = Math.hypot(x - isle.cx, y - isle.cy);
    if (d < bd) { bd = d; best = isle; }
  }
  const ang = Math.atan2(y - best.cy, x - best.cx);
  b.push().translate(gx, 0.32, gz).rotateY(-ang);
  for (let i = 0; i < 7; i++) {
    b.push().translate(i * 0.62, 0, 0);
    b.box(0.56, 0.12, 1.5, mix3(WOOD, WOOD_DARK, (i % 3) / 3));
    b.pop();
    for (const sz of [-0.62, 0.62]) {
      b.push().translate(i * 0.62, -0.55, sz);
      b.cyl(0.09, 0.09, 1.1, 5, WOOD_DARK);
      b.pop();
    }
  }
  b.pop();
}

function stall(b, s) {
  const [gx, gy, gz] = ground(s.x, s.y);
  const awnings = [[0.85, 0.3, 0.35], [0.15, 0.65, 0.6], [0.95, 0.65, 0.2],
    [0.55, 0.35, 0.85], [0.95, 0.45, 0.65]];
  const col = awnings[s.hue];
  b.push().translate(gx, Math.max(gy, 0.15), gz).rotateY(s.rot);
  b.push().translate(0, 0.55, 0); b.box(2.0, 0.85, 1.15, WOOD); b.pop();
  for (const [sx, sz] of [[-0.95, -0.55], [0.95, -0.55], [-0.95, 0.55], [0.95, 0.55]]) {
    b.push().translate(sx, 1.15, sz); b.box(0.09, 2.3, 0.09, WOOD_DARK); b.pop();
  }
  b.push().translate(0, 2.3, 0); b.prism(2.5, 0.75, 1.7, col); b.pop();
  b.push().translate(0, 2.68, 0); b.box(2.52, 0.1, 0.5, CREAM); b.pop();
  // Crates of fruit and spice, bright piles under the awning.
  const piles = [[0.95, 0.5, 0.15], [0.85, 0.2, 0.25], [0.4, 0.75, 0.3], [0.95, 0.8, 0.25]];
  for (let i = 0; i < 4; i++) {
    b.push().translate(-0.72 + i * 0.48, 1.08, 0.28);
    b.sphere(0.24, 7, 5, piles[(i + s.hue) % 4]);
    b.pop();
    b.push().translate(-0.72 + i * 0.48, 0.92, 0.28);
    b.box(0.42, 0.2, 0.42, WOOD_DARK);
    b.pop();
  }
  b.push().translate(0.8, 1.95, 0.62); b.sphere(0.17, 7, 5, LAMP, 1.6); b.pop();
  b.push().translate(-0.8, 1.95, 0.62); b.sphere(0.17, 7, 5, [1, 0.5, 0.4], 1.6); b.pop();
  b.pop();
}

function postOffice(b) {
  const lm = LANDMARKS[0];
  const [gx, gy, gz] = ground(lm.x, lm.y);
  b.push().translate(gx, gy, gz).rotateY(0.5);
  b.push().translate(0, 1.5, 0); b.box(5.4, 3.0, 4.0, CREAM); b.pop();
  b.push().translate(0, 3.0, 0); b.prism(6.4, 1.9, 5.0, TERRA); b.pop();
  b.push().translate(0, 2.45, 2.03); b.box(3.4, 0.85, 0.1, [0.98, 0.96, 0.9]); b.pop();
  b.push().translate(0, 2.45, 2.1); b.box(2.9, 0.5, 0.06, [0.75, 0.2, 0.18]); b.pop();
  b.push().translate(0, 1.05, 2.03); b.box(1.1, 2.1, 0.1, WOOD_DARK); b.pop();
  for (const sx of [-1.9, 1.9]) {
    b.push().translate(sx, 1.6, 2.03); b.box(0.95, 0.95, 0.1, LAMP, 1.0); b.pop();
  }
  // Flag pole with a red-and-white pennant, parcel crates by the door.
  b.push().translate(3.4, 0, 2.2); b.cyl(0.05, 0.04, 5.6, 5, WOOD_DARK); b.pop();
  b.tri([3.4, 5.55, 2.2], [3.4, 5.05, 2.2], [4.7, 5.3, 2.2], [0.85, 0.2, 0.2]);
  b.tri([3.4, 5.05, 2.2], [3.4, 4.6, 2.2], [4.55, 4.82, 2.2], [0.98, 0.96, 0.92]);
  for (let i = 0; i < 5; i++) {
    b.push().translate(-3.1 + (i % 3) * 0.85, 0.4 + Math.floor(i / 3) * 0.8, 1.6);
    b.box(0.78, 0.78, 0.78, mix3([0.78, 0.62, 0.42], WOOD, i / 6));
    b.pop();
  }
  b.pop();
  lantern(b, lm.x - 260, lm.y + 180, 1.15);
  lantern(b, lm.x + 300, lm.y + 120, 1.15);
}

function lighthouse(b) {
  const lm = LANDMARKS[1];
  const [gx, gy, gz] = ground(lm.x, lm.y);
  b.push().translate(gx, gy - 0.2, gz);
  const stripes = [[0.94, 0.92, 0.88], [0.82, 0.22, 0.2]];
  let y = 0;
  for (let i = 0; i < 6; i++) {
    const r0 = 1.55 - i * 0.13, r1 = 1.55 - (i + 1) * 0.13;
    b.push().translate(0, y, 0);
    b.cyl(r0, r1, 1.55, 14, stripes[i % 2]);
    b.pop();
    y += 1.55;
  }
  b.push().translate(0, y, 0); b.cyl(1.35, 1.35, 0.28, 14, [0.25, 0.22, 0.3]); b.pop();
  b.push().translate(0, y + 0.28, 0); b.cyl(0.82, 0.82, 1.25, 10, LAMP, 1.8); b.pop();
  b.push().translate(0, y + 1.53, 0); b.cyl(1.15, 0.05, 1.15, 12, [0.2, 0.18, 0.28]); b.pop();
  b.push().translate(0, 0.95, 1.42); b.box(0.8, 1.9, 0.25, WOOD_DARK); b.pop();
  for (let i = 0; i < 3; i++) {
    const a = i * 2.2 + 0.6;
    b.push().translate(Math.cos(a) * 1.18, 2.6 + i * 2.4, Math.sin(a) * 1.18);
    b.box(0.42, 0.6, 0.42, LAMP, 1.1);
    b.pop();
  }
  b.pop();
  house(b, lm.x - 330, lm.y + 260, 0.9, 0.8, CREAM, [0.3, 0.35, 0.55]);
  lantern(b, lm.x + 260, lm.y + 200, 1.1);
}

function wayangGate(b) {
  const lm = LANDMARKS[4];
  const [gx, gy, gz] = ground(lm.x, lm.y);
  b.push().translate(gx, gy, gz).rotateY(-0.35);
  for (const side of [-1, 1]) {
    let y = 0, w = 2.5;
    for (let i = 0; i < 6; i++) {
      const h = 1.15 - i * 0.09;
      b.push().translate(side * (2.1 + (2.5 - w) * 0.28), y + h / 2, 0);
      b.box(w, h, 2.2 - i * 0.22, mix3(BRICK, [0.45, 0.24, 0.18], i / 6));
      b.pop();
      y += h; w -= 0.34;
    }
    b.push().translate(side * 2.85, y + 0.35, 0);
    b.cyl(0.42, 0.03, 0.9, 7, GOLD, 0.25);
    b.pop();
    // Gold ornaments and a hanging banner on each tower face.
    for (let i = 0; i < 3; i++) {
      b.push().translate(side * 2.1, 1.6 + i * 1.7, 1.12 - i * 0.1);
      b.sphere(0.2, 7, 5, GOLD, 0.35);
      b.pop();
    }
    b.quad([side * 1.55, 4.6, 1.05], [side * 2.45, 4.6, 1.05],
      [side * 2.45, 2.7, 1.05], [side * 1.55, 2.7, 1.05],
      side < 0 ? [0.75, 0.2, 0.3] : [0.15, 0.5, 0.55]);
  }
  b.push().translate(0, 5.15, 0); b.box(5.6, 0.55, 1.5, mix3(BRICK, GOLD, 0.25)); b.pop();
  b.push().translate(0, 5.75, 0); b.sphere(0.5, 9, 7, GOLD, 0.4); b.pop();
  b.pop();
  lantern(b, lm.x - 340, lm.y + 220, 1.2);
  lantern(b, lm.x + 340, lm.y + 220, 1.2);
  house(b, lm.x + 430, lm.y - 140, 0.95, -0.6, [0.95, 0.85, 0.7], [0.4, 0.25, 0.2]);
}

function volcanoPost(b) {
  const lm = LANDMARKS[5];
  house(b, lm.x, lm.y, 1.05, 2.4, [0.9, 0.8, 0.68], [0.35, 0.3, 0.32]);
  lantern(b, lm.x - 220, lm.y + 160, 1.1);
  lantern(b, lm.x + 240, lm.y + 140, 1.1);
  const [gx, gy, gz] = ground(lm.x + 180, lm.y + 260);
  b.push().translate(gx, gy, gz).rotateY(0.7);
  b.cyl(0.06, 0.05, 1.7, 5, WOOD_DARK);
  b.push().translate(0.55, 1.45, 0); b.box(1.5, 0.55, 0.08, CREAM); b.pop();
  b.push().translate(0.55, 1.45, 0.06); b.box(1.2, 0.3, 0.04, [0.8, 0.3, 0.15]); b.pop();
  b.pop();
}

function spiceGarden(b) {
  const lm = LANDMARKS[3];
  house(b, lm.x + 260, lm.y + 240, 0.9, 1.2, CREAM, [0.3, 0.5, 0.35]);
  for (const s of SPICE_ROWS) {
    const [gx, gy, gz] = ground(s.x, s.y);
    b.push().translate(gx, gy, gz);
    b.cyl(0.3, 0.05, 0.55, 6, mix3([0.2, 0.55, 0.25], [0.85, 0.25, 0.2], (s.seed % 3) / 3));
    b.pop();
  }
  lantern(b, lm.x - 200, lm.y + 200, 1.05);
}

// Moored mini-boats bobbing by the market and docks (static hulls;
// the courier's own perahu is a separate dynamic mesh).
function mooredBoat(b, x, y, rot, hue) {
  const [gx, gz] = to3D(x, y);
  const cols = [[0.8, 0.35, 0.25], [0.2, 0.55, 0.6], [0.9, 0.65, 0.25], [0.55, 0.35, 0.8]];
  b.push().translate(gx, 0.12, gz).rotateY(rot);
  b.push().translate(0, 0.28, 0); b.box(2.6, 0.55, 1.0, cols[hue % 4]); b.pop();
  b.push().translate(1.55, 0.42, 0).rotateZ(0.5); b.box(0.9, 0.4, 0.8, cols[hue % 4]); b.pop();
  b.push().translate(-1.55, 0.42, 0).rotateZ(-0.5); b.box(0.9, 0.4, 0.8, cols[hue % 4]); b.pop();
  b.push().translate(-0.4, 0.78, 0); b.box(0.75, 0.45, 0.66, CREAM); b.pop();
  b.push().translate(0.45, 0.5, 0); b.cyl(0.04, 0.03, 1.9, 5, WOOD_DARK); b.pop();
  b.push().translate(0.7, 1.0, 0.3); b.sphere(0.16, 7, 5, LAMP, 1.5); b.pop();
  b.pop();
}

export function buildStatic(gl) {
  const b = new Builder();
  // Distant island silhouettes on the horizon, hazed by fog.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.22;
    const r = 300 + (i % 4) * 45;
    const h = 13 + ((i * 37) % 11);
    b.push().translate(Math.cos(a) * r, -2, Math.sin(a) * r * 0.82);
    b.cyl(72 + (i % 3) * 26, 2, h, 16, mix3([0.5, 0.37, 0.52], [0.6, 0.42, 0.52], (i % 5) / 5));
    b.pop();
  }
  for (const p of PALMS) palm(b, p.x, p.y, p.s, p.seed);
  for (const t of TREES) {
    const onVolcano = Math.hypot(t.x - ISLANDS[5].cx, t.y - ISLANDS[5].cy) < 700;
    tree(b, t.x, t.y, t.s, t.seed, onVolcano);
  }
  const walls = [CREAM, [0.95, 0.84, 0.68], [0.9, 0.78, 0.66], [0.96, 0.9, 0.8]];
  const roofs = [TERRA, [0.5, 0.28, 0.2], [0.35, 0.3, 0.45], [0.62, 0.36, 0.22]];
  HOUSES.forEach((h, i) => house(b, h.x, h.y, h.s * 0.95, h.rot, walls[i % 4], roofs[i % 4]));
  for (const l of LANTERNS) lantern(b, l.x, l.y, 0.95);
  for (const r of ROCKS) {
    const [gx, gz] = to3D(r.x, r.y);
    const gy = r.reef ? -0.5 : heightAt(r.x, r.y);
    b.push().translate(gx, gy + 0.15 * r.s, gz).rotateY(r.rot)
      .scale(r.s * (r.reef ? 0.62 : 1), r.s * (0.55 + (r.seed % 1) * 0.4), r.s * 0.8);
    b.sphere(0.62, 5, 4, r.reef ? [0.78, 0.52, 0.52] : mix3(ROCK, [0.55, 0.5, 0.48], (r.seed % 2) / 2));
    b.pop();
  }
  for (const s of STALLS) stall(b, s);
  for (const d of DOCKS) dock(b, d.x, d.y);
  postOffice(b);
  lighthouse(b);
  wayangGate(b);
  volcanoPost(b);
  spiceGarden(b);
  mooredBoat(b, 3920, 3160, 0.6, 0);
  mooredBoat(b, 4620, 3050, 2.2, 1);
  mooredBoat(b, 3980, 2620, 1.1, 2);
  mooredBoat(b, 2020, 3400, 2.8, 3);
  mooredBoat(b, 1960, 3060, 0.3, 1);
  // Grass tufts and wildflowers speckle every meadow.
  const tuftRng = makeRng(777);
  const flowerCols = [[0.95, 0.5, 0.65], [1, 0.85, 0.4], [0.95, 0.95, 0.9], [0.85, 0.4, 0.3]];
  for (const isle of ISLANDS) {
    for (let i = 0; i < 85; i++) {
      const a = tuftRng() * Math.PI * 2, r = Math.sqrt(tuftRng()) * 0.88;
      const x = isle.cx + Math.cos(a) * isle.rx * r;
      const y = isle.cy + Math.sin(a) * isle.ry * r;
      const h = heightAt(x, y);
      if (h < 0.45 || islandDepth(x, y) > 0.94) continue;
      const [gx, gz] = to3D(x, y);
      b.push().translate(gx, h - 0.03, gz).rotateY(tuftRng() * 3);
      b.cyl(0.17, 0.02, 0.42, 4, mix3([0.2, 0.52, 0.26], [0.45, 0.68, 0.3], tuftRng()));
      if (tuftRng() < 0.4) {
        b.push().translate(0.1, 0.48, 0.06);
        b.box(0.15, 0.15, 0.15, flowerCols[i % 4], 0.12);
        b.pop();
      }
      b.pop();
    }
  }
  // Sandy footpaths: post office to the east dock, gate to its jetty.
  const path = (x0, y0, x1, y1, n) => {
    for (let i = 0; i <= n; i++) {
      const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n);
      const [gx, gz] = to3D(x, y);
      b.push().translate(gx, Math.max(heightAt(x, y), 0) + 0.05, gz);
      b.cyl(0.82, 0.82, 0.06, 9, [0.8, 0.69, 0.51]);
      b.pop();
    }
  };
  path(1030, 2480, 1720, 2880, 24);
  path(1730, 1010, 2220, 1270, 17);
  path(2980, 2880, 2580, 3110, 14);
  // Festival bunting poles in the village square.
  const sq = LANDMARKS[0];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    lantern(b, sq.x + Math.cos(a) * 420, sq.y + Math.sin(a) * 330, 1.25);
  }
  return b.upload(gl);
}

// The courier's perahu: curved hull, striped sail, stern lantern,
// parcel crates. Local space: bow toward +X, waterline at y=0.
export function buildBoat(gl) {
  const b = new Builder();
  const hull = [0.62, 0.32, 0.18];
  const hullTrim = [0.85, 0.55, 0.25];
  // Hull from tapered sections so the bow really points.
  const sections = [
    [-1.9, 0.34, 0.62], [-1.2, 0.55, 0.42], [0, 0.62, 0.34],
    [1.2, 0.5, 0.42], [1.95, 0.1, 0.78],
  ];
  for (let i = 0; i < sections.length - 1; i++) {
    const [x0, w0, y0] = sections[i], [x1, w1, y1] = sections[i + 1];
    for (const side of [-1, 1]) {
      b.quad([x0, y0, side * w0], [x1, y1, side * w1],
        [x1, -0.32, side * w1 * 0.45], [x0, -0.32, side * w0 * 0.45], hull);
      b.quad([x0, y0 + 0.09, side * (w0 + 0.05)], [x1, y1 + 0.09, side * (w1 + 0.05)],
        [x1, y1, side * w1], [x0, y0, side * w0], hullTrim);
    }
    b.quad([x0, -0.32, -w0 * 0.45], [x1, -0.32, -w1 * 0.45],
      [x1, -0.32, w1 * 0.45], [x0, -0.32, w0 * 0.45], WOOD_DARK);
    b.quad([x0, 0.18, -w0 * 0.82], [x0, 0.18, w0 * 0.82],
      [x1, 0.18, w1 * 0.82], [x1, 0.18, -w1 * 0.82], WOOD);
  }
  b.push().translate(-0.9, 0.42, 0); b.box(0.5, 0.14, 1.0, WOOD); b.pop();
  b.push().translate(0.75, 0.42, 0); b.box(0.5, 0.14, 0.92, WOOD); b.pop();
  b.push().translate(-1.45, 0.55, 0.2); b.box(0.62, 0.62, 0.62, [0.78, 0.62, 0.42]); b.pop();
  b.push().translate(-1.4, 1.12, -0.18); b.box(0.5, 0.5, 0.5, [0.7, 0.54, 0.36]); b.pop();
  // Mast, boom and the big cream sail with sunset stripes.
  b.push().translate(0.25, 0.3, 0); b.cyl(0.06, 0.045, 3.6, 6, WOOD_DARK); b.pop();
  b.push().translate(-0.55, 3.62, 0).rotateZ(Math.PI / 2 - 0.12);
  b.cyl(0.04, 0.04, 2.5, 5, WOOD_DARK); b.pop();
  const sailTop = [0.12, 3.78, 0], sailFoot = [-1.72, 1.0, 0], sailMast = [0.25, 1.0, 0];
  b.tri(sailTop, sailFoot, sailMast, [0.97, 0.92, 0.8], 0.22);
  b.tri([0.16, 3.0, 0.012], [-1.28, 1.0, 0.012], [0.25, 1.0, 0.012], [0.88, 0.42, 0.3], 0.16);
  b.tri([0.2, 2.25, 0.024], [-0.82, 1.0, 0.024], [0.25, 1.0, 0.024], [0.95, 0.68, 0.3], 0.16);
  b.tri(sailTop, [0.95, 3.95, 0], [0.12, 3.35, 0], [0.85, 0.25, 0.25]);
  // Stern lantern on a curved post.
  b.push().translate(-1.85, 0.6, 0).rotateZ(0.35); b.cyl(0.04, 0.035, 1.1, 5, WOOD_DARK); b.pop();
  b.push().translate(-2.18, 1.62, 0); b.sphere(0.17, 8, 6, LAMP, 1.7); b.pop();
  return b.upload(gl);
}

// Festival balloon that drifts over the village with a POS banner.
export function buildBalloon(gl) {
  const b = new Builder();
  const stripes = [[0.88, 0.3, 0.3], [0.97, 0.75, 0.3], [0.2, 0.65, 0.6],
    [0.95, 0.55, 0.3], [0.55, 0.4, 0.85], [0.97, 0.9, 0.8]];
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2;
    for (let j = 0; j < 6; j++) {
      const t0 = (j / 6) * Math.PI, t1 = ((j + 1) / 6) * Math.PI;
      const p = (t, a) => [2.6 * Math.sin(t) * Math.cos(a), 3.1 * Math.cos(t),
        2.6 * Math.sin(t) * Math.sin(a)];
      b.quad(p(t0, a0), p(t0, a1), p(t1, a1), p(t1, a0), stripes[i % stripes.length]);
    }
  }
  for (const [sx, sz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) {
    b.push().translate(sx * 0.7, -3.6, sz * 0.7).rotateZ(sx * 0.22).rotateX(-sz * 0.22);
    b.cyl(0.025, 0.025, 1.7, 4, WOOD_DARK);
    b.pop();
  }
  b.push().translate(0, -4.55, 0); b.box(1.25, 0.95, 1.25, [0.62, 0.44, 0.26]); b.pop();
  b.push().translate(0, -5.45, 0.02); b.box(2.3, 0.62, 0.06, CREAM); b.pop();
  b.push().translate(0, -5.45, 0.07); b.box(1.7, 0.36, 0.04, [0.8, 0.25, 0.2]); b.pop();
  return b.upload(gl);
}

export function buildShell(gl) {
  const b = new Builder();
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 1.9;
    b.push().rotateY(a).translate(0, 0, 0.3).rotateX(-0.5);
    b.box(0.16, 0.5, 0.34, mix3(GOLD, [1, 0.9, 0.55], i / 6), 0.55);
    b.pop();
  }
  b.push().sphere(0.2, 8, 6, GOLD, 0.6); b.pop();
  return b.upload(gl);
}

export function buildDolphin(gl) {
  const b = new Builder();
  const skin = [0.45, 0.58, 0.72];
  b.push().scale(1.7, 0.62, 0.62); b.sphere(0.55, 10, 7, skin); b.pop();
  b.push().translate(0.95, -0.05, 0).rotateZ(-Math.PI / 2);
  b.cyl(0.16, 0.03, 0.55, 7, skin); b.pop();
  b.push().translate(-0.15, 0.42, 0).rotateZ(0.5);
  b.tri([-0.3, 0, 0], [0.25, 0, 0], [-0.05, 0.55, 0], skin); b.pop();
  b.tri([-0.95, 0.05, 0], [-1.45, 0.42, 0.34], [-1.3, 0.02, 0], skin);
  b.tri([-0.95, 0.05, 0], [-1.3, 0.02, 0], [-1.45, 0.42, -0.34], skin);
  b.push().translate(0.55, 0.12, 0.3); b.sphere(0.07, 6, 5, [0.1, 0.1, 0.14]); b.pop();
  b.push().translate(0.55, 0.12, -0.3); b.sphere(0.07, 6, 5, [0.1, 0.1, 0.14]); b.pop();
  return b.upload(gl);
}

// Unit primitives for characters and effects, tinted per draw.
export function buildUnits(gl) {
  const box = new Builder(); box.box(1, 1, 1, [1, 1, 1]);
  const sphere = new Builder(); sphere.sphere(0.5, 10, 8, [1, 1, 1]);
  const cone = new Builder(); cone.translate(0, -0.5, 0).cyl(0.5, 0.02, 1, 12, [1, 1, 1]);
  const cyl = new Builder(); cyl.translate(0, -0.5, 0).cyl(0.5, 0.5, 1, 12, [1, 1, 1]);
  const beam = new Builder();
  beam.translate(0, -0.5, 0).cyl(0.02, 0.5, 1, 14, [1, 0.85, 0.55], 1.2, false);
  return {
    box: box.upload(gl), sphere: sphere.upload(gl), cone: cone.upload(gl),
    cyl: cyl.upload(gl), beam: beam.upload(gl),
  };
}

// The golden route: a dashed ribbon hugging terrain and water from
// the courier to the current target, rebuilt as the courier moves.
export function buildRoute(gl, from, to, old) {
  if (old) {
    for (const k of ['pos', 'nor', 'col', 'glow']) gl.deleteBuffer(old[k]);
  }
  const b = new Builder();
  const steps = 90;
  let prev = null, sAcc = 0;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // A gentle arc so the route reads as a journey, not a ruler line.
    const bend = Math.sin(t * Math.PI) * 260;
    const dx = to.x - from.x, dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    const wx = from.x + dx * t + (-dy / len) * bend * 0.35;
    const wy = from.y + dy * t + (dx / len) * bend * 0.35;
    const [gx, gz] = to3D(wx, wy);
    const gy = Math.max(heightAt(wx, wy), 0) + 0.55;
    const p = [gx, gy, gz];
    if (prev) {
      sAcc += Math.hypot(p[0] - prev.p[0], p[2] - prev.p[2]) / 3.2;
      const dir = V3.norm(V3.sub(p, prev.p));
      const side = V3.norm(V3.cross([0, 1, 0], dir));
      const w = 0.22;
      const a = V3.add(prev.p, V3.scale(side, -w));
      const c = V3.add(prev.p, V3.scale(side, w));
      const d = V3.add(p, V3.scale(side, w));
      const e = V3.add(p, V3.scale(side, -w));
      const gold = [1.0, 0.7, 0.2];
      const push = (pt, s) => {
        b.pos.push(pt[0], pt[1], pt[2]);
        b.nor.push(0, 1, 0);
        b.col.push(gold[0], gold[1], gold[2]);
        b.glow.push(s);
      };
      push(a, prev.s); push(c, prev.s); push(d, sAcc);
      push(a, prev.s); push(d, sAcc); push(e, sAcc);
    }
    prev = { p, s: sAcc };
  }
  return b.upload(gl);
}
