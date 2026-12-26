'use strict';
// A room: lobby, match flow, scores, and the mode rules layer.
// Transport-agnostic: the Durable Object supplies `net` (to/all) and calls tick().
import maze from './modes/maze.js';
import duel from './modes/duel.js';
import ctf from './modes/ctf.js';
import imposter from './modes/imposter.js';
import invigilator from './modes/invigilator.js';

export const MODES = { maze, duel, ctf, imposter, invigilator };
const PARTY_ORDER = ['maze', 'duel', 'ctf', 'imposter', 'invigilator'];
const COLORS = ['#ff5d5d', '#4fc3f7', '#ffd54f', '#7ee081', '#c792ea', '#ff9f43', '#4dd0e1', '#f06292'];
const COUNTDOWN = 3.2;
const ROUND_END = 3.6;
const MATCH_END = 10;

let seq = 0;
function newToken() { return crypto.randomUUID().replace(/-/g, ''); }
function newId() { return 'p' + (++seq).toString(36) + Math.random().toString(36).slice(2, 6); }

export default class RoomState {
  constructor(code) {
    this.code = code;
    this.players = [];
    this.phase = 'lobby';
    this.modeChoice = 'party';
    this.queue = [];
    this.roundIndex = 0;
    this.timer = 0;
    this.world = null;
    this.mode = null;
    this.round = [];
    this.lastResult = null;
    this.hostId = null;
    this.tickCount = 0;
    this.createdAt = Date.now();
    this.lastTick = 0;
    // set by the Durable Object
    this.net = { to: function () {}, all: function () {} };
  }

  // ---- persistence ---------------------------------------------------
  serialize() {
    return {
      code: this.code,
      players: this.players,
      phase: this.phase,
      modeChoice: this.modeChoice,
      queue: this.queue,
      roundIndex: this.roundIndex,
      timer: this.timer,
      world: this.world,
      modeKey: this.mode ? this.mode.key : null,
      roundIds: this.round.map((p) => p.id),
      lastResult: this.lastResult,
      hostId: this.hostId,
      tickCount: this.tickCount,
      createdAt: this.createdAt
    };
  }

  hydrate(data) {
    if (!data) return;
    this.code = data.code || this.code;
    this.players = data.players || [];
    this.phase = data.phase || 'lobby';
    this.modeChoice = data.modeChoice || 'party';
    this.queue = data.queue || [];
    this.roundIndex = data.roundIndex || 0;
    this.timer = data.timer || 0;
    this.world = data.world || null;
    this.mode = data.modeKey ? MODES[data.modeKey] || null : null;
    this.lastResult = data.lastResult || null;
    this.hostId = data.hostId || null;
    this.tickCount = data.tickCount || 0;
    this.createdAt = data.createdAt || Date.now();
    const byId = {};
    this.players.forEach((p) => { byId[p.id] = p; });
    this.round = (data.roundIds || []).map((id) => byId[id]).filter(Boolean);
  }

  needsTick() {
    return this.phase === 'countdown' || this.phase === 'playing' || this.phase === 'roundend' || this.phase === 'matchend';
  }

  // ---- players -------------------------------------------------------
  join(msg) {
    const name = String(msg.name || '').trim().slice(0, 14) || 'لاعب';
    let p = msg.token ? this.players.find((q) => q.token === msg.token) : null;
    if (p) {
      p.connected = true;
      p.name = name || p.name;
      p.lastSeen = Date.now();
    } else {
      const used = new Set(this.players.map((q) => q.color));
      const color = COLORS.find((c) => !used.has(c)) || COLORS[this.players.length % COLORS.length];
      const usedAv = new Set(this.players.map((q) => q.avatar));
      let avatar = 0;
      while (usedAv.has(avatar) && avatar < 8) avatar++;
      p = {
        id: newId(), token: newToken(),
        name, color, avatar: avatar % 8, ready: false, connected: true,
        score: 0, wins: 0, alive: true, x: 0, y: 0, team: 0,
        input: { ax: 0, ay: 0, action: false }, lastSeen: Date.now()
      };
      this.players.push(p);
      if (!this.hostId) this.hostId = p.id;
    }
    if (this.phase === 'playing' || this.phase === 'countdown') {
      if (!this.round.find((q) => q.id === p.id)) p.spectating = true;
    }
    return p;
  }

  // called once the socket is attached to the player id
  afterJoin(p) {
    this.sendLobby();
    this.sendTo(p, {
      t: 'joined', id: p.id, token: p.token, code: this.code,
      host: this.hostId === p.id, color: p.color, avatar: p.avatar
    });
    if (this.phase === 'playing' || this.phase === 'countdown') this.sendTo(p, { t: 'state', ...this.stateMsg() });
  }

  playerOf(pid) { return this.players.find((p) => p.id === pid) || null; }

  ensureHost() {
    const current = this.playerOf(this.hostId);
    if (current && current.connected) return;
    const next = this.players.find((p) => p.connected);
    this.hostId = next ? next.id : null;
  }

  leave(pid) {
    const p = this.playerOf(pid);
    if (!p) return false;
    p.connected = false;
    p.input = { ax: 0, ay: 0, action: false };
    if (this.hostId === pid) this.ensureHost();
    this.sendLobby();
    return true;
  }

  // ---- lobby ---------------------------------------------------------
  lobbyMsg() {
    return {
      t: 'lobby',
      code: this.code,
      phase: this.phase,
      modeChoice: this.modeChoice,
      hostId: this.hostId,
      players: this.players.map((p) => ({
        id: p.id, name: p.name, color: p.color, avatar: p.avatar, ready: p.ready,
        connected: p.connected, score: p.score, wins: p.wins
      }))
    };
  }

  sendLobby() { this.broadcast(this.lobbyMsg()); }

  setReady(pid, v) {
    const p = this.playerOf(pid);
    if (!p || !p.connected || (this.phase !== 'lobby' && this.phase !== 'matchend')) return;
    p.ready = !!v;
    this.sendLobby();
  }

  setMode(pid, mode) {
    if (this.phase !== 'lobby' || !this.isHost(pid)) return;
    if (mode !== 'party' && !MODES[mode]) return;
    this.modeChoice = mode;
    this.sendLobby();
  }

  // Kept as a compatibility wrapper; the caller must supply the host player id.
  setModeByHost(pid, mode) { this.setMode(pid, mode); }

  isHost(pid) { const p = this.playerOf(pid); return !!p && p.connected && this.hostId === pid; }

  start(pid) {
    if (this.phase !== 'lobby' && this.phase !== 'matchend') return false;
    if (!this.isHost(pid)) return false;
    if (this.activePlayers().length < 2) return false;
    this.queue = this.modeChoice === 'party' ? PARTY_ORDER.slice() : [this.modeChoice, this.modeChoice];
    this.roundIndex = -1;
    this.players.forEach((q) => { q.score = 0; q.wins = 0; });
    this.nextRound();
    return true;
  }

  activePlayers() { return this.players.filter((p) => p.connected); }

  nextRound() {
    this.roundIndex++;
    if (this.roundIndex >= this.queue.length) return this.finishMatch();
    const key = this.queue[this.roundIndex];
    this.mode = MODES[key];
    this.round = this.activePlayers();
    this.round.forEach((p) => { p.spectating = false; });
    this.players.forEach((p) => { if (!this.round.includes(p)) p.spectating = true; });
    this.world = this.mode.setup(this);
    this.phase = 'countdown';
    this.timer = COUNTDOWN;
    this.broadcast({
      t: 'roundStart',
      mode: key, label: this.mode.label,
      round: this.roundIndex + 1, total: this.queue.length,
      countdown: COUNTDOWN,
      world: { cols: this.world.cols, rows: this.world.rows, tiles: this.world.tiles.join('') }
    });
    this.sendLobby();
  }

  endRound(result) {
    this.phase = 'roundend';
    this.timer = ROUND_END;
    const winners = result.winners || [];
    for (const id of winners) {
      const p = this.players.find((q) => q.id === id);
      if (p) { p.wins++; p.score += 3; }
    }
    this.lastResult = { winners, reason: result.reason, scores: this.scoreboard() };
    this.broadcast({ t: 'roundEnd', winners, reason: result.reason, scores: this.scoreboard(), label: this.mode ? this.mode.label : '' });
  }

  finishMatch() {
    this.phase = 'matchend';
    this.timer = MATCH_END;
    this.mode = null;
    this.world = null;
    this.round = [];
    const board = this.scoreboard();
    this.broadcast({ t: 'matchEnd', scores: board, winner: board[0] || null });
  }

  scoreboard() {
    return this.players
      .slice()
      .sort((a, b) => b.score - a.score || b.wins - a.wins)
      .map((p) => ({ id: p.id, name: p.name, color: p.color, avatar: p.avatar, score: p.score, wins: p.wins, team: p.team, connected: p.connected }));
  }

  // ---- scoring helpers used by modes --------------------------------
  award(p, pts, reason) {
    if (!p) return;
    p.score += pts;
    this.emit({ t: 'award', id: p.id, pts, reason });
  }

  kill(victim, killer) {
    if (!victim || !victim.alive) return;
    victim.alive = false;
    if (killer && killer.id !== victim.id) this.award(killer, 1, 'kill');
    this.emit({ t: 'die', id: victim.id, by: killer ? killer.id : null });
  }

  // ---- messaging -----------------------------------------------------
  sendTo(p, msg) {
    if (p) this.net.to(p.id, msg);
  }

  broadcast(msg) { this.net.all(msg); }

  emit(msg) { this.broadcast(msg); }

  stateMsg() {
    const s = this.mode && this.world ? this.mode.snapshot(this, this.world) : null;
    return {
      t: 'state',
      phase: this.phase,
      mode: this.mode ? this.mode.key : null,
      label: this.mode ? this.mode.label : '',
      round: this.roundIndex + 1,
      total: this.queue.length,
      timer: Math.max(0, this.timer),
      world: this.world ? { cols: this.world.cols, rows: this.world.rows, tiles: this.world.tiles.join('') } : null,
      s,
      scores: this.scoreboard()
    };
  }

  // ---- input ---------------------------------------------------------
  input(pid, msg) {
    const p = this.playerOf(pid);
    if (!p || !p.connected || !this.round.some((player) => player.id === pid) || this.phase !== 'playing') return;
    const ax = Math.max(-1, Math.min(1, Number(msg.ax) || 0));
    const ay = Math.max(-1, Math.min(1, Number(msg.ay) || 0));
    p.input.ax = ax;
    p.input.ay = ay;
    if (msg.a) p.input.action = true;
    p.lastSeen = Date.now();
  }

  message(pid, msg) {
    const p = this.playerOf(pid);
    if (!p || !p.connected || !this.round.some((player) => player.id === pid) || this.phase !== 'playing') return;
    if (!this.mode || !this.world || !this.mode.onMessage) return;
    this.mode.onMessage(this, this.world, p, msg);
  }

  // ---- loop ----------------------------------------------------------
  tick(dt) {
    this.tickCount++;
    if (this.phase === 'countdown') {
      this.timer -= dt;
      if (this.timer <= 0) { this.phase = 'playing'; this.timer = 0; this.broadcast({ t: 'go' }); }
    } else if (this.phase === 'playing' && this.mode && this.world) {
      this.mode.update(this, this.world, dt);
      const end = this.mode.checkEnd(this, this.world);
      if (end) this.endRound(end);
    } else if (this.phase === 'roundend') {
      this.timer -= dt;
      if (this.timer <= 0) this.nextRound();
    } else if (this.phase === 'matchend') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.phase = 'lobby';
        this.players.forEach((p) => { p.ready = false; });
        this.sendLobby();
      }
    }

    if (this.phase === 'playing' && this.world) {
      this.broadcast({ t: 'state', ...this.stateMsg() });
    }
    if (this.tickCount % 60 === 0) {
      const now = Date.now();
      this.players = this.players.filter((p) => p.connected || now - p.lastSeen < 300000);
      if (!this.playerOf(this.hostId) || !this.playerOf(this.hostId).connected) this.ensureHost();
      const ids = {};
      this.players.forEach((p) => { ids[p.id] = true; });
      this.round = this.round.filter((p) => ids[p.id]);
    }
  }
}
