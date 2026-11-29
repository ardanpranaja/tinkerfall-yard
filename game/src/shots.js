// shots.js — builds a staged scene from the URL (?shot=cover|build|crash)
// so screenshots are real renders of this game's own code, with parts
// already in motion. The starter kit used the same ?shot= pattern.

import { spawnPart, startChallenge, fireCannon } from './world.js';
import { makeJoint } from './physics.js';

export function applyShot(state, toolsApi, shot) {
  if (!shot) return;
  if (shot === 'cover') {
    // A busy yard: a tower mid-build, a bridge, balls rolling, a balloon.
    startChallenge(state, 0);
    const plank = (x, y, angle) => spawnPart(state, 'plank', x, y, { angle: angle || 0 });
    plank(560, 620, 0.1);
    plank(640, 600, -0.08);
    plank(720, 620, 0.05);
    plank(600, 560, 0.35);
    plank(690, 555, -0.3);
    plank(645, 520, 0);
    spawnPart(state, 'beam', 820, 600, { angle: 0.12 });
    spawnPart(state, 'beam', 900, 620, { angle: -0.1 });
    spawnPart(state, 'ball', 300, 420);
    spawnPart(state, 'ball', 380, 300);
    spawnPart(state, 'wheel', 950, 500);
    spawnPart(state, 'crate', 250, 620);
    spawnPart(state, 'crate', 250, 575);
    spawnPart(state, 'balloon', 1050, 300);
    spawnPart(state, 'balloon', 180, 220);
    spawnPart(state, 'keg', 480, 640);
    state.message = 'Tinkerfall Yard — build, break, rebuild.';
    state.messageTimer = 99;
  } else if (shot === 'build') {
    // Bridge challenge mid-construction: planks spanning the canyon.
    startChallenge(state, 0);
    const plank = (x, y, angle) => spawnPart(state, 'plank', x, y, { angle: angle || 0 });
    const p1 = plank(520, 640, 0.05);
    const p2 = plank(620, 640, -0.04);
    const p3 = plank(720, 645, 0.08);
    const p4 = plank(810, 650, -0.06);
    const p5 = plank(900, 655, 0.04);
    // Weld the first two planks together so the bridge reads as built.
    const j1 = makeJoint('weld', p1, p2, { ax: 55, ay: 0, bx: -55, by: 0, breakForce: 9000 });
    const j2 = makeJoint('weld', p3, p4, { ax: 55, ay: 0, bx: -55, by: 0, breakForce: 9000 });
    state.physics.addJoint(j1);
    state.physics.addJoint(j2);
    spawnPart(state, 'crate', 420, 620);
    spawnPart(state, 'ball', 350, 500);
    spawnPart(state, 'balloon', 1100, 240);
    state.message = 'Bridge the Gap — span the canyon, roll the cart home.';
    state.messageTimer = 99;
  } else if (shot === 'crash') {
    // Tower challenge with a wrecking ball mid-flight and kegs about to pop.
    startChallenge(state, 1);
    const crate = (x, y) => spawnPart(state, 'crate', x, y);
    crate(600, 655);
    crate(680, 655);
    crate(640, 610);
    crate(600, 565);
    crate(680, 565);
    crate(640, 520);
    spawnPart(state, 'plank', 640, 480, 0.02);
    spawnPart(state, 'keg', 560, 655);
    spawnPart(state, 'keg', 730, 655);
    spawnPart(state, 'balloon', 880, 300);
    fireCannon(state, 180, 200);
    state.message = 'Tower to the Star — build high, survive the wrecking ball.';
    state.messageTimer = 99;
  } else if (shot === 'egg') {
    // Protect-the-egg challenge: cushion built, wrecking ball falling.
    startChallenge(state, 2);
    spawnPart(state, 'crate', 600, 655);
    spawnPart(state, 'crate', 680, 655);
    spawnPart(state, 'plank', 640, 620, 0);
    spawnPart(state, 'crate', 640, 575);
    spawnPart(state, 'ball', 300, 400);
    spawnPart(state, 'balloon', 200, 250);
    state.message = 'Protect the Egg — cushion it before the ball drops.';
    state.messageTimer = 99;
  }
}
