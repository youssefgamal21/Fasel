// Local load test: N phones + 1 projector against a running wrangler dev server.
// Usage: node tools/test_match.mjs http://127.0.0.1:8787 CODE [players] [inputPerSec] [scaleNote]
const base = process.argv[2] || 'http://127.0.0.1:8787';
const code = (process.argv[3] || 'TEST').toUpperCase();
const N = Number(process.argv[4] || 6);
const INPUT_HZ = Number(process.argv[5] || 5);
const wsBase = base.replace(/^http/, 'ws');

const stats = {
  code, players: N, inputHz: INPUT_HZ,
  started: Date.now(), timeline: [], sent: 0, received: 0,
  byType: {}, perPlayerSent: [], errors: []
};

function connect(name, isWatcher) {
  return new Promise((resolve) => {
    const ws = new WebSocket(wsBase + '/ws?room=' + encodeURIComponent(code));
    const st = { name, ws, sent: 0, recv: 0, byType: {}, id: null, dir: [0, 0], timer: null };
    ws.onopen = () => {
      if (isWatcher) ws.send(JSON.stringify({ t: 'watch', room: code }));
      else ws.send(JSON.stringify({ t: 'join', room: code, name }));
      resolve(st);
    };
    ws.onerror = (e) => { stats.errors.push('ws error ' + name); };
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      st.recv++; stats.received++;
      st.byType[m.t] = (st.byType[m.t] || 0) + 1;
      stats.byType[m.t] = (stats.byType[m.t] || 0) + 1;
      if (m.t === 'joined') { st.id = m.id; ws.send(JSON.stringify({ t: 'ready', v: true })); }
      if (m.t === 'roundStart') stats.timeline.push({ at: Date.now() - stats.started, ev: 'roundStart', mode: m.mode, round: m.round });
      if (m.t === 'roundEnd') stats.timeline.push({ at: Date.now() - stats.started, ev: 'roundEnd', winners: (m.winners || []).length, reason: m.reason });
      if (m.t === 'matchEnd') {
        stats.timeline.push({ at: Date.now() - stats.started, ev: 'matchEnd', scores: (m.scores || []).map((p) => p.name + ':' + p.score) });
        finish();
      }
      if (m.t === 'error') stats.errors.push('server error ' + JSON.stringify(m));
    };
  });
}

function startInput(st) {
  const period = Math.max(50, Math.round(1000 / INPUT_HZ));
  let lastAction = 0;
  st.timer = setInterval(() => {
    if (!st.ws || st.ws.readyState !== 1) return;
    const now = Date.now();
    // a thumb on the stick: hold a direction, then move it
    if (Math.random() < 0.45) {
      const a = Math.random() * Math.PI * 2;
      st.dir = [Math.cos(a), Math.sin(a)];
    }
    const msg = { t: 'input', ax: Number(st.dir[0].toFixed(2)), ay: Number(st.dir[1].toFixed(2)) };
    if (now - lastAction > 1600) { msg.a = 1; lastAction = now; }
    st.ws.send(JSON.stringify(msg));
    st.sent++; stats.sent++;
  }, period);
}

let done = false;
function finish() {
  if (done) return;
  done = true;
  stats.finishedAt = Date.now() - stats.started;
  for (const c of clients) if (c.timer) clearInterval(c.timer);
  setTimeout(() => {
    stats.perPlayerSent = clients.map((c) => ({ name: c.name, sent: c.sent, recv: c.recv, joined: !!c.id }));
    stats.matchSeconds = (stats.finishedAt || 0) / 1000;
    stats.sentPerSecond = Number((stats.sent / Math.max(1, stats.matchSeconds)).toFixed(2));
    console.log(JSON.stringify(stats, null, 2));
    process.exit(0);
  }, 400);
}

const clients = [];
(async () => {
  const watcher = await connect('شاشة', true);
  clients.push(watcher);
  for (let i = 1; i <= N; i++) clients.push(await connect('لاعب' + i, false));
  await new Promise((r) => setTimeout(r, 900));
  const host = clients[1];
  if (process.env.MODE) { host.ws.send(JSON.stringify({ t: 'mode', mode: process.env.MODE })); await new Promise((r) => setTimeout(r, 400)); }
  host.ws.send(JSON.stringify({ t: 'start' }));
  stats.timeline.push({ at: Date.now() - stats.started, ev: 'startSent' });
  for (const c of clients.slice(1)) startInput(c);
  setTimeout(() => { stats.errors.push('timeout: no matchEnd'); finish(); }, Number(process.env.MATCH_TIMEOUT_MS || 240000));
})();
