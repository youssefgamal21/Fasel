(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var T = window.T;
  var params = new URLSearchParams(location.search);
  var pathCode = (location.pathname.match(/^\/r\/([A-Za-z0-9]{1,6})/) || [])[1] || params.get('room') || '';

  var MODE_KEYS = ['party', 'maze', 'duel', 'ctf', 'imposter', 'invigilator'];
  var MODE_INDEX = { maze: 0, duel: 1, ctf: 2, imposter: 3, invigilator: 4 };
  var ACT = { maze: 'actBomb', duel: 'actShoot', ctf: 'actShove', imposter: 'actTask', invigilator: 'actReport' };

  function modeName(key) {
    if (key === 'party') return T('modeParty');
    var i = MODE_INDEX[key];
    return i === undefined ? T('modeParty') : I18N.modes()[i].name;
  }

  var S = { code: '', id: null, token: null, name: '', phase: 'join', players: [], host: false, connected: false, ready: false, mode: null, lastLobby: null, lastState: null, world: { cols: 15, rows: 13 } };

  var canvas = document.getElementById('arena');
  var renderer = new Renderer(canvas, { showNames: false });

  function fitArena() {
    var wrap = document.getElementById('arenaWrap');
    if (!wrap || $('#s-game').classList.contains('hidden')) return;
    var availW = wrap.clientWidth - 16;
    var availH = wrap.clientHeight - 6;
    if (availW <= 0 || availH <= 0) return;
    var ratio = S.world.cols / S.world.rows;
    var w = availW, h = w / ratio;
    if (h > availH) { h = availH; w = h * ratio; }
    canvas.style.width = Math.floor(w) + 'px';
    canvas.style.height = Math.floor(h) + 'px';
    renderer.resize();
  }

  /* ---------- connection ---------- */
  var ws = null, retry = 0, wantJoin = false;

  function connect() {
    var proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(proto + '://' + location.host + '/ws?room=' + encodeURIComponent(S.code || pathCode || ''));
    ws.onopen = function () { retry = 0; S.connected = true; $('#joinErr').textContent = ''; if (wantJoin) sendJoin(); };
    ws.onmessage = function (ev) { var m; try { m = JSON.parse(ev.data); } catch (e) { return; } handle(m); };
    ws.onclose = function () {
      S.connected = false;
      setTimeout(connect, Math.min(5000, 600 * Math.pow(1.6, retry++)));
      if (S.phase !== 'join') toast(T('disconnected'), '#7a2a48');
    };
    ws.onerror = function () {};
  }
  function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }

  function sendJoin() {
    var name = ($('#name').value || '').trim() || T('namePlaceholder');
    localStorage.setItem('fasel_name', name);
    S.name = name;
    send({ t: 'join', room: S.code, name: name, token: S.token || null });
  }

  /* ---------- join ---------- */
  $('#code').value = pathCode.toUpperCase();
  var savedName = localStorage.getItem('fasel_name');
  if (savedName) $('#name').value = savedName;

  $('#joinBtn').addEventListener('click', function () {
    var code = ($('#code').value || '').trim().toUpperCase();
    if (code.length < 4) { $('#joinErr').textContent = T('errCodeShort'); return; }
    if (!($('#name').value || '').trim()) { $('#joinErr').textContent = T('errNameNeeded'); return; }
    S.code = code;
    S.token = sessionStorage.getItem('fasel_token_' + code) || null;
    wantJoin = true;
    if (S.connected) sendJoin(); else connect();
  });
  $('#code').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#joinBtn').click(); });

  function show(name) {
    ['join', 'lobby', 'game'].forEach(function (n) { $('#s-' + n).classList.toggle('hidden', n !== name); });
    if (name === 'game') setTimeout(fitArena, 30);
  }

  /* ---------- toast ---------- */
  var toastEl = document.createElement('div');
  toastEl.id = 'toast';
  document.getElementById('game').appendChild(toastEl);
  var toastTimer = null;
  function toast(text, bg) {
    toastEl.textContent = text;
    toastEl.style.background = bg || 'linear-gradient(180deg,#ff5c92,#ff3d7f)';
    toastEl.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.style.opacity = '0'; }, 2400);
  }

  /* ---------- avatars ---------- */
  function avatarCanvas(p, size) {
    var c = document.createElement('canvas');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = size * dpr; c.height = size * dpr;
    c.style.width = size + 'px'; c.style.height = size + 'px';
    c.className = 'av';
    var ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
    Avatar.draw(ctx, size / 2, size / 2, size * 0.34, p.color, p.avatar || 0, {});
    return c;
  }

  /* ---------- lobby ---------- */
  function renderLobby(msg) {
    S.lastLobby = msg;
    S.players = msg.players || [];
    S.host = !msg.hostId || msg.hostId === S.id;
    $('#lobbyCode').textContent = msg.code;
    var me = S.players.find(function (p) { return p.id === S.id; });
    S.ready = !!(me && me.ready);

    var wrap = $('#slots');
    wrap.innerHTML = '';
    var total = Math.max(8, S.players.length);
    for (var i = 0; i < total; i++) {
      var p = S.players[i];
      var d = document.createElement('div');
      if (!p) { d.className = 'slot empty'; d.textContent = T('emptySlot'); wrap.appendChild(d); continue; }
      d.className = 'slot' + (p.id === S.id ? ' me' : '') + (p.connected ? '' : ' off');
      d.appendChild(avatarCanvas(p, 34));
      var nm = document.createElement('span');
      nm.className = 'nm';
      nm.textContent = p.name + (p.id === msg.hostId ? ' ★' : '');
      d.appendChild(nm);
      if (p.ready) { var r = document.createElement('span'); r.className = 'rd'; r.textContent = T('readyPill'); d.appendChild(r); }
      wrap.appendChild(d);
    }

    $('#hostTools').classList.toggle('hidden', !S.host);
    if (S.host) {
      var row = $('#modes');
      row.innerHTML = '';
      MODE_KEYS.forEach(function (m) {
        var b = document.createElement('button');
        b.textContent = modeName(m);
        if (msg.modeChoice === m) b.className = 'on';
        b.onclick = function () { send({ t: 'mode', mode: m }); };
        row.appendChild(b);
      });
    }
    var rb = $('#readyBtn');
    rb.textContent = S.ready ? T('notReady') : T('ready');
    rb.className = 'btn' + (S.ready ? '' : ' mint');
    var sb = $('#startBtn');
    var n = S.players.filter(function (p) { return p.connected; }).length;
    sb.classList.toggle('hidden', !S.host);
    sb.disabled = n < 2;
    sb.textContent = T('startCount', { n: n });

    renderStrip(S.players.slice().sort(function (a, b) { return (b.score || 0) - (a.score || 0); }));

    if (msg.phase === 'lobby' || msg.phase === 'join') show('lobby'); else show('game');
  }

  $('#readyBtn').addEventListener('click', function () { S.ready = !S.ready; send({ t: 'ready', v: S.ready }); });
  $('#startBtn').addEventListener('click', function () { send({ t: 'start' }); });

  /* ---------- help ---------- */
  function buildHelp() {
    var box = $('#helpModes');
    if (!box) return;
    box.innerHTML = I18N.modes().map(function (m, i) {
      var key = ['maze', 'duel', 'ctf', 'imposter', 'invigilator'][i];
      var icon = { maze: 'bomb', duel: 'target', ctf: 'flag', imposter: 'task', invigilator: 'eye' }[key];
      return '<div class="mode-help"><div class="mi"><svg viewBox="0 0 24 24">' + (ICON[icon] || ICON.dice) + '</svg></div>' +
        '<div class="mt"><b>' + m.name + '</b><p>' + m.goal + '</p><span class="act">' + m.act + '</span></div></div>';
    }).join('');
  }
  function openHelp() { buildHelp(); $('#s-help').classList.remove('hidden'); }
  function closeHelp() { $('#s-help').classList.add('hidden'); }
  $('#helpBtnJoin').addEventListener('click', openHelp);
  $('#helpBtnLobby').addEventListener('click', openHelp);
  $('#helpClose').addEventListener('click', closeHelp);

  /* ---------- game ---------- */
  var overlay = $('#overlay');
  function showOverlay(title, sub, big) {
    $('#ovTitle').textContent = title || '';
    $('#ovSub').textContent = sub || '';
    $('#ovBig').textContent = big || '';
    $('#ovBig').classList.toggle('hidden', !big);
    $('#ovTitle').classList.toggle('hidden', !!big);
    overlay.classList.remove('hidden');
  }
  function hideOverlay() { overlay.classList.add('hidden'); }

  var countTimer = null;
  function countdown(sec, label) {
    clearInterval(countTimer);
    var left = sec;
    showOverlay(label || '', '', Math.max(1, Math.ceil(left - 0.25)));
    countTimer = setInterval(function () {
      left -= 1;
      if (left <= 0.2) { clearInterval(countTimer); hideOverlay(); return; }
      var el = $('#ovBig');
      Sfx.play('tick');
      el.textContent = Math.max(1, Math.ceil(left - 0.25));
      el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    }, 1000);
  }

  var ICON = {
    bomb: '<circle cx="10.3" cy="15" r="7.5" fill="currentColor" stroke="none"/><ellipse cx="7.4" cy="12" rx="2.4" ry="1.7" fill="rgba(0,0,0,.32)" stroke="none" transform="rotate(-25 7.4 12)"/><path d="M15.2 10.2l3.3-3.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="21" cy="3.9" r="1.9" fill="currentColor" stroke="none"/><circle cx="22.6" cy="1.9" r="0.9" fill="currentColor" stroke="none"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    flag: '<path d="M6 21V4M6 4h11l-2.5 4L17 12H6"/>',
    task: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 9h6M9 13h6M9 17h4"/>',
    eye: '<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.8"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="15" cy="9" r="1.2"/><circle cx="9" cy="15" r="1.2"/>'
  };
  var ICON_KEY = { party: 'dice', maze: 'bomb', duel: 'target', ctf: 'flag', imposter: 'task', invigilator: 'eye' };

  function setAction(mode) {
    if (!mode) return;
    var k = ICON_KEY[mode] || 'dice';
    if (mode === 'invigilator' && S.role !== 'invigilator') k = 'task';
    $('#actIcon').innerHTML = '<svg viewBox="0 0 24 24">' + (ICON[k] || ICON.dice) + '</svg>';
    var actKey = ACT[mode] || 'actTask';
    if (mode === 'invigilator' && S.role !== 'invigilator') actKey = 'actCheat';
    $('#actLabel').textContent = T(actKey);
    $('#hudMode').textContent = modeName(mode);
  }

  function renderStrip(scores, s) {
    var strip = $('#statusStrip');
    if (!scores || !scores.length) { strip.innerHTML = ''; return; }
    if (s && s.mode === 'invigilator' && s.players) {
      var html2 = '';
      s.players.forEach(function (pl) {
        var meta = S.players.find(function (q) { return q.id === pl.id; }) || {};
        html2 += '<span class="sc' + (pl.id === S.id ? ' me' : '') + '">' +
          '<i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + (meta.color || '#888') + '"></i>' +
          (meta.name || '') + ' <b>' + (pl.role === 'invigilator' ? '👁' : pl.answers) + '</b></span>';
      });
      strip.innerHTML = html2;
      return;
    }
    var me = scores.find(function (p) { return p.id === S.id; });
    var list = scores.slice(0, 4);
    if (me && !list.find(function (p) { return p.id === S.id; })) list = list.slice(0, 3).concat([me]);
    var html = '';
    list.forEach(function (p) {
      html += '<span class="sc' + (p.id === S.id ? ' me' : '') + '"><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + p.color + '"></i>' + p.name + ' <b>' + (p.score || 0) + '</b></span>';
    });
    strip.innerHTML = html;
  }

  var lastVoteKey = '';
  function renderVote(s) {
    var panel = $('#votePanel');
    if (!s || !s.meeting) { panel.classList.add('hidden'); lastVoteKey = ''; return; }
    var key = I18N.lang + (s.meeting.result ? 'result' : 'v' + Math.ceil(s.meeting.t) + ':' + s.meeting.count);
    if (key === lastVoteKey) return;
    lastVoteKey = key;
    if (s.meeting.result) {
      var r = s.meeting.result;
      var txt = r.ejected ? T(r.ejected.imposter ? 'wasImposter' : 'notImposter', { name: r.ejected.name }) : T('nobodyEjected');
      panel.innerHTML = '<h2>' + T('voteResultTitle') + '</h2><p>' + txt + '</p>';
    } else {
      var html = '<h2>' + T('voteTitle', { n: s.meeting.t }) + '</h2><p>' + T('voteQuestion') + '</p><div class="votegrid">';
      S.players.filter(function (p) { return p.connected; }).forEach(function (p) {
        html += '<button data-id="' + p.id + '">' + p.name + '</button>';
      });
      html += '<button data-id="skip" class="skip">' + T('skip') + '</button></div>';
      panel.innerHTML = html;
      Array.prototype.forEach.call(panel.querySelectorAll('button'), function (b) {
        b.onclick = function () {
          send({ t: 'vote', id: b.getAttribute('data-id') });
          Array.prototype.forEach.call(panel.querySelectorAll('button'), function (x) { x.classList.remove('picked'); });
          b.classList.add('picked');
        };
      });
    }
    panel.classList.remove('hidden');
  }

  function updateObjective(s) {
    var el = $('#hudObj');
    if (!s) { el.textContent = ''; return; }
    if (s.mode === 'imposter') {
      el.textContent = S.role === 'imposter' ? T('objImposter') : T('objTasks', { a: s.done, b: s.need });
    } else if (s.mode === 'invigilator') {
      if (S.role === 'invigilator') el.textContent = T('objCaught', { n: s.caught });
      else {
        var me = s.players.find(function (p) { return p.id === S.id; });
        el.textContent = T('objPaper', { a: me ? me.answers : 0, b: s.need });
      }
    } else if (s.mode === 'duel') {
      var me2 = s.players.find(function (p) { return p.id === S.id; });
      el.textContent = me2 && me2.ammo ? T('objAmmo') : T('objNoAmmo');
    } else {
      el.textContent = '';
    }
  }

  function handle(msg) {
    switch (msg.t) {
      case 'joined':
        S.id = msg.id; S.token = msg.token; S.code = msg.code;
        sessionStorage.setItem('fasel_token_' + msg.code, msg.token);
        show('lobby');
        break;
      case 'lobby':
        renderLobby(msg);
        if (['playing', 'roundend', 'matchend', 'countdown'].indexOf(msg.phase) >= 0) show('game');
        break;
      case 'error':
        $('#joinErr').textContent = T('errWrongRoom', { code: msg.code });
        wantJoin = false;
        break;
      case 'roundStart':
        Sfx.play('tick');
        S.mode = msg.mode;
        setAction(msg.mode);
        $('#hudRound').textContent = T('roundLabel', { a: msg.round, b: msg.total });
        S.world.cols = msg.world.cols; S.world.rows = msg.world.rows;
        requestAnimationFrame(fitArena);
        renderer.setWorld(msg.world);
        renderer.setLobby(S.players);
        show('game');
        countdown(msg.countdown, modeName(msg.mode));
        break;
      case 'state':
        renderer.setLobby(S.players);
        if (msg.world) { S.world.cols = msg.world.cols; S.world.rows = msg.world.rows; }
        renderer.setState(msg);
        S.lastState = msg.s;
        if (msg.s && msg.s.mode) { S.mode = msg.s.mode; setAction(msg.s.mode); }
        if (msg.round) $('#hudRound').textContent = T('roundLabel', { a: msg.round, b: msg.total || 1 });
        if (msg.s && msg.s.timeLeft !== undefined) {
          var t = msg.s.timeLeft;
          $('#hudTimer').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
        }
        if (msg.scores) renderStrip(msg.scores, msg.s);
        updateObjective(msg.s);
        renderVote(msg.s);
        if (msg.phase === 'playing') hideOverlay();
        break;
      case 'go':
        Sfx.play('go');
        hideOverlay();
        break;
      case 'roundEnd':
        Sfx.play('roundEnd');
        var names = (msg.winners || []).map(function (id) {
          var p = S.players.find(function (q) { return q.id === id; });
          return p ? p.name : '';
        }).filter(Boolean);
        showOverlay(T('roundEndTitle'), names.length ? T('wonBy', { names: names.join(' + ') }) : T('nobodyWon'), '');
        break;
      case 'matchEnd':
        Sfx.play('win');
        showOverlay(T('matchEndTitle'), msg.winner ? T('matchWinner', { name: msg.winner.name, score: msg.winner.score }) : '', '');
        break;
      case 'role':
        S.role = msg.role;
        setAction(msg.mode);
        updateObjective(S.lastState);
        if (msg.mode === 'imposter') toast(T(msg.role === 'imposter' ? 'youAreImposter' : 'youAreCrew'), msg.role === 'imposter' ? 'linear-gradient(180deg,#ff5c92,#b81f52)' : 'linear-gradient(180deg,#2ee6c5,#0f9e88)');
        else toast(T(msg.role === 'invigilator' ? 'youAreInvigilator' : 'youAreStudent'), msg.role === 'invigilator' ? 'linear-gradient(180deg,#ffc93c,#c58f00)' : 'linear-gradient(180deg,#2ee6c5,#0f9e88)');
        break;
      case 'boom': Sfx.play('boom'); renderer.event(msg); break;
      case 'shot': Sfx.play('shot'); renderer.event(msg); break;
      case 'pickup': Sfx.play('pickup'); renderer.event(msg); break;
      case 'caught': Sfx.play('catch'); renderer.event(msg); break;
      case 'voteResult': Sfx.play('vote'); break;
      case 'die':
        Sfx.play('die');
        renderer.event(msg);
        if (msg.id === S.id) { toast(T('youDied'), 'linear-gradient(180deg,#ff5c92,#b81f52)'); if (navigator.vibrate) navigator.vibrate(140); }
        break;
      case 'award': case 'steal': case 'fumble': case 'capture': case 'shove':
        renderer.event(msg);
        break;
    }
  }

  /* ---------- controls ---------- */
  var stick = $('#stick'), knob = $('#knob');
  var stickId = null, ax = 0, ay = 0, actionQueued = false;

  function knobAt(dx, dy) { knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; }

  function stickMove(e) {
    var r = stick.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var dx = e.clientX - cx, dy = e.clientY - cy;
    var lim = r.width / 2 - 16, d = Math.hypot(dx, dy);
    if (d > lim) { dx = dx / d * lim; dy = dy / d * lim; }
    knobAt(dx, dy);
    ax = dx / lim; ay = dy / lim;
    if (Math.abs(ax) < 0.14) ax = 0;
    if (Math.abs(ay) < 0.14) ay = 0;
  }

  stick.addEventListener('pointerdown', function (e) {
    stickId = e.pointerId;
    try { stick.setPointerCapture(e.pointerId); } catch (err) {}
    stick.classList.add('live'); stickMove(e); e.preventDefault();
  });
  stick.addEventListener('pointermove', function (e) { if (stickId !== e.pointerId) return; stickMove(e); e.preventDefault(); });
  function stickEnd(e) {
    if (stickId !== null && e.pointerId !== stickId) return;
    stickId = null; stick.classList.remove('live'); knobAt(0, 0); ax = 0; ay = 0;
  }
  stick.addEventListener('pointerup', stickEnd);
  stick.addEventListener('pointercancel', stickEnd);

  var actionBtn = $('#action');
  actionBtn.addEventListener('pointerdown', function (e) {
    actionQueued = true;
    send({ t: 'input', ax: ax, ay: ay, a: 1 });
    if (navigator.vibrate) navigator.vibrate(10);
    e.preventDefault();
  });

  /* Input is only sent when the stick actually changes (or on an action, or a
     slow keep-alive). The server keeps the last input, so silence means "hold". */
  var lastAx = 0, lastAy = 0, lastSentAt = 0;
  setInterval(function () {
    if (!S.connected || S.phase === 'join') return;
    var moved = Math.abs(ax - lastAx) > 0.06 || Math.abs(ay - lastAy) > 0.06;
    if (!moved && !actionQueued && Date.now() - lastSentAt < 4000) return;
    var msg = { t: 'input', ax: ax, ay: ay };
    if (actionQueued) { msg.a = 1; actionQueued = false; }
    lastAx = ax; lastAy = ay; lastSentAt = Date.now();
    send(msg);
  }, 50);

  var keys = {};
  window.addEventListener('keydown', function (e) {
    keys[e.key.toLowerCase()] = true;
    if (e.key === ' ') { actionQueued = true; e.preventDefault(); }
    keyboardVec();
  });
  window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; keyboardVec(); });
  function keyboardVec() {
    var x = (keys['arrowright'] || keys['d'] ? 1 : 0) - (keys['arrowleft'] || keys['a'] ? 1 : 0);
    var y = (keys['arrowdown'] || keys['s'] ? 1 : 0) - (keys['arrowup'] || keys['w'] ? 1 : 0);
    if (stickId !== null) return;
    if (x || y) { var m = Math.hypot(x, y); ax = x / m; ay = y / m; knobAt(ax * 44, ay * 44); }
    else if (ax || ay) { ax = 0; ay = 0; knobAt(0, 0); }
  }

  /* ---------- sound + language ---------- */
  var muteBtn = $('#muteBtn');
  function syncMute() { muteBtn.classList.toggle('off', Sfx.muted); }
  muteBtn.addEventListener('click', function (e) { e.stopPropagation(); Sfx.toggle(); syncMute(); });
  syncMute();
  window.addEventListener('pointerdown', function () { Sfx.unlock(); }, { once: true });

  Array.prototype.forEach.call(document.querySelectorAll('[data-lang-toggle]'), function (b) {
    b.addEventListener('click', function () { I18N.set(I18N.lang === 'ar' ? 'en' : 'ar'); });
  });

  window.onLangChange = function () {
    if (S.lastLobby) renderLobby(S.lastLobby);
    buildHelp();
    setAction(S.mode);
    updateObjective(S.lastState);
    lastVoteKey = '';
    renderVote(S.lastState);
  };

  /* ---------- loop ---------- */
  function loop(now) {
    if (!$('#s-game').classList.contains('hidden')) renderer.frame(now);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  window.addEventListener('resize', function () { fitArena(); renderer.resize(); });
  window.addEventListener('orientationchange', function () { setTimeout(fitArena, 250); });

  I18N.apply();
  /* The socket needs the room code in its URL, so it opens on join. */
})();
