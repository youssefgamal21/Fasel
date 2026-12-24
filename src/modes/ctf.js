'use strict';
// Mode 3: capture the flag. Two teams, grab the enemy flag, carry it home.
// Action button = shove: knocks a nearby enemy back and makes them drop the flag.
import U from '../util.js';
import C from './common.js';

const MAP = [
  '#################',
  '#...............#',
  '#..##.......##..#',
  '#..##.......##..#',
  '#...............#',
  '#......###......#',
  '#...............#',
  '#..##.......##..#',
  '#..##.......##..#',
  '#...............#',
  '#...............#',
  '#...............#',
  '#################'
];
const SPAWNS = [
  [[2, 2], [2, 5], [2, 8], [2, 10]],
  [[14, 2], [14, 5], [14, 8], [14, 10]]
];
const CAPTURE_LIMIT = 3;

export default {
  key: 'ctf',
  label: 'العلم',
  cols: 17,
  rows: 13,
  timeLimit: 60,

  setup(room) {
    const w = U.makeWorld(this.cols, this.rows, '.');
    MAP.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) if (row[x] === '#') U.setTile(w, x, y, '#');
    });
    w.time = 0;
    w.timeLeft = this.timeLimit;
    w.teamScore = [0, 0];
    w.flags = [
      { team: 0, hx: 48, hy: 208, x: 48, y: 208, carrier: null },
      { team: 1, hx: 496, hy: 208, x: 496, y: 208, carrier: null }
    ];

    let t = [0, 0];
    room.round.forEach((p, i) => {
      C.resetPlayer(p);
      p.team = i % 2;
      const list = SPAWNS[p.team];
      const [sx, sy] = list[t[p.team]++ % list.length];
      p.x = sx * U.TILE + 16;
      p.y = sy * U.TILE + 16;
      p.speed = 158;
      p.carries = null;
    });
    return w;
  },

  update(room, w, dt) {
    w.time += dt;
    w.timeLeft -= dt;

    for (const p of room.round) {
      if (!p.alive) continue;
      C.stepPlayer(w, p, dt, p.speed);
      if (C.consumeAction(p)) this.shove(room, w, p);
    }

    for (const f of w.flags) {
      if (f.carrier) {
        const c = room.players.find((p) => p.id === f.carrier);
        if (!c || !c.alive) { f.carrier = null; continue; }
        f.x = c.x; f.y = c.y;
        const own = w.flags[f.team];
        if (U.dist2(c.x, c.y, own.hx, own.hy) < 26 * 26) {
          w.teamScore[f.team]++;
          c.scoreRound = (c.scoreRound || 0) + 1;
          room.award(c, 1, 'capture');
          room.emit({ t: 'capture', team: f.team, id: c.id });
          f.carrier = null;
          f.x = f.hx; f.y = f.hy;
          c.carries = null;
        }
        continue;
      }
      for (const p of room.round) {
        if (!p.alive || p.team === f.team) continue;
        if (U.dist2(p.x, p.y, f.x, f.y) < 20 * 20) {
          f.carrier = p.id;
          p.carries = f.team;
          room.emit({ t: 'steal', team: f.team, id: p.id });
          break;
        }
      }
      for (const p of room.round) {
        if (!p.alive || p.team !== f.team) continue;
        if (U.dist2(p.x, p.y, f.x, f.y) < 22 * 22 && (f.x !== f.hx || f.y !== f.hy)) {
          f.x = f.hx; f.y = f.hy;
          room.emit({ t: 'return', team: f.team });
        }
      }
    }
  },

  shove(room, w, p) {
    let best = null, bestD = 52 * 52;
    for (const o of room.round) {
      if (!o.alive || o.id === p.id || o.team === p.team) continue;
      const d = U.dist2(p.x, p.y, o.x, o.y);
      if (d < bestD) { bestD = d; best = o; }
    }
    room.emit({ t: 'shove', id: p.id });
    if (!best) return;
    const dx = best.x - p.x, dy = best.y - p.y;
    const m = Math.hypot(dx, dy) || 1;
    best.kx = (dx / m) * 420;
    best.ky = (dy / m) * 420;
    best.stunUntil = w.time + 0.65;
    if (best.carries !== null && best.carries !== undefined) {
      const f = w.flags[best.carries];
      f.carrier = null;
      f.x = best.x; f.y = best.y;
      best.carries = null;
      room.emit({ t: 'fumble', team: f.team });
    }
  },

  checkEnd(room, w) {
    for (const team of [0, 1]) {
      if (w.teamScore[team] >= CAPTURE_LIMIT) {
        return { winners: room.round.filter((p) => p.team === team).map((p) => p.id), reason: 'captures' };
      }
    }
    if (w.timeLeft <= 0) {
      if (w.teamScore[0] === w.teamScore[1]) return { winners: [], reason: 'draw' };
      const team = w.teamScore[0] > w.teamScore[1] ? 0 : 1;
      return { winners: room.round.filter((p) => p.team === team).map((p) => p.id), reason: 'time' };
    }
    return null;
  },

  snapshot(room, w) {
    return {
      mode: this.key,
      timeLeft: Math.max(0, Math.round(w.timeLeft)),
      teamScore: w.teamScore,
      players: room.round.map((p) => ({
        id: p.id, x: Math.round(p.x), y: Math.round(p.y), alive: p.alive,
        team: p.team, stun: p.stunUntil > w.time, carries: p.carries
      })),
      flags: w.flags.map((f) => ({ team: f.team, x: Math.round(f.x), y: Math.round(f.y), carried: !!f.carrier }))
    };
  }
};
