'use strict';
// Mode 5: المراقب — exam hall. One invigilator, the rest pass answers to each other.
// Students fill a paper by pairing up; the invigilator catches them in the act.
import U from '../util.js';
import C from './common.js';

const MAP = [
  '###############',
  '#.............#',
  '#.##.##.##.##.#',
  '#.............#',
  '#.##.##.##.##.#',
  '#.............#',
  '#.##.##.##.##.#',
  '#.............#',
  '#.##.##.##.##.#',
  '#.............#',
  '#.............#',
  '#.............#',
  '###############'
];
const SPAWNS = [[1, 1], [7, 1], [13, 1], [1, 6], [13, 6], [1, 10], [7, 10], [13, 10]];
const PAPER = 6;            // answers needed to finish
const PASS_TIME = 0.9;      // seconds standing next to a classmate
const PASS_RANGE = 30;
const CATCH_RANGE = 40;
const CHEAT_MEMORY = 1.6;   // seconds a student counts as "in the act" after passing
const WARN_LIMIT = 3;       // false alarms before the invigilator is sent out

export default {
  key: 'invigilator',
  label: 'المراقب',
  cols: 15,
  rows: 13,
  timeLimit: 60,

  setup(room) {
    const w = U.makeWorld(this.cols, this.rows, '.');
    MAP.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') U.setTile(w, x, y, '#'); });
    w.time = 0;
    w.timeLeft = this.timeLimit;
    w.pairs = {};
    w.pings = [];
    w.caught = 0;

    room.round.forEach((p, i) => {
      C.resetPlayer(p);
      const [sx, sy] = SPAWNS[i % SPAWNS.length];
      p.x = sx * U.TILE + 16;
      p.y = sy * U.TILE + 16;
      p.role = 'student';
      p.answers = 0;
      p.cheatUntil = 0;
      p.caught = false;
      p.speed = 150;
      p.warns = 0;
      p.cool = 0;
      p.finished = false;
    });
    const inv = room.round[U.randInt(room.round.length)];
    inv.role = 'invigilator';
    inv.speed = 178;
    w.invId = inv.id;
    room.round.forEach((p) => room.sendTo(p, { t: 'role', role: p.role, mode: this.key }));
    return w;
  },

  update(room, w, dt) {
    w.time += dt;
    w.timeLeft -= dt;

    for (const p of room.round) {
      if (!p.alive) continue;
      C.stepPlayer(w, p, dt, p.speed);
      if (p.cool > 0) p.cool -= dt;
      if (C.consumeAction(p)) this.action(room, w, p);
    }

    // passing answers: two students standing together
    const students = room.round.filter((p) => p.alive && p.role === 'student' && !p.finished);
    for (const a of students) {
      for (const b of students) {
        if (a.id >= b.id) continue;
        if (U.dist2(a.x, a.y, b.x, b.y) > PASS_RANGE * PASS_RANGE) continue;
        const key = a.id + '|' + b.id;
        w.pairs[key] = (w.pairs[key] || 0) + dt;
        if (w.pairs[key] >= PASS_TIME) {
          w.pairs[key] = 0;
          a.answers = Math.min(PAPER, a.answers + 1);
          b.answers = Math.min(PAPER, b.answers + 1);
          a.cheatUntil = w.time + CHEAT_MEMORY;
          b.cheatUntil = w.time + CHEAT_MEMORY;
          w.pings.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, until: w.time + 1.2 });
          room.emit({ t: 'suspicious', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
          for (const p of [a, b]) {
            if (p.answers >= PAPER && !p.finished) { p.finished = true; room.emit({ t: 'finished', id: p.id }); }
          }
        }
      }
    }
    for (const k of Object.keys(w.pairs)) if (w.pairs[k] > 0) w.pairs[k] = Math.max(0, w.pairs[k] - dt * 0.15);
    w.pings = w.pings.filter((p) => p.until > w.time);
  },

  action(room, w, p) {
    if (p.role !== 'invigilator') return; // students pass answers just by standing together
    if (p.cool > 0) return;
    p.cool = 1.5;
    let best = null, bd = CATCH_RANGE * CATCH_RANGE;
    for (const o of room.round) {
      if (!o.alive || o.id === p.id || o.role !== 'student') continue;
      const d = U.dist2(p.x, p.y, o.x, o.y);
      if (d < bd) { bd = d; best = o; }
    }
    room.emit({ t: 'shove', id: p.id });
    if (!best) return;
    if (best.cheatUntil > w.time) {
      best.alive = false;
      best.caught = true;
      w.caught++;
      room.award(p, 1, 'catch');
      room.emit({ t: 'caught', id: best.id, by: p.id });
    } else {
      p.warns++;
      p.stunUntil = w.time + 1.1;
      room.emit({ t: 'falseAlarm', id: p.id, warns: p.warns });
      if (p.warns >= WARN_LIMIT) { p.alive = false; room.emit({ t: 'invigilatorOut', id: p.id }); }
    }
  },

  checkEnd(room, w) {
    const inv = room.round.find((p) => p.role === 'invigilator');
    const students = room.round.filter((p) => p.role === 'student');
    const alive = students.filter((p) => p.alive);
    const finishers = students.filter((p) => p.finished && p.alive);
    if (finishers.length) return { winners: finishers.map((p) => p.id), reason: 'finished' };
    if (!alive.length) return { winners: inv && inv.alive ? [inv.id] : [], reason: 'all-caught' };
    if (inv && !inv.alive) return { winners: alive.map((p) => p.id), reason: 'invigilator-out' };
    if (w.timeLeft <= 0) {
      const best = alive.slice().sort((a, b) => b.answers - a.answers)[0];
      if (best && best.answers >= 3) return { winners: [best.id], reason: 'time' };
      return { winners: inv ? [inv.id] : [], reason: 'time' };
    }
    return null;
  },

  snapshot(room, w) {
    return {
      mode: this.key,
      timeLeft: Math.max(0, Math.round(w.timeLeft)),
      need: PAPER,
      invId: w.invId,
      caught: w.caught,
      pings: w.pings.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })),
      players: room.round.map((p) => ({
        id: p.id, x: Math.round(p.x), y: Math.round(p.y), alive: p.alive,
        role: p.role, answers: p.answers, cheat: p.cheatUntil > w.time,
        stun: p.stunUntil > w.time, finished: p.finished
      }))
    };
  }
};
