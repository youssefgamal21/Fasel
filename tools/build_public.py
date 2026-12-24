#!/usr/bin/env python3
"""Rebuild the Workers project's public/ from a FASEL zip, then apply the
online-only client patches and write the PWA files.

Usage: python3 tools/build_public.py /downloads/fasel-XXXX.zip
"""
import io
import os
import re
import shutil
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, 'public')


def fail(msg):
    print('PATCH FAILED: ' + msg)
    sys.exit(1)


def sub(text, old, new, label):
    if old not in text:
        fail(label)
    return text.replace(old, new, 1)


def main(zip_path):
    if os.path.isdir(PUBLIC):
        shutil.rmtree(PUBLIC)
    os.makedirs(PUBLIC)
    with zipfile.ZipFile(zip_path) as z:
        for name in z.namelist():
            if name.startswith('public/') and not name.endswith('/'):
                target = os.path.join(PUBLIC, name[len('public/'):])
                os.makedirs(os.path.dirname(target), exist_ok=True)
                with z.open(name) as src, open(target, 'wb') as out:
                    shutil.copyfileobj(src, out)

    # ---- play.js -----------------------------------------------------
    p = os.path.join(PUBLIC, 'js/play.js')
    js = open(p, encoding='utf-8').read()

    js = sub(
        js,
        "ws = new WebSocket(proto + '://' + location.host + '/ws');",
        "ws = new WebSocket(proto + '://' + location.host + '/ws?room=' + encodeURIComponent(S.code || pathCode || ''));",
        'play.js websocket url',
    )

    old_loop = """  setInterval(function () {
    if (!S.connected || S.phase === 'join') return;
    var msg = { t: 'input', ax: ax, ay: ay };
    if (actionQueued) { msg.a = 1; actionQueued = false; }
    send(msg);
  }, 50);"""
    new_loop = """  /* Input is only sent when the stick actually changes (or on an action, or a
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
  }, 50);"""
    js = sub(js, old_loop, new_loop, 'play.js input loop')

    if re.search(r'\n  connect\(\);\n\}\)\(\);', js) is None:
        fail('play.js trailing connect')
    js = re.sub(r'\n  connect\(\);\n\}\)\(\);\s*$',
                "\n  /* The socket needs the room code in its URL, so it opens on join. */\n})();\n",
                js)

    open(p, 'w', encoding='utf-8').write(js)

    # ---- display.html ------------------------------------------------
    p = os.path.join(PUBLIC, 'display.html')
    html = open(p, encoding='utf-8').read()
    html = sub(
        html,
        "ws = new WebSocket(proto + '://' + location.host + '/ws');",
        "ws = new WebSocket(proto + '://' + location.host + '/ws?room=' + encodeURIComponent(code || ''));",
        'display.html websocket url',
    )
    html = sub(html, '</head>', PWA_HEAD_DISPLAY + '</head>', 'display.html head')
    open(p, 'w', encoding='utf-8').write(html)

    # ---- play.html ---------------------------------------------------
    p = os.path.join(PUBLIC, 'play.html')
    html = open(p, encoding='utf-8').read()
    html = sub(html, '</head>', PWA_HEAD_PLAYER + '</head>', 'play.html head')
    html = sub(html, '</body>', '<script src="/js/ios-install.js"></script>\n</body>', 'play.html ios hint')
    open(p, 'w', encoding='utf-8').write(html)

    # ---- iOS add-to-home-screen hint (phone page only) ----------------
    shutil.copyfile(os.path.join(ROOT, 'tools/ios-install.js'),
                    os.path.join(PUBLIC, 'js/ios-install.js'))

    write_pwa()

    print('public/ rebuilt from ' + os.path.basename(zip_path))
    for root, _dirs, files in os.walk(PUBLIC):
        for f in sorted(files):
            rel = os.path.relpath(os.path.join(root, f), PUBLIC)
            print('  ' + rel)


PWA_HEAD_PLAYER = """<link rel="manifest" href="/manifest.webmanifest">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="apple-touch-icon" href="/icons/icon-180.png">
<script>if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(function () {});</script>
"""

PWA_HEAD_DISPLAY = """<link rel="manifest" href="/display-manifest.webmanifest">
<link rel="apple-touch-icon" href="/icons/icon-180.png">
<script>if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(function () {});</script>
"""

MANIFEST_PLAYER = """{
  "name": "\\u0641\\u0627\\u0635\\u0644 \\u2014 FASL",
  "short_name": "\\u0641\\u0627\\u0635\\u0644",
  "description": "\\u062e\\u0645\\u0633 \\u0623\\u0644\\u0639\\u0627\\u0628 \\u0634\\u0644\\u0629 \\u0639\\u0644\\u0649 \\u0627\\u0644\\u0645\\u0648\\u0628\\u0627\\u064a\\u0644",
  "id": "/",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#0b0817",
  "theme_color": "#0b0817",
  "lang": "ar",
  "dir": "rtl",
  "categories": ["games", "entertainment"],
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "/icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
"""

MANIFEST_DISPLAY = """{
  "name": "\\u0641\\u0627\\u0635\\u0644 \\u2014 \\u0627\\u0644\\u0634\\u0627\\u0634\\u0629 \\u0627\\u0644\\u0643\\u0628\\u064a\\u0631\\u0629",
  "short_name": "\\u0641\\u0627\\u0635\\u0644 \\u2014 \\u0634\\u0627\\u0634\\u0629",
  "id": "/display-app",
  "start_url": "/host",
  "scope": "/",
  "display": "fullscreen",
  "display_override": ["fullscreen", "standalone"],
  "orientation": "landscape",
  "background_color": "#0b0817",
  "theme_color": "#0b0817",
  "lang": "ar",
  "dir": "rtl",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "/icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
"""

SERVICE_WORKER = """/* فاصل — service worker: the shell only. The game itself is live over the socket. */
var CACHE = 'fasel-v5';
var SHELL = [
  '/play.html',
  '/display.html',
  '/css/style.css',
  '/css/fonts.css',
  '/js/i18n.js',
  '/js/sfx.js',
  '/js/render.js',
  '/js/play.js',
  '/js/ios-install.js',
  '/vendor/qrcode.js',
  '/fonts/BalooBhaijaan2-400-800-arabic.woff2',
  '/fonts/BalooBhaijaan2-400-800-latin.woff2',
  '/fonts/Cairo-300-900-arabic.woff2',
  '/fonts/Cairo-300-900-latin.woff2',
  '/manifest.webmanifest',
  '/display-manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.indexOf('/ws') === 0 || url.pathname.indexOf('/api/') === 0) return;

  /* pages: network first so a deploy lands, cached shell as the offline fallback */
  var isPage = req.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname.indexOf('/r/') === 0 ||
    url.pathname.indexOf('/play') === 0 ||
    url.pathname.indexOf('/display') === 0 ||
    url.pathname.indexOf('/host') === 0;

  if (isPage) {
    e.respondWith(fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        if (hit) return hit;
        var fallback = url.pathname.indexOf('/display') === 0 ? '/display.html' : '/play.html';
        return caches.match(fallback).then(function (f) { return f || fetch(req); });
      });
    }));
    return;
  }

  e.respondWith(fetch(req).then(function (res) {
    if (res && res.status === 200 && res.type === 'basic') {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(req);
  }));
});
"""


def write_pwa():
    open(os.path.join(PUBLIC, 'manifest.webmanifest'), 'w', encoding='utf-8').write(MANIFEST_PLAYER)
    open(os.path.join(PUBLIC, 'display-manifest.webmanifest'), 'w', encoding='utf-8').write(MANIFEST_DISPLAY)
    open(os.path.join(PUBLIC, 'sw.js'), 'w', encoding='utf-8').write(SERVICE_WORKER)
    icons = os.path.join(PUBLIC, 'icons')
    os.makedirs(icons, exist_ok=True)
    from PIL import Image, ImageDraw

    def icon(size, pad_ratio, path):
        img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        pad = int(size * pad_ratio)
        box = (pad, pad, size - pad, size - pad)
        radius = int((size - 2 * pad) * 0.24)
        d.rounded_rectangle(box, radius=radius, fill=(255, 61, 127, 255))
        w = size - 2 * pad
        eye = w * 0.082
        cy = pad + w * 0.44
        for cx in (pad + w * 0.34, pad + w * 0.66):
            d.ellipse((cx - eye, cy - eye, cx + eye, cy + eye), fill=(255, 255, 255, 255))
        img.save(path, 'PNG')

    icon(192, 0.06, os.path.join(icons, 'icon-192.png'))
    icon(512, 0.06, os.path.join(icons, 'icon-512.png'))
    icon(512, 0.16, os.path.join(icons, 'maskable-512.png'))
    icon(180, 0.06, os.path.join(icons, 'icon-180.png'))


if __name__ == '__main__':
    main(sys.argv[1])
