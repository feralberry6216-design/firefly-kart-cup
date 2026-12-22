// Item roulette and effects. Trailing racers draw stronger comebacks:
// the homing firefly and chili pepper favour the back of the pack.
export const ITEMS = {
  chili: { name: 'Chili Boost', icon: '🌶', color: '#e63b2e', blurb: 'A fiery burst of speed' },
  bubble: { name: 'Soap Bubble', icon: '🫧', color: '#57c7e8', blurb: 'Blocks one hit' },
  oil: { name: 'Oil Slick', icon: '🛢', color: '#3a3f4a', blurb: 'Drop it behind you' },
  firefly: { name: 'Homing Firefly', icon: '✨', color: '#ffd94d', blurb: 'Seeks the kart ahead' },
  magnet: { name: 'Magnet Star', icon: '🧲', color: '#b06ee8', blurb: 'Pulls you toward the leader' },
};

export function rollItem(place, fieldSize, rand = Math.random) {
  const backness = fieldSize > 1 ? (place - 1) / (fieldSize - 1) : 0; // 0 leader, 1 last
  const weights = [
    ['oil', 26 - backness * 14],
    ['bubble', 24 - backness * 6],
    ['chili', 22 + backness * 16],
    ['firefly', 10 + backness * 26],
    ['magnet', 4 + backness * 22],
  ];
  let total = weights.reduce((sum, [, w]) => sum + w, 0);
  let roll = rand() * total;
  for (const [id, w] of weights) {
    roll -= w;
    if (roll <= 0) return id;
  }
  return 'chili';
}

// Apply an item for `kart`. `world` exposes racers, slicks, seekers and fx hooks.
// Returns a short message for the HUD when the player uses one.
export function useItem(kart, world) {
  const id = kart.item;
  if (!id) return null;
  kart.item = null;
  kart.roulette = 0;
  if (id === 'chili') {
    kart.boost = Math.max(kart.boost, 1.6);
    world.fx.boost(kart);
    return 'Chili Boost!';
  }
  if (id === 'bubble') {
    kart.shield = 9;
    world.fx.shield(kart);
    return 'Soap Bubble up!';
  }
  if (id === 'oil') {
    world.slicks.push({
      x: kart.x - Math.cos(kart.angle) * 44,
      y: kart.y - Math.sin(kart.angle) * 44,
      owner: kart, age: 0,
    });
    return 'Oil slick dropped!';
  }
  if (id === 'firefly') {
    const target = world.racerAhead(kart);
    if (target) {
      world.seekers.push({
        x: kart.x, y: kart.y, vx: Math.cos(kart.angle) * 260,
        vy: Math.sin(kart.angle) * 260, target, owner: kart, age: 0,
      });
      world.fx.firefly(kart);
      return `Firefly away — hunting ${target.name}!`;
    }
    kart.boost = Math.max(kart.boost, 1.2);
    return 'No one ahead — firefly boosts you!';
  }
  if (id === 'magnet') {
    kart.magnet = 3.2;
    kart.boost = Math.max(kart.boost, 1.1);
    world.fx.magnet(kart);
    return 'Magnet Star — reeling in the pack!';
  }
  return null;
}

// One hit lands: a bubble pops instead, otherwise the kart spins exactly once.
export function applyHit(kart, world, sourceName) {
  if (kart.spin > 0 || kart.finished) return false;
  if (kart.shield > 0) {
    kart.shield = 0;
    world.fx.shieldPop(kart);
    if (kart.isPlayer) world.message('Bubble saved you!');
    return false;
  }
  kart.spin = 1.15;
  kart.boost = 0;
  kart.magnet = 0;
  world.fx.spin(kart);
  if (kart.isPlayer) world.message(sourceName ? `${sourceName} spun you out!` : 'You spun out!');
  return true;
}

export function updateSeekers(seekers, dt, world) {
  for (let i = seekers.length - 1; i >= 0; i--) {
    const s = seekers[i];
    s.age += dt;
    const target = s.target;
    if (s.age > 7 || target.finished) { seekers.splice(i, 1); continue; }
    const dx = target.x - s.x, dy = target.y - s.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = 520;
    const steer = 3.4 * dt;
    s.vx += (dx / dist * speed - s.vx) * Math.min(1, steer);
    s.vy += (dy / dist * speed - s.vy) * Math.min(1, steer);
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (dist < 34) {
      applyHit(target, world, s.owner.name);
      seekers.splice(i, 1);
    }
  }
}

export function updateSlicks(slicks, dt, racers, world) {
  for (let i = slicks.length - 1; i >= 0; i--) {
    const slick = slicks[i];
    slick.age += dt;
    if (slick.age > 26) { slicks.splice(i, 1); continue; }
    if (slick.age < 0.8) continue; // the dropper gets a moment to clear it
    for (const kart of racers) {
      if (kart === slick.owner && slick.age < 3) continue;
      if (Math.hypot(kart.x - slick.x, kart.y - slick.y) < 30) {
        if (applyHit(kart, world, slick.owner.name)) slicks.splice(i, 1);
        break;
      }
    }
  }
}
