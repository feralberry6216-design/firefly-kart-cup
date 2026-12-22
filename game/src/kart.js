// Kart physics and rival drivers. A kart is a velocity vector with grip:
// steering rotates the nose, grip pulls velocity toward the nose, and
// drifting deliberately loosens that grip to charge a boost.
import { pointAt, sampleAt, surfaceAt, SAMPLES } from './track.js';

export const RACER_DEFS = [
  { name: 'You', color: '#ffb020', accent: '#7a4a00', skill: 1 },
  { name: 'Pippa', color: '#e63b6e', accent: '#6e1230', skill: 0.97 },
  { name: 'Bram', color: '#3e9be6', accent: '#123c63', skill: 0.95 },
  { name: 'Suki', color: '#37c978', accent: '#14532d', skill: 0.98 },
  { name: 'Otto', color: '#9b5de5', accent: '#3d1a63', skill: 0.93 },
  { name: 'Mabel', color: '#f15bb5', accent: '#701a4d', skill: 0.94 },
  { name: 'Finn', color: '#00bbf9', accent: '#075a75', skill: 0.92 },
  { name: 'Rosa', color: '#fee440', accent: '#75630a', skill: 0.96 },
];

const BASE_TOP = 430; // px per second on asphalt

export function makeKart(def, slot, isPlayer) {
  return {
    name: def.name, color: def.color, accent: def.accent, skill: def.skill,
    isPlayer, x: slot.x, y: slot.y, angle: slot.angle,
    vx: 0, vy: 0, speed: 0, steerVis: 0,
    sample: 0, progress: 0, lap: 1, place: 8,
    item: null, roulette: 0, boost: 0, shield: 0, spin: 0, magnet: 0,
    driftCharge: 0, drifting: false, offroad: false,
    finished: false, finishTime: null, bestLap: null, lapStart: 0,
    lane: (Math.random() * 2 - 1) * 52, laneTimer: Math.random() * 4,
    itemTimer: 2 + Math.random() * 4, wobble: Math.random() * 6.28,
  };
}

function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// input: {gas, brake, left, right, drift}; world: {fx, message}
export function stepKart(kart, input, dt, world) {
  const surface = surfaceAt(kart.x, kart.y, kart.sample);
  kart.offroad = surface.kind === 'grass';
  const prevSample = kart.sample;
  kart.sample = surface.near.index;
  let delta = kart.sample - prevSample;
  if (delta > SAMPLES / 2) delta -= SAMPLES;
  if (delta < -SAMPLES / 2) delta += SAMPLES;
  if (Math.abs(delta) < 220) kart.progress += delta;

  const forward = { x: Math.cos(kart.angle), y: Math.sin(kart.angle) };
  kart.speed = kart.vx * forward.x + kart.vy * forward.y;

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.angle += dt * 9 * Math.max(0.2, kart.spin);
    kart.vx *= Math.pow(0.12, dt);
    kart.vy *= Math.pow(0.12, dt);
    kart.x += kart.vx * dt;
    kart.y += kart.vy * dt;
    return;
  }

  const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  kart.steerVis += (steerInput - kart.steerVis) * Math.min(1, dt * 10);
  const speedFactor = Math.min(1, Math.abs(kart.speed) / 150);
  const wantDrift = input.drift && steerInput !== 0 && kart.speed > 240;
  if (wantDrift && !kart.drifting) kart.driftCharge = 0;
  kart.drifting = wantDrift;
  const turnRate = (kart.drifting ? 3.1 : 2.25) * speedFactor * surface.grip;
  kart.angle += steerInput * turnRate * dt * (kart.speed < 0 ? -1 : 1);
  if (kart.drifting) {
    kart.driftCharge += dt;
    world.fx.driftSmoke(kart);
  } else if (kart.driftCharge > 0) {
    if (kart.driftCharge > 0.55) {
      kart.boost = Math.max(kart.boost, Math.min(1.5, 0.45 + kart.driftCharge * 0.55));
      world.fx.boost(kart);
      if (kart.isPlayer) world.message('Drift boost!');
    }
    kart.driftCharge = 0;
  }

  const boosting = kart.boost > 0;
  if (boosting) { kart.boost -= dt; world.fx.boostFlame(kart); }
  if (kart.shield > 0) kart.shield -= dt;
  if (kart.magnet > 0) kart.magnet -= dt;

  let top = BASE_TOP * surface.top * (kart.isPlayer ? 1 : kart.skill + (kart.skillBoost || 0));
  if (boosting) top *= 1.42;
  if (kart.magnet > 0) top *= 1.18;
  const accel = boosting ? 560 : 380;
  const nose = { x: Math.cos(kart.angle), y: Math.sin(kart.angle) };
  if (input.gas && kart.speed < top) {
    kart.vx += nose.x * accel * dt;
    kart.vy += nose.y * accel * dt;
  }
  if (input.brake) {
    if (kart.speed > 24) { kart.vx -= nose.x * 620 * dt; kart.vy -= nose.y * 620 * dt; }
    else if (kart.speed > -130) { kart.vx -= nose.x * 240 * dt; kart.vy -= nose.y * 240 * dt; }
  }

  // Grip: kill sideways velocity. Drifting keeps a controlled slide.
  const side = { x: -nose.y, y: nose.x };
  const sideSpeed = kart.vx * side.x + kart.vy * side.y;
  const grip = (kart.drifting ? 2.1 : 8.5) * surface.grip;
  kart.vx -= side.x * sideSpeed * Math.min(1, grip * dt);
  kart.vy -= side.y * sideSpeed * Math.min(1, grip * dt);

  // Rolling drag, stronger offroad and past top speed.
  const drag = kart.offroad ? 0.9 : 0.22;
  const damp = Math.pow(1 - drag, dt * 2.2);
  kart.vx *= damp; kart.vy *= damp;
  const mag = Math.hypot(kart.vx, kart.vy);
  const cap = top * 1.12;
  if (mag > cap) { kart.vx *= cap / mag; kart.vy *= cap / mag; }

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.x = Math.max(30, Math.min(2670, kart.x));
  kart.y = Math.max(30, Math.min(1720, kart.y));
}

// Rival AI: aim at a point up the centerline, pick a lane, brake for curvature,
// drift the sharp ones, and rubber-band gently so the pack stays in the race.
export function aiInput(kart, racers, dt) {
  kart.laneTimer -= dt;
  if (kart.laneTimer <= 0) {
    kart.laneTimer = 2.5 + Math.random() * 3.5;
    kart.lane = (Math.random() * 2 - 1) * 56;
  }
  const lookAhead = 26 + Math.abs(kart.speed) * 0.055;
  const target = pointAt(kart.sample + lookAhead, kart.lane);
  const desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = angleDelta(desired, kart.angle);
  const ahead = sampleAt(kart.sample + 34);
  const sharp = ahead.curve > 0.62;
  const player = racers[0];
  const gap = player.progress - kart.progress; // samples; positive = player ahead
  const catchUp = Math.max(-0.045, Math.min(0.06, gap / 9000));
  kart.skillBoost = catchUp;
  return {
    gas: !(sharp && kart.speed > 330 && Math.abs(diff) > 0.5),
    brake: sharp && kart.speed > 385,
    left: diff < -0.045,
    right: diff > 0.045,
    drift: sharp && Math.abs(diff) > 0.34 && kart.speed > 300,
  };
}

// Soft kart-to-kart bumps: overlap pushes both apart and scrubs a little speed.
export function collideKarts(racers, world) {
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i], b = racers[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.01 && dist < 46) {
        const push = (46 - dist) / 2;
        const nx = dx / dist, ny = dy / dist;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          a.vx += nx * rel * 0.55; a.vy += ny * rel * 0.55;
          b.vx -= nx * rel * 0.55; b.vy -= ny * rel * 0.55;
          if ((a.isPlayer || b.isPlayer) && rel < -90) world.fx.bump(a.isPlayer ? a : b);
        }
      }
    }
  }
}

export function rankRacers(racers) {
  const order = [...racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((kart, i) => { kart.place = i + 1; });
  return order;
}
