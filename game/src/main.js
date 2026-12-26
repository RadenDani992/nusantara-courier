// Nusantara Courier — Senja Archipelago, now in 3D.
// Walk six sunset islands, sail the perahu between them and deliver
// five parcels along the golden route: post office, lighthouse,
// floating market, wayang gate, volcano, home again for the festival.
// WASD moves, drag orbits the camera, wheel zooms, E boards the boat,
// M opens the big map. Everything is procedural; nothing is fetched.

import { Engine, M4, V3 } from './engine.js';
import {
  buildTerrain, buildWater, buildStatic, buildBoat, buildBalloon,
  buildShell, buildDolphin, buildUnits, buildRoute,
} from './build.js';
import {
  WORLD_W, WORLD_H, ISLANDS, LANDMARKS, TASKS, DOCKS, REEFS, SHELLS,
  NPC_SEEDS, landmarkById, islandDepth, heightAt, to3D, clamp, lerp, dist,
} from './world.js';

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const hud = hudCanvas.getContext('2d');
const engine = new Engine(glCanvas);
const gl = engine.gl;

const terrain = buildTerrain(gl);
const water = buildWater(gl);
const scenery = buildStatic(gl);
const boatMesh = buildBoat(gl);
const balloonMesh = buildBalloon(gl);
const shellMesh = buildShell(gl);
const dolphinMesh = buildDolphin(gl);
const units = buildUnits(gl);
const islands3D = new Float32Array(ISLANDS.flatMap((i) => {
  const [cx, cz] = to3D(i.cx, i.cy);
  return [cx, cz, i.rx / 20, i.ry / 20];
}));

const state = {
  mode: 'title', // title | play | finish
  taskIndex: 0,
  carrying: false,
  coins: 120,
  shells: 0,
  stamps: 0,
  stamina: 1,
  mapOpen: false,
  paused: false,
  prompt: '',
  toast: '',
  toastUntil: 0,
  distanceToTarget: 0,
  phase: 0.22,
  phaseGoal: 0.22,
  time: 0,
  finishAt: 0,
  deliveries: 0,
  player: { x: 1090, y: 2540, heading: -0.6, speed: 0, walkPhase: 0 },
  boat: { x: 1930, y: 3000, heading: 0.15, speed: 0, occupied: false },
  cam: { yaw: 0.5, pitch: 0.38, dist: 19, x: 0, y: 8, z: 0 },
  burst: [],
};
window.__nusantara = state;

const npcs = NPC_SEEDS.map((seed, i) => {
  const isle = ISLANDS[seed.island];
  return {
    ...seed,
    x: isle.cx + Math.cos(i * 2.4) * isle.rx * 0.32,
    y: isle.cy + Math.sin(i * 2.4) * isle.ry * 0.32,
    heading: i * 1.3, walkPhase: i * 2.0, wait: i * 1.7,
  };
});

const keys = new Set();
let dragging = false, lastMouse = null;
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  startAudio();
  if (k === 'enter') {
    if (state.mode === 'title') { state.mode = 'play'; toast('Ambil paket pertama di Kantor Pos!'); }
    else if (state.mode === 'finish') { state.mode = 'play'; toast('Free roam — jelajahi kepulauan senja!'); }
  }
  if (k === 'm' && state.mode === 'play') state.mapOpen = !state.mapOpen;
  if (k === 'p' && state.mode === 'play') state.paused = !state.paused;
  if (k === 'e' && state.mode === 'play' && !state.mapOpen) interact();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
glCanvas.addEventListener('pointerdown', (e) => {
  dragging = true; lastMouse = [e.clientX, e.clientY]; startAudio();
});
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', (e) => {
  if (!dragging || !lastMouse) return;
  state.cam.yaw -= (e.clientX - lastMouse[0]) * 0.005;
  state.cam.pitch = clamp(state.cam.pitch + (e.clientY - lastMouse[1]) * 0.004, 0.12, 1.25);
  lastMouse = [e.clientX, e.clientY];
});
addEventListener('wheel', (e) => {
  state.cam.dist = clamp(state.cam.dist * (e.deltaY > 0 ? 1.09 : 0.92), 13, 64);
}, { passive: true });

// --- Tiny synthesized gamelan + waves, no audio files. ---
let audio = null;
function startAudio() {
  if (audio) { if (audio.ctx.state === 'suspended') audio.ctx.resume(); return; }
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    const delay = ctx.createDelay(1); delay.delayTime.value = 0.34;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const wet = ctx.createGain(); wet.gain.value = 0.35;
    delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(master);
    // Ocean: filtered noise breathing slowly.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.05; data[i] = last * 3; }
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 480;
    const ng = ctx.createGain(); ng.gain.value = 0.16;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoG = ctx.createGain(); lfoG.gain.value = 0.07;
    lfo.connect(lfoG); lfoG.connect(ng.gain);
    noise.connect(lp); lp.connect(ng); ng.connect(master);
    noise.start(); lfo.start();
    audio = { ctx, master, delay, step: 0, nextNote: ctx.currentTime + 0.4 };
  } catch { audio = null; }
}
const SCALE_NOTES = [0, 2, 4, 7, 9, 12, 14, 16];
const MELODY = [4, -1, 5, 4, 2, -1, 4, 1, 2, -1, 0, 2, 4, -1, 5, 7,
  5, -1, 4, 2, 1, -1, 2, 0, -1, -1, 1, 2, 4, -1, -1, -1];
function pluck(semi, vol = 0.16, bright = 1800) {
  if (!audio) return;
  const { ctx, master, delay } = audio;
  const t = ctx.currentTime;
  const freq = 392 * Math.pow(2, semi / 12);
  for (const [mult, gain] of [[1, 1], [2.76, 0.35], [5.4, 0.12]]) {
    const osc = ctx.createOscillator(); osc.type = 'sine';
    osc.frequency.value = freq * mult;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol * gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = bright;
    osc.connect(f); f.connect(g); g.connect(master); g.connect(delay);
    osc.start(t); osc.stop(t + 1.7);
  }
}
function chime() { [12, 16, 19, 24].forEach((n, i) => setTimeout(() => pluck(n, 0.2, 3200), i * 95)); }
function updateAudio() {
  if (!audio) return;
  const { ctx } = audio;
  while (audio.nextNote < ctx.currentTime + 0.3) {
    const note = MELODY[audio.step % MELODY.length];
    if (note >= 0 && state.mode !== 'title') {
      const semi = SCALE_NOTES[note % SCALE_NOTES.length] + Math.floor(note / 8) * 12;
      setTimeout(() => pluck(semi, 0.11), Math.max(0, (audio.nextNote - ctx.currentTime) * 1000));
    }
    if (audio.step % 16 === 0) setTimeout(() => pluck(-12, 0.2, 700), Math.max(0, (audio.nextNote - ctx.currentTime) * 1000));
    audio.step++;
    audio.nextNote += 0.42;
  }
}

function toast(msg, secs = 3.4) {
  state.toast = msg;
  state.toastUntil = state.time + secs;
  document.getElementById('status').textContent = msg;
}

function currentTask() { return TASKS[state.taskIndex] || null; }
function targetLandmark() {
  const t = currentTask();
  return t ? landmarkById(t.at) : LANDMARKS[0];
}

function interact() {
  const p = state.player, b = state.boat;
  if (!b.occupied && dist(p.x, p.y, b.x, b.y) < 240) {
    b.occupied = true;
    p.x = b.x; p.y = b.y;
    toast('Naik perahu! WASD berlayar, E turun di pantai.');
    pluck(7, 0.18);
  } else if (b.occupied) {
    // Step ashore at the nearest dry point, or refuse mid-strait.
    let best = null;
    for (let r = 60; r <= 420 && !best; r += 60) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const x = b.x + Math.cos(a) * r, y = b.y + Math.sin(a) * r;
        if (islandDepth(x, y) < 0.94) { best = { x, y }; break; }
      }
    }
    if (best) {
      b.occupied = false;
      p.x = best.x; p.y = best.y;
      toast('Turun ke pantai. Perahu menunggu di sini.');
      pluck(4, 0.18);
    } else {
      toast('Terlalu jauh dari pantai untuk turun!');
    }
  }
}

function completeTask() {
  const task = currentTask();
  if (!task) return;
  const lm = landmarkById(task.at);
  if (task.kind === 'pickup') {
    state.carrying = true;
    toast(`📦 ${task.cargo} diambil dari ${task.who}. Antar ke tujuan berikutnya!`);
  } else {
    state.carrying = false;
    state.coins += task.reward;
    state.deliveries++;
    state.stamps = Math.min(6, state.stamps + 1);
    toast(`✔ Terkirim ke ${task.who}! +${task.reward} koin`);
    chime();
    burstAt(lm.x, lm.y);
  }
  state.taskIndex++;
  state.phaseGoal = 0.22 + (state.deliveries / 5) * 0.68;
  if (state.taskIndex >= TASKS.length) {
    state.finishAt = state.time + 1.4;
    toast('🎉 Semua paket terkirim — festival senja dimulai!', 5);
  }
  routeDirty = true;
}

function burstAt(x, y) {
  const [gx, gz] = to3D(x, y);
  const gy = Math.max(heightAt(x, y), 0) + 2;
  for (let i = 0; i < 42; i++) {
    const a = Math.random() * Math.PI * 2, sp = 1.5 + Math.random() * 3.5;
    state.burst.push({
      x: gx, y: gy, z: gz,
      vx: Math.cos(a) * sp, vy: 3 + Math.random() * 4, vz: Math.sin(a) * sp,
      life: 1.4, hue: Math.random(),
    });
  }
}

function inputVector() {
  let ix = 0, iz = 0;
  if (keys.has('w') || keys.has('arrowup')) iz += 1;
  if (keys.has('s') || keys.has('arrowdown')) iz -= 1;
  if (keys.has('d')) ix += 1;
  if (keys.has('a')) ix -= 1;
  if (keys.has('arrowleft')) state.cam.yaw += 0.03;
  if (keys.has('arrowright')) state.cam.yaw -= 0.03;
  const len = Math.hypot(ix, iz);
  if (!len) return null;
  ix /= len; iz /= len;
  const yaw = state.cam.yaw;
  // Camera-relative: W sails/walks away from the camera.
  const fx = Math.sin(yaw), fz = -Math.cos(yaw);
  const rx = Math.cos(yaw), rz = Math.sin(yaw);
  return { x: fx * iz + rx * ix, y: fz * iz + rz * ix };
}

function turnToward(current, goal, rate, dt) {
  let d = goal - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return current + clamp(d, -rate * dt, rate * dt);
}

function update(dt) {
  state.time += dt;
  engine.time = state.time;
  state.phase += (state.phaseGoal - state.phase) * Math.min(1, dt * 0.5);
  engine.phase = state.phase;
  updateAudio();
  if (state.paused) return;

  const p = state.player, b = state.boat;
  const input = state.mode === 'play' && !state.mapOpen ? inputVector() : null;
  const sprint = keys.has('shift') && state.stamina > 0.02;

  if (b.occupied) {
    const maxSpeed = 610;
    if (input) {
      const goal = Math.atan2(input.y, input.x);
      b.heading = turnToward(b.heading, goal, 1.5, dt);
      const align = Math.cos(goal - b.heading);
      b.speed += (maxSpeed * Math.max(0.25, align) - b.speed) * Math.min(1, dt * 1.15);
    } else {
      b.speed *= Math.pow(0.45, dt);
    }
    let nx = b.x + Math.cos(b.heading) * b.speed * dt;
    let ny = b.y + Math.sin(b.heading) * b.speed * dt;
    // Reefs and the mid-strait current make sailing a skill.
    for (const reef of REEFS) {
      if (dist(nx, ny, reef.x, reef.y) < reef.r) b.speed *= Math.pow(0.25, dt);
    }
    if (dist(nx, ny, 2600, 2280) < 620) { nx += 42 * dt; ny -= 9 * dt; }
    if (islandDepth(nx, ny) > 0.97 && nx > 90 && nx < WORLD_W - 90 && ny > 90 && ny < WORLD_H - 90) {
      b.x = nx; b.y = ny;
    } else {
      b.speed *= 0.4;
    }
    p.x = b.x; p.y = b.y; p.heading = b.heading;
    p.walkPhase += dt * 2;
  } else if (input) {
    const goal = Math.atan2(input.y, input.x);
    p.heading = turnToward(p.heading, goal, 9, dt);
    const speed = sprint ? 470 : 305;
    if (sprint) state.stamina = Math.max(0, state.stamina - dt * 0.24);
    const nx = p.x + input.x * speed * dt;
    const ny = p.y + input.y * speed * dt;
    // Wade the shallows, but deep water needs the perahu.
    if (islandDepth(nx, ny) < 1.03) { p.x = nx; p.y = ny; }
    else if (islandDepth(nx, p.y) < 1.03) p.x = nx;
    else if (islandDepth(p.x, ny) < 1.03) p.y = ny;
    p.speed = speed;
    p.walkPhase += dt * (sprint ? 13 : 9.5);
  } else {
    p.speed = 0;
  }
  if (!sprint) state.stamina = Math.min(1, state.stamina + dt * 0.16);
  p.x = clamp(p.x, 90, WORLD_W - 90);
  p.y = clamp(p.y, 90, WORLD_H - 90);

  // Villagers wander their home island and greet the courier.
  for (const npc of npcs) {
    const isle = ISLANDS[npc.island];
    npc.wait -= dt;
    if (npc.wait <= 0) {
      npc.heading = Math.random() * Math.PI * 2;
      npc.wait = 2 + Math.random() * 4;
    }
    const nx = npc.x + Math.cos(npc.heading) * 62 * dt;
    const ny = npc.y + Math.sin(npc.heading) * 62 * dt;
    if (islandDepth(nx, ny) < 0.9 && dist(nx, ny, isle.cx, isle.cy) < isle.rx * 0.75) {
      npc.x = nx; npc.y = ny;
      npc.walkPhase += dt * 7;
    } else {
      npc.heading += Math.PI * 0.7;
    }
  }

  // Golden shells: beachcombing pays.
  for (const shell of SHELLS) {
    if (!shell.taken && dist(p.x, p.y, shell.x, shell.y) < 95) {
      shell.taken = true;
      state.shells++;
      state.coins += 15;
      toast(`🐚 Kerang emas ${state.shells}/24! +15 koin`);
      pluck(16, 0.2, 3400);
      burstAt(shell.x, shell.y);
    }
  }

  // Task trigger: walk or sail into the beacon ring.
  const task = currentTask();
  const lm = targetLandmark();
  state.distanceToTarget = dist(p.x, p.y, lm.x, lm.y);
  if (task && state.mode === 'play' && state.distanceToTarget < 195) completeTask();
  if (state.finishAt && state.time > state.finishAt && state.mode === 'play') {
    state.mode = 'finish';
    state.finishAt = 0;
  }

  state.prompt = '';
  if (state.mode === 'play' && !state.mapOpen) {
    if (!b.occupied && dist(p.x, p.y, b.x, b.y) < 240) state.prompt = 'E — Naik perahu';
    else if (b.occupied) state.prompt = 'E — Turun ke pantai · WASD berlayar';
  }

  for (const pt of state.burst) {
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
    pt.vy -= 5.5 * dt;
  }
  state.burst = state.burst.filter((pt) => pt.life > 0);
}

// --- Rendering the living scene on top of the static archipelago. ---
let routeMesh = null;
let routeDirty = true;
let routeTimer = 0;

function modelAt(x, y, z, rotY = 0, sx = 1, sy = sx, sz = sx) {
  let m = M4.translate(x, y, z);
  if (rotY) m = M4.mul(m, M4.rotY(rotY));
  if (sx !== 1 || sy !== 1 || sz !== 1) m = M4.mul(m, M4.scale(sx, sy, sz));
  return m;
}
function part(mesh, vp, camPos, base, local, tint, alpha = 1) {
  engine.drawSolid(mesh, vp, M4.mul(base, local), camPos, tint, alpha);
}
const SKIN = [0.76, 0.55, 0.4];
const STRAW = [0.92, 0.76, 0.42];

function drawPerson(vp, camPos, x, y, heading, walkPhase, shirt, opts = {}) {
  const [gx, gz] = to3D(x, y);
  const gy = opts.groundY !== undefined ? opts.groundY : Math.max(heightAt(x, y), 0.05);
  const bob = Math.abs(Math.sin(walkPhase)) * 0.09;
  const base = modelAt(gx, gy + bob, gz, -heading, opts.scale || 1.18);
  const swing = Math.sin(walkPhase) * (opts.still ? 0.06 : 0.62);
  const pants = opts.pants || [0.25, 0.3, 0.48];
  for (const side of [-1, 1]) {
    const legSwing = side < 0 ? swing : -swing;
    let m = M4.mul(M4.translate(0, 0.92, side * 0.15), M4.rotZ(legSwing));
    m = M4.mul(m, M4.translate(0, -0.46, 0));
    m = M4.mul(m, M4.scale(0.24, 0.92, 0.24));
    part(units.box, vp, camPos, base, m, pants);
    const armSwing = side < 0 ? -swing * 0.8 : swing * 0.8;
    let a = M4.mul(M4.translate(0, 1.52, side * 0.44), M4.rotZ(armSwing));
    a = M4.mul(a, M4.translate(0, -0.36, 0));
    a = M4.mul(a, M4.scale(0.2, 0.78, 0.2));
    part(units.box, vp, camPos, base, a, shirt);
    let hand = M4.mul(M4.translate(0, 1.52, side * 0.44), M4.rotZ(armSwing));
    hand = M4.mul(hand, M4.translate(0, -0.78, 0));
    hand = M4.mul(hand, M4.scale(0.2, 0.2, 0.2));
    part(units.sphere, vp, camPos, base, hand, SKIN);
  }
  part(units.box, vp, camPos, base,
    M4.mul(M4.translate(0, 1.28, 0), M4.scale(0.46, 0.78, 0.68)), shirt);
  part(units.box, vp, camPos, base,
    M4.mul(M4.translate(0, 1.62, 0), M4.scale(0.5, 0.16, 0.72)),
    opts.sash || [0.88, 0.35, 0.25]);
  part(units.sphere, vp, camPos, base,
    M4.mul(M4.translate(0, 1.94, 0), M4.scale(0.66, 0.72, 0.66)), SKIN);
  part(units.cone, vp, camPos, base,
    M4.mul(M4.translate(0, 2.3, 0), M4.scale(1.15, 0.5, 1.15)), opts.hat || STRAW);
  if (opts.parcel) {
    part(units.box, vp, camPos, base,
      M4.mul(M4.translate(-0.42, 1.34, 0), M4.scale(0.42, 0.66, 0.58)),
      [0.78, 0.62, 0.42]);
    part(units.box, vp, camPos, base,
      M4.mul(M4.translate(-0.42, 1.34, 0), M4.scale(0.46, 0.14, 0.62)),
      [0.85, 0.3, 0.25]);
  }
  // Soft blob shadow keeps feet planted in the sunset light.
  part(units.cyl, vp, camPos, modelAt(gx, gy + 0.04, gz, 0, 1.15, 0.05, 1.15),
    M4.identity(), [0.12, 0.1, 0.16], 0.34);
  return [gx, gy + 2.5, gz];
}

function cameraFrame(w, h) {
  const p = state.player, b = state.boat;
  const focus = b.occupied ? b : p;
  let [fx, fz] = to3D(focus.x, focus.y);
  let fy = Math.max(heightAt(focus.x, focus.y), 0) + 1.6;
  let yaw = state.cam.yaw, pitch = state.cam.pitch, distC = state.cam.dist;
  if (state.mode === 'title') {
    // Slow orbit over Kampung Senja behind the title panel.
    const t = state.time * 0.05;
    const [cx, cz] = to3D(1250, 2550);
    fx = cx; fz = cz; fy = 3.2;
    yaw = 0.9 + Math.sin(t) * 0.55;
    pitch = 0.34;
    distC = 34;
  }
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const eye = [
    fx - Math.sin(yaw) * cp * distC,
    fy + sp * distC,
    fz + Math.cos(yaw) * cp * distC,
  ];
  eye[1] = Math.max(eye[1], 2.2);
  const target = [fx, fy, fz];
  const view = M4.lookAt(eye, target, [0, 1, 0]);
  const aspect = w / h;
  const proj = M4.perspective(1.02, aspect, 0.1, 900);
  const fwd = V3.norm(V3.sub(target, eye));
  const right = V3.norm(V3.cross(fwd, [0, 1, 0]));
  const up = V3.cross(right, fwd);
  return {
    vp: M4.mul(proj, view), eye, target, fwd, right, up,
    tanHalf: Math.tan(1.02 / 2), aspect, yaw,
  };
}

function project(cam, w, h, point) {
  const v = M4.apply(cam.vp, point);
  // M4.apply drops w; recompute clip w from the view direction instead.
  const toP = V3.sub(point, cam.eye);
  const zc = V3.dot(toP, cam.fwd);
  if (zc < 0.5) return null;
  const xc = V3.dot(toP, cam.right) / (zc * cam.tanHalf * cam.aspect);
  const yc = V3.dot(toP, cam.up) / (zc * cam.tanHalf);
  void v;
  return [(xc * 0.5 + 0.5) * w, (0.5 - yc * 0.5) * h, zc];
}

function render(w, h) {
  const cam = cameraFrame(w, h);
  const vp = cam.vp;
  gl.viewport(0, 0, glCanvas.width, glCanvas.height);
  gl.enable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  engine.drawSky(cam);
  engine.drawSolid(terrain, vp, M4.identity(), cam.eye);
  engine.drawSolid(scenery, vp, M4.identity(), cam.eye);

  // Golden shells spin and glint on the beaches.
  for (const shell of SHELLS) {
    if (shell.taken) continue;
    const [gx, gz] = to3D(shell.x, shell.y);
    const gy = Math.max(heightAt(shell.x, shell.y), 0) + 0.55
      + Math.sin(state.time * 2.4 + shell.seed) * 0.14;
    engine.drawSolid(shellMesh, vp,
      modelAt(gx, gy, gz, state.time * 1.6 + shell.seed, 0.82), cam.eye);
  }

  // The perahu, bobbing and heeling under sail.
  const b = state.boat;
  const [bx, bz] = to3D(b.x, b.y);
  const bobY = Math.sin(state.time * 1.7 + b.x * 0.01) * 0.09;
  let boatModel = modelAt(bx, 0.12 + bobY, bz, -b.heading, 1.5);
  boatModel = M4.mul(boatModel, M4.rotX(clamp(b.speed / 560, 0, 1) * 0.09
    + Math.sin(state.time * 1.3) * 0.025));
  boatModel = M4.mul(boatModel, M4.rotZ(Math.sin(state.time * 1.1) * 0.02));
  engine.drawSolid(boatMesh, vp, boatModel, cam.eye);
  part(units.cyl, vp, cam.eye, modelAt(bx, 0.05, bz, -b.heading, 5.6, 0.05, 2.2),
    M4.identity(), [0.08, 0.16, 0.24], 0.3);

  // Villagers and the courier.
  for (const npc of npcs) {
    drawPerson(vp, cam.eye, npc.x, npc.y, npc.heading, npc.walkPhase,
      npc.color, { scale: 0.94, pants: [0.4, 0.32, 0.28] });
  }
  const p = state.player;
  if (b.occupied) {
    drawPerson(vp, cam.eye, p.x, p.y, p.heading, p.walkPhase * 0.4,
      [0.16, 0.62, 0.6], { parcel: state.carrying, groundY: 0.85, still: true });
  } else {
    drawPerson(vp, cam.eye, p.x, p.y, p.heading, p.walkPhase,
      [0.16, 0.62, 0.6], { parcel: state.carrying });
  }

  // Festival balloon drifting over the village.
  const balA = state.time * 0.021;
  const [balx, balz] = to3D(1250 + Math.cos(balA) * 620, 2500 + Math.sin(balA) * 430);
  engine.drawSolid(balloonMesh, vp,
    modelAt(balx, 21 + Math.sin(state.time * 0.4) * 1.1, balz, balA + 1.2, 1.15),
    cam.eye);

  // Dolphins escort a sailing courier; others play by the market.
  const dolphinBase = b.occupied && b.speed > 60
    ? { x: b.x, y: b.y, heading: b.heading }
    : { x: 4050, y: 3220, heading: state.time * 0.12 };
  for (let i = 0; i < 3; i++) {
    const ph = state.time * 1.9 + i * 2.1;
    const leap = Math.max(0, Math.sin(ph));
    const side = (i - 1) * 190;
    const ahead = Math.cos(ph * 0.5) * 160;
    const dx = dolphinBase.x + Math.cos(dolphinBase.heading) * ahead
      - Math.sin(dolphinBase.heading) * side;
    const dy = dolphinBase.y + Math.sin(dolphinBase.heading) * ahead
      + Math.cos(dolphinBase.heading) * side;
    const [gx, gz] = to3D(dx, dy);
    let m = modelAt(gx, -0.25 + leap * 1.5, gz, -dolphinBase.heading, 1.05);
    m = M4.mul(m, M4.rotZ(Math.cos(ph) * 0.75));
    engine.drawSolid(dolphinMesh, vp, m, cam.eye);
  }

  // Birds circling the lighthouse at dusk.
  const [lx, lz] = to3D(LANDMARKS[1].x, LANDMARKS[1].y);
  for (let i = 0; i < 7; i++) {
    const a = state.time * 0.16 + i * 0.9;
    const r = 17 + (i % 3) * 5;
    const gx = lx + Math.cos(a) * r, gz = lz + Math.sin(a) * r;
    const gy = 15 + Math.sin(state.time * 0.7 + i) * 1.6;
    const flap = Math.sin(state.time * 9 + i * 1.7) * 0.55;
    for (const side of [-1, 1]) {
      let m = modelAt(gx, gy, gz, -a - Math.PI / 2);
      m = M4.mul(m, M4.translate(0, 0, side * 0.42));
      m = M4.mul(m, M4.rotX(side * flap));
      m = M4.mul(m, M4.scale(0.55, 0.05, 0.85));
      engine.drawSolid(units.box, vp, m, cam.eye, [0.16, 0.14, 0.24]);
    }
  }

  // Lighthouse beam sweeping the strait.
  const lampY = heightAt(LANDMARKS[1].x, LANDMARKS[1].y) + 10.6;
  for (const dir of [0, Math.PI]) {
    const beamYaw = state.time * 0.35 + dir;
    let m = M4.translate(lx, lampY, lz);
    m = M4.mul(m, M4.rotY(beamYaw));
    m = M4.mul(m, M4.rotZ(-Math.PI / 2 + 0.045));
    m = M4.mul(m, M4.scale(3.4, 58, 3.4));
    engine.drawSolid(units.beam, vp, m, cam.eye, [1, 0.9, 0.62], 0.13);
  }

  // Target beacon: pillar of light, ground ring, floating diamond.
  const lm = targetLandmark();
  if (currentTask()) {
    const [tx, tz] = to3D(lm.x, lm.y);
    const ty = Math.max(heightAt(lm.x, lm.y), 0);
    const pulse = 0.75 + Math.sin(state.time * 3.2) * 0.25;
    engine.drawSolid(units.cyl, vp,
      modelAt(tx, ty + 13, tz, 0, 2.6 * pulse, 27, 2.6 * pulse),
      cam.eye, [1, 0.82, 0.35], 0.07);
    engine.drawSolid(units.cyl, vp,
      modelAt(tx, ty + 0.22, tz, 0, 7.5 * pulse, 0.3, 7.5 * pulse),
      cam.eye, [1, 0.82, 0.35], 0.22);
    const dy = ty + 5.6 + Math.sin(state.time * 2.2) * 0.5;
    engine.drawSolid(units.cone, vp,
      modelAt(tx, dy + 0.55, tz, state.time * 1.8, 1.05, 1.5, 1.05),
      cam.eye, [1, 0.8, 0.3]);
    let dm = modelAt(tx, dy - 0.55, tz, state.time * 1.8, 1.05, 1.5, 1.05);
    dm = M4.mul(dm, M4.rotX(Math.PI));
    engine.drawSolid(units.cone, vp, dm, cam.eye, [1, 0.72, 0.22]);
  }

  // Golden route ribbon, refreshed as the courier moves.
  routeTimer -= 1 / 60;
  if (routeDirty || routeTimer <= 0) {
    const from = b.occupied ? b : p;
    routeMesh = buildRoute(gl, from, lm, routeMesh);
    routeDirty = false;
    routeTimer = 0.3;
  }
  if (currentTask()) engine.drawRibbon(routeMesh, vp, 0.6);

  engine.drawWater(water, vp, cam.eye, islands3D);
  drawParticles(vp, h);
  return cam;
}

function drawParticles(vp, h) {
  const pts = [];
  const push = (x, y, z, r, g, bl, a, size) => pts.push(x, y, z, r, g, bl, a, size);
  // Volcano smoke column, drifting east on the evening wind.
  const [vx, vz] = to3D(ISLANDS[5].cx, ISLANDS[5].cy);
  const craterY = heightAt(ISLANDS[5].cx, ISLANDS[5].cy) + 0.6;
  for (let i = 0; i < 90; i++) {
    const t = ((state.time * 0.045 + i / 90) % 1);
    const wob = Math.sin(i * 12.9 + state.time * 0.4) * (0.6 + t * 3.4);
    push(vx + t * 13 + wob, craterY + t * 17, vz + Math.cos(i * 7.7) * (0.5 + t * 2.6),
      0.42, 0.38, 0.48, 0.035 * (1 - t) + 0.006, 10 + t * 26);
  }
  // Fireflies and lantern motes over the villages.
  for (let i = 0; i < 130; i++) {
    const isle = ISLANDS[i % ISLANDS.length];
    const a = i * 2.399;
    const wx = isle.cx + Math.cos(a) * isle.rx * (0.25 + (i % 7) / 11);
    const wy = isle.cy + Math.sin(a) * isle.ry * (0.25 + (i % 5) / 9);
    const [gx, gz] = to3D(wx, wy);
    const gy = Math.max(heightAt(wx, wy), 0) + 1 + Math.sin(state.time * 1.4 + i * 1.7) * 0.55;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.8 + i * 2.3));
    push(gx + Math.sin(state.time * 0.6 + i) * 0.8, gy, gz,
      1, 0.8, 0.42, tw * (0.2 + state.phase * 0.6), 2.1);
  }
  // Wake sparkles behind a moving perahu.
  const b = state.boat;
  if (b.speed > 40) {
    for (let i = 0; i < 46; i++) {
      const back = (i / 46) * 620 * clamp(b.speed / 560, 0.2, 1);
      const spread = Math.sin(i * 9.1) * back * 0.14;
      const wx = b.x - Math.cos(b.heading) * back - Math.sin(b.heading) * spread;
      const wy = b.y - Math.sin(b.heading) * back + Math.cos(b.heading) * spread;
      const [gx, gz] = to3D(wx, wy);
      push(gx, 0.22, gz, 0.95, 0.97, 1, 0.5 * (1 - i / 46), 3.4);
    }
  }
  // Delivery celebration bursts.
  for (const pt of state.burst) {
    const cols = [[1, 0.8, 0.3], [0.4, 0.95, 0.85], [1, 0.5, 0.6]];
    const c = cols[Math.floor(pt.hue * 3) % 3];
    push(pt.x, pt.y, pt.z, c[0], c[1], c[2], clamp(pt.life, 0, 1), 4.2);
  }
  engine.drawPoints(new Float32Array(pts), pts.length / 8, vp, h);
}

// --- HUD: task card, compass, minimap and route always on screen. ---
const INK = 'rgba(26,16,48,0.82)';
const GOLD_CSS = '#ffc94d';
const PARCH = '#fff3d6';

function panel(x, y, w, h, r = 14) {
  hud.beginPath();
  hud.roundRect(x, y, w, h, r);
  hud.fillStyle = INK;
  hud.fill();
  hud.strokeStyle = 'rgba(255,201,77,0.75)';
  hud.lineWidth = 1.6;
  hud.stroke();
}
function text(str, x, y, size, color = PARCH, align = 'left', font = 'Georgia, serif', weight = '') {
  hud.font = `${weight} ${size}px ${font}`;
  hud.textAlign = align;
  hud.textBaseline = 'middle';
  hud.fillStyle = color;
  hud.fillText(str, x, y);
}

function islandPath(cx, cy, scale) {
  for (const isle of ISLANDS) {
    hud.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const wob = 1 + 0.055 * Math.sin(a * 5 + isle.cx * 0.01)
        + 0.03 * Math.sin(a * 9 + isle.cy * 0.013);
      const x = cx + (isle.cx + Math.cos(a) * isle.rx * wob - WORLD_W / 2) * scale;
      const y = cy + (isle.cy + Math.sin(a) * isle.ry * wob - WORLD_H / 2) * scale;
      if (i === 0) hud.moveTo(x, y); else hud.lineTo(x, y);
    }
    hud.closePath();
    const grad = hud.createRadialGradient(
      cx + (isle.cx - WORLD_W / 2) * scale, cy + (isle.cy - WORLD_H / 2) * scale,
      2, cx + (isle.cx - WORLD_W / 2) * scale, cy + (isle.cy - WORLD_H / 2) * scale,
      isle.rx * scale);
    if (isle.theme === 'volcano') {
      grad.addColorStop(0, '#8a6a72'); grad.addColorStop(0.55, '#5d7a52'); grad.addColorStop(1, '#e8c98f');
    } else {
      grad.addColorStop(0, '#4d9a58'); grad.addColorStop(0.75, '#6fae5e'); grad.addColorStop(1, '#e8c98f');
    }
    hud.fillStyle = grad;
    hud.fill();
    hud.strokeStyle = 'rgba(255,243,214,0.55)';
    hud.lineWidth = 1;
    hud.stroke();
  }
}

function drawMinimap(x, y, w, h, big = false) {
  panel(x, y, w, h, 14);
  const pad = big ? 18 : 10;
  const mw = w - pad * 2, mh = h - pad * 2 - (big ? 0 : 20);
  const scale = Math.min(mw / WORLD_W, mh / WORLD_H);
  const cx = x + w / 2, cy = y + pad + mh / 2 + (big ? 0 : 10);
  const mx = (wx) => cx + (wx - WORLD_W / 2) * scale;
  const my = (wy) => cy + (wy - WORLD_H / 2) * scale;
  const sea = hud.createLinearGradient(x, y, x, y + h);
  sea.addColorStop(0, '#2a5a7d'); sea.addColorStop(1, '#173d63');
  hud.save();
  hud.beginPath(); hud.roundRect(x + 3, y + 3, w - 6, h - 6, 12); hud.clip();
  hud.fillStyle = sea;
  hud.fillRect(x, y, w, h);
  islandPath(cx, cy, scale);
  // Full delivery route on the big map, current leg on the minimap.
  hud.setLineDash([6, 5]);
  hud.lineDashOffset = -state.time * 22;
  hud.strokeStyle = GOLD_CSS;
  hud.lineWidth = big ? 2.6 : 2;
  hud.beginPath();
  if (big) {
    TASKS.forEach((t, i) => {
      const lm = landmarkById(t.at);
      if (i === 0) hud.moveTo(mx(lm.x), my(lm.y));
      else hud.lineTo(mx(lm.x), my(lm.y));
    });
  } else if (currentTask()) {
    const lm = targetLandmark();
    const from = state.boat.occupied ? state.boat : state.player;
    hud.moveTo(mx(from.x), my(from.y));
    hud.lineTo(mx(lm.x), my(lm.y));
  }
  hud.stroke();
  hud.setLineDash([]);
  for (const lm of LANDMARKS) {
    const isTarget = currentTask() && targetLandmark().id === lm.id;
    hud.beginPath();
    hud.arc(mx(lm.x), my(lm.y), isTarget ? 6 + Math.sin(state.time * 4) * 1.6 : 4, 0, 7);
    hud.fillStyle = isTarget ? GOLD_CSS : '#fff3d6';
    hud.fill();
    hud.strokeStyle = '#2b1d3a'; hud.lineWidth = 1.2; hud.stroke();
    if (big) text(lm.short, mx(lm.x), my(lm.y) - 15, 14, PARCH, 'center', 'Georgia, serif', 'bold');
  }
  // Boat marker and courier arrow.
  const b = state.boat, p = state.player;
  hud.save();
  hud.translate(mx(b.x), my(b.y));
  hud.rotate(b.heading);
  hud.fillStyle = '#ffd9a0';
  hud.beginPath();
  hud.moveTo(8, 0); hud.lineTo(-6, -4); hud.lineTo(-4, 0); hud.lineTo(-6, 4);
  hud.closePath(); hud.fill();
  hud.restore();
  hud.save();
  hud.translate(mx(p.x), my(p.y));
  hud.rotate(p.heading);
  hud.fillStyle = '#ff5d47';
  hud.strokeStyle = '#fff3d6'; hud.lineWidth = 1.4;
  hud.beginPath();
  hud.moveTo(10, 0); hud.lineTo(-7, -6); hud.lineTo(-3.5, 0); hud.lineTo(-7, 6);
  hud.closePath(); hud.fill(); hud.stroke();
  hud.restore();
  hud.restore();
  if (!big) text('🗺 MAP · M', x + 12, y + 15, 13, GOLD_CSS, 'left', 'Georgia, serif', 'bold');
}

function drawHUD(w, h, cam) {
  hud.clearRect(0, 0, w, h);
  const u = clamp(Math.min(w / 1280, h / 540), 0.58, 1.5);
  const task = currentTask();
  const lm = targetLandmark();

  // Projected landmark labels and villager greetings in the 3D world.
  if (state.mode !== 'title') {
    for (const mark of LANDMARKS) {
      const d = dist(state.player.x, state.player.y, mark.x, mark.y);
      if (d > 1700) continue;
      const [gx, gz] = to3D(mark.x, mark.y);
      const gy = Math.max(heightAt(mark.x, mark.y), 0) + 8.5;
      const s = project(cam, w, h, [gx, gy, gz]);
      if (!s || s[0] < 0 || s[0] > w || s[1] < 0 || s[1] > h) continue;
      const label = `${mark.icon} ${mark.short} · ${Math.round(d / 20)} m`;
      hud.font = `bold ${Math.round(13 * u)}px Georgia, serif`;
      const tw = hud.measureText(label).width + 18 * u;
      panel(s[0] - tw / 2, s[1] - 13 * u, tw, 26 * u, 13 * u);
      text(label, s[0], s[1] + 1, 13 * u,
        task && lm.id === mark.id ? GOLD_CSS : PARCH, 'center', 'Georgia, serif', 'bold');
    }
    for (const npc of npcs) {
      const d = dist(state.player.x, state.player.y, npc.x, npc.y);
      if (d > 420) continue;
      const [gx, gz] = to3D(npc.x, npc.y);
      const s = project(cam, w, h, [gx, heightAt(npc.x, npc.y) + 3.1, gz]);
      if (!s) continue;
      const label = `${npc.name}: “${npc.line}”`;
      hud.font = `${Math.round(12.5 * u)}px Georgia, serif`;
      const tw = hud.measureText(label).width + 20 * u;
      panel(s[0] - tw / 2, s[1] - 30 * u, tw, 27 * u, 12 * u);
      text(label, s[0], s[1] - 16 * u, 12.5 * u, PARCH, 'center');
    }
  }

  // Task card, top-left.
  const tw2 = 400 * u, th = 104 * u;
  panel(16 * u, 14 * u, tw2, th);
  if (task) {
    const leg = state.taskIndex + 1;
    const deliveryNo = Math.min(5, Math.floor(state.taskIndex / 2) + 1);
    text(`✉ DELIVERY ${deliveryNo} OF 5 · LEG ${leg}/10`, 34 * u, 36 * u, 13.5 * u,
      GOLD_CSS, 'left', 'Georgia, serif', 'bold');
    const verb = task.kind === 'pickup' ? 'Pick up' : 'Deliver';
    text(`${verb}: ${task.cargo}`, 34 * u, 62 * u, 19 * u, PARCH, 'left', 'Georgia, serif', 'bold');
    const reward = task.reward ? ` · reward ${task.reward} coins` : '';
    text(`→ ${lm.name} · ${Math.round(state.distanceToTarget / 20)} m${reward}`,
      34 * u, 88 * u, 14.5 * u, '#ffd9a0');
    // Progress ribbon.
    hud.fillStyle = 'rgba(255,243,214,0.22)';
    hud.beginPath(); hud.roundRect(34 * u, 100 * u, tw2 - 36 * u, 6 * u, 3 * u); hud.fill();
    hud.fillStyle = GOLD_CSS;
    hud.beginPath();
    hud.roundRect(34 * u, 100 * u, (tw2 - 36 * u) * (state.taskIndex / 10), 6 * u, 3 * u);
    hud.fill();
  } else {
    text('🎉 ALL PARCELS DELIVERED!', 34 * u, 48 * u, 20 * u, GOLD_CSS, 'left', 'Georgia, serif', 'bold');
    text('Festival senja di Kampung Senja — free roam!', 34 * u, 80 * u, 15 * u, PARCH);
  }

  // Compass strip, top-centre, with the target bearing.
  const cw = 300 * u;
  panel(w / 2 - cw / 2, 14 * u, cw, 44 * u, 22 * u);
  const headingDeg = ((Math.atan2(Math.sin(cam.yaw), -Math.cos(cam.yaw)) * 180 / Math.PI) + 360) % 360;
  const cardinals = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW']];
  for (const [deg, label] of cardinals) {
    let rel = deg - headingDeg;
    while (rel > 180) rel -= 360;
    while (rel < -180) rel += 360;
    if (Math.abs(rel) > 62) continue;
    text(label, w / 2 + rel * 2.1 * u, 37 * u, 15 * u,
      label.length === 1 ? GOLD_CSS : '#cdbfe8', 'center', 'Georgia, serif', 'bold');
  }
  if (task) {
    const bearing = Math.atan2(lm.x - state.player.x, -(lm.y - state.player.y)) * 180 / Math.PI;
    let rel = bearing - headingDeg;
    while (rel > 180) rel -= 360;
    while (rel < -180) rel += 360;
    const bx = w / 2 + clamp(rel, -62, 62) * 2.1 * u;
    hud.fillStyle = GOLD_CSS;
    hud.beginPath();
    hud.moveTo(bx, 20 * u); hud.lineTo(bx - 6 * u, 31 * u); hud.lineTo(bx + 6 * u, 31 * u);
    hud.closePath(); hud.fill();
  }
  text('wind → east', w / 2, 72 * u, 13 * u, 'rgba(255,243,214,0.85)', 'center');

  drawMinimap(w - 316 * u, 14 * u, 300 * u, 196 * u);

  // Stats, bottom-left.
  panel(16 * u, h - 92 * u, 330 * u, 76 * u);
  text(`🪙 ${state.coins}`, 36 * u, h - 62 * u, 21 * u, GOLD_CSS, 'left', 'Georgia, serif', 'bold');
  text(`🐚 ${state.shells}/24`, 140 * u, h - 62 * u, 19 * u, PARCH, 'left', 'Georgia, serif', 'bold');
  text(`⛵ ${state.stamps}/6`, 248 * u, h - 62 * u, 19 * u, PARCH, 'left', 'Georgia, serif', 'bold');
  hud.fillStyle = 'rgba(255,243,214,0.22)';
  hud.beginPath(); hud.roundRect(36 * u, h - 38 * u, 290 * u, 9 * u, 4 * u); hud.fill();
  hud.fillStyle = '#2ec4b6';
  hud.beginPath(); hud.roundRect(36 * u, h - 38 * u, 290 * u * state.stamina, 9 * u, 4 * u); hud.fill();
  text('STAMINA · SHIFT TO SPRINT', 36 * u, h - 24 * u, 10.5 * u, 'rgba(255,243,214,0.8)');

  text('WASD walk/sail · drag look · wheel zoom · E boat · M map · P pause',
    w - 18 * u, h - 24 * u, 13 * u, 'rgba(255,243,214,0.92)', 'right');

  if (state.prompt && state.mode === 'play') {
    hud.font = `bold ${Math.round(17 * u)}px Georgia, serif`;
    const pw = hud.measureText(state.prompt).width + 44 * u;
    panel(w / 2 - pw / 2, h - 108 * u, pw, 42 * u, 21 * u);
    text(state.prompt, w / 2, h - 86 * u, 17 * u, GOLD_CSS, 'center', 'Georgia, serif', 'bold');
  }
  if (state.toast && state.time < state.toastUntil) {
    hud.font = `bold ${Math.round(16.5 * u)}px Georgia, serif`;
    const pw = hud.measureText(state.toast).width + 48 * u;
    panel(w / 2 - pw / 2, 92 * u, pw, 42 * u, 21 * u);
    text(state.toast, w / 2, 114 * u, 16.5 * u, PARCH, 'center', 'Georgia, serif', 'bold');
  }
  if (state.paused) {
    panel(w / 2 - 150 * u, h / 2 - 44 * u, 300 * u, 88 * u);
    text('⏸ PAUSED', w / 2, h / 2 - 14 * u, 26 * u, GOLD_CSS, 'center', 'Georgia, serif', 'bold');
    text('Press P to keep delivering', w / 2, h / 2 + 20 * u, 15 * u, PARCH, 'center');
  }
  if (state.mapOpen) drawBigMap(w, h, u);
  if (state.mode === 'title') drawTitle(w, h, u);
  if (state.mode === 'finish') drawFinish(w, h, u);
}

function drawBigMap(w, h, u) {
  hud.fillStyle = 'rgba(16,8,36,0.55)';
  hud.fillRect(0, 0, w, h);
  const mw = Math.min(w * 0.94, 1120 * u), mh = Math.min(h * 0.92, 560 * u);
  const x = (w - mw) / 2, y = (h - mh) / 2;
  panel(x, y, mw, mh, 18);
  text('🗺 PETA KEPULAUAN SENJA', x + 26 * u, y + 34 * u, 22 * u, GOLD_CSS, 'left', 'Georgia, serif', 'bold');
  drawMinimap(x + 18 * u, y + 58 * u, mw * 0.66, mh - 76 * u, true);
  const lx = x + mw * 0.7, lw = mw * 0.28;
  text('DELIVERY LEDGER', lx, y + 82 * u, 15 * u, GOLD_CSS, 'left', 'Georgia, serif', 'bold');
  TASKS.forEach((t, i) => {
    const ly = y + (112 + i * 34) * u;
    if (ly > y + mh - 24 * u) return;
    const done = i < state.taskIndex;
    const active = i === state.taskIndex;
    text(done ? '✔' : active ? '➤' : '·', lx, ly, 15 * u,
      done ? '#2ec4b6' : active ? GOLD_CSS : '#cdbfe8', 'left', 'Georgia, serif', 'bold');
    const lm = landmarkById(t.at);
    text(`${t.kind === 'pickup' ? 'Ambil' : 'Antar'} — ${lm.short}`,
      lx + 24 * u, ly, 14.5 * u, done ? 'rgba(255,243,214,0.55)' : PARCH);
  });
  text(`🪙 ${state.coins} · 🐚 ${state.shells}/24 · stempel ${state.stamps}/6`,
    lx, y + mh - 34 * u, 15 * u, '#ffd9a0');
  text('M — tutup peta', x + mw - 26 * u, y + 34 * u, 14 * u, PARCH, 'right');
}

function drawTitle(w, h, u) {
  const pw = Math.min(560 * u, w * 0.62), ph = Math.min(430 * u, h * 0.86);
  const x = 42 * u, y = (h - ph) / 2;
  panel(x, y, pw, ph, 20);
  text('✉ NUSANTARA COURIER', x + 36 * u, y + 52 * u, 34 * u, GOLD_CSS, 'left', 'Georgia, serif', 'bold');
  text('Senja Archipelago · 3D', x + 36 * u, y + 90 * u, 21 * u, '#ffd9a0', 'left', 'Georgia, serif', 'italic');
  const lines = [
    'Senja terakhir sebelum festival. Lima paket harus',
    'menyeberangi enam pulau: kantor pos, mercusuar,',
    'pasar terapung, gerbang wayang, gunung api —',
    'lalu pulang sebelum lampion dinyalakan.',
    '',
    '🚶 WASD jalan · drag mouse melihat · wheel zoom',
    '⛵ E naik/turun perahu · Shift sprint',
    '🗺 M peta besar · ikuti garis rute emas',
    '🐚 Kumpulkan 24 kerang emas di pantai',
  ];
  lines.forEach((line, i) => {
    text(line, x + 36 * u, y + (132 + i * 27) * u, 16.5 * u, PARCH);
  });
  const pulse = 0.72 + Math.sin(state.time * 3.4) * 0.28;
  hud.globalAlpha = pulse;
  text('▶  PRESS ENTER TO DELIVER', x + 36 * u, y + ph - 40 * u, 21 * u,
    GOLD_CSS, 'left', 'Georgia, serif', 'bold');
  hud.globalAlpha = 1;
}

function drawFinish(w, h, u) {
  const pw = 560 * u, ph = 330 * u;
  const x = (w - pw) / 2, y = (h - ph) / 2;
  panel(x, y, pw, ph, 20);
  text('🎉 FESTIVAL SENJA!', w / 2, y + 58 * u, 34 * u, GOLD_CSS, 'center', 'Georgia, serif', 'bold');
  text('Semua paket terkirim sebelum lampion dinyalakan.', w / 2, y + 98 * u, 17 * u, PARCH, 'center');
  text(`🪙 ${state.coins} koin   🐚 ${state.shells}/24 kerang   ⛵ ${state.stamps}/6 stempel`,
    w / 2, y + 150 * u, 20 * u, '#ffd9a0', 'center', 'Georgia, serif', 'bold');
  text('Bu Pos Sari menunggumu di festival Kampung Senja.', w / 2, y + 196 * u, 16 * u, PARCH, 'center');
  text('▶ ENTER — free roam kepulauan', w / 2, y + ph - 48 * u, 19 * u,
    GOLD_CSS, 'center', 'Georgia, serif', 'bold');
}

// --- Screenshot presets: the dossier shots stage real gameplay. ---
function applyShot(name) {
  const p = state.player, b = state.boat;
  state.mode = 'play';
  if (name === 'cover') {
    state.taskIndex = 1; state.carrying = true; state.coins = 150;
    state.shells = 7; state.stamps = 2; state.deliveries = 1;
    p.x = 1690; p.y = 2860; p.heading = 0.25;
    b.x = 1930; b.y = 3000; b.heading = 0.95;
    state.cam.yaw = 1.32; state.cam.pitch = 0.27; state.cam.dist = 17.5;
    state.phase = state.phaseGoal = 0.3;
  } else if (name === 'boat') {
    state.taskIndex = 1; state.carrying = true; state.coins = 150;
    state.shells = 7; state.stamps = 2; state.deliveries = 1;
    b.x = 2240; b.y = 3060; b.heading = 0.05; b.speed = 430; b.occupied = true;
    p.x = b.x; p.y = b.y; p.heading = b.heading;
    state.cam.yaw = 0.82; state.cam.pitch = 0.22; state.cam.dist = 16.5;
    state.phase = state.phaseGoal = 0.45;
  } else if (name === 'market') {
    state.taskIndex = 3; state.carrying = true; state.coins = 215;
    state.shells = 11; state.stamps = 3; state.deliveries = 2;
    p.x = 4140; p.y = 2960; p.heading = -0.7;
    b.x = 3920; b.y = 3160; b.heading = 0.6;
    state.cam.yaw = 2.25; state.cam.pitch = 0.3; state.cam.dist = 19;
    state.phase = state.phaseGoal = 0.78;
  } else if (name === 'map') {
    state.taskIndex = 5; state.carrying = true; state.coins = 250;
    state.shells = 13; state.stamps = 4; state.deliveries = 3;
    p.x = 1680; p.y = 1160; p.heading = -1.2;
    b.x = 2280; b.y = 1300; b.heading = 2.6;
    state.cam.yaw = 0.4; state.cam.pitch = 0.4; state.cam.dist = 30;
    state.phase = state.phaseGoal = 0.55;
    state.mapOpen = true;
  }
  const lm = targetLandmark();
  state.distanceToTarget = dist(p.x, p.y, lm.x, lm.y);
  routeDirty = true;
}
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) applyShot(shotName);

let adaptiveScale = shotName ? 1 : 0.88;
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = innerWidth, h = innerHeight;
  // Adaptive 3D resolution: crisp on a GPU, smooth even on software
  // rendering. The HUD always stays at native resolution.
  const renderScale = Math.min(dpr, 1) * adaptiveScale;
  glCanvas.width = Math.round(w * renderScale);
  glCanvas.height = Math.round(h * renderScale);
  hudCanvas.width = Math.round(w * dpr);
  hudCanvas.height = Math.round(h * dpr);
  hud.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize);
resize();

let last = performance.now();
let frameMs = 16, lastFrameAt = performance.now(), frameCount = 0;
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.2);
  last = now;
  const steps = Math.max(1, Math.ceil(dt / 0.05));
  for (let i = 0; i < steps; i++) update(dt / steps);
  // Tune render resolution toward a smooth frame rate.
  frameMs = frameMs * 0.95 + (now - lastFrameAt) * 0.05;
  lastFrameAt = now;
  if (!shotName && ++frameCount % 80 === 0) {
    if (frameMs > 34 && adaptiveScale > 0.52) { adaptiveScale -= 0.12; resize(); }
    else if (frameMs < 15 && adaptiveScale < 0.88) { adaptiveScale += 0.08; resize(); }
  }
  const w = innerWidth, h = innerHeight;
  const cam = render(w, h);
  drawHUD(w, h, cam);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
