// Canvas rendering: dusk meadow, lantern-lit asphalt, chunky top-down karts,
// HUD with position/lap/item, and a live minimap. All art is drawn in code.
import { CENTERLINE, ROAD_HALF, SAMPLES, SHORTCUT, pointAt } from './track.js';
import { ITEMS } from './items.js';

export const VIEW = { w: 1280, h: 800 };

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function traceCenterline(ctx, offset = 0) {
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i += 2) {
    const s = CENTERLINE[i % SAMPLES];
    const x = s.x + s.nx * offset, y = s.y + s.ny * offset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawMeadow(ctx, cam, time) {
  ctx.fillStyle = '#2f7a44';
  ctx.fillRect(cam.x - 700, cam.y - 500, 2000, 1400);
  // Mowing stripes and drifting fireflies give the grass depth.
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  const stripe = 180;
  const startX = Math.floor((cam.x - 700) / stripe) * stripe;
  for (let x = startX; x < cam.x + 1400; x += stripe * 2) {
    ctx.fillRect(x, cam.y - 500, stripe, 1400);
  }
  for (let i = 0; i < 46; i++) {
    const fx = cam.x - 640 + ((i * 379 + Math.sin(time * 0.7 + i) * 30) % 1280 + 1280) % 1280;
    const fy = cam.y - 400 + ((i * 211 + Math.cos(time * 0.5 + i * 2) * 24) % 800 + 800) % 800;
    ctx.fillStyle = `rgba(255,240,160,${0.35 + 0.3 * Math.sin(time * 2 + i * 1.7)})`;
    ctx.beginPath(); ctx.arc(fx, fy, 2.4, 0, 6.29); ctx.fill();
  }
}

function drawShortcut(ctx) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 124;
  ctx.beginPath();
  ctx.moveTo(SHORTCUT[0].x, SHORTCUT[0].y);
  ctx.lineTo(SHORTCUT[1].x, SHORTCUT[1].y);
  ctx.lineTo(SHORTCUT[2].x, SHORTCUT[2].y);
  ctx.stroke();
  ctx.strokeStyle = '#a37f4f'; ctx.lineWidth = 104;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,64,34,0.5)'; ctx.lineWidth = 5; ctx.setLineDash([26, 30]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawRoad(ctx, time) {
  ctx.lineJoin = 'round';
  // Rumble edges: alternating red and cream blocks under the asphalt edge.
  for (const side of [-1, 1]) {
    for (let i = 0; i < SAMPLES; i += 6) {
      const s = CENTERLINE[i];
      ctx.fillStyle = (i / 6) % 2 === 0 ? '#d64541' : '#f6ecd7';
      ctx.save();
      ctx.translate(s.x + s.nx * side * (ROAD_HALF + 9), s.y + s.ny * side * (ROAD_HALF + 9));
      ctx.rotate(Math.atan2(s.ty, s.tx));
      ctx.fillRect(-17, -10, 34, 20);
      ctx.restore();
    }
  }
  traceCenterline(ctx);
  ctx.strokeStyle = '#454b57'; ctx.lineWidth = ROAD_HALF * 2; ctx.stroke();
  traceCenterline(ctx);
  ctx.strokeStyle = '#525a68'; ctx.lineWidth = ROAD_HALF * 2 - 26; ctx.stroke();
  // Edge lines and dashed center line.
  for (const side of [-1, 1]) {
    traceCenterline(ctx, side * (ROAD_HALF - 10));
    ctx.strokeStyle = 'rgba(246,236,215,0.85)'; ctx.lineWidth = 5; ctx.stroke();
  }
  traceCenterline(ctx);
  ctx.strokeStyle = 'rgba(255,217,77,0.75)'; ctx.lineWidth = 6;
  ctx.setLineDash([34, 40]); ctx.lineDashOffset = -time * 12; ctx.stroke();
  ctx.setLineDash([]);
  drawStartLine(ctx);
}

function drawStartLine(ctx) {
  const s = CENTERLINE[0];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  const cell = 18;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 12; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#14161c' : '#f8f8f8';
      ctx.fillRect(-cell / 2 + row * cell - cell / 2, -ROAD_HALF + col * cell, cell, cell);
    }
  }
  ctx.restore();
  // Start gantry with lanterns and the circuit name.
  const a = pointAt(0, -ROAD_HALF - 30), b = pointAt(0, ROAD_HALF + 30);
  ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.save();
  ctx.translate(s.x, s.y - 8);
  ctx.fillStyle = '#7a1f2b';
  roundedRect(ctx, -178, -27, 356, 54, 12); ctx.fill();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 31px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🏮 LANTERN HOLLOW 🏮', 0, 2);
  ctx.restore();
}

function drawBoostPads(ctx, pads, time) {
  for (const pad of pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    const pulse = 0.75 + 0.25 * Math.sin(time * 6 + pad.x);
    ctx.fillStyle = `rgba(255,140,0,${0.85 * pulse})`;
    roundedRect(ctx, -46, -34, 92, 68, 10); ctx.fill();
    ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (const off of [-22, 4]) {
      ctx.beginPath();
      ctx.moveTo(off, -20); ctx.lineTo(off + 20, 0); ctx.lineTo(off, 20);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawItemBoxes(ctx, boxes, time) {
  for (const box of boxes) {
    if (!box.active) continue;
    const bob = Math.sin(time * 3 + box.spin) * 4;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.rotate(Math.sin(time * 2 + box.spin) * 0.16);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
    glow.addColorStop(0, 'rgba(255,217,77,0.55)');
    glow.addColorStop(1, 'rgba(255,217,77,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 46, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffb020';
    roundedRect(ctx, -21, -21, 42, 42, 9); ctx.fill();
    ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#7a1f2b';
    ctx.font = '900 30px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

function drawSceneryItem(ctx, item, time) {
  const { x, y, size } = item;
  if (item.kind === 'pine') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(x + 8, y + 14, 30 * size, 12 * size, 0, 0, 6.29); ctx.fill();
    for (let layer = 0; layer < 3; layer++) {
      const r = (34 - layer * 8) * size;
      ctx.fillStyle = ['#1d5c33', '#267544', '#319457'][layer];
      ctx.beginPath(); ctx.arc(x, y - layer * 13 * size, r, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(x, y - 30 * size, 4 * size, 0, 6.29); ctx.fill();
  } else if (item.kind === 'lantern') {
    const sway = Math.sin(time * 1.6 + x * 0.05) * 3;
    ctx.strokeStyle = '#4a2f18'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y + 16); ctx.lineTo(x, y - 26 * size); ctx.stroke();
    const hue = ['#ff9f43', '#ff6b81', '#ffd94d', '#7bed9f'][Math.floor(item.hue * 4) % 4];
    const glow = ctx.createRadialGradient(x + sway, y - 34 * size, 2, x + sway, y - 34 * size, 44);
    glow.addColorStop(0, 'rgba(255,214,120,0.65)');
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x + sway, y - 34 * size, 44, 0, 6.29); ctx.fill();
    ctx.fillStyle = hue;
    ctx.beginPath(); ctx.ellipse(x + sway, y - 34 * size, 13 * size, 17 * size, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(90,40,10,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  } else if (item.kind === 'bush') {
    ctx.fillStyle = '#2c7a3f';
    for (const [ox, oy, r] of [[-14, 4, 18], [12, 6, 20], [0, -10, 22]]) {
      ctx.beginPath(); ctx.arc(x + ox * size, y + oy * size, r * size, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#ff8fab';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(x + Math.sin(i * 2.4 + x) * 18 * size, y + Math.cos(i * 1.9) * 12 * size, 3.4, 0, 6.29);
      ctx.fill();
    }
  } else if (item.kind === 'cottage') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x - 38 * size, y - 24 * size, 84 * size, 62 * size);
    ctx.fillStyle = '#f3e2c2';
    ctx.fillRect(x - 42 * size, y - 28 * size, 84 * size, 58 * size);
    ctx.fillStyle = '#a63d40';
    ctx.beginPath();
    ctx.moveTo(x - 50 * size, y - 26 * size);
    ctx.lineTo(x, y - 62 * size);
    ctx.lineTo(x + 50 * size, y - 26 * size);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(x - 26 * size, y - 8 * size, 16 * size, 18 * size);
    ctx.fillRect(x + 12 * size, y - 8 * size, 16 * size, 18 * size);
  } else if (item.kind === 'hay') {
    ctx.fillStyle = '#e3b341';
    ctx.beginPath(); ctx.arc(x, y, 30, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#b98a24'; ctx.lineWidth = 4;
    for (const r of [10, 19, 27]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.stroke(); }
  }
}

export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Soft shadow and boost glow sit under the kart.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(4, 9, 34, 20, kart.angle, 0, 6.29); ctx.fill();
  if (kart.boost > 0) {
    const flame = 26 + Math.sin(time * 40 + kart.wobble) * 9;
    ctx.save();
    ctx.rotate(kart.angle);
    const grad = ctx.createLinearGradient(-26, 0, -26 - flame, 0);
    grad.addColorStop(0, 'rgba(255,220,90,0.95)');
    grad.addColorStop(0.5, 'rgba(255,130,30,0.8)');
    grad.addColorStop(1, 'rgba(255,60,30,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-24, -11); ctx.lineTo(-26 - flame, 0); ctx.lineTo(-24, 11);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.rotate(kart.angle);
  // Wheels, front pair steers.
  ctx.fillStyle = '#191c22';
  for (const [wx, wy, front] of [[17, -21, 1], [17, 21, 1], [-17, -22, 0], [-17, 22, 0]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(kart.steerVis * 0.42);
    roundedRect(ctx, -10, -6, 20, 12, 5); ctx.fill();
    ctx.fillStyle = '#cfd6e4';
    ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#191c22';
    ctx.restore();
  }
  // Body: nose cone, side pods, seat and spoiler in racer colours.
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.moveTo(34, 0); ctx.quadraticCurveTo(30, -17, 8, -18);
  ctx.lineTo(-22, -18); ctx.quadraticCurveTo(-32, -10, -32, 0);
  ctx.quadraticCurveTo(-32, 10, -22, 18); ctx.lineTo(8, 18);
  ctx.quadraticCurveTo(30, 17, 34, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,16,8,0.45)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = kart.accent;
  roundedRect(ctx, -38, -24, 12, 48, 5); ctx.fill(); // spoiler
  roundedRect(ctx, 12, -8, 20, 16, 7); ctx.fill(); // nose stripe base
  ctx.fillStyle = '#fff7d6';
  roundedRect(ctx, 20, -3.5, 13, 7, 3); ctx.fill();
  ctx.fillStyle = '#23262e';
  roundedRect(ctx, -18, -13, 24, 26, 8); ctx.fill(); // seat
  // Driver: suit, helmet with visor, little scarf fluttering behind.
  ctx.fillStyle = kart.accent;
  ctx.beginPath(); ctx.arc(-4, 0, 11, 0, 6.29); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.arc(1, 0, 10.5, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(20,16,8,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#1b2a3a';
  ctx.beginPath(); ctx.ellipse(6, 0, 5.5, 8, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#fff7d6'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, 3);
  ctx.quadraticCurveTo(-20, 6 + Math.sin(time * 9 + kart.wobble) * 3, -30, 2 + Math.cos(time * 11 + kart.wobble) * 4);
  ctx.stroke();
  ctx.restore();

  if (kart.shield > 0) {
    ctx.strokeStyle = 'rgba(140,225,255,0.9)';
    ctx.fillStyle = 'rgba(140,225,255,0.18)';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 46 + Math.sin(time * 5) * 3, 0, 6.29);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(kart.x - 18, kart.y - 20, 7, 0, 6.29); ctx.fill();
  }
  if (kart.magnet > 0) {
    ctx.strokeStyle = 'rgba(200,140,255,0.8)'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(kart.x, kart.y, 40 + i * 13 + Math.sin(time * 7 + i) * 3, time * 2 + i, time * 2 + i + 4.2);
      ctx.stroke();
    }
  }
  // Name plate so rivals read at a glance.
  ctx.font = '700 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  const label = kart.isPlayer ? 'YOU' : kart.name;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = kart.isPlayer ? 'rgba(255,176,32,0.92)' : 'rgba(16,24,46,0.66)';
  roundedRect(ctx, kart.x - w / 2, kart.y - 66, w, 22, 10); ctx.fill();
  ctx.fillStyle = kart.isPlayer ? '#231603' : '#fff7d6';
  ctx.fillText(label, kart.x, kart.y - 50);
}

function drawSlicksAndSeekers(ctx, state, time) {
  for (const slick of state.slicks) {
    ctx.fillStyle = 'rgba(18,18,24,0.88)';
    ctx.beginPath(); ctx.ellipse(slick.x, slick.y, 30, 21, slick.x % 3, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(120,170,255,0.35)';
    ctx.beginPath(); ctx.ellipse(slick.x - 8, slick.y - 5, 12, 6, -0.5, 0, 6.29); ctx.fill();
  }
  for (const seeker of state.seekers) {
    const glow = ctx.createRadialGradient(seeker.x, seeker.y, 2, seeker.x, seeker.y, 40);
    glow.addColorStop(0, 'rgba(255,240,150,0.95)');
    glow.addColorStop(1, 'rgba(255,190,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(seeker.x, seeker.y, 40, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff3a0';
    ctx.beginPath(); ctx.arc(seeker.x, seeker.y, 8 + Math.sin(time * 14) * 2, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2.5;
    const flap = Math.sin(time * 26) * 10;
    ctx.beginPath();
    ctx.moveTo(seeker.x, seeker.y); ctx.lineTo(seeker.x - 16, seeker.y - 12 - flap);
    ctx.moveTo(seeker.x, seeker.y); ctx.lineTo(seeker.x - 16, seeker.y + 12 + flap);
    ctx.stroke();
  }
}

export function drawWorld(ctx, state, cam) {
  const time = state.time;
  ctx.save();
  ctx.translate(VIEW.w / 2 - cam.x, VIEW.h / 2 - cam.y);
  drawMeadow(ctx, cam, time);
  drawShortcut(ctx);
  drawRoad(ctx, time);
  drawBoostPads(ctx, state.pads, time);
  drawItemBoxes(ctx, state.boxes, time);
  drawSlicksAndSeekers(ctx, state, time);
  for (const item of state.scenery) {
    if (Math.abs(item.x - cam.x) < 820 && Math.abs(item.y - cam.y) < 560) {
      drawSceneryItem(ctx, item, time);
    }
  }
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const sorted = [...state.racers].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, time);
  ctx.restore();
  // Dusk vignette.
  const vignette = ctx.createRadialGradient(640, 400, 340, 640, 400, 820);
  vignette.addColorStop(0, 'rgba(20,16,60,0)');
  vignette.addColorStop(1, 'rgba(20,16,60,0.34)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}
export function formatTime(seconds) {
  if (seconds == null || !isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawMinimap(ctx, state) {
  const x = VIEW.w - 252, y = 18, w = 234, h = 158;
  ctx.fillStyle = 'rgba(13,20,38,0.72)';
  roundedRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,247,214,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  const sx = (wx) => x + 12 + (wx / 2700) * (w - 24);
  const sy = (wy) => y + 10 + (wy / 1750) * (h - 20);
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i += 4) {
    const s = CENTERLINE[i % SAMPLES];
    if (i === 0) ctx.moveTo(sx(s.x), sy(s.y)); else ctx.lineTo(sx(s.x), sy(s.y));
  }
  ctx.closePath();
  ctx.strokeStyle = '#f6ecd7'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx(SHORTCUT[0].x), sy(SHORTCUT[0].y));
  ctx.lineTo(sx(SHORTCUT[1].x), sy(SHORTCUT[1].y));
  ctx.lineTo(sx(SHORTCUT[2].x), sy(SHORTCUT[2].y));
  ctx.stroke();
  for (const kart of state.racers) {
    ctx.fillStyle = kart.color;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(sx(kart.x), sy(kart.y), kart.isPlayer ? 7 : 5, 0, 6.29);
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LANTERN HOLLOW', x + 14, y + h - 10);
}

export function drawHud(ctx, state) {
  const player = state.racers[0];
  // Position + lap plate, top-left.
  ctx.fillStyle = 'rgba(13,20,38,0.74)';
  roundedRect(ctx, 18, 18, 300, 104, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,247,214,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffb020';
  ctx.font = '900 56px "Trebuchet MS", sans-serif';
  ctx.fillText(ordinal(player.place), 36, 82);
  ctx.fillStyle = '#fff7d6';
  ctx.font = '800 25px "Trebuchet MS", sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, state.totalLaps)}/${state.totalLaps}`, 168, 58);
  ctx.font = '700 21px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText(formatTime(state.raceTime), 168, 90);
  // Item slot beside the plate.
  const ix = 332, iy = 18;
  ctx.fillStyle = 'rgba(13,20,38,0.74)';
  roundedRect(ctx, ix, iy, 104, 104, 16); ctx.fill();
  ctx.strokeStyle = player.item ? '#ffd94d' : 'rgba(255,247,214,0.4)';
  ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center';
  if (player.roulette > 0) {
    const ids = Object.keys(ITEMS);
    const shown = ITEMS[ids[Math.floor(state.time * 11) % ids.length]];
    ctx.font = '46px sans-serif';
    ctx.fillText(shown.icon, ix + 52, iy + 62);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '800 14px "Trebuchet MS", sans-serif';
    ctx.fillText('ROLLING…', ix + 52, iy + 90);
  } else if (player.item) {
    ctx.font = '48px sans-serif';
    ctx.fillText(ITEMS[player.item].icon, ix + 52, iy + 62);
    ctx.fillStyle = '#ffe9a8';
    const itemLabel = ITEMS[player.item].name.toUpperCase();
    ctx.font = `800 ${itemLabel.length > 12 ? 11 : 13}px "Trebuchet MS", sans-serif`;
    ctx.fillText(itemLabel, ix + 52, iy + 90);
  } else {
    ctx.fillStyle = 'rgba(255,247,214,0.55)';
    ctx.font = '900 40px "Trebuchet MS", sans-serif';
    ctx.fillText('?', ix + 52, iy + 62);
    ctx.font = '700 13px "Trebuchet MS", sans-serif';
    ctx.fillText('ITEM BOX', ix + 52, iy + 90);
  }
  // Speedometer, bottom-right.
  const kmh = Math.round(Math.abs(player.speed) * 0.34);
  ctx.fillStyle = 'rgba(13,20,38,0.74)';
  roundedRect(ctx, VIEW.w - 212, VIEW.h - 104, 194, 86, 16); ctx.fill();
  ctx.strokeStyle = player.boost > 0 ? '#ff8c1a' : 'rgba(255,247,214,0.5)';
  ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'right';
  ctx.fillStyle = player.boost > 0 ? '#ffb020' : '#fff7d6';
  ctx.font = '900 52px "Trebuchet MS", sans-serif';
  ctx.fillText(String(kmh), VIEW.w - 84, VIEW.h - 40);
  ctx.font = '800 19px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText('km/h', VIEW.w - 34, VIEW.h - 40);
  if (player.drifting || player.driftCharge > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundedRect(ctx, VIEW.w - 196, VIEW.h - 118, 162, 10, 5); ctx.fill();
    ctx.fillStyle = player.driftCharge > 0.55 ? '#ffd94d' : '#57c7e8';
    roundedRect(ctx, VIEW.w - 196, VIEW.h - 118, Math.min(162, player.driftCharge * 130), 10, 5); ctx.fill();
  }
  drawMinimap(ctx, state);
  // Live standings strip, bottom-left.
  const order = [...state.racers].sort((a, b) => a.place - b.place);
  ctx.textAlign = 'left';
  order.forEach((kart, i) => {
    const y = VIEW.h - 196 + i * 22;
    ctx.fillStyle = kart.isPlayer ? 'rgba(255,176,32,0.9)' : 'rgba(13,20,38,0.62)';
    roundedRect(ctx, 18, y - 16, 168, 20, 9); ctx.fill();
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(34, y - 6, 6, 0, 6.29); ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#231603' : '#fff7d6';
    ctx.font = '800 14px "Trebuchet MS", sans-serif';
    ctx.fillText(`${i + 1}. ${kart.name}`, 48, y - 1);
  });
  if (state.message && state.messageTimer > 0) {
    ctx.textAlign = 'center';
    ctx.font = '900 34px "Trebuchet MS", sans-serif';
    const w = ctx.measureText(state.message).width + 48;
    ctx.fillStyle = 'rgba(122,31,43,0.88)';
    roundedRect(ctx, VIEW.w / 2 - w / 2, 128, w, 54, 16); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(state.message, VIEW.w / 2, 166);
  }
}

export function drawTitle(ctx, state) {
  drawWorld(ctx, state, state.cam);
  ctx.fillStyle = 'rgba(13,16,44,0.42)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb020';
  ctx.font = '900 92px "Trebuchet MS", sans-serif';
  ctx.strokeStyle = '#7a1f2b'; ctx.lineWidth = 10;
  ctx.strokeText('FIREFLY KART CUP', VIEW.w / 2, 196);
  ctx.fillText('FIREFLY KART CUP', VIEW.w / 2, 196);
  ctx.fillStyle = '#fff7d6';
  ctx.font = '800 30px "Trebuchet MS", sans-serif';
  ctx.fillText('8 karts · 3 laps · items, drifts and one sneaky shortcut', VIEW.w / 2, 248);
  // Item legend cards.
  const ids = Object.keys(ITEMS);
  ids.forEach((id, i) => {
    const x = VIEW.w / 2 - 470 + i * 192, y = 452;
    ctx.fillStyle = 'rgba(13,20,38,0.82)';
    roundedRect(ctx, x, y, 176, 128, 16); ctx.fill();
    ctx.strokeStyle = ITEMS[id].color; ctx.lineWidth = 3; ctx.stroke();
    ctx.font = '44px sans-serif';
    ctx.fillText(ITEMS[id].icon, x + 88, y + 56);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '800 17px "Trebuchet MS", sans-serif';
    ctx.fillText(ITEMS[id].name, x + 88, y + 88);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '600 13.5px "Trebuchet MS", sans-serif';
    ctx.fillText(ITEMS[id].blurb, x + 88, y + 110);
  });
  const pulse = 0.72 + 0.28 * Math.sin(state.time * 4);
  ctx.fillStyle = `rgba(255,217,77,${pulse})`;
  ctx.font = '900 36px "Trebuchet MS", sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO RACE', VIEW.w / 2, 668);
  ctx.fillStyle = '#fff7d6';
  ctx.font = '700 20px "Trebuchet MS", sans-serif';
  ctx.fillText('WASD / arrows drive · SHIFT drift for boost · E use item · P pause · M mute', VIEW.w / 2, 714);
  ctx.fillText('Grab ? boxes, ride the orange pads, cut the hairpin on dirt — finish 1st!', VIEW.w / 2, 746);
}

export function drawCountdown(ctx, state) {
  drawWorld(ctx, state, state.cam);
  drawHud(ctx, state);
  const n = Math.ceil(state.countdown);
  const label = state.countdown > 0 ? String(Math.min(3, n)) : 'GO!';
  ctx.textAlign = 'center';
  ctx.font = '900 150px "Trebuchet MS", sans-serif';
  ctx.strokeStyle = '#7a1f2b'; ctx.lineWidth = 16;
  ctx.strokeText(label, VIEW.w / 2, 380);
  ctx.fillStyle = label === 'GO!' ? '#7bed9f' : '#ffd94d';
  ctx.fillText(label, VIEW.w / 2, 380);
  ctx.fillStyle = '#fff7d6';
  ctx.font = '800 26px "Trebuchet MS", sans-serif';
  ctx.fillText('Lantern Hollow — 3 laps. Hold GAS, watch the lights…', VIEW.w / 2, 440);
}

export function drawResults(ctx, state) {
  drawWorld(ctx, state, state.cam);
  ctx.fillStyle = 'rgba(13,16,44,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const player = state.racers[0];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb020';
  ctx.font = '900 72px "Trebuchet MS", sans-serif';
  ctx.strokeStyle = '#7a1f2b'; ctx.lineWidth = 9;
  const headline = player.place === 1 ? '🏆 YOU WIN THE CUP!' : `FINISHED ${ordinal(player.place).toUpperCase()}`;
  ctx.strokeText(headline, VIEW.w / 2, 132);
  ctx.fillText(headline, VIEW.w / 2, 132);
  // Podium for the top three.
  const order = [...state.racers].sort((a, b) => a.place - b.place);
  const podium = [[1, 150], [0, 205], [2, 112]]; // place index, height
  podium.forEach(([idx, height], col) => {
    const kart = order[idx];
    if (!kart) return;
    const x = VIEW.w / 2 - 240 + col * 170;
    const baseY = 468;
    ctx.fillStyle = ['#c0c8d8', '#ffd94d', '#e09a5a'][col];
    roundedRect(ctx, x, baseY - height, 150, height, 10); ctx.fill();
    ctx.fillStyle = '#231603';
    ctx.font = '900 54px "Trebuchet MS", sans-serif';
    ctx.fillText(String(idx + 1), x + 75, baseY - height + 66);
    drawKart(ctx, { ...kart, x: x + 75, y: baseY - height - 44, angle: -Math.PI / 2, steerVis: 0, boost: 0, shield: 0, magnet: 0 }, state.time);
    ctx.fillStyle = '#fff7d6';
    ctx.font = '800 21px "Trebuchet MS", sans-serif';
    ctx.fillText(kart.name, x + 75, baseY + 30);
    ctx.font = '700 17px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#cfe3ff';
    ctx.fillText(formatTime(kart.finishTime), x + 75, baseY + 54);
  });
  // Full classification.
  ctx.textAlign = 'left';
  order.forEach((kart, i) => {
    const x = VIEW.w / 2 + 330, y = 238 + i * 36;
    ctx.fillStyle = kart.isPlayer ? 'rgba(255,176,32,0.92)' : 'rgba(13,20,38,0.78)';
    roundedRect(ctx, x, y - 25, 290, 32, 10); ctx.fill();
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(x + 24, y - 9, 9, 0, 6.29); ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#231603' : '#fff7d6';
    ctx.font = '800 19px "Trebuchet MS", sans-serif';
    ctx.fillText(`${i + 1}. ${kart.name}`, x + 44, y - 2);
    ctx.textAlign = 'right';
    ctx.fillText(kart.finishTime != null ? formatTime(kart.finishTime) : 'DNF', x + 274, y - 2);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff7d6';
  ctx.font = '800 24px "Trebuchet MS", sans-serif';
  ctx.fillText(`Your time ${formatTime(player.finishTime)} · best lap ${formatTime(player.bestLap)}`, VIEW.w / 2 - 160, 596);
  const pulse = 0.72 + 0.28 * Math.sin(state.time * 4);
  ctx.fillStyle = `rgba(255,217,77,${pulse})`;
  ctx.font = '900 32px "Trebuchet MS", sans-serif';
  ctx.fillText('PRESS ENTER TO RACE AGAIN', VIEW.w / 2, 700);
}

export function drawPaused(ctx, state) {
  drawWorld(ctx, state, state.cam);
  drawHud(ctx, state);
  ctx.fillStyle = 'rgba(13,16,44,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '900 76px "Trebuchet MS", sans-serif';
  ctx.fillText('PAUSED', VIEW.w / 2, 360);
  ctx.fillStyle = '#fff7d6';
  ctx.font = '800 25px "Trebuchet MS", sans-serif';
  ctx.fillText('P resume · R restart race · M mute', VIEW.w / 2, 424);
  ctx.font = '700 21px "Trebuchet MS", sans-serif';
  ctx.fillText('WASD / arrows drive · SHIFT drift · E item · orange pads boost', VIEW.w / 2, 468);
}
