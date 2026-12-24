# فاصل — FASL on Cloudflare Workers

The live game: **https://play.fasel.workers.dev**

One Worker serves the pages and hands every socket to a Durable Object, one object per
room code. Rooms are independent, so several classes can play at the same time.

## Layout

```
wrangler.jsonc        Worker config: name "play", assets binding, ROOMS Durable Object
src/index.js          fetch handler: routes, /host (new room), /api/room, /api/info
src/room-do.js        the Durable Object: sockets, alarm-driven tick, storage
src/room-state.js     lobby, match flow, scoring (transport-agnostic)
src/modes/*.js        the five games — pure logic, no transport
src/util.js           grid, collision, movement
public/               the client: play.html, display.html, css, js, fonts, icons, PWA
tools/build_public.py rebuilds public/ from a FASEL zip and re-applies the online patches
tools/ios-install.js  the iOS "add to home screen" hint (copied into public/js by the script)
tools/test_match.mjs  load test: N phones + 1 projector against any server
tools/test_realtime.mjs one round at real speed, for timing checks
deploy.sh             wrangler deploy with the API token from /tmp/cf-token
```

## Redeploy

```bash
export CLOUDFLARE_API_TOKEN=<the "Cloudflare API token (FASEL deploy)" entry in the vault>
cd /workspace/fasel-workers && npx wrangler deploy
```

`wrangler.jsonc` is the only config file. The API token is the only credential needed
(account id 804b7db1217017dd156b4784bef92993 is picked up from the token). A first-time
setup needs `npm install` in the folder.

## Rebuilding the client from a new FASEL zip

```bash
python3 tools/build_public.py /downloads/fasel-XXXX.zip
```

That replaces public/ from the zip and re-applies the online-only patches, so a fresh
build from the other agent never loses them:

1. the socket URL carries the room code (`/ws?room=CODE`)
2. the socket opens on join, not on page load
3. input is sent only when the stick changes, plus a 4s keep-alive
4. the PWA tags, manifest, service worker and icons are written
5. the iOS hint script tag is added to play.html only

## Things that bit us, so they do not bite again

- **Pages must not be cached.** `src/index.js` sends `Cache-Control: no-store` for the
  HTML it serves. Without it a deploy appears not to land.
- **The service worker is network-first** for everything except the offline fallback, so
  a returning phone gets the new files on its next load.
- **Alarms, not setInterval.** The tick re-arms itself every 66 ms and the room state is
  written to Durable Object storage about once a second, so a room survives everyone
  closing their phone and the object being evicted. Measured tick rate on Cloudflare is
  about 11.6/s, not 15 — the game clock is wall-clock based, so rounds still last right.
- **Free plan limits:** 100,000 requests/day. One five-mode match is roughly 1,550 tick
  invocations plus the players' input messages, so a classroom is comfortable and a public
  launch wants the $5/month plan.

## Related

- Android APK: /workspace/fasel-android (app id dev.fasel.play, keystore in that folder,
  password in the vault under "FASL Android signing keystore")
- The offline LAN version still exists: the FASEL zip's `node server.js`
