// physics.js — a small original 2D rigid-body engine for Tinkerfall Yard.
// Circles and oriented boxes, impulse solver with friction, positional
// correction, and distance / spring / weld joints that can snap under load.
// No third-party code: every line below was written for this game.

export const GRAVITY = 980; // px / s^2, tuned so planks feel weighty

let nextBodyId = 1;
let nextJointId = 1;

export function makeBody(opts) {
  const b = {
    id: nextBodyId++,
    shape: opts.shape || 'box', // 'box' | 'circle'
    x: opts.x || 0,
    y: opts.y || 0,
    angle: opts.angle || 0,
    vx: opts.vx || 0,
    vy: opts.vy || 0,
    angVel: opts.angVel || 0,
    w: opts.w || 40,
    h: opts.h || 40,
    r: opts.r || 20,
    density: opts.density ?? 1,
    restitution: opts.restitution ?? 0.15,
    friction: opts.friction ?? 0.6,
    color: opts.color || '#c98f4e',
    material: opts.material || 'wood',
    label: opts.label || '',
    isStatic: !!opts.isStatic,
    isSleeping: false,
    sleepTimer: 0,
    userData: opts.userData || null,
    // per-body scratch, rebuilt each step
    contacts: 0,
    stress: 0,
  };
  if (b.shape === 'circle') {
    b.mass = Math.PI * b.r * b.r * b.density * 0.001;
    b.inertia = 0.5 * b.mass * b.r * b.r;
  } else {
    b.mass = b.w * b.h * b.density * 0.001;
    b.inertia = (b.mass * (b.w * b.w + b.h * b.h)) / 12;
  }
  if (b.isStatic) {
    b.mass = 0;
    b.inertia = 0;
  }
  b.invMass = b.mass > 0 ? 1 / b.mass : 0;
  b.invInertia = b.inertia > 0 ? 1 / b.inertia : 0;
  return b;
}

export function makeJoint(kind, a, b, opts = {}) {
  return {
    id: nextJointId++,
    kind, // 'weld' | 'rope' | 'spring' | 'axle'
    a,
    b,
    // local anchor offsets on each body
    ax: opts.ax ?? 0,
    ay: opts.ay ?? 0,
    bx: opts.bx ?? 0,
    by: opts.by ?? 0,
    restLength: opts.restLength ?? 0,
    stiffness: opts.stiffness ?? 0.9,
    damping: opts.damping ?? 0.1,
    breakForce: opts.breakForce ?? Infinity,
    broken: false,
    motorSpeed: opts.motorSpeed ?? 0, // axle only: rad/s target
    motorTorque: opts.motorTorque ?? 0,
  };
}

function rotate(x, y, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: x * c - y * s, y: x * s + y * c };
}

export function worldPoint(body, lx, ly) {
  const p = rotate(lx, ly, body.angle);
  return { x: body.x + p.x, y: body.y + p.y };
}

function boxCorners(b) {
  const hw = b.w / 2;
  const hh = b.h / 2;
  return [
    worldPoint(b, -hw, -hh),
    worldPoint(b, hw, -hh),
    worldPoint(b, hw, hh),
    worldPoint(b, -hw, hh),
  ];
}

// Project a polygon on an axis; returns [min, max].
function projectPoly(points, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return [min, max];
}

function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return { x: ax + dx * t, y: ay + dy * t };
}

// Returns a contact {nx, ny, depth, px, py} or null.
function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.r + b.r;
  if (dist >= minDist || dist === 0) return null;
  return { nx: dx / dist, ny: dy / dist, depth: minDist - dist, px: (a.x + b.x) / 2, py: (a.y + b.y) / 2 };
}

function collideCircleBox(circle, box) {
  // Transform circle centre into the box's local frame.
  const local = rotate(circle.x - box.x, circle.y - box.y, -box.angle);
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, local.x));
  const cy = Math.max(-hh, Math.min(hh, local.y));
  const dx = local.x - cx;
  const dy = local.y - cy;
  const dist2 = dx * dx + dy * dy;
  if (dist2 >= circle.r * circle.r) return null;
  let nx;
  let ny;
  let depth;
  let px;
  let py;
  if (dist2 > 0.0001) {
    const dist = Math.sqrt(dist2);
    const world = rotate(dx / dist, dy / dist, box.angle);
    nx = world.x;
    ny = world.y;
    depth = circle.r - dist;
    const cp = worldPoint(box, cx, cy);
    px = cp.x;
    py = cp.y;
  } else {
    // Centre is inside the box: push out along the smallest penetration axis.
    const pushX = hw - Math.abs(local.x);
    const pushY = hh - Math.abs(local.y);
    let lx;
    let ly;
    if (pushX < pushY) {
      lx = local.x >= 0 ? 1 : -1;
      ly = 0;
      depth = pushX + circle.r;
    } else {
      lx = 0;
      ly = local.y >= 0 ? 1 : -1;
      depth = pushY + circle.r;
    }
    const world = rotate(lx, ly, box.angle);
    nx = world.x;
    ny = world.y;
    px = circle.x;
    py = circle.y;
  }
  return { nx, ny, depth, px, py };
}

function collideBoxBox(a, b) {
  const cornersA = boxCorners(a);
  const cornersB = boxCorners(b);
  const axes = [];
  for (const angle of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
    axes.push({ x: Math.cos(angle), y: Math.sin(angle) });
  }
  let minOverlap = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const [minA, maxA] = projectPoly(cornersA, axis.x, axis.y);
    const [minB, maxB] = projectPoly(cornersB, axis.x, axis.y);
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxis = axis;
    }
  }
  // Face the normal from A toward B.
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * bestAxis.x + dy * bestAxis.y < 0) {
    bestAxis = { x: -bestAxis.x, y: -bestAxis.y };
  }
  // Contact point: average of the deepest corners of B inside A.
  let px = 0;
  let py = 0;
  let count = 0;
  for (const p of cornersB) {
    const local = rotate(p.x - a.x, p.y - a.y, -a.angle);
    if (Math.abs(local.x) <= a.w / 2 + 1 && Math.abs(local.y) <= a.h / 2 + 1) {
      px += p.x;
      py += p.y;
      count++;
    }
  }
  if (count === 0) {
    px = (a.x + b.x) / 2;
    py = (a.y + b.y) / 2;
  } else {
    px /= count;
    py /= count;
  }
  return { nx: bestAxis.x, ny: bestAxis.y, depth: minOverlap, px, py };
}

function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'box') {
    const c = collideCircleBox(a, b);
    if (c) {
      c.nx = -c.nx;
      c.ny = -c.ny;
    }
    return c;
  }
  if (a.shape === 'box' && b.shape === 'circle') return collideCircleBox(b, a);
  return collideBoxBox(a, b);
}

function applyImpulse(body, ix, iy, px, py) {
  if (body.invMass === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.angVel += body.invInertia * (rx * iy - ry * ix);
}

function pointVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { x: body.vx - body.angVel * ry, y: body.vy + body.angVel * rx };
}

function resolveContact(a, b, contact, restitutionSlop = 0.5) {
  const { nx, ny, depth, px, py } = contact;
  const va = pointVelocity(a, px, py);
  const vb = pointVelocity(b, px, py);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const vn = rvx * nx + rvy * ny;
  const rax = px - a.x;
  const ray = py - a.y;
  const rbx = px - b.x;
  const rby = py - b.y;
  const raCrossN = rax * ny - ray * nx;
  const rbCrossN = rbx * ny - rby * nx;
  const massSum =
    a.invMass + b.invMass + raCrossN * raCrossN * a.invInertia + rbCrossN * rbCrossN * b.invInertia;
  if (massSum === 0) return 0;
  let impulseMag = 0;
  if (vn < 0) {
    const restitution = Math.max(a.restitution, b.restitution);
    const bounce = vn < -80 ? -vn * restitution : 0;
    impulseMag = (-vn + bounce) / massSum;
    const ix = nx * impulseMag;
    const iy = ny * impulseMag;
    applyImpulse(a, -ix, -iy, px, py);
    applyImpulse(b, ix, iy, px, py);
  }
  // Friction (Coulomb, using the post-normal velocity).
  const va2 = pointVelocity(a, px, py);
  const vb2 = pointVelocity(b, px, py);
  const tx = -ny;
  const ty = nx;
  const vt = (vb2.x - va2.x) * tx + (vb2.y - va2.y) * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  let jt = -vt / massSum;
  jt = Math.max(-impulseMag * mu, Math.min(impulseMag * mu, jt));
  applyImpulse(a, -tx * jt, -ty * jt, px, py);
  applyImpulse(b, tx * jt, ty * jt, px, py);
  // Positional correction (Baumgarte-lite, split by inverse mass).
  const percent = 0.6;
  const slop = restitutionSlop;
  const correction = (Math.max(depth - slop, 0) / (a.invMass + b.invMass)) * percent;
  const cx = nx * correction;
  const cy = ny * correction;
  a.x -= cx * a.invMass;
  a.y -= cy * a.invMass;
  b.x += cx * b.invMass;
  b.y += cy * b.invMass;
  return Math.abs(impulseMag);
}

function solveJoint(joint, dt) {
  if (joint.broken) return 0;
  const { a, b } = joint;
  if (a.invMass === 0 && b.invMass === 0) return 0;
  const pa = worldPoint(a, joint.ax, joint.ay);
  const pb = worldPoint(b, joint.bx, joint.by);
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const nx = dx / dist;
  const ny = dy / dist;
  let force = 0;
  if (joint.kind === 'rope') {
    // Rope only pulls when stretched past its rest length. A little damping
    // along the rope keeps a hanging load from swinging forever.
    if (dist <= joint.restLength) return 0;
    const error = dist - joint.restLength;
    force = error * joint.stiffness * 60;
    const va = pointVelocity(a, pa.x, pa.y);
    const vb = pointVelocity(b, pb.x, pb.y);
    const rel = (vb.x - va.x) * nx + (vb.y - va.y) * ny;
    force += rel * 6;
  } else if (joint.kind === 'spring') {
    const error = dist - joint.restLength;
    force = error * joint.stiffness * 30;
    // Damp the relative velocity along the spring.
    const va = pointVelocity(a, pa.x, pa.y);
    const vb = pointVelocity(b, pb.x, pb.y);
    const rel = (vb.x - va.x) * nx + (vb.y - va.y) * ny;
    force += rel * joint.damping * 8;
  } else if (joint.kind === 'weld') {
    // A weld is a very stiff spring plus an angular lock.
    const error = dist;
    force = error * joint.stiffness * 120;
    const va = pointVelocity(a, pa.x, pa.y);
    const vb = pointVelocity(b, pb.x, pb.y);
    const rel = (vb.x - va.x) * nx + (vb.y - va.y) * ny;
    force += rel * 12;
    // Pull the two angles together.
    let angleError = b.angle - a.angle;
    while (angleError > Math.PI) angleError -= Math.PI * 2;
    while (angleError < -Math.PI) angleError += Math.PI * 2;
    const torque = -angleError * 9000 * dt;
    a.angVel += torque * a.invInertia;
    b.angVel -= torque * b.invInertia;
  } else if (joint.kind === 'axle') {
    // Pin the centres together and drive the wheel at a target speed.
    const error = dist;
    force = error * 200;
    const target = joint.motorSpeed;
    const diff = target - b.angVel;
    const applied = Math.max(-joint.motorTorque, Math.min(joint.motorTorque, diff * 400));
    b.angVel += applied * b.invInertia * dt * 60;
  }
  const ix = nx * force * dt;
  const iy = ny * force * dt;
  applyImpulse(a, ix, iy, pa.x, pa.y);
  applyImpulse(b, -ix, -iy, pb.x, pb.y);
  const load = Math.abs(force);
  a.stress = Math.max(a.stress, load);
  b.stress = Math.max(b.stress, load);
  if (load > joint.breakForce) {
    joint.broken = true;
    return load;
  }
  return load;
}

export class PhysicsWorld {
  constructor() {
    this.bodies = [];
    this.joints = [];
    this.gravity = GRAVITY;
    this.wind = 0; // px/s^2 horizontal push, set by the wind tool
    this.timeScale = 1;
    this.onJointBreak = null;
    this.onHardImpact = null;
    this.iterations = 3;
  }

  addBody(body) {
    this.bodies.push(body);
    return body;
  }

  removeBody(body) {
    this.bodies = this.bodies.filter((b) => b !== body);
    this.joints = this.joints.filter((j) => j.a !== body && j.b !== body);
  }

  addJoint(joint) {
    this.joints.push(joint);
    return joint;
  }

  removeJoint(joint) {
    this.joints = this.joints.filter((j) => j !== joint);
  }

  clearDynamic() {
    this.bodies = this.bodies.filter((b) => b.isStatic);
    this.joints = [];
  }

  step(rawDt) {
    const dt = Math.min(rawDt, 1 / 30) * this.timeScale;
    const substeps = 2;
    const h = dt / substeps;
    for (let s = 0; s < substeps; s++) {
      for (const b of this.bodies) {
        if (b.isStatic) continue;
        b.vy += this.gravity * h;
        b.vx += this.wind * h;
        // Gentle air drag so wild spins settle instead of spinning forever.
        b.vx *= 1 - 0.02 * h * 60 * 0.016;
        b.angVel *= 1 - 0.01 * h * 60 * 0.016;
        b.x += b.vx * h;
        b.y += b.vy * h;
        b.angle += b.angVel * h;
        b.stress = 0;
      }
      // Joints first so contacts see a connected structure.
      for (const j of this.joints) {
        const load = solveJoint(j, h);
        if (j.broken && this.onJointBreak) this.onJointBreak(j, load);
      }
      this.joints = this.joints.filter((j) => !j.broken);
      for (let iter = 0; iter < this.iterations; iter++) {
        for (let i = 0; i < this.bodies.length; i++) {
          for (let k = i + 1; k < this.bodies.length; k++) {
            const a = this.bodies[i];
            const b = this.bodies[k];
            if (a.invMass === 0 && b.invMass === 0) continue;
            // Cheap broadphase: bounding circles.
            const ra = a.shape === 'circle' ? a.r : Math.hypot(a.w, a.h) / 2;
            const rb = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            if (dx * dx + dy * dy > (ra + rb) * (ra + rb)) continue;
            const contact = collide(a, b);
            if (!contact) continue;
            a.contacts++;
            b.contacts++;
            const impact = resolveContact(a, b, contact);
            if (impact > 900 && this.onHardImpact) {
              this.onHardImpact(a, b, contact, impact);
            }
          }
        }
      }
      // Sleep check: nearly-still bodies stop being simulated in detail.
      for (const b of this.bodies) {
        if (b.isStatic) continue;
        const speed = Math.hypot(b.vx, b.vy) + Math.abs(b.angVel) * 20;
        if (speed < 4 && b.contacts > 0) {
          b.sleepTimer += h;
          if (b.sleepTimer > 1.2) b.isSleeping = true;
        } else {
          b.sleepTimer = 0;
          b.isSleeping = false;
        }
      }
    }
  }
}
