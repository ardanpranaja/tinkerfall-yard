// render.js — draws the yard on a 2D canvas: sky, clouds, ground, every
// body with its material look, ropes and springs, particles, explosions,
// and the challenge markers (flag, star, egg glow).

import { PALETTE } from './materials.js';
import { WORLD_W, WORLD_H } from './world.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const clouds = [];
  for (let i = 0; i < 6; i++) {
    clouds.push({
      x: Math.random() * WORLD_W,
      y: 40 + Math.random() * 140,
      s: 0.6 + Math.random() * 0.9,
      speed: 6 + Math.random() * 10,
    });
  }
  return { canvas, ctx, clouds };
}

function drawCloud(ctx, c, t) {
  ctx.fillStyle = PALETTE.cloud;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, 46 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
  ctx.ellipse(c.x - 26 * c.s, c.y + 6 * c.s, 28 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
  ctx.ellipse(c.x + 28 * c.s, c.y + 6 * c.s, 30 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawBody(ctx, b, t) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.shape === 'circle') {
    if (b.material === 'balloon') {
      // Balloon envelope + string.
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, b.r, b.r * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = b.color === '#f2a7c3' ? '#c96a92' : '#333';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(-b.r * 0.35, -b.r * 0.5, b.r * 0.22, b.r * 0.32, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5a4632';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, b.r * 1.1);
      ctx.quadraticCurveTo(6, b.r * 1.6, -2, b.r * 2.1);
      ctx.stroke();
    } else if (b.material === 'egg') {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, b.r * 0.85, b.r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b8860b';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.ellipse(-6, -8, 5, 7, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Wheel / ball: filled disc, hub, spokes so spin is visible.
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (b.r - 3), Math.sin(a) * (b.r - 3));
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(3, b.r * 0.22), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const w = b.w;
    const h = b.h;
    // Body face with a wood-grain / rivet texture per material.
    ctx.fillStyle = b.color;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    if (b.material === 'wood' || b.material === 'plank' || b.material === 'beam') {
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 4, 0);
      ctx.lineTo(w / 2 - 4, 0);
      ctx.stroke();
    }
    if (b.material === 'steel' || b.material === 'beam') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (const rx of [-w / 2 + 8, w / 2 - 8]) {
        ctx.beginPath();
        ctx.arc(rx, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (b.material === 'crate') {
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h / 2);
      ctx.lineTo(w / 2, h / 2);
      ctx.moveTo(w / 2, -h / 2);
      ctx.lineTo(-w / 2, h / 2);
      ctx.stroke();
    }
    if (b.material === 'keg' || b.material === 'tnt') {
      ctx.fillStyle = '#f5d76e';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('POWDER', 0, -2);
      ctx.fillStyle = '#8a6a44';
      ctx.fillRect(-w / 2, -h / 2 + 6, w, 4);
      ctx.fillRect(-w / 2, h / 2 - 10, w, 4);
    }
    if (b.material === 'cart') {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CART', 0, 0);
    }
  }
  ctx.restore();
}

function drawJoint(ctx, j) {
  if (j.broken) return;
  const a = j.a;
  const b = j.b;
  const pa = { x: a.x + (j.ax * Math.cos(a.angle) - j.ay * Math.sin(a.angle)), y: a.y + (j.ax * Math.sin(a.angle) + j.ay * Math.cos(a.angle)) };
  const pb = { x: b.x + (j.bx * Math.cos(b.angle) - j.by * Math.sin(b.angle)), y: b.y + (j.bx * Math.sin(b.angle) + j.by * Math.cos(b.angle)) };
  if (j.kind === 'rope') {
    ctx.strokeStyle = '#7a5a33';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    const sag = Math.max(0, Math.hypot(pb.x - pa.x, pb.y - pa.y) * 0.04);
    ctx.quadraticCurveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 + sag, pb.x, pb.y);
    ctx.stroke();
  } else if (j.kind === 'spring') {
    ctx.strokeStyle = '#2e86c1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const segments = 8;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const x = pa.x + (pb.x - pa.x) * t;
      const y = pa.y + (pb.y - pa.y) * t + (i % 2 === 0 ? 0 : 7) * Math.sin(t * Math.PI);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else if (j.kind === 'weld') {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(pa.x, pa.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a6a1d';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

export function renderFrame(renderer, state, view) {
  const { ctx, canvas } = renderer;
  const t = state.time;
  const scale = view.scale;
  const ox = view.ox;
  const oy = view.oy;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  // Camera shake.
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  ctx.setTransform(scale, 0, 0, scale, ox + shakeX * scale, oy + shakeY * scale);

  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(-40, -40, WORLD_W + 80, WORLD_H + 80);
  // Sun.
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(1080, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,217,77,0.35)';
  ctx.beginPath();
  ctx.arc(1080, 90, 58, 0, Math.PI * 2);
  ctx.fill();
  // Clouds drift.
  for (const c of renderer.clouds) {
    const cx = ((c.x + t * c.speed) % (WORLD_W + 200)) - 100;
    drawCloud(ctx, { ...c, x: cx }, t);
  }
  // Distant hills.
  ctx.fillStyle = '#a8cf8e';
  ctx.beginPath();
  ctx.moveTo(-40, 680);
  ctx.quadraticCurveTo(300, 560, 640, 668);
  ctx.quadraticCurveTo(980, 580, 1320, 676);
  ctx.lineTo(1320, 720);
  ctx.lineTo(-40, 720);
  ctx.closePath();
  ctx.fill();

  // Challenge markers.
  if (state.flag) {
    ctx.strokeStyle = '#2c3e50';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(state.flag.x, state.flag.y);
    ctx.lineTo(state.flag.x, state.flag.y - 64);
    ctx.stroke();
    ctx.fillStyle = '#27ae60';
    ctx.beginPath();
    ctx.moveTo(state.flag.x, state.flag.y - 64);
    ctx.lineTo(state.flag.x + 42, state.flag.y - 52);
    ctx.lineTo(state.flag.x, state.flag.y - 40);
    ctx.closePath();
    ctx.fill();
  }
  if (state.star) {
    const pulse = 1 + Math.sin(state.star.pulse * 4) * 0.12;
    ctx.save();
    ctx.translate(state.star.x, state.star.y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 26 : 11;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Ground bodies (static) with grass tops.
  for (const b of state.physics.bodies) {
    if (!b.isStatic) continue;
    ctx.fillStyle = PALETTE.dirt;
    ctx.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, 12);
    ctx.fillStyle = PALETTE.groundDark;
    for (let gx = b.x - b.w / 2 + 8; gx < b.x + b.w / 2; gx += 18) {
      ctx.beginPath();
      ctx.moveTo(gx, b.y - b.h / 2);
      ctx.lineTo(gx + 4, b.y - b.h / 2 - 7);
      ctx.lineTo(gx + 8, b.y - b.h / 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Joints under bodies so ropes read as attached.
  for (const j of state.physics.joints) drawJoint(ctx, j);
  // Dynamic bodies.
  for (const b of state.physics.bodies) {
    if (b.isStatic) continue;
    drawBody(ctx, b, t);
    // Stress flash: a body under heavy joint load glows red at the edges.
    if (b.stress > 1800) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.strokeStyle = `rgba(255,60,30,${Math.min(0.8, b.stress / 4000)})`;
      ctx.lineWidth = 3;
      if (b.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 2, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeRect(-b.w / 2 - 2, -b.h / 2 - 2, b.w + 4, b.h + 4);
      }
      ctx.restore();
    }
  }
  // Explosions.
  for (const e of state.explosions) {
    ctx.fillStyle = `rgba(255,150,40,${Math.max(0, e.life / 0.35)})`;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,220,120,${Math.max(0, e.life / 0.35)})`;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  // Particles.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
