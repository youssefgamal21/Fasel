'use strict';
// One Durable Object per room. Owns the room state, the sockets, and the tick.
import RoomState from './room-state.js';

const TICK_MS = 66;        // 15 Hz game loop
const SAVE_EVERY = 15;     // persist about once a second while a round runs

export class RoomDO {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.room = null;
    this.code = (ctx.id && ctx.id.name) ? String(ctx.id.name).toUpperCase() : 'ROOM';
  }

  net() {
    const ctx = this.ctx;
    return {
      to(pid, msg) {
        if (!pid) return;
        const text = typeof msg === 'string' ? msg : JSON.stringify(msg);
        for (const s of ctx.getWebSockets()) {
          const a = s.deserializeAttachment() || {};
          if (a.pid === pid) { try { s.send(text); } catch (e) {} }
        }
      },
      all(msg) {
        const text = typeof msg === 'string' ? msg : JSON.stringify(msg);
        for (const s of ctx.getWebSockets()) { try { s.send(text); } catch (e) {} }
      }
    };
  }

  async load() {
    if (this.room) return this.room;
    const saved = await this.ctx.storage.get('room');
    const room = new RoomState(this.code);
    room.net = this.net();
    if (saved) room.hydrate(saved);
    // a socket is the only proof a player is here
    const live = new Set();
    for (const s of this.ctx.getWebSockets()) {
      const a = s.deserializeAttachment() || {};
      if (a.pid) live.add(a.pid);
    }
    room.players.forEach((p) => { p.connected = live.has(p.id); });
    this.room = room;
    return room;
  }

  async persist() {
    if (!this.room) return;
    await this.ctx.storage.put('room', this.room.serialize());
  }

  async ensureAlarm(room) {
    if (!room.needsTick()) return;
    const current = await this.ctx.storage.getAlarm();
    if (current === null) await this.ctx.storage.setAlarm(Date.now() + TICK_MS);
  }

  async fetch(request) {
    const upgrade = (request.headers.get('Upgrade') || '').toLowerCase();
    if (upgrade !== 'websocket') {
      const room = await this.load();
      return new Response(JSON.stringify({
        code: this.code, phase: room.phase, ticks: room.tickCount,
        players: room.players.map((p) => p.name + ':' + p.score), sockets: this.ctx.getWebSockets().length
      }), { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    }
    const pair = new WebSocketPair();
    const client = pair[0], server = pair[1];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ pid: null, watch: false });
    await this.load();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    const room = await this.load();
    let msg;
    try { msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw)); } catch (e) { return; }
    if (!msg || typeof msg.t !== 'string') return;
    const att = ws.deserializeAttachment() || {};

    switch (msg.t) {
      case 'join': {
        if (msg.room && String(msg.room).toUpperCase() !== room.code) {
          ws.send(JSON.stringify({ t: 'error', error: 'room', code: room.code }));
          return;
        }
        const p = room.join(msg);
        ws.serializeAttachment({ pid: p.id, watch: false });
        room.afterJoin(p);
        await this.persist();
        await this.ensureAlarm(room);
        return;
      }
      case 'watch': {
        ws.serializeAttachment({ pid: null, watch: true });
        room.sendLobby();
        if (room.phase === 'playing') room.broadcast({ t: 'state', ...room.stateMsg() });
        return;
      }
      case 'input': {
        if (att.pid) room.input(att.pid, msg);
        return;
      }
      case 'ready': {
        if (att.pid) { room.setReady(att.pid, msg.v); await this.persist(); }
        return;
      }
      case 'mode': {
        if (att.pid) { room.setMode(att.pid, msg.mode); await this.persist(); }
        return;
      }
      case 'start': {
        const ok = att.pid ? room.start(att.pid) : false;
        if (ok) { await this.persist(); await this.ensureAlarm(room); }
        return;
      }
      case 'vote': {
        if (att.pid) room.message(att.pid, msg);
        return;
      }
      case 'ping': {
        try { ws.send(JSON.stringify({ t: 'pong', ts: msg.ts })); } catch (e) {}
        return;
      }
    }
  }

  async webSocketClose(ws, code, reason) {
    const att = ws.deserializeAttachment() || {};
    if (att.pid) {
      const anotherSocket = this.ctx.getWebSockets().some((socket) => {
        if (socket === ws) return false;
        const other = socket.deserializeAttachment() || {};
        return other.pid === att.pid;
      });
      if (!anotherSocket) {
        const room = await this.load();
        if (room.leave(att.pid)) await this.persist();
      }
    }
    try { ws.close(code, reason); } catch (e) {}
  }

  async webSocketError(ws) {
    const att = ws.deserializeAttachment() || {};
    if (att.pid) {
      const anotherSocket = this.ctx.getWebSockets().some((socket) => {
        if (socket === ws) return false;
        const other = socket.deserializeAttachment() || {};
        return other.pid === att.pid;
      });
      if (!anotherSocket) {
        const room = await this.load();
        if (room.leave(att.pid)) await this.persist();
      }
    }
  }

  async alarm() {
    const room = await this.load();
    const now = Date.now();
    const scale = Number(this.env.TIME_SCALE || 1) || 1;   // local test only; unset in production
    const dt = (room.lastTick ? Math.min(0.12, (now - room.lastTick) / 1000) : TICK_MS / 1000) * scale;
    room.lastTick = now;
    try { room.tick(dt); } catch (e) { console.error('tick error', e && e.message); }
    if (room.needsTick()) {
      await this.ctx.storage.setAlarm(Date.now() + TICK_MS);
      if (room.tickCount % SAVE_EVERY === 0) await this.persist();
    } else {
      await this.persist();
    }
  }
}
