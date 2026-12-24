'use strict';
// Mode 2: one-bullet duel. You get a single bullet; shoot it, and you must walk
// over the dropped bullet to pick it back up. One hit kills.
import U from '../util.js';
import C from './common.js';

const MAP = [
  '###############',
  '#.............#',
  '#..##.....##..#',
  '#..##.....##..#',
  '#.....#.#.....#',
  '#..#.......#..#',
  '#......#......#',
  '#..#.......#..#',
  '#.....#.#.....#',
  '#..##.....##..#',
  '#..##.....##..#',
  '#.............#',
  '###############'
];
const SPAWNS = [[2, 6], [12, 6], [2, 2], [12, 2], [2, 10], [12, 10], [7, 1], [7, 11]];
const BULLET_SPEED = 430;
const BULLET_R = 3.5;

export default {
  key: 'duel',
  label: 'طلقة واحدة',
  cols: 15,
  rows: 13,
  timeLimit: 45,

  setup(room) {
    const w = U.makeWorld(this.cols, this.rows, '.');
    MAP.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) if (row[x] === '#') U.setTile(w, x, y, '#');
    });
    w.time = 0;
    w.timeLeft = this.timeLimit;
    w.bullets = [];
    w.drops = [];

    room.round.forEach((p, i) => {
      C.resetPlayer(p);
      const [sx, sy] = SPAWNS[i % SPAWNS.length];
      p.x = sx * U.TILE + 16;
      p.y = sy * U.TILE + 16;
      p.speed = 150;
      p.ammo = 1;
      p.cool = 0;
      p.dir = { x: sx < 7 ? 1 : -1, y: 0 };
    });
    return w;
  },

  update(room, w, dt) {
    w.time += dt;
    w.timeLeft -= dt;

    for (const p of room.round) {
      if (!p.alive) continue;
      C.stepPlayer(w, p, dt, p.speed);
      if (p.cool > 0) p.cool -= dt;
      if (C.consumeAction(p) && p.ammo > 0 && p.cool <= 0) {
        p.ammo = 0;
        p.cool = 0.35;
        const d = p.dir.x || p.dir.y ? p.dir : { x: 1, y: 0 };
        const m = Math.hypot(d.x, d.y) || 1;
        w.bullets.push({
          x: p.x + (d.x / m) * 15, y: p.y + (d.y / m) * 15,
          vx: (d.x / m) * BULLET_SPEED, vy: (d.y / m) * BULLET_SPEED,
          ownerId: p.id
        });
        room.emit({ t: 'shot', id: p.id });
      }
      for (const drop of w.drops) {
        if (drop.taken) continue;
        if (U.dist2(p.x, p.y, drop.x, drop.y) < 17 * 17) { drop.taken = true; p.ammo = 1; }
      }
      w.drops = w.drops.filter((d) => !d.taken);
    }

    for (const b of w.bullets) {
      const steps = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 6));
      for (let s = 0; s < steps && !b.dead; s++) {
        b.x += (b.vx * dt) / steps;
        b.y += (b.vy * dt) / steps;
        if (U.hitsSolid(w, b.x, b.y, BULLET_R)) { b.dead = true; this.drop(w, b); break; }
        for (const p of room.round) {
          if (!p.alive || p.id === b.ownerId) continue;
          if (U.dist2(p.x, p.y, b.x, b.y) < (U.PLAYER_R + BULLET_R + 2) ** 2) {
            b.dead = true;
            room.kill(p, this.ownerOf(room, b.ownerId));
            break;
          }
        }
        if (b.x < 0 || b.y < 0 || b.x > w.cols * U.TILE || b.y > w.rows * U.TILE) { b.dead = true; this.drop(w, b); }
      }
    }
    w.bullets = w.bullets.filter((b) => !b.dead);
  },

  drop(w, b) {
    const x = U.clamp(b.x, 12, w.cols * U.TILE - 12);
    const y = U.clamp(b.y, 12, w.rows * U.TILE - 12);
    if (!U.hitsSolid(w, x, y, 8)) w.drops.push({ x, y, taken: false });
  },

  action() { /* shooting is handled in update so cooldown and ammo stay in one place */ },

  ownerOf(room, id) { return room.players.find((p) => p.id === id) || null; },

  checkEnd(room, w) {
    const alive = room.round.filter((p) => p.alive);
    if (room.round.length >= 2 && alive.length <= 1) return { winners: alive.map((p) => p.id), reason: 'last-standing' };
    if (w.timeLeft <= 0) return { winners: alive.map((p) => p.id), reason: 'time' };
    return null;
  },

  snapshot(room, w) {
    return {
      mode: this.key,
      timeLeft: Math.max(0, Math.round(w.timeLeft)),
      players: room.round.map((p) => ({
        id: p.id, x: Math.round(p.x), y: Math.round(p.y), alive: p.alive, ammo: p.ammo
      })),
      bullets: w.bullets.map((b) => ({ x: Math.round(b.x), y: Math.round(b.y) })),
      drops: w.drops.map((d) => ({ x: Math.round(d.x), y: Math.round(d.y) }))
    };
  }
};
