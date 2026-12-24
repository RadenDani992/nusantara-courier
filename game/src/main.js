// Nusantara Courier — Senja Archipelago.
// Walk six sunset islands, sail a perahu between them, and deliver five
// parcels along a golden route: post office, lighthouse, floating market,
// wayang gate, volcano. Minimap, route line and task card never leave
// the screen; the big map (M) shows the whole archipelago at once.
import { WORLD_W, WORLD_H, clamp, lerp, dist } from './config.js';
import {
  ISLANDS, LANDMARKS, TASKS, SHELLS, REEFS, CURRENT, NPC_SEEDS,
  islandDepth, isLand, landmarkById,
} from './world.js';
import { initInput, input, moveVector, sprinting, wasPressed, endFrameInput } from './input.js';
import { initAudio, updateMusic, toggleMute, sfx } from './audio.js';
import { Particles } from './particles.js';
import { drawWorld } from './render-world.js';
import { drawHud, drawBigMap, drawTitle, drawPause, drawFinish, currentTask } from './hud.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let viewW = 1280, viewH = 720;
function resize() {
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = viewW;
  canvas.height = viewH;
}
window.addEventListener('resize', resize);
resize();

function freshNpcs() {
  return NPC_SEEDS.map((seed, i) => {
    const isle = ISLANDS[seed.island];
    return {
      ...seed,
      x: isle.cx + Math.cos(i * 2.3) * isle.rx * 0.34,
      y: isle.cy + Math.sin(i * 2.3) * isle.ry * 0.34,
      tx: isle.cx, ty: isle.cy,
      wait: i * 1.3, walkPhase: i, moving: false, bubble: 0,
    };
  });
}

function freshState() {
  return {
    mode: 'title', // title | play | pause | finish
    mapOpen: false,
    shotMode: false,
    time: 0,
    elapsed: 0,
    phaseOverride: null,
    player: { x: 1120, y: 2560, dirX: 1, dirY: 0, walkPhase: 0, moving: false },
    boat: { x: 1780, y: 2920, angle: -0.4, speed: 0, occupied: false },
    camera: { x: 1400, y: 2620, zoom: 0.66, targetZoom: 0.66 },
    taskIndex: 0,
    taskTime: 0,
    carrying: false,
    coins: 0,
    shellsFound: 0,
    discovered: new Set(),
    stamina: 1,
    windAngle: 0.15,
    banner: { kicker: '', title: '', sub: '', t: 0 },
    prompt: '',
    targetPos: null,
    distanceToTarget: 0,
    npcs: freshNpcs(),
    particles: new Particles(),
    birds: Array.from({ length: 9 }, (_, i) => ({
      x: (i * 613) % WORLD_W, y: 300 + (i * 271) % 2600,
      vx: 52 + (i % 4) * 13, seed: i * 1.37,
    })),
    clouds: Array.from({ length: 7 }, (_, i) => ({
      x: (i * 823) % WORLD_W, y: (i * 547) % WORLD_H, r: 190 + (i % 3) * 90,
    })),
    uiButtons: [],
    finishTimer: 0,
    stepTimer: 0,
    bumpTimer: 0,
    smokeTimer: 0,
    hintTimer: 0,
  };
}

let state = freshState();
for (const shell of SHELLS) shell.taken = false;

const params = new URLSearchParams(window.location.search);
applyShot(state, params.get('shot'));

initInput(canvas, initAudio);
window.__nusantara = state;

function announce(text) { statusEl.textContent = text; }

function showBanner(kicker, title, sub = '', seconds = 3.4) {
  state.banner = { kicker, title, sub, t: seconds };
}

function startGame() {
  const shot = state.shotMode;
  state = freshState();
  for (const shell of SHELLS) shell.taken = false;
  state.mode = 'play';
  state.shotMode = shot;
  window.__nusantara = state;
  showBanner('✉ FIRST DELIVERY', 'Kampung Senja', 'Pick up the parcel at the post office — follow the golden route', 4);
  announce('Game started. Pick up the parcel at the post office.');
  sfx.click();
}

function phase() {
  if (state.phaseOverride !== null) return state.phaseOverride;
  return clamp(0.08 + state.taskIndex * 0.085 + state.elapsed * 0.0004, 0, 1);
}

function updateTarget() {
  const task = currentTask(state);
  if (!task) { state.targetPos = null; state.distanceToTarget = 0; return; }
  const lm = landmarkById(task.at);
  state.targetPos = { x: lm.x, y: lm.y };
  const from = state.boat.occupied ? state.boat : state.player;
  state.distanceToTarget = dist(from.x, from.y, lm.x, lm.y);
}

function completeLeg() {
  const task = currentTask(state);
  if (!task) return;
  const lm = landmarkById(task.at);
  if (task.kind === 'pickup') {
    state.carrying = true;
    sfx.pickup();
    state.particles.burst(state.player.x, state.player.y - 70, 22, ['#ffc94d', '#fff3d6', '#2ec4b6'], 120, 0.8, 5);
    showBanner('📦 PICKED UP', task.cargo, `Now deliver it to ${TASKS[state.taskIndex + 1].who}`, 3.2);
    announce(`Picked up ${task.cargo}.`);
  } else {
    state.carrying = false;
    const bonus = Math.max(0, Math.round((task.par - state.taskTime) * 0.6));
    const earned = task.reward + bonus;
    state.coins += earned;
    sfx.deliver();
    const at = state.boat.occupied ? state.boat : state.player;
    state.particles.burst(at.x, at.y - 80, 46, ['#ffc94d', '#ff7a59', '#2ec4b6', '#fff3d6'], 190, 1.2, 6);
    showBanner('🎉 DELIVERED!', `+${earned} coins${bonus ? ` (speed bonus +${bonus})` : ''}`,
      state.taskIndex + 1 < TASKS.length ? `Next: ${TASKS[state.taskIndex + 1].cargo}` : 'The festival lanterns are lit!', 3.6);
    announce(`Delivered to ${lm.name}. Earned ${earned} coins.`);
  }
  state.taskIndex++;
  state.taskTime = 0;
  if (state.taskIndex >= TASKS.length) {
    state.finishTimer = 2.2;
    sfx.fanfare();
  }
}

function tryBoardOrAshore() {
  if (!state.boat.occupied) {
    if (dist(state.player.x, state.player.y, state.boat.x, state.boat.y) < 150) {
      state.boat.occupied = true;
      state.player.x = state.boat.x;
      state.player.y = state.boat.y;
      sfx.board();
      showBanner('⛵ ABOARD THE PERAHU', 'Sail the strait', 'Wind astern is faster · reefs are slow · E to step ashore', 2.8);
    }
    return;
  }
  // Step ashore: find the nearest dry land around the boat.
  let best = null;
  for (let ring = 60; ring <= 300 && !best; ring += 40) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const x = state.boat.x + Math.cos(a) * ring;
      const y = state.boat.y + Math.sin(a) * ring;
      if (isLand(x, y)) { best = { x, y }; break; }
    }
  }
  if (best) {
    state.boat.occupied = false;
    state.boat.speed = 0;
    state.player.x = best.x;
    state.player.y = best.y;
    sfx.splash();
  } else {
    showBanner('🌊 TOO FAR FROM SHORE', 'Sail closer to land', 'Step ashore where the sand is pale', 2.2);
    sfx.bump();
  }
}

function moveOnFoot(dt) {
  const p = state.player;
  const screenX = viewW / 2 + (p.x - state.camera.x) * state.camera.zoom;
  const screenY = viewH / 2 + (p.y - state.camera.y) * state.camera.zoom;
  const wish = moveVector(screenX, screenY);
  p.moving = wish.active;
  if (!wish.active) {
    state.stamina = clamp(state.stamina + dt * 0.16, 0, 1);
    return;
  }
  p.dirX = wish.x;
  p.dirY = wish.y;
  const wantSprint = sprinting() && state.stamina > 0.04;
  if (wantSprint) state.stamina = clamp(state.stamina - dt * 0.24, 0, 1);
  else state.stamina = clamp(state.stamina + dt * 0.1, 0, 1);
  const depthHere = islandDepth(p.x, p.y);
  const wading = depthHere > 0.94;
  const speed = (wantSprint ? 405 : 268) * (wading ? 0.55 : 1);
  p.walkPhase += dt * (wantSprint ? 13 : 9.5);
  const nx = p.x + wish.x * speed * dt;
  const ny = p.y + wish.y * speed * dt;
  let blocked = false;
  if (islandDepth(nx, p.y) < 1.06) p.x = clamp(nx, 50, WORLD_W - 50); else blocked = true;
  if (islandDepth(p.x, ny) < 1.06) p.y = clamp(ny, 50, WORLD_H - 50); else blocked = true;
  if (blocked && state.hintTimer <= 0) {
    state.hintTimer = 5;
    showBanner('🌊 DEEP WATER', 'You need the perahu', 'Your boat waits at the nearest dock — press E beside it', 2.6);
    sfx.splash();
  }
  state.stepTimer -= dt;
  if (state.stepTimer <= 0) {
    state.stepTimer = wantSprint ? 0.24 : 0.34;
    if (wading) sfx.splash(); else sfx.step();
    if (wading) state.particles.wake(p.x, p.y, Math.atan2(wish.y, wish.x));
  }
}

function sailBoat(dt) {
  const boat = state.boat;
  const screenX = viewW / 2 + (boat.x - state.camera.x) * state.camera.zoom;
  const screenY = viewH / 2 + (boat.y - state.camera.y) * state.camera.zoom;
  const wish = moveVector(screenX, screenY);
  let targetSpeed = 0;
  if (wish.active) {
    const wantAngle = Math.atan2(wish.y, wish.x);
    let turn = wantAngle - boat.angle;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    boat.angle += clamp(turn, -1.7 * dt, 1.7 * dt);
    const windHelp = Math.cos(boat.angle - state.windAngle) * 95;
    targetSpeed = 400 + windHelp;
    if (REEFS.some((r) => dist(boat.x, boat.y, r.x, r.y) < r.r)) targetSpeed *= 0.42;
  }
  boat.speed = lerp(boat.speed, targetSpeed, clamp(dt * 1.5, 0, 1));
  let vx = Math.cos(boat.angle) * boat.speed;
  let vy = Math.sin(boat.angle) * boat.speed;
  if (dist(boat.x, boat.y, CURRENT.x, CURRENT.y) < CURRENT.r) {
    vx += CURRENT.pushX;
    vy += CURRENT.pushY;
  }
  const nx = boat.x + vx * dt;
  const ny = boat.y + vy * dt;
  let bumped = false;
  if (islandDepth(nx, boat.y) > 0.97) boat.x = clamp(nx, 70, WORLD_W - 70); else bumped = true;
  if (islandDepth(boat.x, ny) > 0.97) boat.y = clamp(ny, 70, WORLD_H - 70); else bumped = true;
  if (bumped && boat.speed > 130 && state.bumpTimer <= 0) {
    state.bumpTimer = 0.8;
    boat.speed *= 0.35;
    sfx.bump();
    state.particles.burst(boat.x, boat.y, 12, ['#dff4ff', '#ffffff'], 90, 0.6, 5);
  }
  state.player.x = boat.x;
  state.player.y = boat.y;
  state.player.dirX = Math.cos(boat.angle);
  state.player.dirY = Math.sin(boat.angle);
  if (boat.speed > 60) {
    state.particles.wake(
      boat.x - Math.cos(boat.angle) * 72,
      boat.y - Math.sin(boat.angle) * 72 + 12,
      boat.angle,
    );
  }
}

function updateNpcs(dt) {
  for (const npc of state.npcs) {
    const isle = ISLANDS[npc.island];
    npc.bubble = Math.max(0, npc.bubble - dt);
    // Speech bubbles only during play: on the title screen they collide
    // with the big title text, and behind the finish panel they are noise.
    if (state.mode === 'play' && !state.boat.occupied && dist(npc.x, npc.y, state.player.x, state.player.y) < 230) {
      npc.bubble = Math.max(npc.bubble, 0.4);
      npc.moving = false;
      continue;
    }
    if (npc.wait > 0) {
      npc.wait -= dt;
      npc.moving = false;
      continue;
    }
    const d = dist(npc.x, npc.y, npc.tx, npc.ty);
    if (d < 26) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 0.62;
      npc.tx = isle.cx + Math.cos(a) * isle.rx * r;
      npc.ty = isle.cy + Math.sin(a) * isle.ry * r;
      npc.wait = 1.5 + Math.random() * 3.5;
      npc.moving = false;
      continue;
    }
    npc.moving = true;
    npc.walkPhase += dt * 8;
    npc.x += ((npc.tx - npc.x) / d) * 74 * dt;
    npc.y += ((npc.ty - npc.y) / d) * 74 * dt;
  }
}

function updateAmbient(dt) {
  state.windAngle += Math.sin(state.time * 0.05) * dt * 0.05;
  for (const bird of state.birds) {
    bird.x += bird.vx * dt;
    bird.y += Math.sin(state.time * 0.8 + bird.seed) * 14 * dt;
    if (bird.x > WORLD_W + 120) { bird.x = -120; bird.y = 260 + Math.random() * 3000; }
  }
  for (const cloud of state.clouds) {
    cloud.x += 17 * dt;
    if (cloud.x - cloud.r > WORLD_W) cloud.x = -cloud.r;
  }
  state.smokeTimer -= dt;
  if (state.smokeTimer <= 0) {
    state.smokeTimer = 0.16;
    state.particles.smoke(4320, 1080 - 190);
  }
  // Fireflies gather over the grass as dusk deepens.
  if (phase() > 0.45 && Math.random() < dt * 7) {
    const from = state.boat.occupied ? state.boat : state.player;
    state.particles.spawn(
      from.x + (Math.random() - 0.5) * 900,
      from.y + (Math.random() - 0.5) * 520,
      { vx: (Math.random() - 0.5) * 26, vy: -8 - Math.random() * 16, life: 2.6, size: 3.4, color: '#ffe98a' },
    );
  }
}

function checkArrivals() {
  if (state.shotMode) return; // staged screenshots stay exactly as framed
  const task = currentTask(state);
  if (task && state.targetPos) {
    const from = state.boat.occupied ? state.boat : state.player;
    const reach = state.boat.occupied ? 190 : 105;
    if (dist(from.x, from.y, state.targetPos.x, state.targetPos.y) < reach) completeLeg();
  }
  // Landmark discovery stamps.
  const from = state.boat.occupied ? state.boat : state.player;
  for (const lm of LANDMARKS) {
    if (!state.discovered.has(lm.id) && dist(from.x, from.y, lm.x, lm.y) < 300) {
      state.discovered.add(lm.id);
      state.coins += 10;
      sfx.discover();
      showBanner('🏝 LANDMARK DISCOVERED', lm.name, `Stamp collected · +10 coins · ${state.discovered.size}/6`, 3);
      announce(`Discovered ${lm.name}.`);
    }
  }
  // Golden shells.
  for (const shell of SHELLS) {
    if (!shell.taken && dist(from.x, from.y, shell.x, shell.y) < (state.boat.occupied ? 92 : 58)) {
      shell.taken = true;
      state.shellsFound++;
      state.coins += 8;
      sfx.shell();
      state.particles.burst(shell.x, shell.y - 16, 16, ['#ffc94d', '#fff3d6'], 110, 0.8, 5);
      showBanner('🐚 GOLDEN SHELL', `${state.shellsFound} of 24 found`, '+8 coins', 1.9);
    }
  }
}

function updatePrompt() {
  state.prompt = '';
  if (state.mode !== 'play' || state.mapOpen) return;
  if (!state.boat.occupied && dist(state.player.x, state.player.y, state.boat.x, state.boat.y) < 150) {
    state.prompt = '⛵ Press E to board the perahu';
  } else if (state.boat.occupied) {
    // Near enough to shore to step off?
    let shore = false;
    for (let i = 0; i < 12 && !shore; i++) {
      const a = (i / 12) * Math.PI * 2;
      if (isLand(state.boat.x + Math.cos(a) * 190, state.boat.y + Math.sin(a) * 190)) shore = true;
    }
    if (shore) state.prompt = '🏝 Press E to step ashore';
  }
}

function handleButtons() {
  if (!wasPressed('pointer')) return;
  for (const btn of state.uiButtons) {
    const hit = input.pointerX >= btn.x && input.pointerX <= btn.x + btn.w
      && input.pointerY >= btn.y && input.pointerY <= btn.y + btn.h;
    if (!hit) continue;
    if (btn.id === 'play' || btn.id === 'restart') startGame();
    if (btn.id === 'resume') state.mode = 'play';
    if (btn.id === 'roam') state.mode = 'play';
    sfx.click();
    return;
  }
}

function update(dt) {
  state.time += dt;
  state.banner.t = Math.max(0, state.banner.t - dt);
  state.bumpTimer = Math.max(0, state.bumpTimer - dt);
  state.hintTimer = Math.max(0, state.hintTimer - dt);
  updateAmbient(dt);
  state.particles.update(dt);
  updateTarget();

  if (wasPressed('n')) showBanner('🔊 SOUND', toggleMute() ? 'Muted' : 'On', '', 1.4);
  if (wasPressed('zoomin')) state.camera.targetZoom = clamp(state.camera.targetZoom * 1.13, 0.42, 1.08);
  if (wasPressed('zoomout')) state.camera.targetZoom = clamp(state.camera.targetZoom / 1.13, 0.42, 1.08);

  if (state.mode === 'title') {
    // Slow pan across the village toward the sea and lighthouse.
    const t = (Math.sin(state.time * 0.07) + 1) / 2;
    state.camera.x = lerp(1250, 2150, t);
    state.camera.y = lerp(2600, 2820, t);
    state.camera.zoom = lerp(state.camera.zoom, 0.58, dt);
    updateNpcs(dt);
    handleButtons();
    if (wasPressed('enter') || wasPressed(' ')) startGame();
    return;
  }
  if (state.mode === 'pause') {
    handleButtons();
    if (wasPressed('p') || wasPressed('escape')) state.mode = 'play';
    if (wasPressed('r')) startGame();
    return;
  }
  if (state.mode === 'finish') {
    handleButtons();
    if (wasPressed('enter')) state.mode = 'play';
    if (wasPressed('r')) startGame();
    updateNpcs(dt);
    return;
  }

  // Playing.
  if (wasPressed('m') || wasPressed('tab')) state.mapOpen = !state.mapOpen;
  if (wasPressed('escape') && state.mapOpen) state.mapOpen = false;
  else if (wasPressed('p') || wasPressed('escape')) state.mode = 'pause';
  if (wasPressed('r')) { startGame(); return; }
  if (state.mapOpen) return;

  state.elapsed += dt;
  if (currentTask(state)) state.taskTime += dt;
  if (wasPressed('e')) tryBoardOrAshore();
  if (state.boat.occupied) sailBoat(dt); else moveOnFoot(dt);
  updateNpcs(dt);
  checkArrivals();
  updatePrompt();
  updateMusic(dt, state.boat.occupied);

  if (state.finishTimer > 0) {
    state.finishTimer -= dt;
    if (state.finishTimer <= 0) state.mode = 'finish';
  }

  // Camera follows with a look-ahead toward the target.
  const from = state.boat.occupied ? state.boat : state.player;
  let lookX = from.x, lookY = from.y;
  if (state.targetPos && !state.shotMode) {
    lookX += clamp((state.targetPos.x - from.x) * 0.14, -230, 230);
    lookY += clamp((state.targetPos.y - from.y) * 0.14, -150, 150);
  }
  if (!state.shotMode) {
    state.camera.x = lerp(state.camera.x, lookX, clamp(dt * 3.4, 0, 1));
    state.camera.y = lerp(state.camera.y, lookY, clamp(dt * 3.4, 0, 1));
  }
  state.camera.zoom = lerp(state.camera.zoom, state.camera.targetZoom, clamp(dt * 5, 0, 1));
}

function draw() {
  state.uiButtons = [];
  drawWorld(ctx, state, {
    camX: state.camera.x, camY: state.camera.y, zoom: state.camera.zoom,
    w: viewW, h: viewH, time: state.time, phase: phase(),
  });
  if (state.mode === 'title') {
    drawTitle(ctx, state, viewW, viewH);
  } else {
    drawHud(ctx, state, viewW, viewH);
    if (state.mapOpen) drawBigMap(ctx, state, viewW, viewH);
    if (state.mode === 'pause') drawPause(ctx, state, viewW, viewH);
    if (state.mode === 'finish') drawFinish(ctx, state, viewW, viewH);
  }
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  draw();
  endFrameInput();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
