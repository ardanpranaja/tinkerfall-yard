// tools.js — every toolbar tool: how the pointer grabs, sizes, ties, welds,
// erases, blows wind, shakes the yard and fires the cannon. Also keyboard
// shortcuts and the drag-preview the canvas draws while sizing a part.

import { makeJoint, worldPoint } from './physics.js';
import { spawnPart, removeBody, fireCannon, quake } from './world.js';
import { WORLD_W, WORLD_H } from './world.js';

export function createTools(state, audio) {
  const tools = {
    current: 'grab',
    dragStart: null,
    dragCurrent: null,
    dragBody: null,
    grabJoint: null,
    grabPoint: null,
    ropeStart: null,
    weldFirst: null,
    windStart: null,
    hoverBody: null,
  };

  function toWorld(clientX, clientY, canvas, view) {
    const rect = canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * (canvas.width / rect.width);
    const py = (clientY - rect.top) * (canvas.height / rect.height);
    return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
  }

  function bodyAt(x, y) {
    let best = null;
    let bestDepth = -Infinity;
    for (const b of state.physics.bodies) {
      if (b.isStatic) continue;
      let inside = false;
      if (b.shape === 'circle') {
        inside = Math.hypot(x - b.x, y - b.y) <= b.r;
      } else {
        const local = {
          x: (x - b.x) * Math.cos(-b.angle) - (y - b.y) * Math.sin(-b.angle),
          y: (x - b.x) * Math.sin(-b.angle) + (y - b.y) * Math.cos(-b.angle),
        };
        inside = Math.abs(local.x) <= b.w / 2 && Math.abs(local.y) <= b.h / 2;
      }
      if (inside) {
        // Prefer the topmost (latest spawned) body.
        best = b;
        bestDepth = b.id;
      }
    }
    return best;
  }

  function localAnchor(body, wx, wy) {
    const dx = wx - body.x;
    const dy = wy - body.y;
    const c = Math.cos(-body.angle);
    const s = Math.sin(-body.angle);
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  }

  function pointerDown(e, canvas, view) {
    audio.unlock();
    const p = toWorld(e.clientX, e.clientY, canvas, view);
    const tool = tools.current;
    if (tool === 'grab') {
      const b = bodyAt(p.x, p.y);
      if (b) {
        tools.dragBody = b;
        tools.grabPoint = p;
        b.isSleeping = false;
        const anchor = localAnchor(b, p.x, p.y);
        // A stiff spring from the cursor to the grabbed point.
        tools.grabJoint = {
          kind: 'grab',
          body: b,
          ax: anchor.x,
          ay: anchor.y,
          px: p.x,
          py: p.y,
        };
      }
    } else if (tool === 'plank' || tool === 'beam') {
      tools.dragStart = p;
      tools.dragCurrent = p;
    } else if (tool === 'ball' || tool === 'wheel' || tool === 'crate' || tool === 'stone' || tool === 'balloon' || tool === 'keg') {
      const kind = tool === 'stone' ? 'stone' : tool;
      const body = spawnPart(state, kind, p.x, p.y);
      audio.place();
      state.message = '';
    } else if (tool === 'rope' || tool === 'spring') {
      const b = bodyAt(p.x, p.y);
      if (b) tools.ropeStart = { body: b, point: p, anchor: localAnchor(b, p.x, p.y) };
    } else if (tool === 'weld') {
      const b = bodyAt(p.x, p.y);
      if (b) {
        if (!tools.weldFirst) {
          tools.weldFirst = b;
          state.message = 'Weld: now click the second part.';
          state.messageTimer = 2;
        } else if (tools.weldFirst !== b) {
          const a = tools.weldFirst;
          const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          const ja = localAnchor(a, mid.x, mid.y);
          const jb = localAnchor(b, mid.x, mid.y);
          const mat = a.material === 'steel' || b.material === 'steel' ? 9000 : 2600;
          state.physics.addJoint(makeJoint('weld', a, b, { ax: ja.x, ay: ja.y, bx: jb.x, by: jb.y, breakForce: mat }));
          audio.snap();
          state.message = '';
          tools.weldFirst = null;
        }
      }
    } else if (tool === 'motor') {
      const b = bodyAt(p.x, p.y);
      if (b && b.shape === 'circle') {
        // Find the axle holding this wheel, or spin it free.
        let found = false;
        for (const j of state.physics.joints) {
          if (j.kind === 'axle' && (j.b === b || j.a === b)) {
            j.motorSpeed = j.motorSpeed === 0 ? 6 : 0;
            j.motorTorque = 900;
            found = true;
          }
        }
        if (!found) b.angVel += 8;
        audio.place();
      }
    } else if (tool === 'erase') {
      const b = bodyAt(p.x, p.y);
      if (b) {
        removeBody(state, b);
        audio.snap();
      }
    } else if (tool === 'wind') {
      tools.windStart = p;
    } else if (tool === 'quake') {
      quake(state);
      audio.whoosh();
    } else if (tool === 'cannon') {
      fireCannon(state, p.x, p.y);
      audio.pop();
    }
  }

  function pointerMove(e, canvas, view) {
    const p = toWorld(e.clientX, e.clientY, canvas, view);
    tools.hoverBody = bodyAt(p.x, p.y);
    if (tools.dragStart) tools.dragCurrent = p;
    if (tools.grabJoint) {
      tools.grabJoint.px = p.x;
      tools.grabJoint.py = p.y;
    }
    if (tools.windStart) {
      const dx = p.x - tools.windStart.x;
      state.physics.wind = Math.max(-700, Math.min(700, dx * 2.2));
      state.windGust = state.physics.wind;
      state.windTimer = 0.4;
    }
  }

  function pointerUp(e, canvas, view) {
    const p = toWorld(e.clientX, e.clientY, canvas, view);
    if (tools.dragStart) {
      const a = tools.dragStart;
      const dx = p.x - a.x;
      const dy = p.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len > 24) {
        const angle = Math.atan2(dy, dx);
        const kind = tools.current === 'beam' ? 'beam' : 'plank';
        const w = Math.max(40, Math.min(320, len));
        const body = spawnPart(state, kind, (a.x + p.x) / 2, (a.y + p.y) / 2, {
          shape: 'box',
          w,
          h: kind === 'beam' ? 16 : 14,
          angle,
        });
        audio.place();
      }
      tools.dragStart = null;
      tools.dragCurrent = null;
    }
    if (tools.ropeStart) {
      const b = bodyAt(p.x, p.y);
      if (b && b !== tools.ropeStart.body) {
        const start = tools.ropeStart;
        const endAnchor = localAnchor(b, p.x, p.y);
        const rest = Math.hypot(p.x - start.point.x, p.y - start.point.y);
        const kind = tools.current === 'spring' ? 'spring' : 'rope';
        state.physics.addJoint(
          makeJoint(kind, start.body, b, {
            ax: start.anchor.x,
            ay: start.anchor.y,
            bx: endAnchor.x,
            by: endAnchor.y,
            restLength: kind === 'spring' ? rest * 0.9 : rest,
            stiffness: kind === 'spring' ? 0.55 : 1,
            damping: 0.35,
            breakForce: kind === 'spring' ? 1600 : 2400,
          }),
        );
        audio.snap();
      }
      tools.ropeStart = null;
    }
    if (tools.grabJoint) {
      // Fling: the spring already carries velocity; just release.
      tools.grabJoint = null;
      tools.dragBody = null;
    }
    tools.windStart = null;
    if (state.physics.wind !== 0 && !tools.windStart) {
      // Wind fades on its own via windTimer.
    }
  }

  function applyGrabSpring(dt) {
    const g = tools.grabJoint;
    if (!g) return;
    const b = g.body;
    const wp = worldPoint(b, g.ax, g.ay);
    const dx = g.px - wp.x;
    const dy = g.py - wp.y;
    const k = 0.09;
    const damp = 0.12;
    const fx = dx * k * 60 - b.vx * damp;
    const fy = dy * k * 60 - b.vy * damp;
    b.vx += fx * dt * 10;
    b.vy += fy * dt * 10;
    const rx = wp.x - b.x;
    const ry = wp.y - b.y;
    b.angVel += (rx * fy - ry * fx) * b.invInertia * dt * 0.4;
  }

  function drawPreview(ctx, view) {
    if (tools.dragStart && tools.dragCurrent) {
      const a = tools.dragStart;
      const c = tools.dragCurrent;
      ctx.save();
      ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
      ctx.strokeStyle = tools.current === 'beam' ? '#8fa3b8' : '#c98f4e';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#1f2a37';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      const len = Math.round(Math.hypot(c.x - a.x, c.y - a.y));
      ctx.fillText(len + ' px', (a.x + c.x) / 2, (a.y + c.y) / 2 - 14);
      ctx.restore();
    }
    if (tools.ropeStart) {
      const s = tools.ropeStart.point;
      const m = tools.hoverBody ? { x: tools.hoverBody.x, y: tools.hoverBody.y } : null;
      if (m) {
        ctx.save();
        ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
        ctx.strokeStyle = tools.current === 'spring' ? '#2e86c1' : '#7a5a33';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(m.x, m.y);
        ctx.stroke();
        ctx.restore();
      }
    }
    if (tools.grabJoint) {
      const g = tools.grabJoint;
      const wp = worldPoint(g.body, g.ax, g.ay);
      ctx.save();
      ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
      ctx.strokeStyle = 'rgba(31,42,55,0.5)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(wp.x, wp.y);
      ctx.lineTo(g.px, g.py);
      ctx.stroke();
      ctx.restore();
    }
  }

  function select(toolId) {
    tools.current = toolId;
    tools.dragStart = null;
    tools.ropeStart = null;
    tools.weldFirst = null;
    if (tools.grabJoint) tools.grabJoint = null;
    return toolId;
  }

  return {
    tools,
    pointerDown,
    pointerMove,
    pointerUp,
    applyGrabSpring,
    drawPreview,
    select,
    bodyAt,
  };
}
