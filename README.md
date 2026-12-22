# Firefly Kart Cup

[![make.fun competition](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/feralberry6216-design/firefly-kart-cup/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/feralberry6216-design/firefly-kart-cup/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

A lantern-lit kart racer for the desktop browser, built for the
[make.fun best kart racer game competition](https://make.fun/c/best-kart-racer-game-20261222-1600).
Eight karts, three laps of the Lantern Hollow circuit, item boxes, drift
boosts, boost pads and one sneaky dirt shortcut through the hairpin.

![Starting grid](screenshots/1-grid.jpg)
![Racing](screenshots/2-race.jpg)

## Play

Serve the `game/` folder with any static HTTP server and open `index.html`,
or run:

```sh
node serve.ts   # then open http://localhost:8080/
```

No build step, no network requests, no external assets — every sprite is
drawn on canvas and every sound is synthesized with WebAudio.

## Controls

- **WASD / arrow keys** — accelerate, brake/reverse, steer
- **Shift / Space** — drift through corners to charge a boost, release to fire it
- **E / X** — use the item in your slot
- **P / Esc** — pause · **R** — restart · **M** — mute
- **Mouse** — hold the left/right half of the track to steer, click the middle for your item
- **Touch** — on-screen pads on coarse-pointer devices

## The race

You start sixth on the grid. Grab glowing **? boxes** for a roulette item —
trailing racers draw stronger comebacks:

- 🌶 **Chili Boost** — a fiery burst of speed
- 🫧 **Soap Bubble** — blocks one hit
- 🛢 **Oil Slick** — drop it behind you and watch rivals spin
- ✨ **Homing Firefly** — seeks the kart ahead of you
- 🧲 **Magnet Star** — pulls you back toward the pack

Ride the orange **boost pads**, drift the hairpin (or cut it on the dirt
shortcut between the hay bales — slower per metre, much shorter), mind the
grass, and cross the checkered line first after 3 laps. The HUD shows your
position, lap, race time, item, speed, live standings and a minimap; the
results screen has a podium and full classification with best laps.

## Layout

- `game/index.html` + `game/style.css` — page shell and touch pads
- `game/src/track.js` — Lantern Hollow spline, surfaces, shortcut, scenery
- `game/src/kart.js` — kart physics, drift/boost, rival AI, collisions
- `game/src/items.js` — item roulette, effects, homing fireflies, oil slicks
- `game/src/render.js` — canvas art, HUD, minimap, title/results screens
- `game/src/input.js` — keyboard, mouse and touch controls
- `game/src/audio.js` — synthesized engine, jingles and race music
- `game/src/main.js` — race state machine: title, countdown, race, results
- `main.ts` — hand-in: copies `game/` + `screenshots/` out, writes `dossier.json`
- `screenshots/` — real browser renders of the game (1280×800)

MIT licensed. All names, art, music and the circuit are original.
