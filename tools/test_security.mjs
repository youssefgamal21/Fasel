// Security regression test: spectators must never control a room.
// Usage: node tools/test_security.mjs http://127.0.0.1:8787 CODE
import assert from 'node:assert/strict';
const base = process.argv[2] || 'http://127.0.0.1:8787';
const code = (process.argv[3] || 'SEC1').toUpperCase();
const wsBase = base.replace(/^http/, 'ws');
function connect() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsBase + '/ws?room=' + encodeURIComponent(code));
    const messages = [];
    ws.onopen = () => resolve({ ws, messages });
    ws.onmessage = (event) => { try { messages.push(JSON.parse(event.data)); } catch {} };
    ws.onerror = reject;
  });
}
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const watcher = await connect();
watcher.ws.send(JSON.stringify({ t: 'watch', room: code }));
const host = await connect();
host.ws.send(JSON.stringify({ t: 'join', room: code, name: 'Host' }));
const guest = await connect();
guest.ws.send(JSON.stringify({ t: 'join', room: code, name: 'Guest' }));
await wait(350);
watcher.ws.send(JSON.stringify({ t: 'mode', mode: 'duel' }));
watcher.ws.send(JSON.stringify({ t: 'start' }));
await wait(350);
const lobbyAfterAttack = [...watcher.messages].reverse().find((m) => m.t === 'lobby');
assert.equal(lobbyAfterAttack?.modeChoice, 'party', 'watcher changed the game mode');
const statusAfterAttack = await fetch(base + '/ws?room=' + encodeURIComponent(code));
const roomAfterAttack = await statusAfterAttack.json();
assert.equal(roomAfterAttack.phase, 'lobby', 'watcher started the match');
const hostJoined = host.messages.find((m) => m.t === 'joined');
assert.ok(hostJoined?.host, 'first player should be host');
host.ws.send(JSON.stringify({ t: 'mode', mode: 'duel' }));
await wait(150);
host.ws.send(JSON.stringify({ t: 'start' }));
await wait(250);
const statusAfterHost = await (await fetch(base + '/ws?room=' + encodeURIComponent(code))).json();
assert.equal(statusAfterHost.phase, 'countdown', 'host could not start the match');
for (const c of [watcher, host, guest]) c.ws.close();
console.log('PASS: watcher is read-only; host can set mode and start.');
