# Sleigh Over the Bay

An original Three.js holiday survival game over San Francisco. Fly the sleigh with Grandma and a two-reindeer team, dodge nine seasonal hazards, and chase a spot on the daily and all-time boards.

## Run locally

Use Node.js 22.12+ and npm. All playable assets and the decoder are included. From the project root:

```sh
npm install
npm run dev
```

Open the Vite URL printed in the terminal, normally http://127.0.0.1:5173. The same command starts Wrangler on port 8787 and proxies API requests to it. Local leaderboard state lives under .wrangler. Local play requires no Cloudflare login. Use a WebGL2-capable browser with hardware acceleration enabled.

```sh
npm run build
npm test
npx wrangler deploy --dry-run
```

The production build generates Worker types, checks the client and Worker separately, and bundles static assets into dist. For a public deployment, authenticate to your own Cloudflare account with `npx wrangler login`, then run `npx wrangler deploy` after building. The migration provisions the SQLite-backed Leaderboard object. Static assets and API share an origin.

## Playing

Arrow keys or WASD steer and change altitude. Touch arrows and gamepad sticks also work. Space or P pauses, and R starts a fresh run. Each run starts with three hearts. Hitboxes cover the sleigh's flight lane, so the reindeer can approach a warning ring before the sleigh reaches it. Sparkles and Grandma's speech bubbles announce near misses and collisions. Settings on the flight deck control graphics quality and your arcade name.

Cookies earn 100 points times the active multiplier. Cocoa protects the sleigh for five seconds. Peppermint increases speed and doubles the multiplier for five seconds. Knitting restores a heart. Close shaves build a combo that increases the multiplier every three near misses. Taking damage breaks the combo. A wall of giant inflatables with an open lane appears every minute.

## Art, audio and geography

The title screen uses an original pixel-art illustration. The playable scene uses faceted 3D models, with procedural animation, a warm dusk sky, animated water, fog sprites, window lights, instanced rectangular buildings and a lower-detail roof level. High quality enables bloom and shadow mapping. Low quality caps pixel density and uses a single render pass. WebAudio generates the original bell melody and sound effects.

Regenerate the 37 named Blender models with Blender 5.3.1 from the repository root:

```sh
blender -b -P blender/build.py
```

The script builds the characters, sleigh, hooves, hazards, pickups and twenty landmarks, then writes a single Draco-compressed library to public/assets/flight.glb. The GLB is approximately 938 KiB. The game clones and animates those models. Blender is only needed to regenerate them. Run `node scripts/bake-kit.mjs` with Chrome installed to regenerate the ten hazard portraits from that same GLB.

The compact map contains 33,053 sampled building footprints with available render heights and 7,989 street segments, including neighborhood roads from OpenStreetMap, delivered by OpenFreeMap in the OpenMapTiles schema. To regenerate, run `npm run bake` with curl and network access. The pipeline reads San Francisco vector tiles, quantizes local coordinates and writes public/assets/city.json. The game reads this file locally. The coastline, islands, parks and hills share a local projection with the street and building geometry. A 641 × 513 elevation grid covers the peninsula, southern Marin and the East Bay. The bridge decks follow mapped crossing alignments. Landmark models are enlarged for recognition at flight speed. Regenerate the terrain and land-cover assets with `node scripts/bake-geography.mjs` and the directional sunset panorama with `node scripts/bake-sunset.mjs`. The game loads the baked assets locally. Elevation uses [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) ([source credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)). The seeded spline varies around a geographically anchored loop. This is a stylized arcade interpretation. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). The baked city data carries that license. [OpenFreeMap](https://openfreemap.org/) provides the source tiles.

The built-in image generator created public/assets/bay-cover.jpg from a prompt for a wide pixel-art San Francisco bay at indigo dusk, with Santa, helmeted Grandma and two reindeer flying above the illuminated Golden Gate Bridge, a full moon, a pink horizon and water reflections, leaving the upper left free for the interface. The title typeface is Press Start 2P, distributed with its SIL Open Font License. Draco's WebAssembly decoder is distributed locally with its license.

## Leaderboard

One Durable Object selected by idFromName("global") coordinates the board. All writes use bound SQLite parameters. With an optional playerId query parameter, the board highlights matching entries and returns a personal best.

| Request | Result |
| --- | --- |
| GET /api/run-start?playerId=ID | A stamped, HMAC-signed runId, seed and startedAt |
| POST /api/score?playerId=ID | Submit name, integer score, runId and proof. Returns rank |
| GET /api/leaderboard?limit=20&playerId=ID | daily and allTime arrays with rank, name, score, UTC createdAt and mine, plus best |

Proof contains the seed, the number of 60 Hz simulation frames, and a change-only input timeline of [frame, four-bit direction mask] pairs. The Worker checks signature, ownership, age, timeline order, duration and a conservative maximum score rate. It does not re-simulate the full run. A modified client can fabricate a plausible score within those bounds. Browser-generated identity is suitable for casual competition only.

The object generates its own HMAC key using Web Crypto and stores it in Durable Object storage. Score submission and receipt creation share a transaction. Used tokens are retained until expiry, including after score pruning. Signed tickets last 24 hours and accept at most two hours of active flight. Names allow 3–12 ASCII letters, digits, underscores or hyphens and pass a basic profanity filter. IP and player counters limit starts and submissions to 50 requests per minute each. The database retains the top 10,000 scores plus up to 100 entries for the current UTC day, so a new daily board can fill even when historical scores are higher.

On game over, choose an arcade name and press **Post score**. A signed score awaiting delivery survives reloads and retries on reconnect, board open and a 30-second timer. Flights started while the API is unavailable still play and update the local personal best. Only server-issued tickets qualify for the global board.

## Verification

Vitest and the Cloudflare Workers pool exercise the score formulas, deterministic RNG, signed-run validation, replay bounds, duplicate handling and daily/all-time SQLite queries. Two browser checks run against the production build using Google Chrome and a disposable local Worker per check:

```sh
node scripts/smoke.mjs
node scripts/check-touch.mjs
```

The desktop check plays with arrow keys, pauses, resumes, waits for collisions and game over, posts a score and verifies it after reload in both tabs. The touch check plays at a mobile viewport, interrupts a signed score submission, reconnects, verifies persistence, and starts a flight with the run-start endpoint offline. Each check uses its own temporary leaderboard. Screenshots are in screenshots/. Frame rate is sampled with requestAnimationFrame during flight. Touch emulation runs on the host GPU, so its result is not a physical handset benchmark.

On December 8, 2026, the desktop run and Chrome touch emulation each sampled 60 FPS on the development Mac. Four Vitest checks, client and Worker type checking, the production build, and the Wrangler deployment dry run passed. The build was verified locally.
