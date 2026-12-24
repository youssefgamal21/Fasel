'use strict';
// FASEL · فاصل — Cloudflare Worker entry.
// Static pages are served by the assets binding; every socket goes to the room's
// Durable Object, one object per room code.
export { RoomDO } from './room-do.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function newCode() {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  let s = '';
  for (let i = 0; i < 4; i++) s += ALPHABET[bytes[i] % ALPHABET.length];
  return s;
}

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

async function asset(env, request, path) {
  const url = new URL(request.url);
  const target = new URL(path, url.origin).toString();
  const res = await env.ASSETS.fetch(new Request(target, { method: 'GET', headers: request.headers }));
  // pages must never be served stale after a deploy
  const headers = new Headers(res.headers);
  headers.set('Cache-Control', 'no-store');
  return new Response(res.body, { status: res.status, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/ws') {
      const code = (url.searchParams.get('room') || '').toUpperCase().slice(0, 6);
      if (!/^[A-Z0-9]{4,6}$/.test(code)) return new Response('room code required', { status: 400 });
      const id = env.ROOMS.idFromName(code);
      return env.ROOMS.get(id).fetch(request);
    }

    if (path === '/api/info') {
      return json({ code: (url.searchParams.get('room') || '').toUpperCase(), addresses: [] });
    }

    if (path === '/api/room') {
      const code = newCode();
      return json({ code, join: '/r/' + code, display: '/display/' + code });
    }

    if (path === '/host') {
      return Response.redirect(new URL('/display/' + newCode(), url).toString(), 302);
    }

    if (path === '/health') return new Response('ok');

    if (/^\/display(\/[A-Za-z0-9]{1,6})?\/?$/.test(path)) {
      if (path === '/display' || path === '/display/') {
        return Response.redirect(new URL('/host', url).toString(), 302);
      }
      return asset(env, request, '/display.html');
    }

    if (/^\/r\/[A-Za-z0-9]{1,6}\/?$/.test(path)) return asset(env, request, '/play.html');
    if (path === '/' || path === '/play' || path === '/play.html') return asset(env, request, '/play.html');

    return env.ASSETS.fetch(request);
  }
};
