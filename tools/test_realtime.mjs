const base = process.argv[2] || 'http://127.0.0.1:8787';
const code = process.argv[3] || 'RT11';
const mode = process.argv[4] || 'duel';
const runMs = Number(process.argv[5] || 52000);
const wsBase = base.replace(/^http/, 'ws');
const t0 = Date.now(); const log = []; let sent = 0;
function client(name) {
  return new Promise((res) => {
    const ws = new WebSocket(wsBase + '/ws?room=' + code);
    ws.onopen = () => { ws.send(JSON.stringify({ t: 'join', room: code, name })); res({ ws, name }); };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'joined') ws.send(JSON.stringify({ t: 'ready', v: true }));
      if (['roundStart', 'roundEnd', 'matchEnd', 'go'].includes(m.t)) log.push({ t: ((Date.now() - t0) / 1000).toFixed(1), ev: m.t, mode: m.mode || '', reason: m.reason || '' });
    };
  });
}
const cs = [];
(async () => {
  cs.push(await client('a')); cs.push(await client('b'));
  await new Promise((r) => setTimeout(r, 700));
  cs[0].ws.send(JSON.stringify({ t: 'mode', mode }));
  await new Promise((r) => setTimeout(r, 300));
  cs[0].ws.send(JSON.stringify({ t: 'start' }));
  const iv = setInterval(() => { for (const c of cs) { c.ws.send(JSON.stringify({ t: 'input', ax: 0.5, ay: 0.2 })); sent++; } }, 250);
  setTimeout(() => { clearInterval(iv); console.log(JSON.stringify({ log, sent, seconds: (Date.now() - t0) / 1000 })); process.exit(0); }, runMs);
})();
