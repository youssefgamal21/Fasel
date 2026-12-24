/* فاصل — tiny synthesised sound effects (no audio files). */
(function (global) {
  'use strict';
  var ctx = null, master = null, muted = false;
  try { muted = localStorage.getItem('fasel_mute') === '1'; } catch (e) {}

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    var c = ensure(); if (!c || muted) return;
    var t0 = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol == null ? 0.25 : vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, sweepTo) {
    var c = ensure(); if (!c || muted) return;
    var t0 = c.currentTime;
    var len = Math.max(1, Math.floor(c.sampleRate * dur));
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource(); src.buffer = buf;
    var f = c.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(filterFreq || 900, t0);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
    var g = c.createGain();
    g.gain.setValueAtTime(vol == null ? 0.4 : vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  }

  var SFX = {
    unlock: function () { ensure(); },
    get muted() { return muted; },
    toggle: function () {
      muted = !muted;
      try { localStorage.setItem('fasel_mute', muted ? '1' : '0'); } catch (e) {}
      if (!muted) this.play('tick');
      return muted;
    },
    play: function (name) {
      if (muted) return;
      switch (name) {
        case 'plant': tone(160, 0.12, 'square', 0.16, 90); break;
        case 'boom':
          noise(0.42, 0.5, 1400, 120);
          tone(90, 0.35, 'sine', 0.3, 38);
          break;
        case 'die':
          tone(520, 0.16, 'square', 0.18, 180);
          tone(300, 0.28, 'sawtooth', 0.14, 90, 0.06);
          break;
        case 'shot': tone(900, 0.08, 'square', 0.12, 400); break;
        case 'pickup':
          tone(660, 0.07, 'triangle', 0.16);
          tone(990, 0.09, 'triangle', 0.14, null, 0.06);
          break;
        case 'tick': tone(520, 0.07, 'sine', 0.16); break;
        case 'go':
          tone(440, 0.1, 'triangle', 0.2);
          tone(660, 0.1, 'triangle', 0.2, null, 0.09);
          tone(880, 0.16, 'triangle', 0.22, null, 0.18);
          break;
        case 'roundEnd':
          tone(392, 0.12, 'triangle', 0.2);
          tone(523, 0.18, 'triangle', 0.2, null, 0.1);
          break;
        case 'win':
          [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.22, null, i * 0.11); });
          break;
        case 'catch': noise(0.18, 0.35, 2400, 500); tone(300, 0.2, 'square', 0.2, 140); break;
        case 'vote': tone(700, 0.1, 'sine', 0.18, 500); break;
      }
    }
  };

  global.Sfx = SFX;
})(window);
