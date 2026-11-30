# survival-game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/mutkibubu66/survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/mutkibubu66/survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

🔥 **EMBERFALL — Survive the Wilds**: a single-player survival game that runs entirely in your desktop browser — no install, no network, no account. Gather by day, build before dark, and fight the wolves that hunt you each night. How many days can you survive?

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=ct1m5zev&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>

# 🔥 EMBERFALL — Survive the Wilds

[![Play now](https://img.shields.io/badge/play-browser-brightgreen)](game/index.html)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![No dependencies](https://img.shields.io/badge/dependencies-none-blue)](game/src/)

A single-player survival game that runs entirely in your desktop browser — no install, no network, no account. Gather by day, build before dark, and fight the wolves that hunt you each night. How many days can you survive?

> Entry for the [make.fun](https://make.fun) **"Make the best survival game"** bounty.

## How to play

Open `game/index.html` in a desktop browser (or serve the folder with `node serve.ts` and open http://localhost:8080).

| Control | Action |
|---|---|
| **WASD / Arrow keys** | Move |
| **Mouse** | Aim |
| **Click / Space** | Swing the axe — chop trees, mine rocks, pick berries, fight wolves |
| **Shift** | Sprint (drains stamina) |
| **1** | Build a campfire — 5 wood + 3 stone (light, warmth, heals you nearby) |
| **2** | Plant a torch — 2 wood (a circle of light at night) |
| **3** | Raise a wall — 4 wood (wolves must walk around it) |
| **4** | Craft a spear — 3 wood + 2 stone (much harder axe hits) |
| **E** | Eat a berry (+25 food) |
| **Q** | Cook a meal at a campfire (1 berry → +55 food) |
| **R** | Eat a cooked meal |
| **R** (on the game-over screen) | Try again |

## The loop

- **Day** — chop trees for wood, mine rocks for stone, pick berries to stay fed. Hunger drains constantly; starving drains health.
- **Dusk** — build your campfire before the light goes. Its glow pushes back the dark and slowly heals you when you stand close.
- **Night** — wolves spawn and hunt you. Each night brings more of them, and they get tougher. Walls slow them down; a spear and a campfire at your back even the odds.
- **Dawn** — survive the night, score points, and do it all again — one day harder than the last.

## What's inside

- `game/index.html` — the page and canvas
- `game/src/main.js` — boot, game loop, screens
- `game/src/world.js` — the whole simulation: gathering, crafting, day/night, wolves
- `game/src/render.js` — canvas drawing, day/night lighting, HUD, title & game-over screens
- `game/src/input.js` — keyboard + mouse
- `game/src/shots.js` — autopilot that stages the deterministic screenshot scenes (`?shot=start|play|night|end`)
- `game/src/config.js` — every tuning number in one place
- `game/src/random.js` — seeded RNG so every world plays the same from its seed
- `main.ts` — the make.fun program entrypoint (copies `game/` + `screenshots/` to `/output` and writes `dossier.json`)
- `screenshots/` — real frames from real play

Pure HTML/CSS/JS, standard library only, zero dependencies. Your best run is saved in your browser (localStorage).

## License

MIT — see [LICENSE](LICENSE).
