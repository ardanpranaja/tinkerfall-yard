// materials.js — every buildable part in Tinkerfall Yard: its look, its
// density and bounciness, and the palette the toolbar shows. All original.

export const MATERIALS = {
  wood: {
    name: 'Wood plank',
    color: '#c98f4e',
    edge: '#8a5f2c',
    density: 1.0,
    restitution: 0.1,
    friction: 0.7,
    breakForce: 2600,
  },
  steel: {
    name: 'Steel beam',
    color: '#8fa3b8',
    edge: '#5a6b7d',
    density: 2.6,
    restitution: 0.05,
    friction: 0.45,
    breakForce: 9000,
  },
  rubber: {
    name: 'Bouncy ball',
    color: '#e4572e',
    edge: '#9c3315',
    density: 0.7,
    restitution: 0.85,
    friction: 0.9,
    breakForce: Infinity,
  },
  stone: {
    name: 'Stone block',
    color: '#9b9186',
    edge: '#6d655b',
    density: 3.2,
    restitution: 0.02,
    friction: 0.9,
    breakForce: Infinity,
  },
  balloon: {
    name: 'Balloon',
    color: '#f2a7c3',
    edge: '#c96a92',
    density: -0.9, // negative density: it floats up
    restitution: 0.4,
    friction: 0.4,
    breakForce: 700,
  },
  crate: {
    name: 'Crate',
    color: '#d9a441',
    edge: '#8f6a1d',
    density: 0.8,
    restitution: 0.1,
    friction: 0.8,
    breakForce: 1500,
  },
  tnt: {
    name: 'Powder keg',
    color: '#3d2b1f',
    edge: '#1d130c',
    density: 1.2,
    restitution: 0.05,
    friction: 0.7,
    breakForce: 500,
  },
  wheel: {
    name: 'Wheel',
    color: '#3e4a5a',
    edge: '#222b36',
    density: 1.4,
    restitution: 0.3,
    friction: 1.0,
    breakForce: Infinity,
  },
};

// The build toolbar, in the order it appears on screen.
export const TOOLBAR = [
  { id: 'grab', name: 'Grab', key: '1', hint: 'Drag parts, fling them' },
  { id: 'plank', name: 'Plank', key: '2', hint: 'Drag to size a wood plank' },
  { id: 'beam', name: 'Beam', key: '3', hint: 'Drag to size a steel beam' },
  { id: 'ball', name: 'Ball', key: '4', hint: 'Click to drop a bouncy ball' },
  { id: 'wheel', name: 'Wheel', key: '5', hint: 'Click to drop a wheel' },
  { id: 'crate', name: 'Crate', key: '6', hint: 'Click to drop a crate' },
  { id: 'stone', name: 'Stone', key: '7', hint: 'Click to drop a stone block' },
  { id: 'balloon', name: 'Balloon', key: '8', hint: 'Click to float a balloon' },
  { id: 'keg', name: 'Powder keg', key: '9', hint: 'Click to place a keg — it pops on hard hits' },
  { id: 'rope', name: 'Rope', key: 'R', hint: 'Drag between two parts to tie them' },
  { id: 'spring', name: 'Spring', key: 'T', hint: 'Drag between two parts for a spring' },
  { id: 'weld', name: 'Weld', key: 'W', hint: 'Click two parts to weld them solid' },
  { id: 'motor', name: 'Motor wheel', key: 'M', hint: 'Click a wheel to spin it' },
  { id: 'erase', name: 'Erase', key: 'X', hint: 'Click a part to remove it' },
  { id: 'wind', name: 'Wind', key: 'G', hint: 'Hold and drag to blow a gust' },
  { id: 'quake', name: 'Quake', key: 'Q', hint: 'Shake the whole yard' },
  { id: 'cannon', name: 'Cannon', key: 'C', hint: 'Click to fire a wrecking ball' },
];

export const PALETTE = {
  skyTop: '#7ec8f2',
  skyBottom: '#e8f4fb',
  sun: '#ffd94d',
  ground: '#6a9e4f',
  groundDark: '#4c7a35',
  dirt: '#8a6a44',
  cloud: '#ffffff',
  hud: '#1f2a37',
  accent: '#ff8c1a',
};

// Challenge definitions: each one is a goal beyond free play.
export const CHALLENGES = [
  {
    id: 'bridge',
    name: 'Bridge the Gap',
    blurb: 'Span the canyon and roll the cart to the green flag.',
    target: { x: 1010, y: 300 },
    budget: 12,
    par: 'Use planks and beams. Welds hold, ropes sag — mix them.',
  },
  {
    id: 'tower',
    name: 'Tower to the Star',
    blurb: 'Build a tower tall enough to touch the star.',
    target: { x: 640, y: 96 },
    budget: 16,
    par: 'Wide base, light top. Balloons lift, stone anchors.',
  },
  {
    id: 'egg',
    name: 'Protect the Egg',
    blurb: 'Cushion the golden egg, then drop the wrecking ball.',
    target: { x: 640, y: 560 },
    budget: 10,
    par: 'Crates and springs absorb the hit. Kegs do not.',
  },
];
