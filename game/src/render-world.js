// The archipelago itself: sunset sea, wobbled island shores, terraces,
// the volcano cone, docks, reefs, the golden route line and the beacon
// that marks where the next parcel wants to go.
import { WORLD_W, WORLD_H, SKY, clamp, lerp, mix, css, makeRng } from './config.js';
import { ISLANDS, LANDMARKS, DOCKS, REEFS, DECOR, MARKET_BOATS, MARKET_STALLS, SHELLS, landmarkById } from './world.js';
import {
  drawPalm, drawHouse, drawRock, drawLanternPost, drawSpiceTree,
  drawLighthouse, drawWayangGate, drawVolcano, drawPostOffice,
  drawMarketBoat, drawMarketStall, drawCourier, drawVillager, drawBoat,
  drawBalloon, drawDolphin,
} from './render-actors.js';

function islandPath(ctx, isle, scale) {
  ctx.beginPath();
  for (let i = 0; i <= 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    const wobble = 1 + 0.055 * Math.sin(a * 5 + isle.cx * 0.01);
    const x = isle.cx + Math.cos(a) * isle.rx * scale * wobble;
    const y = isle.cy + Math.sin(a) * isle.ry * scale * wobble;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawSea(ctx, view) {
  const { w, h, phase, time } = view;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, css(mix(SKY.waterTopSunset, SKY.waterTopDusk, phase)));
  grad.addColorStop(1, css(mix(SKY.waterBotSunset, SKY.waterBotDusk, phase)));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // The setting sun itself, low over the western sea.
  {
    const sunR = 54;
    const sunY = h * 0.16 + phase * h * 0.1;
    const halo = ctx.createRadialGradient(w * 0.72, sunY, 4, w * 0.72, sunY, sunR * 4.2);
    halo.addColorStop(0, `rgba(255,190,100,${0.55 - phase * 0.3})`);
    halo.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(w * 0.72, sunY, sunR * 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,${Math.round(214 - phase * 60)},130,${0.95 - phase * 0.35})`;
    ctx.beginPath(); ctx.arc(w * 0.72, sunY, sunR, 0, Math.PI * 2); ctx.fill();
  }
  // Sun glitter: a shimmering path of light toward the horizon.
  const sunX = w * 0.72;
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const y = t * h * 0.92;
    const spread = 26 + t * 190;
    const x = sunX + Math.sin(i * 12.9898) * spread + Math.sin(time * 1.7 + i) * 9;
    const len = 16 + t * 66;
    ctx.strokeStyle = `rgba(255,${Math.round(190 - phase * 50)},110,${(0.34 - phase * 0.16) * (1 - t * 0.55)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x - len / 2, y);
    ctx.lineTo(x + len / 2, y);
    ctx.stroke();
  }
  // Stars prick through as dusk deepens.
  if (phase > 0.45) {
    const rng = makeRng(777);
    ctx.fillStyle = `rgba(255,250,230,${(phase - 0.45) * 1.1})`;
    for (let i = 0; i < 90; i++) {
      const x = rng() * w, y = rng() * h * 0.5;
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

function drawWavesAndReefs(ctx, view) {
  const { camX, camY, zoom, w, h, time } = view;
  const left = camX - w / zoom / 2 - 80, right = camX + w / zoom / 2 + 80;
  const top = camY - h / zoom / 2 - 80, bottom = camY + h / zoom / 2 + 80;
  ctx.strokeStyle = 'rgba(210,240,255,0.34)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  const cell = 150;
  for (let gx = Math.floor(left / cell); gx * cell < right; gx++) {
    for (let gy = Math.floor(top / cell); gy * cell < bottom; gy++) {
      const hash = Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453;
      const frac = hash - Math.floor(hash);
      if (frac < 0.42) continue;
      const x = gx * cell + frac * 90;
      const y = gy * cell + ((frac * 7) % 1) * 90 + Math.sin(time * 1.3 + frac * 9) * 4;
      const len = 26 + frac * 34;
      ctx.beginPath();
      ctx.arc(x, y, len / 2, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
  }
  for (const reef of REEFS) {
    if (reef.x < left - 220 || reef.x > right + 220 || reef.y < top - 220 || reef.y > bottom + 220) continue;
    const rng = makeRng(Math.floor(reef.x));
    // Coral heads under shallow water: small, soft, clustered.
    ctx.fillStyle = 'rgba(90,200,190,0.2)';
    ctx.beginPath();
    ctx.ellipse(reef.x, reef.y, reef.r, reef.r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 34; i++) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * reef.r * 0.88;
      const x = reef.x + Math.cos(a) * r;
      const y = reef.y + Math.sin(a) * r * 0.72;
      ctx.fillStyle = ['rgba(255,130,150,0.5)', 'rgba(255,170,120,0.48)', 'rgba(190,140,220,0.45)'][i % 3];
      ctx.beginPath();
      ctx.arc(x, y, 3.5 + rng() * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,240,220,0.5)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 18]);
    ctx.beginPath();
    ctx.ellipse(reef.x, reef.y, reef.r + 16, (reef.r + 16) * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawIsland(ctx, isle, view) {
  const { phase } = view;
  // Foam ring, wet sand, dry sand, grass, meadow heart.
  islandPath(ctx, isle, 1.07);
  ctx.fillStyle = 'rgba(235,250,255,0.4)';
  ctx.fill();
  islandPath(ctx, isle, 1.0);
  ctx.fillStyle = css(mix([226, 182, 122], [172, 138, 104], phase));
  ctx.fill();
  islandPath(ctx, isle, 0.94);
  ctx.fillStyle = css(mix(SKY.sandSunset, SKY.sandDusk, phase));
  ctx.fill();
  islandPath(ctx, isle, 0.84);
  const grass = ctx.createRadialGradient(isle.cx, isle.cy - isle.ry * 0.3, 60, isle.cx, isle.cy, isle.rx);
  grass.addColorStop(0, css(mix(SKY.grassSunset, SKY.grassDusk, phase)));
  grass.addColorStop(1, css(mix(SKY.grassDeepSunset, SKY.grassDeepDusk, phase)));
  ctx.fillStyle = grass;
  ctx.fill();

  if (isle.theme === 'terraces') {
    // Rice terraces: stepped flooded rings catching the sunset.
    for (let ring = 0; ring < 5; ring++) {
      islandPath(ctx, isle, 0.78 - ring * 0.11);
      ctx.fillStyle = ring % 2
        ? `rgba(140,210,170,${0.5 - phase * 0.14})`
        : `rgba(255,190,120,${0.42 - phase * 0.1})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(70,120,70,0.55)';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }
  if (isle.theme === 'volcano') {
    // The cone: layered rock with a glowing crater at the summit.
    const peakX = isle.cx, peakY = isle.cy - 190;
    ctx.fillStyle = css(mix([122, 96, 110], [84, 68, 92], phase));
    ctx.beginPath();
    ctx.moveTo(isle.cx - 470, isle.cy + 190);
    ctx.quadraticCurveTo(isle.cx - 190, isle.cy - 190, peakX - 74, peakY);
    ctx.lineTo(peakX + 74, peakY);
    ctx.quadraticCurveTo(isle.cx + 210, isle.cy - 170, isle.cx + 470, isle.cy + 190);
    ctx.quadraticCurveTo(isle.cx, isle.cy + 300, isle.cx - 470, isle.cy + 190);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,190,130,0.3)';
    ctx.beginPath();
    ctx.moveTo(peakX - 74, peakY);
    ctx.quadraticCurveTo(isle.cx - 190, isle.cy - 190, isle.cx - 470, isle.cy + 190);
    ctx.quadraticCurveTo(isle.cx - 220, isle.cy + 120, peakX - 20, peakY + 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4a3548';
    ctx.beginPath();
    ctx.ellipse(peakX, peakY, 78, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7a33';
    ctx.beginPath();
    ctx.ellipse(peakX, peakY, 52, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.ellipse(peakX, peakY, 28, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (isle.theme === 'market') {
    // A low islet heart; the real market floats around it.
    islandPath(ctx, isle, 0.5);
    ctx.fillStyle = css(mix([104, 172, 96], [60, 116, 76], phase));
    ctx.fill();
  }
  // Island name carved into the grass, faint but readable on the map view.
  ctx.fillStyle = 'rgba(255,246,220,0.34)';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(isle.name.toUpperCase(), isle.cx, isle.cy + isle.ry * 0.62);
}

function drawPaths(ctx) {
  // Stepping-stone paths from each landmark to its dock and village heart.
  ctx.fillStyle = 'rgba(240,220,180,0.85)';
  const routes = [
    [landmarkById('pos'), DOCKS[0]], [landmarkById('mercusuar'), DOCKS[1]],
    [landmarkById('pasar'), DOCKS[2]], [landmarkById('rempah'), DOCKS[3]],
    [landmarkById('wayang'), DOCKS[4]], [landmarkById('gunung'), DOCKS[5]],
  ];
  for (const [a, b] of routes) {
    const steps = Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 46);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = lerp(a.x, b.x, t) + Math.sin(t * 9) * 14;
      const y = lerp(a.y, b.y, t) + Math.cos(t * 7) * 10;
      ctx.beginPath();
      ctx.ellipse(x, y, 15, 8, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawDock(ctx, dock) {
  ctx.save();
  ctx.translate(dock.x, dock.y);
  const isle = ISLANDS.find((i) => i.id === dock.island);
  const angle = Math.atan2(dock.y - isle.cy, dock.x - isle.cx);
  ctx.rotate(angle);
  ctx.fillStyle = '#8a5f3a';
  ctx.fillRect(-70, -17, 150, 34);
  ctx.strokeStyle = 'rgba(70,45,25,0.7)';
  ctx.lineWidth = 3;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath(); ctx.moveTo(i * 21, -17); ctx.lineTo(i * 21, 17); ctx.stroke();
  }
  ctx.fillStyle = '#5d3a24';
  for (const [px, py] of [[-58, -22], [-58, 22], [62, -22], [62, 22]]) {
    ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// The golden route: a dashed arc from the courier to the current target,
// plus a pillar of light and pulsing ring on the target itself.
export function drawRouteAndBeacon(ctx, state, view) {
  const target = state.targetPos;
  if (!target) return;
  const from = state.boat.occupied ? state.boat : state.player;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,201,77,0.85)';
  ctx.lineWidth = 6 / view.zoom * 0.9;
  ctx.setLineDash([26, 22]);
  ctx.lineDashOffset = -view.time * 60;
  ctx.lineCap = 'round';
  const midX = (from.x + target.x) / 2;
  const midY = (from.y + target.y) / 2 - Math.hypot(target.x - from.x, target.y - from.y) * 0.08;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y - 10);
  ctx.quadraticCurveTo(midX, midY, target.x, target.y - 10);
  ctx.stroke();
  ctx.setLineDash([]);
  // Beacon pillar.
  const pulse = 1 + Math.sin(view.time * 3.2) * 0.14;
  const beam = ctx.createLinearGradient(0, target.y - 420, 0, target.y);
  beam.addColorStop(0, 'rgba(255,215,110,0)');
  beam.addColorStop(1, 'rgba(255,215,110,0.5)');
  ctx.fillStyle = beam;
  ctx.fillRect(target.x - 26, target.y - 420, 52, 420);
  ctx.strokeStyle = 'rgba(255,201,77,0.95)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(target.x, target.y, 74 * pulse, 30 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,200,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(target.x, target.y, 52 * pulse, 21 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Bobbing marker diamond.
  const bobY = target.y - 150 + Math.sin(view.time * 2.6) * 12;
  ctx.fillStyle = '#ffc94d';
  ctx.strokeStyle = '#8a5a00';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(target.x, bobY - 30);
  ctx.lineTo(target.x + 22, bobY);
  ctx.lineTo(target.x, bobY + 34);
  ctx.lineTo(target.x - 22, bobY);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2b1d3a';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('!', target.x, bobY + 11);
  ctx.restore();
}

export function drawWorld(ctx, state, view) {
  drawSea(ctx, view);
  const { camX, camY, zoom, w, h, time, phase } = view;
  ctx.setTransform(zoom, 0, 0, zoom, w / 2 - camX * zoom, h / 2 - camY * zoom);
  drawWavesAndReefs(ctx, view);
  for (const isle of ISLANDS) drawIsland(ctx, isle, view);
  drawPaths(ctx);
  for (const dock of DOCKS) drawDock(ctx, dock);

  // Golden shells glinting on beaches and in the shallows.
  for (const shell of SHELLS) {
    if (shell.taken) continue;
    const glint = 0.6 + Math.sin(time * 3 + shell.seed * 8) * 0.4;
    ctx.fillStyle = `rgba(255,201,77,${glint})`;
    ctx.beginPath();
    ctx.arc(shell.x, shell.y, 11, Math.PI, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(160,100,20,0.8)';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(shell.x, shell.y);
      ctx.lineTo(shell.x + i * 5, shell.y - 10 + Math.abs(i) * 2);
      ctx.stroke();
    }
  }

  drawRouteAndBeacon(ctx, state, view);

  // Everything tall, sorted by feet so overlaps feel right.
  const drawables = [];
  for (const f of DECOR.flowers) drawables.push({ y: f.y - 40, draw: () => {
    ctx.fillStyle = ['#ff8fab', '#ffd166', '#f15bb5', '#ffffff'][Math.floor(f.seed * 10) % 4];
    ctx.beginPath(); ctx.arc(f.x, f.y, 5 * f.s, 0, Math.PI * 2); ctx.fill();
  } });
  for (const p of DECOR.palms) drawables.push({ y: p.y, draw: () => drawPalm(ctx, p.x, p.y, p.s, time, p.seed) });
  for (const hs of DECOR.houses) drawables.push({ y: hs.y, draw: () => drawHouse(ctx, hs.x, hs.y, hs.s, hs.seed) });
  for (const r of DECOR.rocks) drawables.push({ y: r.y, draw: () => drawRock(ctx, r.x, r.y, r.s, r.seed) });
  for (const l of DECOR.lanterns) drawables.push({ y: l.y, draw: () => drawLanternPost(ctx, l.x, l.y, l.s, phase, time, l.seed) });
  for (const t of DECOR.spiceTrees) drawables.push({ y: t.y, draw: () => drawSpiceTree(ctx, t.x, t.y, t.s, t.seed) });
  for (const b of MARKET_BOATS) drawables.push({ y: b.y, draw: () => drawMarketBoat(ctx, b.x, b.y, b.a, b.hue, time, b.seed, phase) });
  for (const s of MARKET_STALLS) drawables.push({ y: s.y, draw: () => drawMarketStall(ctx, s.x, s.y, s.hue, phase, time, s.seed) });
  drawables.push({ y: 2420, draw: () => drawPostOffice(ctx, 980, 2420) });
  drawables.push({ y: 2820, draw: () => drawLighthouse(ctx, 2980, 2820, phase, time) });
  drawables.push({ y: 940, draw: () => drawWayangGate(ctx, 1680, 940) });
  drawables.push({ y: 1080, draw: () => drawVolcano(ctx, 4320, 1080 + 190, time) });
  for (const npc of state.npcs) drawables.push({ y: npc.y, draw: () => drawVillager(ctx, npc, time) });
  drawables.push({ y: state.boat.y + 30, draw: () => drawBoat(ctx, state.boat, time, phase, state.carrying, state.player.walkPhase) });
  if (!state.boat.occupied) {
    drawables.push({
      y: state.player.y,
      draw: () => drawCourier(ctx, state.player.x, state.player.y, state.player.dirX, state.player.walkPhase, state.player.moving, state.carrying, 1.14),
    });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  state.particles.draw(ctx);

  // A rain shower hangs over Pulau Rempah with a rainbow through it.
  {
    const rx = 2880, ry = 1560;
    const bands = ['rgba(255,90,90,0.4)', 'rgba(255,170,70,0.4)', 'rgba(255,230,110,0.42)',
      'rgba(120,220,140,0.4)', 'rgba(90,170,255,0.4)', 'rgba(170,120,255,0.38)'];
    ctx.lineWidth = 17;
    bands.forEach((color, i) => {
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(rx, ry + 190, 470 - i * 18, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(200,230,255,0.5)';
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 42; i++) {
      const px = rx - 330 + ((i * 67 + Math.floor(time * 260)) % 660);
      const py = ry - 60 + ((i * 113 + Math.floor(time * 420)) % 300);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 7, py + 26);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(240,244,255,0.85)';
    for (const [dx, dy, r] of [[-260, -150, 88], [-140, -185, 104], [30, -170, 96], [190, -140, 80]]) {
      ctx.beginPath();
      ctx.ellipse(rx + dx, ry + dy, r, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dolphins escort the boat whenever it has way on.
  if (state.boat.speed > 70) {
    for (let i = 0; i < 3; i++) {
      const phaseT = ((time * 0.55 + i * 0.37) % 1 + 1) % 1;
      const side = i % 2 ? 1 : -1;
      const ahead = 120 - phaseT * 190;
      const dx = state.boat.x + Math.cos(state.boat.angle) * ahead
        + Math.cos(state.boat.angle + Math.PI / 2) * side * (86 + i * 26);
      const dy = state.boat.y + Math.sin(state.boat.angle) * ahead
        + Math.sin(state.boat.angle + Math.PI / 2) * side * (86 + i * 26);
      drawDolphin(ctx, dx, dy, state.boat.angle, phaseT);
    }
  }

  // The festival balloon drifts a slow circuit over the straits.
  {
    const bx = 2800 + Math.sin(time * 0.021 - 0.32) * 1500;
    const by = 2250 + Math.cos(time * 0.017 - 0.9) * 620;
    drawBalloon(ctx, bx, by, time);
  }

  // Landmark name pills, so every place announces itself in the world.
  ctx.font = 'bold 25px Georgia, serif';
  ctx.textAlign = 'center';
  for (const lm of LANDMARKS) {
    const label = `${lm.icon} ${lm.short}`;
    const tw = ctx.measureText(label).width;
    const ly = lm.y - (lm.id === 'mercusuar' ? 356 : lm.id === 'wayang' ? 300 : 196);
    ctx.fillStyle = 'rgba(34,24,54,0.72)';
    ctx.strokeStyle = 'rgba(255,201,77,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(lm.x - tw / 2 - 14, ly - 27, tw + 28, 38, 19);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(label, lm.x, ly);
  }

  // Birds crossing the sunset.
  ctx.strokeStyle = 'rgba(43,29,58,0.75)';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  for (const bird of state.birds) {
    const flap = Math.sin(time * 9 + bird.seed * 7) * 9;
    ctx.beginPath();
    ctx.moveTo(bird.x - 17, bird.y + flap);
    ctx.quadraticCurveTo(bird.x - 5, bird.y - 6, bird.x, bird.y);
    ctx.quadraticCurveTo(bird.x + 5, bird.y - 6, bird.x + 17, bird.y + flap);
    ctx.stroke();
  }

  // Cloud shadows drifting over sea and land alike.
  ctx.fillStyle = 'rgba(35,30,70,0.13)';
  for (const cloud of state.clouds) {
    ctx.beginPath();
    ctx.ellipse(cloud.x, cloud.y, cloud.r, cloud.r * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(cloud.x + cloud.r * 0.55, cloud.y + 16, cloud.r * 0.66, cloud.r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Warm sunset wash and a soft vignette, in screen space.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = `rgba(255,140,80,${0.07 + phase * 0.05})`;
  ctx.fillRect(0, 0, w, h);
  const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.78);
  vig.addColorStop(0, 'rgba(20,12,40,0)');
  vig.addColorStop(1, `rgba(20,12,40,${0.24 + phase * 0.14})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

export { WORLD_W, WORLD_H, clamp };
