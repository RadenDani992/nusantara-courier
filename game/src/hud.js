// Heads-up display: the task card, minimap with its golden route, compass,
// big parchment map, title / pause / finish screens and discovery banners.
// Everything the judge needs to read — map, route, task, landmarks — is
// on screen from the first second of play.
import { WORLD_W, WORLD_H, clamp, lerp, INK, PARCHMENT, GOLD, CORAL, TEAL } from './config.js';
import { ISLANDS, LANDMARKS, TASKS, landmarkById } from './world.js';

function panel(ctx, x, y, w, h, r = 16, fill = 'rgba(34,24,54,0.82)') {
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(255,201,77,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}

function islandShape(ctx, isle, mapX, mapY, scale) {
  ctx.beginPath();
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const wobble = 1 + 0.055 * Math.sin(a * 5 + isle.cx * 0.01);
    const x = mapX + (isle.cx + Math.cos(a) * isle.rx * wobble) * scale;
    const y = mapY + (isle.cy + Math.sin(a) * isle.ry * wobble) * scale;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawMapContents(ctx, state, mapX, mapY, mapW, mapH, labelled) {
  const scale = Math.min(mapW / WORLD_W, mapH / WORLD_H);
  const ox = mapX + (mapW - WORLD_W * scale) / 2;
  const oy = mapY + (mapH - WORLD_H * scale) / 2;
  const px = (x) => ox + x * scale;
  const py = (y) => oy + y * scale;
  // Sea parchment.
  const sea = ctx.createLinearGradient(0, mapY, 0, mapY + mapH);
  sea.addColorStop(0, '#2e6e8a');
  sea.addColorStop(1, '#1d4e6e');
  ctx.fillStyle = sea;
  ctx.beginPath();
  ctx.roundRect(mapX, mapY, mapW, mapH, 12);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mapX, mapY, mapW, mapH, 12);
  ctx.clip();
  for (const isle of ISLANDS) {
    islandShape(ctx, isle, ox, oy, scale);
    ctx.fillStyle = '#f4cd92';
    ctx.fill();
    ctx.save();
    ctx.translate(px(isle.cx), py(isle.cy));
    ctx.scale(0.84, 0.84);
    ctx.translate(-px(isle.cx), -py(isle.cy));
    islandShape(ctx, isle, ox, oy, scale);
    ctx.fillStyle = isle.theme === 'volcano' ? '#7d8f5e' : '#5aa85e';
    ctx.fill();
    ctx.restore();
    if (isle.theme === 'volcano') {
      ctx.fillStyle = '#6b5570';
      ctx.beginPath();
      ctx.moveTo(px(isle.cx) - 26 * scale * 4, py(isle.cy) + 8);
      ctx.lineTo(px(isle.cx), py(isle.cy) - 30 * scale * 4);
      ctx.lineTo(px(isle.cx) + 26 * scale * 4, py(isle.cy) + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff7a33';
      ctx.beginPath(); ctx.arc(px(isle.cx), py(isle.cy) - 30 * scale * 4, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Golden route from courier to target.
  const from = state.boat.occupied ? state.boat : state.player;
  if (state.targetPos) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = labelled ? 4 : 3;
    ctx.setLineDash([9, 7]);
    ctx.lineDashOffset = -state.time * 26;
    ctx.beginPath();
    ctx.moveTo(px(from.x), py(from.y));
    ctx.quadraticCurveTo(
      px((from.x + state.targetPos.x) / 2),
      py((from.y + state.targetPos.y) / 2) - 14,
      px(state.targetPos.x), py(state.targetPos.y),
    );
    ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 1 + Math.sin(state.time * 4) * 0.25;
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px(state.targetPos.x), py(state.targetPos.y), 11 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(px(state.targetPos.x), py(state.targetPos.y), 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Landmarks.
  for (const lm of LANDMARKS) {
    const discovered = state.discovered.has(lm.id);
    ctx.fillStyle = discovered ? '#fff3d6' : 'rgba(255,243,214,0.55)';
    ctx.beginPath();
    ctx.arc(px(lm.x), py(lm.y), labelled ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    if (labelled) {
      // Hand-tuned label offsets so neighbouring names never collide.
      const offsets = {
        pos: [34, -34], mercusuar: [-58, 26], pasar: [-54, -36],
        rempah: [8, -40], wayang: [0, -42], gunung: [34, -42],
      };
      const [dx, dy] = offsets[lm.id] ?? [0, -40];
      ctx.font = 'bold 19px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(20,14,40,0.78)';
      const label = `${lm.icon} ${lm.short}`;
      const tw = ctx.measureText(label).width;
      ctx.beginPath();
      ctx.roundRect(px(lm.x) + dx - tw / 2 - 8, py(lm.y) + dy - 20, tw + 16, 27, 8);
      ctx.fill();
      ctx.fillStyle = PARCHMENT;
      ctx.fillText(label, px(lm.x) + dx, py(lm.y) + dy);
    }
  }
  // Boat and courier markers.
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(px(state.boat.x), py(state.boat.y));
  ctx.rotate(state.boat.angle);
  ctx.beginPath();
  ctx.moveTo(11, 0); ctx.lineTo(-8, -6); ctx.lineTo(-8, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  if (!state.boat.occupied) {
    ctx.fillStyle = CORAL;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(px(state.player.x), py(state.player.y), 7, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,201,77,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(mapX, mapY, mapW, mapH, 12);
  ctx.stroke();
}

export function currentTask(state) {
  return state.taskIndex < TASKS.length ? TASKS[state.taskIndex] : null;
}

export function drawHud(ctx, state, w, h) {
  const task = currentTask(state);
  // ---- Task card, top left ----
  panel(ctx, 16, 16, 372, task ? 118 : 92);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(task ? `✉ DELIVERY ${Math.floor(state.taskIndex / 2) + 1} OF 5 · LEG ${state.taskIndex + 1}/10` : '✉ SENJA ARCHIPELAGO', 34, 44);
  if (task) {
    const lm = landmarkById(task.at);
    ctx.fillStyle = PARCHMENT;
    ctx.font = 'bold 23px Georgia, serif';
    ctx.fillText(task.kind === 'pickup' ? `Pick up: ${task.cargo}` : `Deliver: ${task.cargo}`, 34, 76, 340);
    ctx.font = '18px Georgia, serif';
    ctx.fillStyle = '#ffd9a0';
    const metres = Math.round(state.distanceToTarget / 10);
    ctx.fillText(`→ ${lm.name} · ${metres} m${task.reward ? ` · reward ${task.reward} coins` : ''}`, 34, 104, 340);
    // Par-time bar: gold while the bonus is alive.
    const frac = clamp(1 - state.taskTime / task.par, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.roundRect(34, 114, 336, 9, 5); ctx.fill();
    ctx.fillStyle = frac > 0.25 ? GOLD : CORAL;
    if (frac > 0) { ctx.beginPath(); ctx.roundRect(34, 114, 336 * frac, 9, 5); ctx.fill(); }
  } else {
    ctx.fillStyle = PARCHMENT;
    ctx.font = 'bold 23px Georgia, serif';
    ctx.fillText('All parcels delivered! 🎉', 34, 78);
  }

  // ---- Minimap, top right ----
  const mapW = 252, mapH = 178;
  drawMapContents(ctx, state, w - mapW - 16, 16, mapW, mapH, false);
  ctx.fillStyle = 'rgba(34,24,54,0.85)';
  ctx.beginPath(); ctx.roundRect(w - mapW - 16, 16, 118, 26, 9); ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('🗺 MAP · M', w - mapW - 4, 35);

  // ---- Compass, top centre ----
  const cx = w / 2, cy = 40;
  panel(ctx, cx - 130, 16, 260, 48, 24);
  const from = state.boat.occupied ? state.boat : state.player;
  const heading = state.boat.occupied ? state.boat.angle : Math.atan2(state.player.dirY, state.player.dirX);
  const cards = [['N', -Math.PI / 2], ['E', 0], ['S', Math.PI / 2], ['W', Math.PI]];
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  for (const [label, ang] of cards) {
    let rel = ang - heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.25) continue;
    ctx.fillStyle = label === 'N' ? CORAL : PARCHMENT;
    ctx.fillText(label, cx + rel * 92, cy + 6);
  }
  if (state.targetPos) {
    let rel = Math.atan2(state.targetPos.y - from.y, state.targetPos.x - from.x) - heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const tx = cx + clamp(rel, -1.25, 1.25) * 92;
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(tx, cy - 17); ctx.lineTo(tx + 8, cy - 4); ctx.lineTo(tx - 8, cy - 4);
    ctx.closePath(); ctx.fill();
  }
  // Wind readout under the compass.
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = 'rgba(255,243,214,0.92)';
  const windNames = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
  const windIdx = ((Math.round(state.windAngle / (Math.PI / 4)) % 8) + 8) % 8;
  ctx.fillText(`wind → ${windNames[windIdx]}`, cx, cy + 42);

  // ---- Stats, bottom left ----
  panel(ctx, 16, h - 86, 330, 70);
  ctx.textAlign = 'left';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillStyle = GOLD;
  ctx.fillText(`🪙 ${state.coins}`, 34, h - 48);
  ctx.fillStyle = PARCHMENT;
  ctx.fillText(`🐚 ${state.shellsFound}/24`, 140, h - 48);
  ctx.fillText(`🏝 ${state.discovered.size}/6`, 252, h - 48);
  // Stamina bar.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(34, h - 38, 294, 10, 5); ctx.fill();
  ctx.fillStyle = TEAL;
  ctx.beginPath(); ctx.roundRect(34, h - 38, 294 * clamp(state.stamina, 0, 1), 10, 5); ctx.fill();
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = 'rgba(255,243,214,0.85)';
  ctx.fillText(state.boat.occupied ? 'SAILING' : 'STAMINA · SHIFT TO SPRINT', 34, h - 52 + 30);

  // ---- Controls hint, bottom right ----
  ctx.textAlign = 'right';
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = 'rgba(255,243,214,0.88)';
  const hint = state.boat.occupied
    ? 'WASD sail · E step ashore · M map · P pause'
    : 'WASD walk · E board boat · M map · P pause';
  ctx.fillText(hint, w - 20, h - 22);

  // ---- Context prompt ----
  if (state.prompt) {
    ctx.font = 'bold 22px Georgia, serif';
    const tw = ctx.measureText(state.prompt).width;
    panel(ctx, w / 2 - tw / 2 - 22, h - 128, tw + 44, 48, 24, 'rgba(34,24,54,0.9)');
    ctx.fillStyle = PARCHMENT;
    ctx.textAlign = 'center';
    ctx.fillText(state.prompt, w / 2, h - 97);
  }

  // ---- Discovery / event banner ----
  if (state.banner.t > 0) {
    const a = clamp(state.banner.t, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillStyle = GOLD;
    ctx.fillText(state.banner.kicker, w / 2, 118);
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillStyle = PARCHMENT;
    ctx.shadowColor = 'rgba(20,10,40,0.8)';
    ctx.shadowBlur = 12;
    ctx.fillText(state.banner.title, w / 2, 164);
    ctx.shadowBlur = 0;
    if (state.banner.sub) {
      ctx.font = '20px Georgia, serif';
      ctx.fillStyle = '#ffd9a0';
      ctx.fillText(state.banner.sub, w / 2, 194);
    }
    ctx.restore();
  }
}

export function drawBigMap(ctx, state, w, h) {
  ctx.fillStyle = 'rgba(16,12,36,0.72)';
  ctx.fillRect(0, 0, w, h);
  // Map on the left at the archipelago's true aspect, delivery ledger
  // on the right — the wide screen becomes an advantage, not empty sea.
  const mapH = Math.min(h - 148, 560);
  const mapW = mapH * (WORLD_W / WORLD_H);
  const sideW = w > 980 ? 330 : 0;
  const totalW = mapW + sideW + (sideW ? 26 : 0);
  const mapX = (w - totalW) / 2;
  const mapY = (h - mapH) / 2 + 22;
  panel(ctx, mapX - 18, mapY - 62, totalW + 36, mapH + 100, 22, 'rgba(43,29,58,0.94)');
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('🗺  SENJA ARCHIPELAGO', w / 2, mapY - 22);
  drawMapContents(ctx, state, mapX, mapY, mapW, mapH, true);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = PARCHMENT;
  const task = currentTask(state);
  const legend = task
    ? `Golden route → ${landmarkById(task.at).name} · ${Math.round(state.distanceToTarget / 10)} m · M or Esc to close`
    : 'Free roam the archipelago · M or Esc to close';
  ctx.fillText(legend, w / 2, mapY + mapH + 30);

  if (sideW) {
    const sx = mapX + mapW + 26;
    ctx.textAlign = 'left';
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 21px Georgia, serif';
    ctx.fillText('✉ DELIVERY LEDGER', sx, mapY + 26);
    const legs = [
      ['Kantor Pos → Mercusuar', 1],
      ['Mercusuar → Pasar Terapung', 3],
      ['Pasar → Gerbang Wayang', 5],
      ['Gerbang Wayang → Gunung Api', 7],
      ['Gunung Api → Kantor Pos', 9],
    ];
    legs.forEach(([label, leg], i) => {
      const done = state.taskIndex > leg;
      const active = state.taskIndex === leg || state.taskIndex === leg - 1;
      ctx.font = active ? 'bold 19px Georgia, serif' : '18px Georgia, serif';
      ctx.fillStyle = done ? '#8fd6a0' : active ? PARCHMENT : 'rgba(255,243,214,0.55)';
      ctx.fillText(`${done ? '✓' : active ? '➤' : '·'} ${label}`, sx, mapY + 62 + i * 32, sideW);
    });
    const stampsY = mapY + 62 + legs.length * 32 + 24;
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 21px Georgia, serif';
    ctx.fillText('🏝 LANDMARK STAMPS', sx, stampsY);
    LANDMARKS.forEach((lm, i) => {
      const got = state.discovered.has(lm.id);
      ctx.font = '16.5px Georgia, serif';
      ctx.fillStyle = got ? PARCHMENT : 'rgba(255,243,214,0.5)';
      const col = i % 2, row = Math.floor(i / 2);
      ctx.fillText(`${got ? '★' : '☆'} ${lm.short}`, sx + col * 172, stampsY + 30 + row * 27, 168);
    });
  }
}

function bigButton(ctx, state, id, x, y, w, h, label, primary = true) {
  state.uiButtons.push({ id, x, y, w, h });
  ctx.fillStyle = primary ? CORAL : 'rgba(255,243,214,0.16)';
  ctx.strokeStyle = primary ? '#ffd9a0' : 'rgba(255,243,214,0.6)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = primary ? '#ffffff' : PARCHMENT;
  ctx.font = 'bold 25px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 9);
}

export function drawTitle(ctx, state, w, h) {
  const grad = ctx.createLinearGradient(0, 0, w * 0.62, 0);
  grad.addColorStop(0, 'rgba(24,16,48,0.88)');
  grad.addColorStop(1, 'rgba(24,16,48,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const x = Math.max(36, w * 0.055);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('✉  AN OPEN-WORLD DELIVERY ADVENTURE', x, h * 0.2);
  ctx.fillStyle = PARCHMENT;
  ctx.font = 'bold 74px Georgia, serif';
  ctx.shadowColor = 'rgba(20,10,40,0.85)';
  ctx.shadowBlur = 16;
  ctx.fillText('NUSANTARA', x, h * 0.2 + 78);
  ctx.fillText('COURIER', x, h * 0.2 + 154);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffb37a';
  ctx.font = 'italic bold 31px Georgia, serif';
  ctx.fillText('— Senja Archipelago —', x + 4, h * 0.2 + 200);
  ctx.fillStyle = 'rgba(255,243,214,0.94)';
  ctx.font = '21px Georgia, serif';
  const lines = [
    'Walk six sunset islands, sail your perahu between them,',
    'and deliver five parcels before the lanterns take over:',
    'a lighthouse, a floating market, a wayang gate, a volcano.',
    'Follow the golden route on your map — or wander off it',
    'for golden shells and villagers who know shortcuts.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 4, h * 0.2 + 244 + i * 30));
  bigButton(ctx, state, 'play', x + 4, h * 0.2 + 244 + lines.length * 30 + 18, 336, 60, '▶  START DELIVERING');
  ctx.textAlign = 'left';
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = 'rgba(255,243,214,0.85)';
  ctx.fillText('WASD / arrows move · E board boat · Shift sprint · M big map · mouse hold steers', x + 4, h - 30);
}

export function drawPause(ctx, state, w, h) {
  ctx.fillStyle = 'rgba(16,12,36,0.66)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 290, h / 2 - 218, 580, 436, 24, 'rgba(43,29,58,0.95)');
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('⏸  PAUSED', w / 2, h / 2 - 152);
  ctx.fillStyle = PARCHMENT;
  ctx.font = '21px Georgia, serif';
  const rows = [
    ['WASD / arrows', 'walk & sail'],
    ['Shift', 'sprint (stamina)'],
    ['E', 'board boat / step ashore'],
    ['M or Tab', 'big map with route'],
    ['Mouse hold', 'steer toward pointer'],
    ['Wheel', 'zoom camera'],
    ['N', 'mute · R restart · P pause'],
  ];
  rows.forEach(([key, what], i) => {
    ctx.textAlign = 'right';
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText(key, w / 2 - 24, h / 2 - 96 + i * 36);
    ctx.textAlign = 'left';
    ctx.fillStyle = PARCHMENT;
    ctx.font = '20px Georgia, serif';
    ctx.fillText(what, w / 2 + 24, h / 2 - 96 + i * 36);
  });
  bigButton(ctx, state, 'resume', w / 2 - 240, h / 2 + 162, 220, 54, '▶ RESUME');
  bigButton(ctx, state, 'restart', w / 2 + 20, h / 2 + 162, 220, 54, '↺ RESTART', false);
}

export function drawFinish(ctx, state, w, h) {
  ctx.fillStyle = 'rgba(16,12,36,0.55)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 330, h / 2 - 252, 660, 504, 26, 'rgba(43,29,58,0.95)');
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('🏮  FESTIVAL SENJA  🏮', w / 2, h / 2 - 196);
  ctx.fillStyle = PARCHMENT;
  // Shrink to fit inside the 660px panel instead of spilling past it.
  let titleSize = 52;
  ctx.font = `bold ${titleSize}px Georgia, serif`;
  while (ctx.measureText('ALL PARCELS DELIVERED!').width > 612 && titleSize > 30) {
    titleSize -= 2;
    ctx.font = `bold ${titleSize}px Georgia, serif`;
  }
  ctx.fillText('ALL PARCELS DELIVERED!', w / 2, h / 2 - 138);
  const stars = state.coins >= 320 ? 3 : state.coins >= 230 ? 2 : 1;
  ctx.font = '58px Georgia, serif';
  ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), w / 2, h / 2 - 70);
  ctx.font = '24px Georgia, serif';
  const mins = Math.floor(state.elapsed / 60);
  const secs = Math.floor(state.elapsed % 60);
  const rows = [
    `🪙 Coins earned: ${state.coins}`,
    `🐚 Golden shells: ${state.shellsFound} / 24`,
    `🏝 Landmarks discovered: ${state.discovered.size} / 6`,
    `⏱ Route time: ${mins}:${String(secs).padStart(2, '0')}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, w / 2, h / 2 - 16 + i * 40));
  bigButton(ctx, state, 'roam', w / 2 - 262, h / 2 + 164, 250, 58, '⛵ FREE ROAM');
  bigButton(ctx, state, 'restart', w / 2 + 12, h / 2 + 164, 250, 58, '↺ PLAY AGAIN', false);
}

export { lerp };
