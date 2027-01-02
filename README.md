# Bob’s Pickle Sim

A 3D pickleball simulator for teaching. **Coach** is for showing shots, and **Learn** has a lesson with Bob on each of them.

In Coach, pick a situation, play it, pause it, run it back, and compare the choices, with the path of the ball drawn in the air and a word from Bob on every shot.

**Open it:** https://panther37027.github.io/bobs_pickle_sim/

> Status: **v0.4.0** — eight situations for a coach to show, a lesson on each where the student chooses the shot, and five of them to play yourself. Next: the reset, the smash and the speed-up. The plan: [`docs/LESSONS.md`](docs/LESSONS.md).

It grew out of [pickleball_1226](https://github.com/panther37027/pickleball_1226), and uses its ball physics, players and locations.

## Learn

Each lesson takes a situation: watch the ball come, and it freezes before your shot. Pick what you'd do, see how it turns out, and hear why from Bob. Some lessons can then show what can go wrong. Finished lessons get a tick, kept on your device. Space plays, and 1, 2 and 3 pick an answer.

After the serve, return, third shot, dink and lob lessons you can **play it yourself**: tap their court to aim, let the ball bounce, then press a shot, such as Dink, Drive or Lob. To serve, press just after you let go of the ball. On a keyboard, the arrows aim, 1, 2 and 3 hit, and space sends the next ball.

Link to the list with https://panther37027.github.io/bobs_pickle_sim/#learn, to a lesson with `#learn/dink`, or to playing it with `#learn/dink/play`.

## The situations

| Situation      | Choices                                          | Link          |
| -------------- | ------------------------------------------------ | ------------- |
| The serve      | deep, short, high and deep                       | `#serve`      |
| The return     | deep then go up, short                           | `#return`     |
| The third shot | drop, drive, drop too high                       | `#third-shot` |
| The reset      | take the pace off, hit it back hard              | `#reset`      |
| The dink       | cross-court, straight ahead, pop-up              | `#dink`       |
| The speed-up   | above the net, below the net                     | `#speed-up`   |
| The lob        | high and deep, short                             | `#lob`        |
| The smash      | down the middle, sharp angle, as hard as you can | `#smash`      |

The address always links to what's on screen, such as https://panther37027.github.io/bobs_pickle_sim/#third-shot/drop. A location can go in it too: `/wailupe/#dink`.

The flights come from a physics model, so the speeds and heights are examples, not measurements of real players.

## Keys in Coach

| Key   | What it does                 |
| ----- | ---------------------------- |
| Space | Play or pause                |
| ← →   | To the shot before, or after |
| , .   | Back or on a little          |
| 1 2 3 | Play that choice             |
| [ ]   | Situation before, or after   |
| V     | Next view                    |

Drag the picture to turn it; scroll or pinch to zoom.

## Run it locally

Requires Node 20+ and git.

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # lint + typecheck + unit tests + soak + build
npm run e2e        # browser tests (first time: npx playwright install chromium webkit)
```

## Project layout

```
src/teach/    the situations, playback, filming the players, ball paths, views, Bob's words
src/sim/      ball physics, shots and rules, and situation.ts, which plays a situation out
              (no three.js, no DOM); game.ts, rules.ts and ai.ts are for lessons to come
src/render/   three.js: the locations, the players, the crowd
src/audio/    sounds
src/ui/       the panels, credits, looks, links
src/main.ts   joins it all together
tests/        unit/ (Vitest) · soak/ (whole computer-played games) · e2e/ (Playwright)
docs/         plan, lessons to build next, checklists
```

## License

The code is under the [MIT License](LICENSE). Third-party models and sounds in `public/assets/` keep their own licences: see [`ASSETS.md`](ASSETS.md).
