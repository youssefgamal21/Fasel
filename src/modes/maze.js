'use strict';
// Mode 1: bomb maze (Bomberman-style). Last player standing wins the round.
import U from '../util.js';
import C from './common.js';

const COLS = 15, ROWS = 13;
const SPAWNS = [[1, 1], [13, 1], [1, 11], [13, 11], [7, 1], [7, 11], [1, 6], [13, 6]];
const BOMB_FUSE = 2.1;
const BLAST_TIME = 0.42;
const BASE_SPEED = 138;

export default {
  key: 'maze',
  label: 'قنابل',
  cols: COLS,
  rows: ROWS,
  timeLimit: 60,

  setup(room) {
    const w = U.makeWorld(COLS, ROWS, '.');
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1 || (x % 2 === 0 && y % 2 === 0)) {
          U.setTile(w, x, y, '#');
        }
      }
    }
    const safe = new Set();
    for (const [sx, sy] of SPAWNS) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) safe.add((sy + dy) * COLS + (sx + dx));
    }
    for (let y = 1; y < ROWS - 1; y++) {
      for (let x = 1; x < COLS - 1; x++) {
        if (U.tileAtCell(w, x, y) !== '.') continue;
        if (safe.has(y * COLS + x)) continue;
        if (Math.random() < 0.66) U.setTile(w, x, y, 'C');
      }
    }
    w.time = 0;
    w.timeLeft = this.timeLimit;
    w.bombs = [];
    w.blasts = [];
    w.powerups = [];

    room.round.forEach((p, i) => {
      C.resetPlayer(p);
      const [sx, sy] = SPAWNS[i % SPAWNS.length];
      p.x = sx * U.TILE + U.TILE / 2;
      p.y = sy * U.TILE + U.TILE / 2;
      p.maxBombs = 1;
      p.range = 2;
      p.speed = BASE_SPEED;
      p.bombsOut = 0;
    });
    return w;
  },

  update(room, w, dt) {
    w.time += dt;
    w.timeLeft -= dt;

    for (const p of room.round) {
      if (!p.alive) continue;
      C.stepPlayer(w, p, dt, p.speed);
      if (C.consumeAction(p)) this.action(room, w, p);
    }

    for (const b of w.bombs) b.fuse -= dt;
    for (const b of w.bombs) {
      if (b.fuse <= 0 && !b.exploded) this.explode(room, w, b);
    }
    if (w.bombs.some((b) => b.exploded)) w.bombs = w.bombs.filter((b) => !b.exploded);

    for (const bl of w.blasts) bl.until -= dt;
    w.blasts = w.blasts.filter((bl) => bl.until > 0);

    for (const p of room.round) {
      if (!p.alive) continue;
      for (const bl of w.blasts) {
        if (this.inBlast(p, bl)) { room.kill(p, this.ownerOf(room, bl.ownerId)); break; }
      }
    }

    for (const pu of w.powerups) {
      if (pu.taken) continue;
      for (const p of room.round) {
        if (!p.alive) continue;
        if (U.dist2(p.x, p.y, pu.x, pu.y) < 18 * 18) {
          pu.taken = true;
          if (pu.type === 'bomb') p.maxBombs = Math.min(6, p.maxBombs + 1);
          if (pu.type === 'range') p.range = Math.min(6, p.range + 1);
          if (pu.type === 'speed') p.speed = Math.min(230, p.speed + 22);
          room.emit({ t: 'pickup', id: p.id, type: pu.type });
          break;
        }
      }
    }
    w.powerups = w.powerups.filter((pu) => !pu.taken);
  },

  action(room, w, p) {
    if (!p.alive || p.bombsOut >= p.maxBombs) return;
    const c = U.cellOf(w, p.x, p.y);
    if (w.bombs.some((b) => b.cx === c.cx && b.cy === c.cy && !b.exploded)) return;
    w.bombs.push({ cx: c.cx, cy: c.cy, ownerId: p.id, range: p.range, fuse: BOMB_FUSE, exploded: false });
    p.bombsOut++;
    room.emit({ t: 'plant', cx: c.cx, cy: c.cy });
  },

  explode(room, w, b) {
    b.exploded = true;
    const owner = this.ownerOf(room, b.ownerId);
    if (owner) owner.bombsOut = Math.max(0, owner.bombsOut - 1);
    const cells = [{ cx: b.cx, cy: b.cy }];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let i = 1; i <= b.range; i++) {
        const cx = b.cx + dx * i, cy = b.cy + dy * i;
        const t = U.tileAtCell(w, cx, cy);
        if (t === '#') break;
        cells.push({ cx, cy });
        if (t === 'C') {
          U.setTile(w, cx, cy, '.');
          room.emit({ t: 'tile', i: cy * w.cols + cx, v: '.' });
          if (Math.random() < 0.32) {
            const type = U.pick(['bomb', 'range', 'range', 'speed']);
            w.powerups.push({ x: cx * U.TILE + 16, y: cy * U.TILE + 16, type });
          }
          break;
        }
      }
    }
    for (const other of w.bombs) {
      if (other === b || other.exploded) continue;
      if (cells.some((c) => c.cx === other.cx && c.cy === other.cy)) other.fuse = 0;
    }
    w.blasts.push({ cells, until: BLAST_TIME, ownerId: b.ownerId });
    room.emit({ t: 'boom', cells: cells.map((c) => c.cy * w.cols + c.cx), dur: BLAST_TIME * 1000 });
  },

  inBlast(p, bl) {
    for (const c of bl.cells) {
      const rx = c.cx * U.TILE, ry = c.cy * U.TILE;
      const nx = U.clamp(p.x, rx, rx + U.TILE), ny = U.clamp(p.y, ry, ry + U.TILE);
      if (U.dist2(p.x, p.y, nx, ny) < 12 * 12) return true;
    }
    return false;
  },

  ownerOf(room, id) {
    return room.players.find((p) => p.id === id) || null;
  },

  checkEnd(room, w) {
    const alive = room.round.filter((p) => p.alive);
    if (room.round.length >= 2 && alive.length <= 1) {
      return { winners: alive.map((p) => p.id), reason: 'last-standing' };
    }
    if (w.timeLeft <= 0) return { winners: alive.map((p) => p.id), reason: 'time' };
    return null;
  },

  snapshot(room, w) {
    return {
      mode: this.key,
      timeLeft: Math.max(0, Math.round(w.timeLeft)),
      players: room.round.map((p) => ({
        id: p.id, x: Math.round(p.x), y: Math.round(p.y), alive: p.alive,
        bombs: p.maxBombs, range: p.range, stun: p.stunUntil > w.time
      })),
      bombs: w.bombs.map((b) => ({ x: b.cx * U.TILE + 16, y: b.cy * U.TILE + 16, fuse: Math.max(0, b.fuse) })),
      blasts: w.blasts.flatMap((bl) => bl.cells.map((c) => ({ x: c.cx * U.TILE + 16, y: c.cy * U.TILE + 16 }))),
      powerups: w.powerups.map((pu) => ({ x: pu.x, y: pu.y, type: pu.type }))
    };
  }
};
