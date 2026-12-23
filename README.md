[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/AIPRATE/unicorn-kart-racer/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/AIPRATE/unicorn-kart-racer/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

# Unicorn Kart GP 🦄🏁

A complete top-down kart racer in the browser: 8 racers on a starting grid
under a rainbow arch, 3 laps of a circuit with a hairpin, an S-bend and a
hidden dirt shortcut, item boxes, drift boosts, and a finish line you can
cross first — with a podium, confetti and full results at the end.

You race as Mia, the pink-haired, blue-eyed unicorn driver in the pink kart,
against seven original animal rivals (Bolt the rabbit, Pepper the cat, Moss
the frog, Vio, Sunny, Frost and Cocoa), each in a colour you can pick out of
the pack at a glance. Everything is drawn with canvas shapes and synthesized
with WebAudio — no image files, no audio files, no network requests, no
libraries. The same code serves an English page (`game/index.html`) and a
full Chinese page (`game/index-zh.html`, 独角兽卡丁车大奖赛).

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open
the printed address). Click **START RACE** or press Enter.

| Input | Action |
|---|---|
| `W A S D` / arrow keys | Drive and steer (`S` brakes, then reverses) |
| `Shift` or `Space` (hold in a corner) | Drift — release to fire the charged boost |
| `E` / `F` or mouse click | Use your item |
| `P` | Pause |
| `R` / `Enter` (on the results screen) | Race again |

## Features

- **A real race**: painted grid slots, 3·2·1·GO countdown with traffic
  lights, lap counter (`LAP 1/3`), a huge position readout (`2nd / 8`),
  standings strip, live minimap with every racer as a coloured dot,
  speedometer, race timer, wrong-way warning, final-lap banner.
- **Drifting with intent**: hold drift through a corner and the kart slides
  wide on low grip, tyres smoking and sparking (blue at half charge, purple
  at full); release and the charge pays out as boost flames.
- **Items that create comebacks**: rainbow `?` boxes roll a **Turbo Berry**
  (instant boost), **Starlight** (4 seconds invincible and fast — rivals you
  touch spin out exactly once) or a **Banana Peel** to drop behind you.
  Trailing racers draw the strong items more often, so lap one never decides
  the race.
- **A track worth learning**: fast bottom straight under the grandstand,
  sweeping right-hander, a tight hairpin, an S-bend across the top — and a
  signed dirt shortcut cutting the S-bend that the AI never takes. Grass is
  slow, kerbs rumble, dirt is in between: racing lines matter.
- **Rivals with character**: each AI steers its own racing line, brakes for
  curvature, drifts the hairpin, swerves around banana peels, uses its items,
  and rubber-bands gently so the pack stays in sight.
- **Polish**: pre-rendered scenery (mown grass, crowd-filled grandstand,
  pond, tyre stacks, trees), boost flames, drift smoke, grass dust, confetti,
  a bouncing podium with race time and best lap, synthesized engine hum and
  sound effects, and a camera that looks ahead and pulls back at boost speed.

## Structure

```
game/
  index.html        English page (canvas + module entry)
  index-zh.html     Chinese page (same code, window.__LANG = 'zh')
  src/
    config.js       constants, racer roster, items, EN/ZH strings
    track.js        spline circuit, surfaces, shortcut, scenery, rainbow arch
    karts.js        kart physics (grip/drift/boost), rival AI, collisions
    render.js       kart/driver art, item boxes, particles, HUD, screens
    audio.js        synthesized WebAudio effects + engine hum
    main.js         state machine, input, camera, race direction, ?shot= poses
main.ts             hand-in program: copies game/ + screenshots/, writes dossier.json
serve.ts            tiny local static server (node serve.ts)
screenshots/        1-start.png (grid + GO!), 2-play.png (drift boost), 3-end.png (1st place podium)
make_screenshots.py regenerates the screenshots mirroring the game's art
shots.json          the ?shot= poses the screenshots show
vendor/makefun-game.ts  the kit's dossier library, unchanged
```

The game itself can pose the screenshot scenes: open
`game/index.html?shot=start`, `?shot=play` or `?shot=end`.

## Polish notes

Two polish rounds after the first playable version:

1. **Balance** (headless simulation of full 8-kart races): rival top speeds
   and cornering were tuned down and the rubber band strengthened after the
   AI-driven player kart finished 5th–6th on pace alone; a human using drift
   boosts, items and the shortcut now has a clear path to 1st, while the
   pack stays close. Rival item use was also spaced out to cut spin-out chaos.
2. **Screenshots and readability**: each shot was rendered, viewed and
   reworked — fixed hairline gaps in the road surface, crisp red/white kerb
   dashes, hair no longer covering drivers' faces, the `YOU` marker made
   unambiguous, lettering on the rainbow arch, upright podium portraits, and
   HUD panels kept big enough to read at thumbnail size.

## License

MIT — see `LICENSE`. Copyright (c) 2026 AIPRATE.
