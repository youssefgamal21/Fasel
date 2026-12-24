'use strict';
// Shared world helpers: grid, collision, movement.

const TILE = 32;
const PLAYER_R = 11;

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function randInt(n) { return Math.floor(Math.random() * n); }
function pick(arr) { return arr[randInt(arr.length)]; }
function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }

function makeWorld(cols, rows, fill) {
  return { cols, rows, tiles: new Array(cols * rows).fill(fill || '.') };
}

function cellOf(w, x, y) {
  const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
  return { cx, cy };
}

function tileAtCell(w, cx, cy) {
  if (cx < 0 || cy < 0 || cx >= w.cols || cy >= w.rows) return '#';
  return w.tiles[cy * w.cols + cx];
}

function tileAt(w, x, y) {
  const c = cellOf(w, x, y);
  return tileAtCell(w, c.cx, c.cy);
}

function isSolidChar(c) { return c === '#' || c === 'C'; }

function setTile(w, cx, cy, ch) {
  if (cx < 0 || cy < 0 || cx >= w.cols || cy >= w.rows) return;
  w.tiles[cy * w.cols + cx] = ch;
}

// circle vs solid tile overlap test
function hitsSolid(w, x, y, r) {
  const x0 = Math.floor((x - r) / TILE), x1 = Math.floor((x + r) / TILE);
  const y0 = Math.floor((y - r) / TILE), y1 = Math.floor((y + r) / TILE);
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (!isSolidChar(tileAtCell(w, cx, cy))) continue;
      const rx = cx * TILE, ry = cy * TILE;
      const nx = clamp(x, rx, rx + TILE), ny = clamp(y, ry, ry + TILE);
      if (dist2(x, y, nx, ny) < r * r) return true;
    }
  }
  return false;
}

// Move a circle with axis-separated collision, substepped so fast movers don't tunnel.
function moveCircle(w, p, dx, dy, r) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (r * 0.5)));
  const sx = dx / steps, sy = dy / steps;
  for (let i = 0; i < steps; i++) {
    if (sx) { const nx = p.x + sx; if (!hitsSolid(w, nx, p.y, r)) p.x = nx; }
    if (sy) { const ny = p.y + sy; if (!hitsSolid(w, p.x, ny, r)) p.y = ny; }
  }
  p.x = clamp(p.x, r, w.cols * TILE - r);
  p.y = clamp(p.y, r, w.rows * TILE - r);
}

function segmentHitsSolid(w, x, y, r) {
  return hitsSolid(w, x, y, r === undefined ? 2 : r);
}

export default {
  TILE, PLAYER_R, clamp, randInt, pick, dist2, makeWorld, cellOf, tileAt, tileAtCell,
  isSolidChar, setTile, hitsSolid, moveCircle, segmentHitsSolid
};
