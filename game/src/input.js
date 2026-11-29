// input.js — keyboard shortcuts for Tinkerfall Yard. Number keys pick a
// build tool, letters pick the rest, Space pauses, S toggles slow motion,
// C clears the yard, H hides the help panel.

import { TOOLBAR } from './materials.js';

export function bindKeyboard(state, toolsApi, ui) {
  const byKey = {};
  for (const t of TOOLBAR) byKey[t.key.toLowerCase()] = t.id;

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const key = e.key.toLowerCase();
    if (byKey[key]) {
      toolsApi.select(byKey[key]);
      ui.refreshToolbar();
      e.preventDefault();
      return;
    }
    if (key === ' ') {
      state.paused = !state.paused;
      ui.setPaused(state.paused);
      e.preventDefault();
    } else if (key === 's') {
      state.slowmo = !state.slowmo;
      state.physics.timeScale = state.slowmo ? 0.35 : 1;
      ui.setSlowmo(state.slowmo);
    } else if (key === 'c') {
      ui.clearYard();
    } else if (key === 'h') {
      ui.toggleHelp();
    } else if (key === 'escape') {
      toolsApi.select('grab');
      ui.refreshToolbar();
    }
  });
}
