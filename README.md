# nusantara-courier

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/RadenDani992/nusantara-courier/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/RadenDani992/nusantara-courier/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Nusantara Courier — Senja Archipelago** is an original 3D
open-world delivery adventure in a sunset archipelago, built on a
hand-written WebGL engine with no libraries and no assets. Walk six
procedural islands, sail your perahu between them, and deliver five
parcels before the lanterns take over: a striped lighthouse with a
sweeping beam, a floating market, a split wayang gate over rice
terraces, a smoking volcano with a glowing crater, and home again
for the festival.

- **A world you cross two ways:** stroll village paths and terraces
  on foot, then board the boat at any dock and sail the straits.
  Deep water stops your feet; pale sand stops your hull — choosing
  where to land is the game. Coral reefs slow a careless boat, a
  current pushes through the middle strait, and dolphins escort a
  courier under sail.
- **A route you can always read:** minimap, golden dashed route
  ribbon in the 3D world and on the map, a beacon pillar and
  floating diamond on your target, compass bearing, distance and
  reward on the task card. Press **M** for the big map with every
  landmark labelled and your delivery ledger beside it.
- **Systems that reward wandering:** ten delivery legs, 24 golden
  shells on the beaches, six landmark stamps, villagers who greet
  you with local tips, a festival balloon drifting over the village.
- **Sunset into dusk:** procedural terrain, reflective water with
  foam lace and a sun-glitter path, gradient sky with clouds and
  first stars, fog, fireflies, and a synthesized gamelan-flavoured
  loop over the surf. The light deepens with every delivery and
  the lanterns take over. Everything is generated in code — no
  textures, no models, no network requests. Render resolution
  adapts so it stays smooth even on software rendering.

## Play

**[Play Nusantara Courier](https://radendani992.github.io/nusantara-courier/game/)**

| Control | Action |
|---|---|
| WASD | walk and sail (camera-relative) |
| Mouse drag | orbit camera |
| Wheel | zoom camera |
| Shift | sprint (stamina) |
| E | board the perahu / step ashore |
| M | big map with route and ledger |
| P | pause |
| Enter | start / free roam after the festival |

## Run locally

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Hand the entry in (copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` with the vendored make.fun
library):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/` — the playable game: `index.html`, `style.css`, and the ES
  modules in `game/src/` (`world.js` archipelago data and
  heightfield, `engine.js` WebGL shaders and mesh builder,
  `build.js` procedural scenery, `main.js` gameplay, HUD and audio).
- `screenshots/` — four real renders of the game: the beach route
  to the lighthouse, sailing the strait, the floating market at
  dusk, and the big map.
- `main.ts` — the hand-in program; `vendor/makefun-game.ts` is the
  kit's dossier library, unchanged.
- `shots.json` — the screenshot presets (`?shot=cover|boat|market|map`).

MIT licensed. Built for make.fun's "Make the best open world game"
bounty.
