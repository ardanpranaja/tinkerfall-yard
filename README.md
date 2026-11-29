# Tinkerfall Yard — a physics sandbox game

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/ardanpranaja/tinkerfall-yard/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/ardanpranaja/tinkerfall-yard/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox that runs entirely offline in a desktop browser from
its own files. Build structures from planks, steel beams, balls, wheels,
crates, stone, balloons and powder kegs; tie them with ropes and springs,
weld them solid, spin motor wheels, blow wind, shake the yard with a quake,
or fire a wrecking ball from the cannon — then watch it all collapse.

Built for the [make.fun](https://make.fun) competition
**"Make the best physics sandbox game"**
(`best-physics-sandbox-game-20261129-0300`, $100 prize pool).

## Play

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no accounts. `game/index.html` plus its
own files is the whole game.

## The game

- **Original physics engine** (`game/src/physics.js`): circles and oriented
  boxes, impulse solver with friction, positional correction, and weld /
  rope / spring / axle joints that snap under too much load.
- **Build toolbar** (bottom): Grab, Plank, Beam, Ball, Wheel, Crate, Stone,
  Balloon, Powder keg, Rope, Spring, Weld, Motor wheel, Erase, Wind, Quake,
  Cannon. Drag on the yard to size planks and beams; drag between two parts
  to tie them.
- **Three challenges** (top right), each with a part budget and bonus points:
  1. **Bridge the Gap** — span the canyon and roll the cart to the green flag.
  2. **Tower to the Star** — build a tower tall enough to touch the star.
  3. **Protect the Egg** — cushion the golden egg before the wrecking ball drops.
- **Feel:** weighty gravity, bouncy rubber, floating balloons, stress glow on
  overloaded joints, screen shake, dust and debris particles, slow motion,
  and synthesized WebAudio sounds (thuds, snaps, pops, win fanfare) — no
  audio files.
- **Screenshots:** `?shot=cover|build|crash|egg` stages a scene from the
  game's own code for a still (used for the entry screenshots).

## Controls

| Key | Action |
| --- | --- |
| 1–9 | Pick a build tool |
| R / T / W / M / X / G / Q / C | Rope, Spring, Weld, Motor, Erase, Wind, Quake, Cannon |
| Space | Pause |
| S | Slow motion |
| C | Clear the yard |
| H | Help panel |
| Esc | Back to Grab |

Mouse: drag parts, fling them, size planks by dragging.

## Layout

```
main.ts                  hand-in program (Node 22, stdlib only)
serve.ts                 local static server for play-testing
vendor/makefun-game.ts   kit library, unchanged
game/
  index.html             entrypoint
  style.css              HUD styling
  src/main.js            boot, game loop, HUD wiring
  src/physics.js         rigid-body engine
  src/world.js           yard, spawning, challenges, scoring
  src/materials.js       part catalogue, toolbar, challenges
  src/tools.js           pointer tools and drag previews
  src/render.js          canvas drawing
  src/audio.js           synthesized sound effects
  src/input.js           keyboard shortcuts
  src/shots.js           staged scenes for screenshots
screenshots/             3 real renders of the game in a browser
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

## Testing

Verified in this session (2026-11-29):

- `node --check` passes on all 9 game modules.
- Headless Node physics test: a box dropped on a floor rests at y≈650 with
  near-zero velocity; a bouncy ball rebounds; two welded planks keep a
  0.025 rad angle difference while falling together; a rope ball settles
  216.6 px from its anchor (rest length 200 px + gravity stretch).
- Headless Node world test: the Bridge challenge wins with score 150 when
  the cart reaches the flag; the Tower challenge wins with score 150 when a
  crate touches the star; a hard-hit powder keg explodes and throws a
  nearby ball upward.
- Headless Chrome (152) renders the game with no console errors; the 4
  screenshots in `screenshots/` are real renders of the game's own code
  taken with `?shot=cover|build|crash|egg`.
- `main.ts` runs twice and writes byte-identical `dossier.json`
  (609,192 bytes, under the 1.5 MiB cap).

## License

MIT — see [LICENSE](LICENSE).
