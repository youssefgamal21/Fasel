'use strict';
// Shared player stepping used by all modes.
import U from '../util.js';

function resetPlayer(p) {
  p.alive = true;
  p.stunUntil = 0;
  p.kx = 0; p.ky = 0;
  p.dir = { x: 0, y: 1 };
  p.input = { ax: 0, ay: 0, action: false };
  p.kills = 0;
}

function stepPlayer(world, p, dt, speed) {
  const now = world.time;
  let ax = p.input.ax || 0, ay = p.input.ay || 0;
  const mag = Math.hypot(ax, ay);
  if (mag > 1) { ax /= mag; ay /= mag; }
  const stunned = p.stunUntil > now;

  if (!stunned && mag > 0.12) {
    const m = Math.hypot(ax, ay) || 1;
    p.dir = { x: ax / m, y: ay / m };
    U.moveCircle(world, p, ax * speed * dt, ay * speed * dt, U.PLAYER_R);
  }
  if (p.kx || p.ky) {
    U.moveCircle(world, p, p.kx * dt, p.ky * dt, U.PLAYER_R);
    const decay = Math.exp(-7 * dt);
    p.kx *= decay; p.ky *= decay;
    if (Math.hypot(p.kx, p.ky) < 12) { p.kx = 0; p.ky = 0; }
  }
}

function consumeAction(p) {
  if (p.input.action) { p.input.action = false; return true; }
  return false;
}

export default { resetPlayer, stepPlayer, consumeAction };
