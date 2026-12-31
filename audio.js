/* 简单 WebAudio 合成音效,无外部资源。浏览器需用户点击后才发声。 */
var Snd = (function () {
  'use strict';
  var ac = null, master = null, amb = null, KEY = 'laojie-zaotang-snd';
  var on = true;
  try { on = localStorage.getItem(KEY) !== '0'; } catch (e) {}
  function ctx() {
    if (ac) return ac;
    var C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    try { ac = new C(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination); } catch (e) { ac = null; }
    return ac;
  }
  function tone(f, d, type, vol, t0, f2) {
    var a = ctx(); if (!a || !on) return;
    var t = a.currentTime + (t0 || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.02);
  }
  function noise(d, vol, fq) {
    var a = ctx(); if (!a || !on) return;
    var n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0);
    for (var i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = fq || 800; g.gain.value = vol || 0.2;
    s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  var LIB = {
    click: function () { tone(520, 0.05, 'triangle', 0.12); },
    good: function () { tone(880, 0.08, 'sine', 0.16); tone(1320, 0.12, 'sine', 0.14, 0.07); },
    bad: function () { tone(220, 0.18, 'square', 0.08, 0, 140); },
    coin: function () { tone(1568, 0.06, 'square', 0.04); tone(2093, 0.1, 'square', 0.035, 0.05); },
    bell: function () { tone(523, 0.25, 'sine', 0.16); tone(659, 0.25, 'sine', 0.14, 0.12); tone(784, 0.4, 'sine', 0.14, 0.24); },
    chime: function () { tone(784, 0.3, 'sine', 0.14); tone(659, 0.3, 'sine', 0.12, 0.18); tone(523, 0.6, 'sine', 0.14, 0.36); },
    alert: function () { tone(440, 0.12, 'triangle', 0.16); tone(554, 0.18, 'triangle', 0.16, 0.14); },
    splash: function () { noise(0.35, 0.12, 900); },
    slip: function () { noise(0.2, 0.25, 500); tone(120, 0.25, 'sine', 0.25, 0, 60); }
  };
  function ambient(run) {
    var a = ctx(); if (!a) return;
    if (run && on) {
      if (amb) return;
      var n = a.sampleRate * 2, b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0), last = 0;
      for (var i = 0; i < n; i++) { last = last * 0.98 + (Math.random() * 2 - 1) * 0.02; x[i] = last * 6; }
      var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0.05;
      s.connect(f); f.connect(g); g.connect(master); s.start(); amb = { s: s, g: g };
    } else if (amb) { try { amb.s.stop(); } catch (e) {} amb = null; }
  }
  return {
    play: function (n) { if (LIB[n]) { try { LIB[n](); } catch (e) {} } },
    ambient: function (r) { try { ambient(r); } catch (e) {} },
    unlock: function () { var a = ctx(); if (a && a.state === 'suspended') a.resume(); },
    toggle: function () { on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {} if (!on) ambient(false); return on; },
    isOn: function () { return on; }
  };
})();
