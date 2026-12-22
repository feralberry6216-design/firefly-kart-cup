// Firefly Kart Cup: race state machine, item boxes, boost pads, laps,
// positions, particles and the title -> countdown -> race -> results flow.
import { gridSlot, makeBoostPads, makeItemBoxes, makeScenery, SAMPLES, sampleAt } from './track.js';
import { RACER_DEFS, makeKart, stepKart, aiInput, collideKarts, rankRacers } from './kart.js';
import { rollItem, useItem, updateSeekers, updateSlicks } from './items.js';
import { controls, initInput, consumeItemPress } from './input.js';
import * as audio from './audio.js';
import {
  VIEW, drawWorld, drawHud, drawTitle, drawCountdown, drawResults, drawPaused, formatTime,
} from './render.js';

const params = new URLSearchParams(location.search);
if (params.has('seed')) {
  let s = Number(params.get('seed')) >>> 0 || 1;
  Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const state = {
  phase: 'title', // title | countdown | race | paused | results
  time: 0,
  raceTime: 0,
  countdown: 3.2,
  lastBeep: 4,
  totalLaps: 3,
  racers: [],
  boxes: makeItemBoxes(),
  pads: makeBoostPads(),
  scenery: makeScenery(),
  slicks: [],
  seekers: [],
  particles: [],
  cam: { x: 700, y: 1400 },
  message: '',
  messageTimer: 0,
  finishDelay: 0,
  autopilot: false,
};

function message(text) {
  state.message = text;
  state.messageTimer = 2.4;
}

function spawnParticles(x, y, count, color, speed, size, life) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      color, size: size * (0.6 + Math.random() * 0.8),
      life: life * (0.6 + Math.random() * 0.7), maxLife: life,
    });
  }
  if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
}

const world = {
  message,
  racers: state.racers,
  slicks: state.slicks,
  seekers: state.seekers,
  racerAhead(kart) {
    let best = null;
    for (const other of state.racers) {
      if (other === kart || other.finished) continue;
      const gap = other.progress - kart.progress;
      if (gap > 4 && (!best || gap < best.progress - kart.progress)) best = other;
    }
    return best;
  },
  fx: {
    boost(kart) {
      spawnParticles(kart.x, kart.y, 16, '#ffb020', 190, 5, 0.55);
      if (kart.isPlayer) audio.boostSound();
    },
    boostFlame(kart) {
      if (Math.random() < 0.55) {
        spawnParticles(
          kart.x - Math.cos(kart.angle) * 34, kart.y - Math.sin(kart.angle) * 34,
          1, Math.random() < 0.5 ? '#ff8c1a' : '#ffd94d', 60, 6, 0.34,
        );
      }
    },
    driftSmoke(kart) {
      if (Math.random() < 0.8) {
        spawnParticles(kart.x, kart.y, 2, kart.driftCharge > 0.55 ? '#ffd94d' : '#e8ecf4', 55, 7, 0.6);
      }
    },
    spin(kart) {
      spawnParticles(kart.x, kart.y, 22, '#cfe3ff', 220, 5, 0.8);
      if (kart.isPlayer) audio.spinSound();
    },
    shield(kart) {
      spawnParticles(kart.x, kart.y, 14, '#8ce1ff', 130, 4, 0.6);
      if (kart.isPlayer) audio.shieldSound();
    },
    shieldPop(kart) { spawnParticles(kart.x, kart.y, 24, '#8ce1ff', 260, 5, 0.7); },
    firefly(kart) { if (kart.isPlayer) audio.fireflySound(); },
    magnet(kart) { spawnParticles(kart.x, kart.y, 18, '#c88cff', 170, 5, 0.7); },
    bump(kart) {
      spawnParticles(kart.x, kart.y, 8, '#fff7d6', 150, 4, 0.4);
      audio.bumpSound();
    },
  },
};

function resetRace() {
  // Player starts mid-grid (6th) so the opening laps are a fight through traffic.
  const slots = RACER_DEFS.map((_, i) => gridSlot(i));
  const order = [5, 0, 1, 2, 3, 4, 6, 7]; // slot index per racer; player (racer 0) gets slot 5
  state.racers = RACER_DEFS.map((def, i) => {
    const kart = makeKart(def, slots[order[i]], i === 0);
    kart.progress = -14 - Math.floor(order[i] / 2) * 13;
    kart.sample = ((Math.round(kart.progress) % SAMPLES) + SAMPLES) % SAMPLES;
    kart.place = order[i] + 1;
    return kart;
  });
  world.racers = state.racers;
  state.boxes = makeItemBoxes();
  state.slicks.length = 0;
  state.seekers.length = 0;
  state.particles.length = 0;
  state.raceTime = 0;
  state.countdown = 3.2;
  state.lastBeep = 4;
  state.finishDelay = 0;
  state.message = '';
  state.messageTimer = 0;
  const player = state.racers[0];
  state.cam.x = player.x + 120;
  state.cam.y = player.y - 40;
}

function startCountdown() {
  resetRace();
  state.phase = 'countdown';
  audio.initAudio();
}

function checkPickups(kart, dt) {
  if (kart.roulette > 0) {
    kart.roulette -= dt;
    if (kart.roulette <= 0) {
      kart.item = rollItem(kart.place, state.racers.length);
      if (kart.isPlayer) {
        audio.itemPickupSound();
        message('Item ready — press E!');
      }
    }
  }
  if (!kart.item && kart.roulette <= 0 && !kart.finished) {
    for (const box of state.boxes) {
      if (box.active && Math.hypot(kart.x - box.x, kart.y - box.y) < 42) {
        box.active = false;
        box.timer = 6;
        kart.roulette = 0.9;
        spawnParticles(box.x, box.y, 12, '#ffd94d', 160, 4, 0.5);
        break;
      }
    }
  }
  kart.padTimer = Math.max(0, (kart.padTimer || 0) - dt);
  if (kart.padTimer <= 0 && !kart.finished) {
    for (const pad of state.pads) {
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 54) {
        kart.boost = Math.max(kart.boost, 1.15);
        kart.padTimer = 1.6;
        world.fx.boost(kart);
        if (kart.isPlayer) message('Boost pad!');
        break;
      }
    }
  }
}

function updateLap(kart) {
  const lap = Math.floor(kart.progress / SAMPLES) + 1;
  if (lap > kart.lap && lap <= state.totalLaps) {
    const lapTime = state.raceTime - kart.lapStart;
    if (kart.lap >= 1 && lapTime > 5) {
      kart.bestLap = kart.bestLap == null ? lapTime : Math.min(kart.bestLap, lapTime);
    }
    kart.lapStart = state.raceTime;
    kart.lap = lap;
    if (kart.isPlayer) {
      audio.lapSound();
      message(lap === state.totalLaps ? 'FINAL LAP!' : `Lap ${lap} — ${formatTime(lapTime)}`);
    }
  }
  if (!kart.finished && kart.progress >= state.totalLaps * SAMPLES) {
    kart.finished = true;
    kart.finishTime = state.raceTime;
    const lapTime = state.raceTime - kart.lapStart;
    if (lapTime > 5) kart.bestLap = kart.bestLap == null ? lapTime : Math.min(kart.bestLap, lapTime);
    if (kart.isPlayer) {
      audio.finishSound();
      message('FINISH!');
      state.finishDelay = 1.4;
    }
  }
}

function stepRace(dt) {
  state.raceTime += dt;
  for (const box of state.boxes) {
    if (!box.active) {
      box.timer -= dt;
      if (box.timer <= 0) box.active = true;
    }
  }
  for (const kart of state.racers) {
    let input;
    if (kart.isPlayer && !state.autopilot) {
      input = controls;
      if (consumeItemPress() && kart.item) {
        const note = useItem(kart, world);
        if (note) message(note);
      }
    } else {
      input = aiInput(kart, state.racers, dt);
      if (kart.item) {
        kart.itemTimer -= dt;
        if (kart.itemTimer <= 0) {
          useItem(kart, world);
          kart.itemTimer = 2.5 + Math.random() * 4;
        }
      }
    }
    if (kart.finished) input = { gas: true, brake: false, left: false, right: false, drift: false };
    stepKart(kart, input, dt, world);
    checkPickups(kart, dt);
    updateLap(kart);
  }
  collideKarts(state.racers, world);
  updateSeekers(state.seekers, dt, world);
  updateSlicks(state.slicks, dt, state.racers, world);
  rankRacers(state.racers);

  const player = state.racers[0];
  // Wrong-way warning when driving against the racing direction.
  const tangent = sampleAt(player.sample);
  const heading = Math.cos(player.angle) * tangent.tx + Math.sin(player.angle) * tangent.ty;
  if (!player.finished && player.speed > 130 && heading < -0.55) {
    message('WRONG WAY!');
    state.messageTimer = Math.max(state.messageTimer, 0.4);
  }
  if (player.finished && state.finishDelay > 0) {
    state.finishDelay -= dt;
    if (state.finishDelay <= 0) finishRace();
  }
}

// Player crossed the line: fast-forward the rivals so the classification is real.
function finishRace() {
  let guard = 0;
  while (state.racers.some((k) => !k.finished) && guard++ < 60 * 45) {
    const wasAutopilot = state.autopilot;
    state.autopilot = true;
    stepRace(1 / 60);
    state.autopilot = wasAutopilot;
    state.finishDelay = 0;
  }
  rankRacers(state.racers);
  state.phase = 'results';
  audio.stopMusic();
  audio.engineSound(0, false);
}

function updateParticles(dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92; p.vy *= 0.92;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
}

function updateCamera(dt) {
  const player = state.racers[0];
  let tx, ty;
  if (state.phase === 'title') {
    tx = 760 + Math.sin(state.time * 0.16) * 260;
    ty = 1330 + Math.cos(state.time * 0.11) * 90;
  } else {
    tx = player.x + player.vx * 0.34;
    ty = player.y + player.vy * 0.34;
  }
  const ease = Math.min(1, dt * (state.phase === 'title' ? 1.2 : 5));
  state.cam.x += (tx - state.cam.x) * ease;
  state.cam.y += (ty - state.cam.y) * ease;
  state.cam.x = Math.max(430, Math.min(2270, state.cam.x));
  state.cam.y = Math.max(330, Math.min(1420, state.cam.y));
}

let lastStamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastStamp) / 1000);
  lastStamp = now;
  state.time += dt;
  if (state.messageTimer > 0) state.messageTimer -= dt;
  updateParticles(dt);

  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const beepAt = Math.ceil(state.countdown);
    if (beepAt !== state.lastBeep && beepAt >= 0 && beepAt <= 3) {
      state.lastBeep = beepAt;
      audio.beep(beepAt === 0);
    }
    if (state.countdown <= -0.55) {
      state.phase = 'race';
      audio.startMusic();
    }
  } else if (state.phase === 'race') {
    // Fixed-step physics for stable handling at any refresh rate.
    let remaining = dt;
    while (remaining > 0) {
      const step = Math.min(1 / 120, remaining);
      stepRace(step);
      remaining -= step;
      if (state.phase !== 'race') break;
    }
  }
  updateCamera(dt);
  const player = state.racers[0];
  audio.engineSound(
    Math.min(1.3, Math.abs(player.speed) / 430 + (player.boost > 0 ? 0.25 : 0)),
    state.phase === 'race' || state.phase === 'countdown',
  );

  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'countdown') drawCountdown(ctx, state);
  else if (state.phase === 'paused') drawPaused(ctx, state);
  else if (state.phase === 'results') drawResults(ctx, state);
  else { drawWorld(ctx, state, state.cam); drawHud(ctx, state); }
}

initInput({
  onPause() {
    if (state.phase === 'race') state.phase = 'paused';
    else if (state.phase === 'paused') state.phase = 'race';
  },
  onRestart() {
    if (state.phase === 'race' || state.phase === 'paused' || state.phase === 'results') {
      startCountdown();
    }
  },
  onMute() {
    const muted = audio.setMuted(!audio.isMuted());
    message(muted ? 'Sound off' : 'Sound on');
    state.messageTimer = 1.2;
  },
  onConfirm() {
    audio.initAudio();
    if (state.phase === 'title' || state.phase === 'results') startCountdown();
  },
  onAnyInput() { audio.initAudio(); },
});

// Screenshot scenes: deterministic staged moments rendered by the real game.
// ?shot=grid|race|item|results&seed=1 — used for the entry screenshots.
function stageShot(kind) {
  resetRace();
  state.autopilot = true;
  if (kind === 'grid') {
    state.phase = 'countdown';
    state.countdown = 2.4;
    state.cam.x = 720;
    state.cam.y = 1345;
    return;
  }
  state.phase = 'race';
  const seconds = kind === 'race' ? 16 : kind === 'item' ? 34 : 150;
  for (let i = 0; i < seconds * 60; i++) {
    stepRace(1 / 60);
    if (state.phase !== 'race') break;
    if (kind !== 'results' && state.racers[0].finished) break;
  }
  const player = state.racers[0];
  if (kind === 'race') {
    player.item = 'chili';
    player.boost = Math.max(player.boost, 0.9);
    message('Drift boost!');
  } else if (kind === 'item') {
    player.item = 'firefly';
    player.shield = 6;
    const ahead = world.racerAhead(player) || state.racers[1];
    state.seekers.push({
      x: player.x + Math.cos(player.angle) * 150,
      y: player.y + Math.sin(player.angle) * 150,
      vx: Math.cos(player.angle) * 400, vy: Math.sin(player.angle) * 400,
      target: ahead, owner: player, age: 0,
    });
    state.slicks.push({ x: player.x - Math.cos(player.angle) * 90, y: player.y - Math.sin(player.angle) * 90, owner: player, age: 2 });
    message(`Firefly away — hunting ${ahead.name}!`);
  } else if (kind === 'results') {
    if (state.phase !== 'results') finishRace();
  }
  state.cam.x = player.x + player.vx * 0.3;
  state.cam.y = player.y + player.vy * 0.3;
  updateCamera(1);
  updateParticles(0.016);
}

resetRace();
const shot = params.get('shot');
if (shot) stageShot(shot);
window.__fireflyKart = { state, startCountdown, formatTime };
requestAnimationFrame(frame);
