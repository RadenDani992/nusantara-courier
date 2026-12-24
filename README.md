# nusantara-courier

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/RadenDani992/nusantara-courier/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/RadenDani992/nusantara-courier/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Nusantara Courier — Senja Archipelago** is an original open-world
delivery adventure in a sunset archipelago. Walk six islands, sail
your perahu between them, and deliver five parcels before the
lanterns take over: a lighthouse, a floating market, a wayang gate,
a smoking volcano, and home again for the festival.

- **A world you cross two ways:** stroll village paths and rice
  terraces on foot, then board the boat at any dock and sail the
  straits. Deep water stops your feet; pale sand stops your hull —
  choosing where to land is the game.
- **A route you can always read:** minimap, golden route line in the
  world and on the map, a beacon pillar on your target, compass
  marker, distance and reward on the task card. Press **M** for the
  big parchment map with every landmark labelled and your delivery
  ledger beside it.
- **Systems that reward wandering:** ten delivery legs with speed
  bonuses, 24 golden shells, six landmark stamps, villagers with
  local tips, wind that helps or hinders your sail, coral reefs that
  slow a careless boat, and a current through the middle strait.
- **Sunset into dusk:** the light deepens with every delivery,
  lighthouse beam and market lanterns take over, fireflies gather,
  and a synthesized gamelan-flavoured loop plays over the surf.
  No assets, no libraries, no network requests — everything is
  drawn and sounded in code.

## Play

**[Play Nusantara Courier](https://radendani992.github.io/nusantara-courier/game/)**

| Control | Action |
|---|---|
| WASD / arrow keys | walk and sail |
| Shift | sprint (stamina) |
| E | board the perahu / step ashore |
| M or Tab | big map with route and ledger |
| Mouse hold | steer toward the pointer |
| Wheel | zoom camera |
| P / Esc | pause and help |
| N | mute |
| R | restart |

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
  modules in `game/src/` (config, world, audio, input, particles,
  render-actors, render-world, hud, shots, main).
- `screenshots/` — four real renders of the game: the village route
  to the lighthouse, sailing the strait, the floating market at
  dusk, and the big map.
- `main.ts` — the hand-in program; `vendor/makefun-game.ts` is the
  kit's dossier library, unchanged.
- `shots.json` — the screenshot presets (`?shot=cover|boat|market|map`).

MIT licensed. Built for make.fun's "Make the best open world game"
bounty.
