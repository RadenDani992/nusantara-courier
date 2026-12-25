// Every character, boat, house and landmark, drawn with canvas shapes.
// Big silhouettes and warm sunset colours so the world reads at a glance,
// even shrunk into a contact sheet.
import { clamp, lerp } from './config.js';

function shadow(ctx, x, y, rx, ry, alpha = 0.22) {
  ctx.fillStyle = `rgba(30,20,50,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawPalm(ctx, x, y, s, time, seed) {
  const sway = Math.sin(time * 0.9 + seed) * 4;
  shadow(ctx, x + 10 * s, y + 4, 26 * s, 8 * s, 0.18);
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 7 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 8 * s, y - 42 * s, x + 18 * s + sway, y - 78 * s);
  ctx.stroke();
  const topX = x + 18 * s + sway, topY = y - 78 * s;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + seed;
    const len = 52 * s;
    ctx.strokeStyle = i % 2 ? '#2e8b57' : '#3aa655';
    ctx.lineWidth = 6 * s;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(
      topX + Math.cos(a) * len * 0.6, topY + Math.sin(a) * len * 0.34 - 16 * s,
      topX + Math.cos(a) * len, topY + Math.sin(a) * len * 0.5 + 14 * s,
    );
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a2b';
  for (const dx of [-7, 6]) {
    ctx.beginPath();
    ctx.arc(topX + dx * s, topY + 7 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawHouse(ctx, x, y, s, seed) {
  const roofColors = ['#b5522f', '#96502e', '#c96f3b', '#7d4a63'];
  const wallColors = ['#f3dfba', '#eed3a8', '#f7e8c9', '#e8cfa0'];
  const i = Math.floor(seed * 10) % 4;
  shadow(ctx, x + 8, y + 6, 46 * s, 13 * s, 0.2);
  // Stilts, walls, then a steep roof with a warm lit window.
  ctx.strokeStyle = '#6e4a2f';
  ctx.lineWidth = 5 * s;
  for (const dx of [-30, 30]) {
    ctx.beginPath(); ctx.moveTo(x + dx * s, y); ctx.lineTo(x + dx * s, y - 20 * s); ctx.stroke();
  }
  ctx.fillStyle = wallColors[i];
  ctx.fillRect(x - 38 * s, y - 62 * s, 76 * s, 44 * s);
  ctx.fillStyle = 'rgba(120,80,40,0.25)';
  ctx.fillRect(x - 38 * s, y - 30 * s, 76 * s, 4 * s);
  ctx.fillStyle = roofColors[i];
  ctx.beginPath();
  ctx.moveTo(x - 50 * s, y - 60 * s);
  ctx.lineTo(x, y - 104 * s);
  ctx.lineTo(x + 50 * s, y - 60 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(x, y - 104 * s);
  ctx.lineTo(x + 50 * s, y - 60 * s);
  ctx.lineTo(x + 8 * s, y - 60 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d3a24';
  ctx.fillRect(x - 9 * s, y - 46 * s, 18 * s, 28 * s);
  ctx.fillStyle = '#ffd97a';
  ctx.fillRect(x - 30 * s, y - 52 * s, 14 * s, 14 * s);
  ctx.fillRect(x + 17 * s, y - 52 * s, 14 * s, 14 * s);
}

export function drawRock(ctx, x, y, s, seed) {
  shadow(ctx, x + 5, y + 3, 22 * s, 7 * s, 0.18);
  ctx.fillStyle = seed > 5 ? '#8d8fa3' : '#7c7f92';
  ctx.beginPath();
  ctx.moveTo(x - 24 * s, y);
  ctx.lineTo(x - 12 * s, y - 22 * s);
  ctx.lineTo(x + 8 * s, y - 30 * s);
  ctx.lineTo(x + 25 * s, y - 10 * s);
  ctx.lineTo(x + 22 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(x - 12 * s, y - 22 * s);
  ctx.lineTo(x + 8 * s, y - 30 * s);
  ctx.lineTo(x + 4 * s, y - 8 * s);
  ctx.closePath();
  ctx.fill();
}

export function drawLanternPost(ctx, x, y, s, phase, time, seed) {
  const flicker = 0.85 + Math.sin(time * 7 + seed * 9) * 0.15;
  ctx.strokeStyle = '#4a3428';
  ctx.lineWidth = 4 * s;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 52 * s); ctx.stroke();
  const glow = 10 + phase * 46;
  const grad = ctx.createRadialGradient(x, y - 56 * s, 2, x, y - 56 * s, glow * s);
  grad.addColorStop(0, `rgba(255,190,90,${0.5 * flicker * (0.35 + phase)})`);
  grad.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y - 56 * s, glow * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffdf9e';
  ctx.beginPath(); ctx.arc(x, y - 56 * s, 8 * s, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a4b2a';
  ctx.lineWidth = 2 * s;
  ctx.stroke();
}

export function drawSpiceTree(ctx, x, y, s, seed) {
  shadow(ctx, x + 8, y + 4, 30 * s, 9 * s, 0.18);
  ctx.strokeStyle = '#5d4028';
  ctx.lineWidth = 8 * s;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 4 * s, y - 40 * s); ctx.stroke();
  for (const [dx, dy, r, c] of [[0, -66, 38, '#2f7d4f'], [-26, -48, 27, '#37965c'], [27, -50, 28, '#2a7046']]) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#e63946';
  for (let i = 0; i < 9; i++) {
    const a = seed + i * 2.4;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 30 * s, y - 58 * s + Math.sin(a) * 24 * s, 4.2 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawLighthouse(ctx, x, y, phase, time) {
  shadow(ctx, x + 16, y + 8, 64, 16, 0.22);
  // Rotating beam, stronger as dusk falls.
  const beamA = time * 0.45;
  ctx.save();
  ctx.translate(x, y - 238);
  ctx.rotate(beamA);
  const beam = ctx.createLinearGradient(0, 0, 560, 0);
  beam.addColorStop(0, `rgba(255,240,170,${0.1 + phase * 0.3})`);
  beam.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(560, -64); ctx.lineTo(560, 64);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // Striped tower.
  for (let i = 0; i < 6; i++) {
    const wBot = lerp(58, 34, i / 6), wTop = lerp(58, 34, (i + 1) / 6);
    const yBot = y - i * 38, yTop = y - (i + 1) * 38;
    ctx.fillStyle = i % 2 ? '#f6ead2' : '#d64541';
    ctx.beginPath();
    ctx.moveTo(x - wBot / 2, yBot); ctx.lineTo(x - wTop / 2, yTop);
    ctx.lineTo(x + wTop / 2, yTop); ctx.lineTo(x + wBot / 2, yBot);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#3a2b4a';
  ctx.fillRect(x - 30, y - 244, 60, 16);
  const lampGlow = ctx.createRadialGradient(x, y - 262, 2, x, y - 262, 74);
  lampGlow.addColorStop(0, `rgba(255,246,190,${0.55 + phase * 0.4})`);
  lampGlow.addColorStop(1, 'rgba(255,246,190,0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath(); ctx.arc(x, y - 262, 74, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe98a';
  ctx.fillRect(x - 17, y - 278, 34, 32);
  ctx.fillStyle = '#d64541';
  ctx.beginPath();
  ctx.moveTo(x - 26, y - 278); ctx.lineTo(x, y - 312); ctx.lineTo(x + 26, y - 278);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4a2f28';
  ctx.fillRect(x - 11, y - 40, 22, 40);
}

export function drawWayangGate(ctx, x, y) {
  shadow(ctx, x + 14, y + 8, 110, 18, 0.22);
  // Split gate: two stepped stone towers with a path between them.
  for (const side of [-1, 1]) {
    for (let step = 0; step < 6; step++) {
      const w = 74 - step * 10;
      const h = 34;
      const gx = x + side * (44 + w / 2 - step * 4);
      ctx.fillStyle = step % 2 ? '#6b5b7d' : '#7d6b8f';
      ctx.fillRect(gx - w / 2, y - (step + 1) * h, w, h);
      ctx.fillStyle = 'rgba(255,190,120,0.28)';
      ctx.fillRect(gx - w / 2, y - (step + 1) * h, w, 5);
    }
    ctx.fillStyle = '#54456a';
    ctx.beginPath();
    const tx = x + side * 58;
    ctx.moveTo(tx - 16, y - 204); ctx.lineTo(tx + 4, y - 258); ctx.lineTo(tx + 20, y - 204);
    ctx.closePath(); ctx.fill();
  }
  // Hanging lanterns across the gap.
  ctx.strokeStyle = 'rgba(60,40,60,0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 58, y - 196);
  ctx.quadraticCurveTo(x, y - 158, x + 58, y - 196);
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const lx = lerp(x - 58, x + 58, t);
    const ly = lerp(y - 196, y - 196, t) + Math.sin(t * Math.PI) * 30;
    ctx.fillStyle = ['#ff7a59', '#ffc94d', '#2ec4b6', '#ff7a59', '#ffc94d'][i];
    ctx.beginPath(); ctx.ellipse(lx, ly + 12, 9, 12, 0, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawVolcano(ctx, x, y, time) {
  // The cone itself is terrain (drawn with the island); here the crater
  // glow, lava trickle and the little observation post at its foot.
  const pulse = 0.75 + Math.sin(time * 2.1) * 0.25;
  const glow = ctx.createRadialGradient(x, y - 330, 4, x, y - 330, 130);
  glow.addColorStop(0, `rgba(255,120,50,${0.55 * pulse})`);
  glow.addColorStop(1, 'rgba(255,80,30,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y - 330, 130, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(255,${Math.round(120 + pulse * 60)},60,0.9)`;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 8, y - 322);
  ctx.quadraticCurveTo(x + 66, y - 220, x + 42, y - 96);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 14, y - 318);
  ctx.quadraticCurveTo(x - 84, y - 230, x - 58, y - 130);
  ctx.stroke();
}

export function drawPostOffice(ctx, x, y) {
  drawHouse(ctx, x, y, 1.55, 0.2);
  // Sign board with an envelope, readable from far away.
  ctx.fillStyle = '#fff3d6';
  ctx.strokeStyle = '#7a4a2a';
  ctx.lineWidth = 4;
  const sx = x - 62, sy = y - 196;
  ctx.beginPath(); ctx.roundRect(sx, sy, 124, 46, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2b1d3a';
  ctx.font = 'bold 25px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('✉ POS', x, sy + 32);
  // Flag on a pole.
  ctx.strokeStyle = '#5d4028';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x + 86, y); ctx.lineTo(x + 86, y - 168); ctx.stroke();
  ctx.fillStyle = '#e63946';
  ctx.beginPath();
  ctx.moveTo(x + 86, y - 168); ctx.lineTo(x + 128, y - 154); ctx.lineTo(x + 86, y - 140);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + 86, y - 154, 42, 14);
}

export function drawMarketBoat(ctx, x, y, angle, hue, time, seed, phase) {
  const bob = Math.sin(time * 1.6 + seed) * 3;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(angle);
  shadow(ctx, 4, 10, 58, 15, 0.2);
  ctx.fillStyle = '#7a4a2a';
  ctx.beginPath();
  ctx.moveTo(-58, 0); ctx.lineTo(-40, 17); ctx.lineTo(40, 17); ctx.lineTo(60, -4);
  ctx.lineTo(44, -10); ctx.lineTo(-44, -10);
  ctx.closePath(); ctx.fill();
  const awnings = ['#e4572e', '#2a9d8f', '#e9c46a', '#9b5de5', '#ef476f'];
  ctx.fillStyle = awnings[hue % awnings.length];
  ctx.beginPath();
  ctx.moveTo(-42, -12); ctx.lineTo(0, -46); ctx.lineTo(42, -12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = -2; i <= 2; i++) ctx.fillRect(i * 16 - 4, -34 + Math.abs(i) * 7, 8, 22 - Math.abs(i) * 6);
  // Crates of produce and a lantern at the bow.
  const produce = ['#ffb703', '#e63946', '#80b918', '#fb8500'];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = produce[(i + hue) % 4];
    ctx.beginPath(); ctx.arc(-26 + i * 17, -8, 8, 0, Math.PI * 2); ctx.fill();
  }
  const flicker = 0.85 + Math.sin(time * 6 + seed * 7) * 0.15;
  const grad = ctx.createRadialGradient(54, -26, 2, 54, -26, 44);
  grad.addColorStop(0, `rgba(255,190,90,${0.55 * flicker * (0.4 + phase)})`);
  grad.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(54, -26, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffdf9e';
  ctx.beginPath(); ctx.arc(54, -26, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawMarketStall(ctx, x, y, hue, phase, time, seed) {
  shadow(ctx, x + 6, y + 5, 52, 14, 0.2);
  ctx.fillStyle = '#8a5f3a';
  ctx.fillRect(x - 44, y - 34, 88, 34);
  ctx.fillStyle = '#6e4a2f';
  ctx.fillRect(x - 44, y - 34, 88, 8);
  const awnings = ['#e4572e', '#2a9d8f', '#e9c46a', '#9b5de5', '#ef476f'];
  ctx.fillStyle = awnings[hue % awnings.length];
  ctx.beginPath();
  ctx.moveTo(x - 56, y - 36);
  ctx.lineTo(x, y - 84);
  ctx.lineTo(x + 56, y - 36);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * 20 - 6, y - 36);
    ctx.lineTo(x + i * 9, y - 78 + Math.abs(i) * 9);
    ctx.lineTo(x + i * 20 + 6, y - 36);
    ctx.closePath();
    ctx.fill();
  }
  // Heaped produce in bright bowls.
  const produce = ['#ffb703', '#e63946', '#80b918', '#fb8500', '#9b5de5'];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = produce[(i + hue) % 5];
    ctx.beginPath();
    ctx.arc(x - 32 + i * 16, y - 30, 9, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  }
  // Hanging lanterns at the awning corners.
  for (const dx of [-48, 48]) {
    const flicker = 0.85 + Math.sin(time * 6 + seed + dx) * 0.15;
    const grad = ctx.createRadialGradient(x + dx, y - 30, 2, x + dx, y - 30, 40);
    grad.addColorStop(0, `rgba(255,190,90,${0.5 * flicker * (0.4 + phase)})`);
    grad.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x + dx, y - 30, 40, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffdf9e';
    ctx.beginPath(); ctx.arc(x + dx, y - 30, 6.5, 0, Math.PI * 2); ctx.fill();
  }
}

// The courier: conical hat, teal shirt, parcel backpack, swinging legs.
export function drawCourier(ctx, x, y, dirX, walkPhase, moving, carrying, scale = 1) {
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 5 : Math.sin(walkPhase * 0.4) * 1.6;
  const flip = dirX < -0.05 ? -1 : 1;
  shadow(ctx, x, y + 4, 24 * scale, 8 * scale, 0.28);
  ctx.save();
  ctx.translate(x, y - bob * scale);
  ctx.scale(flip * scale, scale);
  const legSwing = moving ? Math.sin(walkPhase) * 13 : 0;
  ctx.strokeStyle = '#33415c';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-5, -30); ctx.lineTo(-5 + legSwing, -2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -30); ctx.lineTo(6 - legSwing, -2); ctx.stroke();
  ctx.fillStyle = '#5d3a24';
  ctx.beginPath(); ctx.ellipse(-5 + legSwing + 3, -1, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(6 - legSwing + 3, -1, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Parcel backpack behind the body.
  if (carrying) {
    ctx.fillStyle = '#c98d4b';
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-30, -72, 34, 36, 5); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-30, -54); ctx.lineTo(4, -54);
    ctx.moveTo(-13, -72); ctx.lineTo(-13, -36);
    ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    ctx.fillRect(-24, -68, 15, 10);
  }
  // Body and arms.
  ctx.fillStyle = '#1b998b';
  ctx.beginPath(); ctx.roundRect(-15, -70, 32, 44, 11); ctx.fill();
  ctx.fillStyle = '#ffc94d';
  ctx.fillRect(-15, -40, 32, 7);
  const armSwing = moving ? Math.sin(walkPhase) * 10 : 2;
  ctx.strokeStyle = '#e8a87c';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(12, -62); ctx.lineTo(20 + armSwing * 0.5, -34); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-11, -62); ctx.lineTo(-17 - armSwing * 0.5, -36); ctx.stroke();
  // Head and conical hat.
  ctx.fillStyle = '#f2b183';
  ctx.beginPath(); ctx.arc(2, -82, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b1d3a';
  ctx.beginPath(); ctx.arc(8, -84, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b5522f';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(7, -76, 6, 0.15, Math.PI * 0.75); ctx.stroke();
  ctx.fillStyle = '#e9c46a';
  ctx.beginPath();
  ctx.moveTo(-27, -92); ctx.lineTo(3, -118); ctx.lineTo(33, -92);
  ctx.quadraticCurveTo(3, -84, -27, -92);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(160,110,40,0.55)';
  ctx.lineWidth = 2;
  for (const t of [-0.6, -0.25, 0.15, 0.55]) {
    ctx.beginPath();
    ctx.moveTo(3, -118);
    ctx.lineTo(3 + t * 44, -90);
    ctx.stroke();
  }
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.arc(3, -118, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawVillager(ctx, npc, time) {
  const bob = npc.moving ? Math.abs(Math.sin(npc.walkPhase)) * 4 : 0;
  shadow(ctx, npc.x, npc.y + 3, 19, 7, 0.24);
  ctx.save();
  ctx.translate(npc.x, npc.y - bob);
  const legSwing = npc.moving ? Math.sin(npc.walkPhase) * 9 : 0;
  ctx.strokeStyle = '#3d405b';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -24); ctx.lineTo(-4 + legSwing, -1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(5, -24); ctx.lineTo(5 - legSwing, -1); ctx.stroke();
  ctx.fillStyle = npc.color;
  ctx.beginPath(); ctx.roundRect(-13, -58, 27, 37, 9); ctx.fill();
  ctx.fillStyle = '#f2b183';
  ctx.beginPath(); ctx.arc(1, -69, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b1d3a';
  ctx.beginPath(); ctx.arc(1, -76, 13, Math.PI, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(6, -70, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (npc.bubble > 0) {
    ctx.save();
    ctx.font = '600 19px Georgia, serif';
    const w = ctx.measureText(npc.line).width + 30;
    const bx = clamp(npc.x - w / 2, npc.x - 260, npc.x + 260 - w);
    const by = npc.y - 132;
    ctx.fillStyle = 'rgba(255,243,214,0.96)';
    ctx.strokeStyle = 'rgba(90,60,40,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(bx, by, w, 40, 12); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(npc.x - 8, by + 40); ctx.lineTo(npc.x + 4, by + 54); ctx.lineTo(npc.x + 12, by + 40);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b1d3a';
    ctx.textAlign = 'center';
    ctx.fillText(npc.line, bx + w / 2, by + 27);
    ctx.restore();
  }
}

// A festival balloon drifts over the archipelago, banner trailing —
// visible from half the map, it makes the horizon feel inhabited.
export function drawBalloon(ctx, x, y, time) {
  const bob = Math.sin(time * 0.7) * 8;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(35,30,70,0.16)';
  ctx.beginPath();
  ctx.ellipse(26, 210 - bob, 62, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  const stripes = ['#e4572e', '#ffc94d', '#2a9d8f', '#fff3d6', '#ef476f', '#ffc94d', '#e4572e'];
  for (let i = 0; i < stripes.length; i++) {
    const t0 = i / stripes.length, t1 = (i + 1) / stripes.length;
    ctx.fillStyle = stripes[i];
    ctx.beginPath();
    ctx.moveTo((t0 - 0.5) * 44, 34);
    ctx.quadraticCurveTo((t0 - 0.5) * 150, -52, (t0 - 0.5) * 60, -96);
    ctx.lineTo((t1 - 0.5) * 60, -96);
    ctx.quadraticCurveTo((t1 - 0.5) * 150, -52, (t1 - 0.5) * 44, 34);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(90,50,30,0.75)';
  ctx.lineWidth = 2.5;
  for (const dx of [-20, 20]) {
    ctx.beginPath(); ctx.moveTo(dx, 32); ctx.lineTo(dx * 0.7, 62); ctx.stroke();
  }
  ctx.fillStyle = '#8a5f3a';
  ctx.beginPath(); ctx.roundRect(-19, 62, 38, 27, 5); ctx.fill();
  ctx.fillStyle = '#6e4a2f';
  ctx.fillRect(-19, 62, 38, 7);
  // Trailing banner with a parcel glyph.
  const wave = Math.sin(time * 3.1) * 5;
  ctx.fillStyle = '#fff3d6';
  ctx.strokeStyle = 'rgba(140,90,40,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(19, 68);
  ctx.quadraticCurveTo(58, 62 + wave, 96, 70 + wave);
  ctx.lineTo(96, 92 + wave);
  ctx.quadraticCurveTo(58, 86 + wave, 19, 90);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#b5522f';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('✉ POS', 58, 84 + wave);
  ctx.restore();
}

// Dolphins arc beside a moving boat, purely for joy.
export function drawDolphin(ctx, x, y, angle, phase) {
  const leap = Math.sin(phase * Math.PI);
  ctx.save();
  ctx.translate(x, y - leap * 34);
  ctx.rotate(angle + (phase - 0.5) * 1.5);
  ctx.fillStyle = '#5b8fb9';
  ctx.beginPath();
  ctx.moveTo(-30, 0);
  ctx.quadraticCurveTo(-8, -15, 22, -7);
  ctx.quadraticCurveTo(34, -3, 30, 2);
  ctx.quadraticCurveTo(8, 11, -18, 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d9ecf7';
  ctx.beginPath();
  ctx.moveTo(-16, 6);
  ctx.quadraticCurveTo(6, 11, 26, 2);
  ctx.quadraticCurveTo(6, 6, -16, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a7ba3';
  ctx.beginPath();
  ctx.moveTo(-28, 0); ctx.lineTo(-44, -13); ctx.lineTo(-40, 2); ctx.lineTo(-45, 13);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-2, -11); ctx.lineTo(6, -24); ctx.lineTo(13, -9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (leap < 0.25) {
    ctx.strokeStyle = 'rgba(230,248,255,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 30, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// The perahu: curved hull, batik sail, lantern, and the courier aboard.
export function drawBoat(ctx, boat, time, phase, carrying, walkPhase) {
  const bob = Math.sin(time * 1.8 + boat.x * 0.01) * 3;
  ctx.save();
  ctx.translate(boat.x, boat.y + bob);
  ctx.rotate(boat.angle);
  ctx.fillStyle = 'rgba(20,40,70,0.3)';
  ctx.beginPath(); ctx.ellipse(4, 16, 86, 24, 0, 0, Math.PI * 2); ctx.fill();
  // Hull.
  ctx.fillStyle = '#8a4b2a';
  ctx.beginPath();
  ctx.moveTo(-84, 0);
  ctx.quadraticCurveTo(-70, 30, -18, 34);
  ctx.lineTo(52, 30);
  ctx.quadraticCurveTo(88, 18, 96, -14);
  ctx.quadraticCurveTo(60, 2, 10, 2);
  ctx.lineTo(-58, -2);
  ctx.quadraticCurveTo(-78, -4, -84, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a86436';
  ctx.beginPath();
  ctx.moveTo(-84, 0); ctx.quadraticCurveTo(0, 12, 96, -14);
  ctx.quadraticCurveTo(60, 4, 0, 6); ctx.quadraticCurveTo(-60, 6, -84, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5d3a24';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-84, 0); ctx.quadraticCurveTo(0, 12, 96, -14); ctx.stroke();
  // Painted stripe and crates.
  ctx.fillStyle = '#2ec4b6';
  ctx.fillRect(-52, 14, 104, 7);
  ctx.fillStyle = '#c98d4b';
  ctx.fillRect(-58, -16, 26, 20);
  ctx.fillStyle = '#e9c46a';
  ctx.fillRect(-30, -12, 20, 16);
  ctx.restore();
  // Mast, sail and courier stay upright-ish above the hull.
  ctx.save();
  ctx.translate(boat.x, boat.y + bob);
  const lean = clamp(boat.speed * 0.00012, 0, 0.1) * (Math.cos(boat.angle) >= 0 ? 1 : -1);
  ctx.rotate(lean);
  ctx.strokeStyle = '#5d3a24';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(6, 2); ctx.lineTo(6, -128); ctx.stroke();
  const sailFlip = Math.cos(boat.angle) >= 0 ? 1 : -1;
  const billow = 16 + Math.sin(time * 2.4) * 5 + clamp(boat.speed * 0.03, 0, 16);
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.moveTo(8, -126);
  ctx.quadraticCurveTo(8 + sailFlip * (58 + billow), -78, 8 + sailFlip * 66, -22);
  ctx.lineTo(8, -22);
  ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#e4572e';
  for (let i = 0; i < 4; i++) ctx.fillRect(sailFlip > 0 ? 8 : -84, -118 + i * 27, 92, 11);
  ctx.fillStyle = '#2a9d8f';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(8 + sailFlip * (18 + i * 12), -52 + (i % 2) * 22, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(120,80,40,0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(8, -126);
  ctx.quadraticCurveTo(8 + sailFlip * (58 + billow), -78, 8 + sailFlip * 66, -22);
  ctx.stroke();
  // Pennant.
  ctx.fillStyle = '#ffc94d';
  ctx.beginPath();
  ctx.moveTo(6, -128); ctx.lineTo(6 + sailFlip * 34, -120 + Math.sin(time * 6) * 3); ctx.lineTo(6, -112);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  if (boat.occupied) {
    drawCourier(ctx, boat.x - 26, boat.y + bob - 4, Math.cos(boat.angle), walkPhase, false, carrying, 0.92);
  }
  // Bow lantern.
  const lx = boat.x + Math.cos(boat.angle) * 88;
  const ly = boat.y + bob + Math.sin(boat.angle) * 88 - 22;
  const grad = ctx.createRadialGradient(lx, ly, 2, lx, ly, 52);
  grad.addColorStop(0, `rgba(255,195,95,${0.5 * (0.4 + phase)})`);
  grad.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(lx, ly, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffdf9e';
  ctx.beginPath(); ctx.arc(lx, ly, 8, 0, Math.PI * 2); ctx.fill();
}
