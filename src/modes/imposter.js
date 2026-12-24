'use strict';
// Mode 4: المندس — social deduction. One secret imposter, everyone else does tasks.
// A body can be reported; then a meeting and a vote.
import U from '../util.js';
import C from './common.js';

const MAP = [
  '###############',
  '#.....#.......#',
  '#.....#.......#',
  '#.....#####...#',
  '#.............#',
  '#...#.....#...#',
  '#...#.....#...#',
  '#.....#####...#',
  '#.............#',
  '#.....#.......#',
  '#.....#.......#',
  '#.............#',
  '###############'
];
const SPAWNS = [[2, 2], [12, 2], [2, 10], [12, 10], [7, 2], [7, 10], [2, 6], [12, 6]];
const STATIONS = [[2, 4], [12, 4], [7, 5], [2, 8], [12, 8], [7, 9]];
const TASKS_TO_WIN = 4;
const TASK_TIME = 2.4;
const KILL_COOLDOWN = 22;
const KILL_RANGE = 34;
const VOTE_TIME = 22;

export default {
  key: 'imposter',
  label: 'المندس',
  cols: 15,
  rows: 13,
  timeLimit: 75,

  setup(room) {
    const w = U.makeWorld(this.cols, this.rows, '.');
    MAP.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') U.setTile(w, x, y, '#'); });
    w.time = 0;
    w.timeLeft = this.timeLimit;
    w.tasks = STATIONS.map(([cx, cy], i) => ({ x: cx * U.TILE + 16, y: cy * U.TILE + 16, progress: 0, done: false, glyph: '⚙' }));
    w.bodies = [];
    w.meeting = null;
    w.working = {};
    w.done = 0;
    w.kills = 0;

    room.round.forEach((p, i) => {
      C.resetPlayer(p);
      const [sx, sy] = SPAWNS[i % SPAWNS.length];
      p.x = sx * U.TILE + 16;
      p.y = sy * U.TILE + 16;
      p.speed = 156;
      p.role = 'crew';
      p.cool = 0;
      p.task = null;
      p.ejected = false;
    });
    const imp = room.round[U.randInt(room.round.length)];
    imp.role = 'imposter';
    w.imposterId = imp.id;
    room.round.forEach((p) => room.sendTo(p, { t: 'role', role: p.role, mode: this.key }));
    return w;
  },

  update(room, w, dt) {
    w.time += dt;

    if (w.meeting) return this.updateMeeting(room, w, dt);

    w.timeLeft -= dt;
    for (const p of room.round) {
      if (!p.alive) continue;
      C.stepPlayer(w, p, dt, p.speed);
      if (p.cool > 0) p.cool -= dt;
      if (C.consumeAction(p)) this.action(room, w, p);
    }

    // task progress needs the player to stay at the station
    for (const id of Object.keys(w.working)) {
      const p = room.players.find((q) => q.id === id);
      const job = w.working[id];
      const task = w.tasks[job.task];
      if (!p || !p.alive || U.dist2(p.x, p.y, task.x, task.y) > 34 * 34) { delete w.working[id]; continue; }
      task.progress += dt / TASK_TIME;
      if (task.progress >= 1) {
        task.done = true;
        task.progress = 1;
        w.done++;
        delete w.working[id];
        room.award(p, 1, 'task');
        room.emit({ t: 'pickup', id: p.id });
      }
    }

    if (w.timeLeft <= 0) this.startMeeting(room, w, null, 'time');
  },

  action(room, w, p) {
    // report a body
    for (const b of w.bodies) {
      if (U.dist2(p.x, p.y, b.x, b.y) < 30 * 30) { this.startMeeting(room, w, p, 'report'); return; }
    }
    if (p.role === 'imposter') {
      if (p.cool > 0) return;
      let best = null, bd = KILL_RANGE * KILL_RANGE;
      for (const o of room.round) {
        if (!o.alive || o.id === p.id || o.role === 'imposter') continue;
        const d = U.dist2(p.x, p.y, o.x, o.y);
        if (d < bd) { bd = d; best = o; }
      }
      if (best) {
        best.alive = false;
        w.bodies.push({ x: best.x, y: best.y, of: best.id });
        w.kills++;
        p.cool = KILL_COOLDOWN;
        room.emit({ t: 'kill', id: best.id });
        if (room.round.filter((q) => q.alive && q.role === 'crew').length <= 1) {
          room.emit({ t: 'imposterWin' });
        }
      }
      return;
    }
    // crew: start a task
    for (let i = 0; i < w.tasks.length; i++) {
      const t = w.tasks[i];
      if (t.done) continue;
      if (U.dist2(p.x, p.y, t.x, t.y) < 34 * 34) {
        w.working[p.id] = { task: i };
        room.emit({ t: 'taskStart', id: p.id });
        return;
      }
    }
  },

  startMeeting(room, w, caller, reason) {
    if (w.meeting) return;
    w.meeting = { t: VOTE_TIME, votes: {}, callerId: caller ? caller.id : null, reason: reason, result: null };
    w.working = {};
    room.emit({ t: 'meeting', reason: reason, caller: caller ? caller.id : null });
  },

  updateMeeting(room, w, dt) {
    const m = w.meeting;
    if (m.result) {
      m.t -= dt;
      if (m.t <= 0) {
        const alive = room.round.filter((p) => p.alive && p.role === 'imposter');
        if (alive.length) { w.meeting = null; w.timeLeft = Math.max(w.timeLeft, 60); }
      }
      return;
    }
    m.t -= dt;
    const voters = room.round.filter((p) => p.alive);
    if (m.t <= 0 || Object.keys(m.votes).length >= voters.length) this.resolveVote(room, w);
  },

  resolveVote(room, w) {
    const m = w.meeting;
    const tally = {};
    for (const voter of Object.keys(m.votes)) {
      const target = m.votes[voter];
      if (!target || target === 'skip') continue;
      tally[target] = (tally[target] || 0) + 1;
    }
    let topId = null, topN = 0, tie = false;
    for (const id of Object.keys(tally)) {
      if (tally[id] > topN) { topN = tally[id]; topId = id; tie = false; }
      else if (tally[id] === topN) tie = true;
    }
    const voted = room.round.find((p) => p.id === topId);
    const ejected = topId && !tie && topN >= 2 ? voted : null;
    if (ejected) ejected.alive = false, ejected.ejected = true;
    m.result = {
      ejected: ejected ? { id: ejected.id, name: ejected.name, imposter: ejected.role === 'imposter' } : null,
      tally: tally
    };
    m.t = 5;
    room.emit({ t: 'voteResult', result: m.result });
  },

  onMessage(room, w, p, msg) {
    if (!w || !w.meeting || w.meeting.result) return;
    if (!p || !p.alive) return;
    if (msg.t === 'vote') w.meeting.votes[p.id] = String(msg.id || 'skip');
  },

  checkEnd(room, w) {
    const imp = room.round.find((p) => p.role === 'imposter');
    const crewAlive = room.round.filter((p) => p.alive && p.role === 'crew');
    if (w.done >= TASKS_TO_WIN) return { winners: crewAlive.map((p) => p.id), reason: 'tasks' };
    if (!imp || !imp.alive) return { winners: crewAlive.map((p) => p.id), reason: 'ejected' };
    if (crewAlive.length <= 1) return { winners: [imp.id], reason: 'imposter' };
    if (w.timeLeft <= 0 && !w.meeting) return { winners: [imp.id], reason: 'time' };
    return null;
  },

  snapshot(room, w) {
    return {
      mode: this.key,
      timeLeft: Math.max(0, Math.round(w.timeLeft)),
      tasks: w.tasks.map((t) => ({ x: t.x, y: t.y, done: t.done, glyph: t.glyph })),
      done: w.done,
      need: TASKS_TO_WIN,
      bodies: w.bodies.map((b) => ({ x: b.x, y: b.y })),
      meeting: w.meeting ? { t: Math.max(0, Math.round(w.meeting.t)), count: Object.keys(w.meeting.votes).length, result: w.meeting.result, reason: w.meeting.reason } : null,
      players: room.round.map((p) => ({
        id: p.id, x: Math.round(p.x), y: Math.round(p.y), alive: p.alive,
        working: !!w.working[p.id], cool: p.cool > 0
      }))
    };
  }
};
