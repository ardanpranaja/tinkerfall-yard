// world.js — the yard itself: ground, walls, spawning parts, the three
// challenges, scoring, and the powder-keg explosion. Keeps game state that
// main.js, tools.js and render.js all share.

import { PhysicsWorld, makeBody, makeJoint } from './physics.js';
import { MATERIALS, CHALLENGES } from './materials.js';

export const WORLD_W = 1280;
export const WORLD_H = 720;

export function createWorld() {
  const physics = new PhysicsWorld();
  const state = {
    physics,
    bodies: physics.bodies,
    joints: physics.joints,
    mode: 'sandbox', // 'sandbox' | 'challenge'
    challenge: null,
    challengeIndex: 0,
    partsUsed: 0,
    score: 0,
    stars: 0,
    message: '',
    messageTimer: 0,
    shake: 0,
    windGust: 0,
    windTimer: 0,
    time: 0,
    paused: false,
    slowmo: false,
    explosions: [],
    particles: [],
    cart: null,
    egg: null,
    star: null,
    flag: null,
    challengeWon: false,
    onEvent: null, // (type, detail) => void, wired to audio + HUD
  };
  buildStaticGround(state);
  return state;
}

function buildStaticGround(state) {
  const { physics } = state;
  // Floor in two halves with a canyon gap in the middle (bridge challenge).
  const floorL = makeBody({ shape: 'box', x: 250, y: 700, w: 500, h: 40, isStatic: true, material: 'stone', color: '#6a9e4f' });
  const floorR = makeBody({ shape: 'box', x: 1030, y: 700, w: 500, h: 40, isStatic: true, material: 'stone', color: '#6a9e4f' });
  const wallL = makeBody({ shape: 'box', x: -20, y: 360, w: 40, h: 760, isStatic: true, material: 'stone', color: '#6a9e4f' });
  const wallR = makeBody({ shape: 'box', x: 1300, y: 360, w: 40, h: 760, isStatic: true, material: 'stone', color: '#6a9e4f' });
  const ceiling = makeBody({ shape: 'box', x: 640, y: -20, w: 1320, h: 40, isStatic: true, material: 'stone', color: '#6a9e4f' });
  for (const b of [floorL, floorR, wallL, wallR, ceiling]) physics.addBody(b);
  state.ground = [floorL, floorR];
}

export function spawnPart(state, kind, x, y, opts = {}) {
  const mat = MATERIALS[kind] || MATERIALS.wood;
  const body = makeBody({
    shape: opts.shape || (kind === 'ball' || kind === 'wheel' || kind === 'balloon' ? 'circle' : 'box'),
    x,
    y,
    angle: opts.angle || 0,
    w: opts.w || (kind === 'beam' ? 140 : kind === 'plank' ? 120 : 46),
    h: opts.h || (kind === 'plank' || kind === 'beam' ? 14 : 46),
    r: opts.r || (kind === 'wheel' ? 26 : kind === 'balloon' ? 30 : 20),
    density: mat.density,
    restitution: mat.restitution,
    friction: mat.friction,
    color: mat.color,
    material: kind,
    label: mat.name,
  });
  // Balloons float: cancel most of gravity for them in the step loop.
  if (kind === 'balloon') body.userData = { lift: 1150 };
  state.physics.addBody(body);
  state.partsUsed++;
  return body;
}

export function removeBody(state, body) {
  if (!body || body.isStatic) return;
  state.physics.removeBody(body);
  burst(state, body.x, body.y, body.color, 10);
}

export function burst(state, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 220;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 60,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
      size: 2 + Math.random() * 4,
      color,
    });
  }
}

export function explodeKeg(state, keg) {
  const { physics } = state;
  state.explosions.push({ x: keg.x, y: keg.y, r: 10, maxR: 190, life: 0.35 });
  burst(state, keg.x, keg.y, '#ffb347', 26);
  burst(state, keg.x, keg.y, '#3d2b1f', 14);
  state.shake = Math.max(state.shake, 14);
  physics.removeBody(keg);
  for (const b of physics.bodies) {
    if (b.isStatic) continue;
    const dx = b.x - keg.x;
    const dy = b.y - keg.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist < 260) {
      const force = (1 - dist / 260) * 900;
      b.vx += (dx / dist) * force;
      b.vy += (dy / dist) * force - 120;
      b.angVel += (Math.random() - 0.5) * 6;
    }
  }
  if (state.onEvent) state.onEvent('explosion', { x: keg.x, y: keg.y });
}

export function startChallenge(state, index) {
  const def = CHALLENGES[index % CHALLENGES.length];
  state.mode = 'challenge';
  state.challengeIndex = index % CHALLENGES.length;
  state.challenge = def;
  state.challengeWon = false;
  state.partsUsed = 0;
  clearDynamic(state);
  state.message = def.name + ' — ' + def.blurb;
  state.messageTimer = 4;
  if (def.id === 'bridge') {
    // A cart waits on the left cliff; the player bridges the canyon.
    const cartBody = makeBody({ shape: 'box', x: 170, y: 640, w: 70, h: 34, density: 1.2, restitution: 0.1, friction: 0.5, color: '#e4572e', material: 'cart', label: 'Cart' });
    const wheelA = makeBody({ shape: 'circle', x: 148, y: 664, r: 14, density: 1.4, restitution: 0.3, friction: 1, color: '#3e4a5a', material: 'wheel', label: 'Wheel' });
    const wheelB = makeBody({ shape: 'circle', x: 192, y: 664, r: 14, density: 1.4, restitution: 0.3, friction: 1, color: '#3e4a5a', material: 'wheel', label: 'Wheel' });
    state.physics.addBody(cartBody);
    state.physics.addBody(wheelA);
    state.physics.addBody(wheelB);
    state.physics.addJoint(makeJoint('axle', cartBody, wheelA, { ax: -22, ay: 14, bx: 0, by: 0, motorSpeed: 0, motorTorque: 0 }));
    state.physics.addJoint(makeJoint('axle', cartBody, wheelB, { ax: 22, ay: 14, bx: 0, by: 0, motorSpeed: 0, motorTorque: 0 }));
    state.cart = cartBody;
    state.flag = { x: 1060, y: 660 };
    // The cart rolls on its own once the bridge holds: gentle motor.
    state.cartTimer = 0;
  }
  if (def.id === 'tower') {
    state.star = { x: 640, y: 96, r: 26, pulse: 0 };
    // A few starter crates so the player is not starting from bare ground.
    spawnPart(state, 'crate', 560, 655);
    spawnPart(state, 'crate', 720, 655);
  }
  if (def.id === 'egg') {
    const egg = makeBody({ shape: 'circle', x: 640, y: 120, r: 22, density: 0.9, restitution: 0.2, friction: 0.6, color: '#ffd94d', material: 'egg', label: 'Golden egg' });
    state.physics.addBody(egg);
    state.egg = egg;
    state.eggDropped = false;
    state.wreckingBall = null;
  }
  if (state.onEvent) state.onEvent('challenge', { id: def.id });
}

export function leaveChallenge(state) {
  state.mode = 'sandbox';
  state.challenge = null;
  state.cart = null;
  state.egg = null;
  state.star = null;
  state.flag = null;
  clearDynamic(state);
  state.message = 'Free play — build anything, break everything.';
  state.messageTimer = 3;
}

export function clearDynamic(state) {
  state.physics.clearDynamic();
  state.particles = [];
  state.explosions = [];
  state.cart = null;
  state.egg = null;
  state.star = null;
  state.flag = null;
}

export function fireCannon(state, x, y) {
  const ball = makeBody({
    shape: 'circle',
    x,
    y,
    r: 24,
    density: 4,
    restitution: 0.2,
    friction: 0.6,
    color: '#222b36',
    material: 'stone',
    label: 'Wrecking ball',
    vx: (640 - x) * 1.6,
    vy: -260,
  });
  state.physics.addBody(ball);
  state.shake = Math.max(state.shake, 6);
  if (state.onEvent) state.onEvent('cannon', { x, y });
  return ball;
}

export function quake(state) {
  state.shake = 22;
  for (const b of state.physics.bodies) {
    if (b.isStatic) continue;
    b.vx += (Math.random() - 0.5) * 320;
    b.vy -= Math.random() * 120;
    b.angVel += (Math.random() - 0.5) * 4;
    b.isSleeping = false;
  }
  if (state.onEvent) state.onEvent('quake', {});
}

export function checkChallenge(state) {
  if (state.mode !== 'challenge' || !state.challenge || state.challengeWon) return;
  const def = state.challenge;
  if (def.id === 'bridge' && state.cart) {
    // Drive the cart slowly once the player has placed parts.
    state.cartTimer = (state.cartTimer || 0) + 1 / 60;
    if (state.cartTimer > 1.5 && state.partsUsed >= 2) {
      for (const j of state.physics.joints) {
        if (j.kind === 'axle' && j.a === state.cart) j.motorSpeed = 2.2;
      }
    }
    if (state.cart.x > 1000 && Math.abs(state.cart.y - 660) < 60) {
      winChallenge(state, 'The cart crossed! Bridge held.');
    }
  }
  if (def.id === 'tower' && state.star) {
    // Win when any dynamic body touches the star zone.
    for (const b of state.physics.bodies) {
      if (b.isStatic) continue;
      if (Math.hypot(b.x - state.star.x, b.y - state.star.y) < 70) {
        winChallenge(state, 'Tower touched the star!');
        break;
      }
    }
  }
  if (def.id === 'egg' && state.egg) {
    // Drop the wrecking ball once the player has built a cushion.
    if (!state.eggDropped && state.partsUsed >= 3) {
      state.eggDropped = true;
      state.wreckingBall = fireCannon(state, 640, 60);
      state.message = 'Wrecking ball incoming — did the egg survive?';
      state.messageTimer = 3;
    }
    if (state.eggDropped && state.wreckingBall) {
      const settled = Math.hypot(state.wreckingBall.vx, state.wreckingBall.vy) < 12;
      const eggAlive = state.physics.bodies.includes(state.egg);
      if (settled && eggAlive && state.egg.y > 600) {
        winChallenge(state, 'The egg survived the wrecking ball!');
      }
      if (!eggAlive) {
        state.message = 'The egg cracked. Rebuild and try again.';
        state.messageTimer = 3;
        state.eggDropped = false;
        state.egg = null;
      }
    }
  }
}

function winChallenge(state, text) {
  state.challengeWon = true;
  const budget = state.challenge.budget;
  const used = state.partsUsed;
  const underBudget = used <= budget ? 1 : 0;
  const gained = 100 + underBudget * 50;
  state.score += gained;
  state.stars += 1;
  state.message = text + '  +' + gained + ' pts' + (underBudget ? ' (under budget!)' : '');
  state.messageTimer = 5;
  burst(state, 640, 300, '#ffd94d', 40);
  if (state.onEvent) state.onEvent('win', { score: gained });
}

export function updateWorld(state, dt) {
  state.time += dt;
  if (state.messageTimer > 0) state.messageTimer -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
  if (state.windTimer > 0) {
    state.windTimer -= dt;
    state.physics.wind = state.windGust;
    if (state.windTimer <= 0) state.physics.wind = 0;
  }
  // Balloons rise gently.
  for (const b of state.physics.bodies) {
    if (b.userData && b.userData.lift) {
      b.vy -= b.userData.lift * dt * 0.16;
      b.vy = Math.max(b.vy, -90);
    }
  }
  // Kegs pop when they take a hard hit.
  for (const b of [...state.physics.bodies]) {
    if (b.material === 'keg' && b.contacts > 0) {
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > 420) explodeKeg(state, b);
    }
    if (b.material === 'egg' && b.contacts > 0) {
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > 520) {
        state.physics.removeBody(b);
        burst(state, b.x, b.y, '#ffd94d', 24);
        if (state.onEvent) state.onEvent('crack', { x: b.x, y: b.y });
      }
    }
  }
  // Particles.
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const e of state.explosions) {
    e.life -= dt;
    e.r += (e.maxR - e.r) * dt * 12;
  }
  state.explosions = state.explosions.filter((e) => e.life > 0);
  if (state.star) state.star.pulse += dt;
  checkChallenge(state);
}
