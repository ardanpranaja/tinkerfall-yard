// main.js — boots Tinkerfall Yard: canvas sizing, the game loop, the HUD
// (toolbar, challenge buttons, score, messages) and the ?shot= staging hook.

import { createWorld, updateWorld, startChallenge, leaveChallenge, clearDynamic, quake } from './world.js';
import { createRenderer, renderFrame } from './render.js';
import { createTools } from './tools.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';
import { bindKeyboard } from './input.js';
import { TOOLBAR, CHALLENGES } from './materials.js';
import { WORLD_W, WORLD_H } from './world.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const state = createWorld();
const renderer = createRenderer(canvas);
const audio = createAudio();
const toolsApi = createTools(state, audio);

const view = { scale: 1, ox: 0, oy: 0 };

function fitView() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  // Reserve screen room for the HUD: the title row on top and the toolbar
  // plus controls at the bottom, so the yard's ground is never hidden
  // behind a button.
  const topReserve = 76;
  const bottomReserve = 168;
  const availH = Math.max(200, h - topReserve - bottomReserve);
  const scale = Math.min(w / WORLD_W, availH / WORLD_H);
  view.scale = scale;
  view.ox = (w - WORLD_W * scale) / 2;
  view.oy = topReserve + (availH - WORLD_H * scale) / 2;
  // Canvas backing store in CSS pixels; renderFrame sets its own transform.
  canvas.width = w;
  canvas.height = h;
}

window.addEventListener('resize', fitView);
fitView();

// ---- HUD: toolbar ----
const toolbarEl = document.getElementById('toolbar');
const toolButtons = {};
for (const tool of TOOLBAR) {
  const btn = document.createElement('button');
  btn.className = 'tool';
  btn.dataset.tool = tool.id;
  btn.title = tool.name + ' (' + tool.key + ') — ' + tool.hint;
  btn.innerHTML = '<span class="tool-name">' + tool.name + '</span><span class="tool-key">' + tool.key + '</span>';
  btn.addEventListener('click', () => {
    toolsApi.select(tool.id);
    refreshToolbar();
    audio.unlock();
  });
  toolbarEl.appendChild(btn);
  toolButtons[tool.id] = btn;
}

function refreshToolbar() {
  for (const id of Object.keys(toolButtons)) {
    toolButtons[id].classList.toggle('active', toolsApi.tools.current === id);
  }
  const current = TOOLBAR.find((t) => t.id === toolsApi.tools.current);
  document.getElementById('tool-hint').textContent = current ? current.name + ' — ' + current.hint : '';
}
refreshToolbar();

// ---- HUD: scoreboard elements (declared before any refresh call uses them) ----
const scoreEl = document.getElementById('score');
const partsEl = document.getElementById('parts');
const messageEl = document.getElementById('message');
const pauseBtn = document.getElementById('pause-btn');
const slowBtn = document.getElementById('slow-btn');
const clearBtn = document.getElementById('clear-btn');
const soundBtn = document.getElementById('sound-btn');
const helpBtn = document.getElementById('help-btn');
const helpPanel = document.getElementById('help');

function updateScoreboard() {
  scoreEl.textContent = 'Score ' + state.score + '  ·  ★ ' + state.stars;
  const budget = state.challenge ? ' / ' + state.challenge.budget + ' budget' : '';
  partsEl.textContent = 'Parts ' + state.partsUsed + budget;
}

// ---- HUD: challenges ----
const challengeEl = document.getElementById('challenges');
CHALLENGES.forEach((def, i) => {
  const btn = document.createElement('button');
  btn.className = 'challenge-btn';
  btn.textContent = '★ ' + def.name;
  btn.title = def.blurb + ' Budget: ' + def.budget + ' parts.';
  btn.addEventListener('click', () => {
    startChallenge(state, i);
    refreshChallenges();
    audio.unlock();
  });
  challengeEl.appendChild(btn);
});
const freeBtn = document.createElement('button');
freeBtn.className = 'challenge-btn free';
freeBtn.textContent = 'Free Play';
freeBtn.addEventListener('click', () => {
  leaveChallenge(state);
  refreshChallenges();
});
challengeEl.appendChild(freeBtn);

function refreshChallenges() {
  const buttons = challengeEl.querySelectorAll('.challenge-btn');
  buttons.forEach((b, i) => {
    b.classList.toggle('active', state.mode === 'challenge' && state.challengeIndex === i);
    if (b.classList.contains('free')) b.classList.toggle('active', state.mode === 'sandbox');
  });
  updateScoreboard();
}
refreshChallenges();

// ---- HUD: buttons, message ----

const ui = {
  refreshToolbar,
  setPaused(paused) {
    pauseBtn.textContent = paused ? '▶ Resume' : '⏸ Pause';
  },
  setSlowmo(slow) {
    slowBtn.classList.toggle('active', slow);
  },
  clearYard() {
    clearDynamic(state);
    state.partsUsed = 0;
    state.message = 'Yard cleared.';
    state.messageTimer = 2;
  },
  toggleHelp() {
    helpPanel.classList.toggle('open');
  },
};

pauseBtn.addEventListener('click', () => {
  state.paused = !state.paused;
  ui.setPaused(state.paused);
});
slowBtn.addEventListener('click', () => {
  state.slowmo = !state.slowmo;
  state.physics.timeScale = state.slowmo ? 0.35 : 1;
  ui.setSlowmo(state.slowmo);
});
clearBtn.addEventListener('click', () => ui.clearYard());
soundBtn.addEventListener('click', () => {
  const on = audio.toggle();
  soundBtn.textContent = on ? '🔊 Sound' : '🔇 Muted';
});
helpBtn.addEventListener('click', () => ui.toggleHelp());
document.getElementById('help-close').addEventListener('click', () => ui.toggleHelp());

bindKeyboard(state, toolsApi, ui);

// ---- Pointer wiring ----
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  toolsApi.pointerDown(e, canvas, view);
});
canvas.addEventListener('pointermove', (e) => toolsApi.pointerMove(e, canvas, view));
canvas.addEventListener('pointerup', (e) => toolsApi.pointerUp(e, canvas, view));
canvas.addEventListener('pointercancel', (e) => toolsApi.pointerUp(e, canvas, view));
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- Physics events -> sound ----
let lastImpactSound = 0;
state.physics.onJointBreak = () => audio.snap();
state.physics.onHardImpact = (a, b, contact, impact) => {
  const now = performance.now();
  if (now - lastImpactSound > 120) {
    lastImpactSound = now;
    audio.thud(impact);
  }
};
state.onEvent = (type) => {
  if (type === 'explosion') audio.pop();
  if (type === 'win') audio.win();
  if (type === 'crack') audio.crack();
  if (type === 'quake') audio.whoosh();
  updateScoreboard();
};

// ---- Staged screenshot scenes (?shot=) ----
const params = new URLSearchParams(window.location.search);
applyShot(state, toolsApi, params.get('shot'));
state.message = state.message || 'Free play — build anything, break everything.';
state.messageTimer = state.messageTimer || 3;
updateScoreboard();

// ---- Main loop ----
let last = performance.now();
let fpsFrames = 0;
let fpsTime = 0;
const fpsEl = document.getElementById('fps');

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.paused) {
    toolsApi.applyGrabSpring(dt);
    state.physics.step(dt);
    updateWorld(state, dt);
  }
  renderFrame(renderer, state, view);
  toolsApi.drawPreview(renderer.ctx, view);
  // HUD text.
  messageEl.textContent = state.messageTimer > 0 ? state.message : '';
  messageEl.style.opacity = state.messageTimer > 0 ? '1' : '0';
  statusEl.textContent =
    'Tinkerfall Yard. Score ' + state.score + '. ' +
    (state.challenge ? 'Challenge: ' + state.challenge.name + '. ' : 'Free play. ') +
    (state.messageTimer > 0 ? state.message : '');
  fpsFrames++;
  fpsTime += dt;
  if (fpsTime >= 1) {
    fpsEl.textContent = Math.round(fpsFrames / fpsTime) + ' fps';
    fpsFrames = 0;
    fpsTime = 0;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Expose a tiny debug handle for headless tests (no network, no cookies).
window.__tinkerfall = { state, toolsApi, WORLD_W, WORLD_H };
