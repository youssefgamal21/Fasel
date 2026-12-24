/* فاصل — arena renderer: characters, tiles, explosions, juice. Shared by phone + projector. */
(function (global) {
  'use strict';
  var TILE = 32;
  var TAU = Math.PI * 2;

  /* ---------- characters: 8 silhouettes, drawn from the same primitive set ---------- */
  function bodyPath(ctx, shape, r) {
    ctx.beginPath();
    if (shape === 1) { // hexagon
      for (var i = 0; i < 6; i++) {
        var a = -Math.PI / 2 + i * TAU / 6;
        var x = Math.cos(a) * r * 1.02, y = Math.sin(a) * r * 1.02;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
    } else if (shape === 2) { // rounded triangle
      var rr = r * 1.12;
      ctx.moveTo(0, -rr);
      ctx.lineTo(rr * 0.92, rr * 0.72);
      ctx.lineTo(-rr * 0.92, rr * 0.72);
      ctx.closePath();
    } else if (shape === 3) { // star
      for (var s = 0; s < 10; s++) {
        var ang = -Math.PI / 2 + s * Math.PI / 5;
        var rad = s % 2 ? r * 0.72 : r * 1.16;
        var px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
        s ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath();
    } else if (shape === 4) { // capsule
      ctx.ellipse(0, 0, r * 0.86, r * 1.12, 0, 0, TAU);
    } else if (shape === 5) { // diamond
      ctx.moveTo(0, -r * 1.16); ctx.lineTo(r * 1.0, 0); ctx.lineTo(0, r * 1.16); ctx.lineTo(-r * 1.0, 0);
      ctx.closePath();
    } else if (shape === 6) { // squircle blob
      ctx.roundRect ? ctx.roundRect(-r, -r, r * 2, r * 2, r * 0.62) : ctx.arc(0, 0, r, 0, TAU);
    } else if (shape === 7) { // double blob (ears)
      ctx.arc(0, 0, r * 0.98, 0, TAU);
    } else { // 0 = circle
      ctx.arc(0, 0, r, 0, TAU);
    }
  }

  function drawChar(ctx, x, y, r, color, shape, opts) {
    opts = opts || {};
    var look = opts.look || { x: 0, y: 0 };
    var squash = opts.squash || 0;
    var dead = opts.dead;
    ctx.save();
    ctx.translate(x, y);
    if (squash) ctx.scale(1 + squash * 0.12, 1 - squash * 0.12);
    ctx.globalAlpha = dead ? 0.28 : 1;

    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath(); ctx.ellipse(0, r * 0.92, r * 0.85, r * 0.34, 0, 0, TAU); ctx.fill();

    if (shape === 7) {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(-r * 0.72, -r * 0.62, r * 0.34, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.72, -r * 0.62, r * 0.34, 0, TAU); ctx.fill();
    }

    bodyPath(ctx, shape, r);
    var g = ctx.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, shade(color, 28));
    g.addColorStop(0.55, color);
    g.addColorStop(1, shade(color, -26));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(8,4,18,.55)';
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.42, r * 0.3, r * 0.2, -0.5, 0, TAU); ctx.fill();

    // eyes look where you move
    var ex = look.x * r * 0.16, ey = look.y * r * 0.16;
    var eyeR = Math.max(1.6, r * 0.2);
    ctx.fillStyle = '#0d0819';
    ctx.beginPath(); ctx.arc(-r * 0.3 + ex, -r * 0.05 + ey, eyeR, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.3 + ex, -r * 0.05 + ey, eyeR, 0, TAU); ctx.fill();
    if (!dead) {
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.beginPath(); ctx.arc(-r * 0.3 + ex - eyeR * 0.3, -r * 0.05 + ey - eyeR * 0.35, eyeR * 0.34, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.3 + ex - eyeR * 0.3, -r * 0.05 + ey - eyeR * 0.35, eyeR * 0.34, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function shade(hex, amt) {
    var c = hex.replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    var n = parseInt(c, 16);
    var r = Math.min(255, Math.max(0, ((n >> 16) & 255) + amt));
    var g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amt));
    var b = Math.min(255, Math.max(0, (n & 255) + amt));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  global.Avatar = { draw: drawChar, shade: shade };

  /* ---------- renderer ---------- */
  function Renderer(canvas, opts) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.opts = opts || {};
    this.dpr = Math.min(2, global.devicePixelRatio || 1);
    this.world = null;
    this.state = null;
    this.meta = {};
    this.selfId = null;
    this.smooth = {};
    this.particles = [];
    this.rings = [];
    this.last = 0;
    this.shake = 0;
    this.flash = 0;
    this.flashColor = '#fff';
  }

  Renderer.prototype.resize = function () {
    var r = this.canvas.getBoundingClientRect();
    var w = Math.max(1, Math.round(r.width * this.dpr));
    var h = Math.max(1, Math.round(r.height * this.dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  };

  Renderer.prototype.setLobby = function (players) {
    var m = {};
    (players || []).forEach(function (p) { m[p.id] = p; });
    this.meta = m;
  };

  Renderer.prototype.setWorld = function (world) { this.world = world; this.smooth = {}; };

  Renderer.prototype.setState = function (msg) {
    if (msg.world && (!this.world || this.world.cols !== msg.world.cols || this.world.tiles !== msg.world.tiles)) this.setWorld(msg.world);
    this.state = msg.s;
    var self = this;
    if (this.state && this.state.players) {
      this.state.players.forEach(function (p) {
        var s = self.smooth[p.id];
        if (!s) self.smooth[p.id] = { x: p.x, y: p.y, tx: p.x, ty: p.y };
        else { s.tx = p.x; s.ty = p.y; }
      });
    }
  };

  Renderer.prototype.burst = function (x, y, color, n, power) {
    for (var i = 0; i < (n || 14); i++) {
      var a = Math.random() * TAU, sp = (power || 130) * (0.35 + Math.random());
      this.particles.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.45 + Math.random() * 0.4, max: 0.85,
        color: color, size: 1.6 + Math.random() * 2.6
      });
    }
  };

  Renderer.prototype.ring = function (x, y, color, r0, r1) {
    this.rings.push({ x: x, y: y, color: color, t: 0, dur: 0.42, r0: r0 || 6, r1: r1 || 44 });
  };

  Renderer.prototype.event = function (msg) {
    var self = this;
    var pos = function (id) {
      var p = self.state && self.state.players && self.state.players.find(function (q) { return q.id === id; });
      return p ? { x: p.x, y: p.y, color: (self.meta[id] || {}).color || '#fff' } : null;
    };
    if (msg.t === 'die') {
      var p = pos(msg.id);
      if (p) { this.burst(p.x, p.y, p.color, 22, 190); this.ring(p.x, p.y, '#ff5d7a', 8, 50); this.shake = 9; this.flash = 0.35; this.flashColor = '#ff3d7f'; }
    } else if (msg.t === 'boom' && msg.cells) {
      this.shake = Math.max(this.shake, 5);
      var w = this.world;
      if (w) {
        msg.cells.forEach(function (i) {
          var cx = i % w.cols, cy = Math.floor(i / w.cols);
          self.burst(cx * TILE + 16, cy * TILE + 16, Math.random() < 0.5 ? '#ffc93c' : '#ff8a3d', 6, 120);
        });
      }
    } else if (msg.t === 'pickup') {
      var q = pos(msg.id); if (q) { this.burst(q.x, q.y, '#2ee6c5', 10, 90); this.ring(q.x, q.y, '#2ee6c5', 6, 34); }
    } else if (msg.t === 'capture') {
      this.shake = 10; this.flash = 0.28; this.flashColor = '#ffc93c';
    } else if (msg.t === 'steal' || msg.t === 'fumble') {
      var f = pos(msg.id); if (f) { this.burst(f.x, f.y, '#ffc93c', 10, 100); this.ring(f.x, f.y, '#ffc93c', 6, 30); }
    } else if (msg.t === 'shot') {
      var s = pos(msg.id); if (s) this.ring(s.x, s.y, '#ffc93c', 4, 18);
    } else if (msg.t === 'shove') {
      var sh = pos(msg.id); if (sh) { this.ring(sh.x, sh.y, '#b388ff', 8, 40); this.shake = Math.max(this.shake, 4); }
    }
  };

  Renderer.prototype.frame = function (now) {
    var dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016;
    this.last = now;
    this.resize();
    var ctx = this.ctx, cw = this.canvas.width, ch = this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#080510';
    ctx.fillRect(0, 0, cw, ch);
    if (!this.world) return;

    var cols = this.world.cols, rows = this.world.rows;
    var pad = 6 * this.dpr;
    var scale = Math.min((cw - pad * 2) / (cols * TILE), (ch - pad * 2) / (rows * TILE));
    var ox = (cw - cols * TILE * scale) / 2, oy = (ch - rows * TILE * scale) / 2;
    if (this.shake > 0.2) {
      ox += (Math.random() - 0.5) * this.shake * this.dpr;
      oy += (Math.random() - 0.5) * this.shake * this.dpr;
      this.shake *= 0.88;
    }

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    this.drawFloor(ctx, cols, rows);
    this.drawTiles(ctx, cols, rows);
    this.drawZones(ctx);
    this.drawFlags(ctx);
    this.drawPowerups(ctx);
    this.drawBombs(ctx);
    this.drawPlayers(ctx, dt);
    this.drawBlasts(ctx);
    this.drawParticles(ctx, dt);
    this.drawRings(ctx, dt);
    this.drawScoreHud(ctx, cols);
    ctx.restore();

    if (this.flash > 0.01) {
      ctx.globalAlpha = this.flash;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, cw, ch);
      ctx.globalAlpha = 1;
      this.flash *= 0.82;
    }
  };

  Renderer.prototype.drawFloor = function (ctx, cols, rows) {
    var g = ctx.createLinearGradient(0, 0, cols * TILE, rows * TILE);
    g.addColorStop(0, '#1a1236');
    g.addColorStop(1, '#120c26');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cols * TILE, rows * TILE);
    ctx.fillStyle = 'rgba(255,255,255,.028)';
    for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) if ((x + y) % 2 === 0) ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
  };

  Renderer.prototype.rr = function (ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  Renderer.prototype.drawTiles = function (ctx, cols, rows) {
    var t = this.world.tiles;
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var c = t[y * cols + x], px = x * TILE, py = y * TILE;
        if (c === '#') {
          ctx.fillStyle = 'rgba(0,0,0,.5)';
          this.rr(ctx, px + 2, py + 5, TILE - 2, TILE - 2, 7); ctx.fill();
          var wg = ctx.createLinearGradient(px, py, px, py + TILE);
          wg.addColorStop(0, '#3b2a68'); wg.addColorStop(1, '#241a45');
          ctx.fillStyle = wg;
          this.rr(ctx, px + 1, py + 1, TILE - 2, TILE - 2, 7); ctx.fill();
          ctx.strokeStyle = 'rgba(179,136,255,.18)'; ctx.lineWidth = 1;
          this.rr(ctx, px + 1.5, py + 1.5, TILE - 3, TILE - 3, 7); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,.08)';
          this.rr(ctx, px + 5, py + 4, TILE - 10, 4, 2); ctx.fill();
        } else if (c === 'C') {
          ctx.fillStyle = 'rgba(0,0,0,.5)';
          this.rr(ctx, px + 2, py + 5, TILE - 4, TILE - 4, 7); ctx.fill();
          var cg = ctx.createLinearGradient(px, py, px, py + TILE);
          cg.addColorStop(0, '#a9743c'); cg.addColorStop(1, '#6b4523');
          ctx.fillStyle = cg;
          this.rr(ctx, px + 2, py + 2, TILE - 4, TILE - 4, 7); ctx.fill();
          ctx.strokeStyle = 'rgba(20,10,4,.5)'; ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px + 2, py + TILE / 2); ctx.lineTo(px + TILE - 2, py + TILE / 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,.16)';
          this.rr(ctx, px + 5, py + 5, TILE - 10, 3, 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,220,150,.5)';
          ctx.beginPath(); ctx.arc(px + 8, py + 8, 1.6, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.arc(px + TILE - 8, py + TILE - 8, 1.6, 0, TAU); ctx.fill();
        }
      }
    }
  };

  Renderer.prototype.drawZones = function (ctx) {
    var s = this.state; if (!s) return;
    if (s.mode === 'ctf' && s.flags) {
      [[48, 208, '79,195,247'], [496, 208, '255,93,122']].forEach(function (b) {
        ctx.fillStyle = 'rgba(' + b[2] + ',.10)';
        ctx.beginPath(); ctx.arc(b[0], b[1], 46, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(' + b[2] + ',.5)'; ctx.setLineDash([7, 7]); ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(b[0], b[1], 46, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      });
    }
    if (s.tasks) {
      s.tasks.forEach(function (t) {
        ctx.fillStyle = t.done ? 'rgba(46,230,197,.16)' : 'rgba(255,201,60,.14)';
        ctx.beginPath(); ctx.arc(t.x, t.y, 21, 0, TAU); ctx.fill();
        ctx.strokeStyle = t.done ? '#2ee6c5' : '#ffc93c'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = t.done ? '#2ee6c5' : '#ffc93c';
        ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(t.done ? '✓' : (t.glyph || '•'), t.x, t.y + 1);
      });
    }
    if (s.bodies) {
      s.bodies.forEach(function (b) {
        ctx.save(); ctx.translate(b.x, b.y);
        ctx.fillStyle = 'rgba(255,61,127,.18)';
        ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,61,127,.7)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#ff3d7f'; ctx.font = 'bold 18px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('✖', 0, 1);
        ctx.restore();
      });
    }
    if (s.pings) {
      var tt = performance.now() / 260;
      s.pings.forEach(function (p) {
        var k = (tt % 1);
        ctx.strokeStyle = 'rgba(255,201,60,' + (0.75 * (1 - k)) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, 8 + k * 34, 0, TAU); ctx.stroke();
      });
    }
    if (s.desk) {
      ctx.fillStyle = 'rgba(255,201,60,.12)';
      this.rr(ctx, s.desk.x - 18, s.desk.y - 12, 36, 24, 5); ctx.fill();
      ctx.strokeStyle = 'rgba(255,201,60,.6)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffc93c'; ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('📄', s.desk.x, s.desk.y + 1);
    }
  };

  Renderer.prototype.drawFlags = function (ctx) {
    var s = this.state; if (!s || !s.flags) return;
    s.flags.forEach(function (f) {
      var col = f.team === 0 ? '#38d6ff' : '#ff5d7a';
      ctx.save(); ctx.translate(f.x, f.y);
      if (f.carried) ctx.scale(0.82, 0.82);
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      ctx.beginPath(); ctx.ellipse(0, 13, 9, 4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#e8e2ff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-7, 13); ctx.lineTo(-7, -15); ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(-6, -15); ctx.lineTo(14, -9); ctx.lineTo(-6, -3); ctx.closePath(); ctx.fill();
      ctx.restore();
    });
  };

  Renderer.prototype.drawPowerups = function (ctx) {
    var s = this.state; if (!s || !s.powerups) return;
    var glyph = { bomb: '💣', range: '💥', speed: '⚡' };
    var col = { bomb: '#ff8a3d', range: '#ffc93c', speed: '#2ee6c5' };
    var t = performance.now() / 380;
    s.powerups.forEach(function (p) {
      ctx.save(); ctx.translate(p.x, p.y);
      ctx.scale(1 + Math.sin(t) * 0.07, 1 + Math.sin(t) * 0.07);
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, TAU); ctx.fill();
      ctx.fillStyle = '#150f2b';
      ctx.strokeStyle = col[p.type] || '#fff'; ctx.lineWidth = 2.5;
      this.rr(ctx, -11, -11, 22, 22, 7); ctx.fill(); ctx.stroke();
      ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(glyph[p.type] || '?', 0, 1);
      ctx.restore();
    }, this);
  };

  Renderer.prototype.drawBombs = function (ctx) {
    var s = this.state; if (!s || !s.bombs) return;
    var now = performance.now();
    s.bombs.forEach(function (b) {
      var hot = b.fuse < 0.8;
      var k = hot ? 1 + Math.sin(now / 45) * 0.13 : 1;
      ctx.save(); ctx.translate(b.x, b.y); ctx.scale(k, k);
      ctx.fillStyle = 'rgba(0,0,0,.5)';
      ctx.beginPath(); ctx.ellipse(0, 12, 12, 5, 0, 0, TAU); ctx.fill();
      if (hot) { ctx.fillStyle = 'rgba(255,61,127,.3)'; ctx.beginPath(); ctx.arc(0, 0, 19, 0, TAU); ctx.fill(); }
      var g = ctx.createRadialGradient(-4, -5, 2, 0, 0, 13);
      g.addColorStop(0, '#5b4a86'); g.addColorStop(0.6, '#221838'); g.addColorStop(1, '#0b0718');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = hot ? '#ff3d7f' : '#4a3580'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.beginPath(); ctx.ellipse(-4.5, -5, 3.6, 2.3, -0.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(4, -10); ctx.quadraticCurveTo(9, -17, 13, -13); ctx.stroke();
      ctx.fillStyle = hot ? '#fff6c4' : '#ffc93c';
      ctx.beginPath(); ctx.arc(13, -13, 3.6, 0, TAU); ctx.fill();
      ctx.restore();
    });
  };

  Renderer.prototype.drawBlasts = function (ctx) {
    var s = this.state; if (!s || !s.blasts) return;
    s.blasts.forEach(function (b) {
      var g = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, 19);
      g.addColorStop(0, 'rgba(255,255,255,.98)');
      g.addColorStop(0.35, 'rgba(255,214,90,.95)');
      g.addColorStop(0.7, 'rgba(255,110,60,.75)');
      g.addColorStop(1, 'rgba(255,61,127,0)');
      ctx.fillStyle = g;
      this.rr(ctx, b.x - 16, b.y - 16, 32, 32, 9); ctx.fill();
    }, this);
  };

  Renderer.prototype.drawPlayers = function (ctx, dt) {
    var s = this.state; if (!s || !s.players) return;
    var self = this, k = 1 - Math.exp(-26 * dt);
    s.players.forEach(function (p) {
      var sm = self.smooth[p.id] || (self.smooth[p.id] = { x: p.x, y: p.y, tx: p.x, ty: p.y });
      var moving = Math.abs(sm.tx - sm.x) + Math.abs(sm.ty - sm.y) > 0.4;
      sm.x += (sm.tx - sm.x) * k; sm.y += (sm.ty - sm.y) * k;
      var meta = self.meta[p.id] || {};
      var color = meta.color || '#b388ff';
      var shape = meta.avatar === undefined ? 0 : meta.avatar;
      var isSelf = p.id === self.selfId;
      var look = moving ? { x: (sm.tx - sm.x) / 4, y: (sm.ty - sm.y) / 4 } : { x: 0, y: 0 };
      var bob = moving ? Math.sin(performance.now() / 90) * 0.12 : 0;

      if (isSelf) {
        ctx.strokeStyle = 'rgba(255,201,60,.85)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(sm.x, sm.y, 20, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#ffc93c';
        var by = Math.sin(performance.now() / 240) * 2;
        ctx.beginPath(); ctx.moveTo(sm.x, sm.y - 25 + by); ctx.lineTo(sm.x - 7, sm.y - 35 + by); ctx.lineTo(sm.x + 7, sm.y - 35 + by);
        ctx.closePath(); ctx.fill();
      }
      if (p.team === 0 || p.team === 1) {
        ctx.strokeStyle = p.team === 0 ? 'rgba(56,214,255,.9)' : 'rgba(255,93,122,.9)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(sm.x, sm.y, 18, 0, TAU); ctx.stroke();
      }
      drawChar(ctx, sm.x, sm.y, 13, color, shape, { look: look, squash: bob, dead: p.alive === false });

      if (p.role === 'invigilator') {
        ctx.fillStyle = '#ffc93c'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('👁', sm.x, sm.y - 22);
      }
      if (p.cheat) {
        ctx.strokeStyle = 'rgba(255,201,60,.9)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(sm.x, sm.y, 21, 0, TAU); ctx.stroke();
      }
      if (p.finished) {
        ctx.fillStyle = '#2ee6c5'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('✓', sm.x + 14, sm.y - 14);
      }
      if (p.stun) {
        ctx.fillStyle = '#ffc93c'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('✷', sm.x, sm.y - 18);
      }
      if (s.mode === 'duel' && p.alive !== false) {
        ctx.fillStyle = p.ammo ? '#ffc93c' : 'rgba(255,255,255,.22)';
        ctx.beginPath(); ctx.arc(sm.x, sm.y - 20, 3.2, 0, TAU); ctx.fill();
      }
      if (p.carries !== null && p.carries !== undefined) {
        ctx.fillStyle = p.carries === 0 ? '#38d6ff' : '#ff5d7a';
        ctx.beginPath(); ctx.arc(sm.x + 12, sm.y - 13, 5.5, 0, TAU); ctx.fill();
      }
      if (self.opts.showNames && meta.name) {
        ctx.font = '700 11px "Cairo", system-ui, sans-serif';
        ctx.textAlign = 'center';
        var tw = ctx.measureText(meta.name).width + 14;
        ctx.fillStyle = 'rgba(8,5,16,.72)';
        self.rr(ctx, sm.x - tw / 2, sm.y + 15, tw, 17, 8); ctx.fill();
        ctx.fillStyle = color;
        ctx.fillText(meta.name, sm.x, sm.y + 28);
      }
    });

    if (s.bullets) s.bullets.forEach(function (b) {
      ctx.save();
      ctx.shadowColor = '#ffc93c'; ctx.shadowBlur = 14;
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(b.x, b.y, 4.6, 0, TAU); ctx.fill();
      ctx.restore();
    });
    if (s.drops) s.drops.forEach(function (d) {
      ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(d.x, d.y, 7.5, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ffc93c';
      ctx.beginPath(); ctx.arc(d.x, d.y, 2.6, 0, TAU); ctx.fill();
    });
  };

  Renderer.prototype.drawParticles = function (ctx, dt) {
    var live = [];
    for (var i = 0; i < this.particles.length; i++) {
      var p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.94; p.vy *= 0.94; p.vy += 90 * dt;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
      live.push(p);
    }
    ctx.globalAlpha = 1;
    this.particles = live.slice(-260);
  };

  Renderer.prototype.drawRings = function (ctx, dt) {
    var live = [];
    for (var i = 0; i < this.rings.length; i++) {
      var r = this.rings[i];
      r.t += dt;
      var k = r.t / r.dur;
      if (k >= 1) continue;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = r.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * k, 0, TAU); ctx.stroke();
      live.push(r);
    }
    ctx.globalAlpha = 1;
    this.rings = live;
  };

  Renderer.prototype.drawScoreHud = function (ctx, cols) {
    var s = this.state; if (!s || !s.teamScore) return;
    ctx.save();
    ctx.font = '800 28px "Baloo Bhaijaan 2", system-ui, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#38d6ff'; ctx.textAlign = 'left';
    ctx.fillText(String(s.teamScore[0]), 14, 10);
    ctx.fillStyle = '#ff5d7a'; ctx.textAlign = 'right';
    ctx.fillText(String(s.teamScore[1]), cols * TILE - 14, 10);
    ctx.restore();
  };

  global.Renderer = Renderer;
})(window);
