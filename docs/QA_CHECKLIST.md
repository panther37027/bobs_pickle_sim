# Bob’s Pickle Sim — tests and checks

Every automated test has an ID (such as `SIT-04`), which is also in the test's name.

| Layer   | Tool       | What it covers                                                               | Command        |
| ------- | ---------- | ---------------------------------------------------------------------------- | -------------- |
| Unit    | Vitest     | the situations, playback, films of the players, ball physics, scenery        | `npm test`     |
| Soak    | Vitest     | whole computer-played games on the game engine kept for later lessons        | `npm run soak` |
| Browser | Playwright | the real build on a computer, and on a pretend iPhone, iPad and two Androids | `npm run e2e`  |
| By hand | this page  | whether it teaches well, looks right, and works on real devices              |                |

## The simulator

### Situations — `tests/unit/situation.test.ts`

- `SIT-01` Each has a name of its own, two or three choices, and a word from Bob on every shot
- `SIT-02` Every ball goes over the net and lands where it was sent, or ends as it’s meant to
- `SIT-03` The rules are kept: serves go in, two bounces first, no volleys from the kitchen
- `SIT-04` Everyone gets to the ball, at a speed a person can run, without crossing the net
- `SIT-05` The ball never jumps, and events come in order
- `SIT-06` What Bob says about the ball is true

### Lesson questions — `tests/unit/questions.test.ts`

- `LSN-01` The ball and all four players are the same for every answer until you hit it
- `LSN-05` Every situation has a lesson, and its wording doesn’t give the answer away
- `LSN-06` What the questions and the lesson-only shots say about the ball is true

### Going through a lesson — `tests/unit/lesson.test.ts`

- `LSN-02` The freeze comes before your swing starts, with the ball on its way, and nobody gives it away
- `LSN-03` The steps go in order, and a lesson is ticked only once an answer has been explained
- `LSN-09` What can go wrong is there to see after an answer, and doesn’t count as one
- `LSN-07` After each lesson comes the next, and Bob gives nothing away before the pick

### Playing the shot — `tests/unit/practice.test.ts`

- `PRC-01` The ball can be hit from its bounce until it arrives, once, and a missed one goes by
- `PRC-02` Everything’s the same until they hit it, whatever they hit
- `PRC-03` A well-timed dink or drop into the kitchen is good, and aiming or timing badly tells
- `PRC-04` The other side only does what people can, and by the rules
- `PRC-05` What Bob says about the shot is true of it
- `PRC-06` Five balls make a round, with a score; then it starts again
- `PRC-07` A serve is hit as the ball falls from the hand, which is slowed down however slow the page is
- `PRC-08` A serve is aimed in its box, and is good if it lands deep
- `PRC-09` A return or a lob is good if it lands deep, and a short lob gets hit down

### Progress through the lessons — `tests/unit/progress.test.ts`

- `LSN-04` Is saved and read back; missing, blocked or broken storage starts fresh
- `LSN-08` Uses the browser’s own storage, even where asking for it fails, and keeps other tabs’ ticks

### Playing, words and views — `tests/unit/timeline.test.ts`

- `TIM-01` Plays to the end at the speed asked, reporting each event once
- `TIM-02` Steps from shot to shot both ways, and stops at the ends
- `TIM-03` Can stop at each shot, exactly, and carry on
- `TIM-04` Dragging the time pauses it, and can’t leave the take
- `TIM-05` Won’t go past where it’s held, by playing or by hand, until it’s let go
- `VEW-01` Each view looks at the court from above the floor, and yours is behind you
- `WRD-01` Bob asks the question, speaks on each shot, and ends with the lesson
- `WRD-02` Numbers are in feet, inches and miles an hour

### Filming and ball paths — `tests/unit/film.test.ts`

- `FLM-01` In every situation, the paddle is on the ball at the moment of every hit
- `FLM-02` Any moment looks the same whether it’s come to forwards, backwards or at random
- `FLM-03` Nobody jumps from one picture to the next
- `FLM-04` A stroke begins before its ball and ends after it; without models there’s nobody to film
- `FLM-05` In a lesson, a swing that waits for the freeze still meets the ball
- `FLM-06` A take is filmed the same way every time, whatever the cast did before
- `FLM-07` A shot being played is filmed as it happens, and the paddle meets the ball however late the press
- `PTH-01` Paths appear as the ball flies, and the other choices only when comparing

### Links — `tests/unit/links.test.ts`

- `LNK-01` Go to the opening screen, a situation, or a lesson, and give nothing away

### Locations — `tests/unit/location.test.ts`

- `LOC-01` A link opens the simulator at its location: /gym, ?location=gym or #gym
- `LOC-02` Every location is in the list to choose from, and a situation’s link isn’t one

### In a browser — `tests/e2e/`

- `E2E-01` Coach opens on the first situation, with its players and no errors
- `E2E-02` Plays to the end, with Bob’s lesson there; paused, it stops drawing
- `E2E-03` Steps from shot to shot, and back to just where it was
- `E2E-04` Picks situations and choices, and the link follows
- `E2E-05` Looks from every view, and turns when dragged
- `E2E-06` Slows down, stops at each shot, and hides what’s not wanted
- `E2E-07` Every location opens by its link or from the list
- `E2E-08` Credits name everyone, and the version
- `E2E-09` Still opens, without players, if the models can’t be loaded
- `E2E-10` A whole lesson, from the list to its tick, and the tick is there after a reload
- `E2E-11` No verdict, in words, colour or link, before the pick
- `E2E-12` The opening screen leads to Coach and Learn and back, and v0.1 links still work
- `E2E-14` What can go wrong is offered only after an answer, then plays and is explained
- `E2E-15` From the dink lesson to playing it: aim, hit, a tip, a replay, and the next ball
- `E2E-16` The third shot can be played too, with its own shots
- `E2E-17` The serve can be played: seen from the side as the ball drops, and aimed in its box
- `E2E-18` The return and the lob can be played, aimed deep from over the net
- `E2E-20` Plays by touch, with everything on the screen and big enough to tap
- `E2E-21` The View panel opens and closes, and changes the view
- `E2E-22` Held upright, it all still fits
- `E2E-23` A lesson by touch, with everything on the screen and big enough to tap
- `E2E-24` The opening screen and the way back to it fit, and work by touch
- `E2E-25` What can go wrong fits by touch, and the court doesn’t move when it’s offered
- `E2E-26` Playing the dink by touch: everything fits, a tap aims, and a shot is hit as the finger lands
- `E2E-27` A whole round fits by touch, with its score and every way on
- `E2E-28` Playing the return and the lob fits by touch, and a tap aims deep

## Kept from the game

The engine, scenery and players come from pickleball_1226, with their tests.

### Court geometry

- `CRT-01` Court dimensions equal 6.096 × 13.411 m; kitchen depth 2.134 m each side
- `CRT-02` Point on the sideline/baseline counts as **in**
- `CRT-03` Point 1 mm outside the line counts as **out**
- `CRT-04` Serve landing on the kitchen line is **short** (fault)
- `CRT-05` Serve landing on the centerline / sideline / baseline of the correct box is **in**
- `CRT-06` Correct diagonal service box returned for server at right/left on each end
- `CRT-07` Net height: 0.914 m at the posts, 0.864 m at center, monotonic in between

### Ball physics

- `BAL-01` Drop from 78 in (1.98 m) onto the court rebounds to 30–34 in (0.76–0.86 m)
- `BAL-02` With drag off, flight matches the analytic parabola within 1 mm
- `BAL-03` With drag on, range is shorter than the drag-free range for the same launch
- `BAL-04` Ball never passes through the floor at any timestep (high-speed drop, 40 m/s)
- `BAL-05` Ball hitting the net below its height stops/drops on the hitter's side
- `BAL-06` Ball clipping the net cord with enough height continues over (net-cord serve live)
- `BAL-07` Bounce event position is accurate to within 1 cm (sub-step interpolation)
- `BAL-08` Same seed + same inputs → bit-identical trajectory (determinism)
- `BAL-09` Trajectory predictor's landing point matches the actual landing within 5 cm
- `BAL-10` No NaN/Infinity across a randomized sweep of 10,000 launches
- `BAL-11` The quick flight trace used by the shot solver gives exactly the same flight as stepping the ball, to the last digit

### Shot solver

- `SHT-01` With zero error, each shot type lands within 10 cm of its target from 20 sampled positions
- `SHT-02` Dink from the kitchen line lands in the opponents' kitchen and clears the net by ≤ 0.3 m
- `SHT-03` Drive speed at launch is 15–20 m/s and net clearance ≤ 0.6 m
- `SHT-04` Lob apex is 5–7 m and it lands within 1.5 m of the baseline
- `SHT-05` Serve profiles always land in the correct diagonal box at zero error
- `SHT-06` Error scatter grows from Perfect → Good → Early/Late timing
- `SHT-07` Early timing biases the shot cross-court; late biases it down the line
- `SHT-09` Held direction shifts the target in the expected direction for both court ends (mirroring correct)
- `SHT-10` Working out any shot takes at most 200 simulated flights (it happens within one frame)
- `SHT-11` A soft shot at a high ball by the net is hit down, onto its target

### Rules and faults

- `RUL-01` Serve into the wrong box → fault
- `RUL-02` Serve short (kitchen/line) → fault; long → fault; wide → fault
- `RUL-03` Net-cord serve landing in the correct box → ball in play (no let)
- `RUL-04` Receiver volleys the serve → fault on the receiver (two-bounce rule)
- `RUL-05` Serving team volleys the return (third shot) → fault (two-bounce rule)
- `RUL-06` Volley on the fourth shot → legal
- `RUL-07` Volley with a foot in the kitchen or on the kitchen line → fault
- `RUL-08` Volley outside, then momentum carries the player into the kitchen within the window → fault
- `RUL-09` Player steps into the kitchen to hit a **bounced** ball → legal
- `RUL-10` Ball bounces twice on one side → fault on that side
- `RUL-11` Ball hits a player before bouncing (even if headed out) → fault on that player
- `RUL-12` Ball into the net → fault on the hitter
- `RUL-13` Ball lands out → fault on the hitter
- `RUL-14` Whiffed serve → fault
- `RUL-15` Each fault emits exactly one `fault` event with the correct `reason`
- `RUL-16` The wrong player serving is a fault
- `RUL-17` The same team hitting twice in a row is a fault
- `RUL-08b` Stepping into the kitchen after the momentum window (0.75 s) is legal

### Scoring

- `SCR-01` Singles: server serves from the right on an even score, left on odd
- `SCR-02` Singles: receiving team wins rally → side-out, no point
- `SCR-03` Doubles: game starts 0–0–2; first fault → side-out (not second server)
- `SCR-04` Doubles: serving team scores → server switches sides with partner; score increments
- `SCR-05` Doubles: server #1 faults → server #2 (partner) serves from their current side
- `SCR-06` Doubles: server #2 faults → side-out; the receiving team's right-court player becomes server #1
- `SCR-07` Score call string format `S–R–#` and the server's identity correct across a scripted 12-rally doubles sequence
- `SCR-08` Game to 11 must be won by 2 (10–10 → continues; 12–10 → over)
- `SCR-09` Game-length options 5 and 15 respected
- `SCR-10` Rally scoring: every rally scores; either team can win game point
- `SCR-11` Ends switch when a team first gets halfway (3 of 5, 6 of 11, 8 of 15) and between games, but not when that point ends the match
- `SCR-12` "The next point ends the match": ahead wins, level goes to the scorer, a side-out carries on

### Player and input

- `PLY-01` Running builds up to top speed and no further (diagonals and half-pushed sticks included) and stops quickly (`tests/unit/players.test.ts`)
- `PLY-03` A swing with the ball out of reach misses once, and the ball flies on as if nobody swung (`tests/unit/players.test.ts`)

### AI

- `AI-01` CPU serves legally > 90% of the time on Medium (three seeded games; soak)
- `AI-02` Once the third shot is past, both partners on each team move up to the kitchen line in at least 80% of rallies, at every level
- `AI-03` Each level reacts to a shot after its own delay (within two steps), and never sooner
- `AI-05` Hard beats Easy in at least 8 of 10 seeded games (soak)
- `AI-07` Computers, and a person with movement help, take the shorter way to the ball: some hits are backhands, high balls stay overhead (`tests/unit/strokes.test.ts`)
- `AI-06` Between points CPUs do different things (stay, wander, meet their partner, step toward the ball, go back to position) on their own side, the same for a seed; this never changes how rallies play out (own random numbers)

### Rendering

- `RND-01` Camera smoothing is frame-rate independent (two half-steps = one full step) and converges
- `RND-02` Chase camera stays behind the near baseline, follows the player side to side, looks toward the far side
- `RND-03` Broadcast camera sits off the sideline looking at the middle of the court
- `RND-05` The title view circles the court once, looking at it, inside the gym's walls and clear of the palms
- `RND-04` Every camera mode gives a finite pose
- `RND-06` Changing ends: the camera goes smoothly right round the court, back to where it started
- `RND-07` Every camera shows the whole court, wherever the players are and whatever the window's shape
- `RND-08` Bounce marks fade within half a second and never pile up (`tests/unit/ballView.test.ts`)

### Game loop

- `GAME-01` CPU-vs-CPU singles plays to a legal finish; players never cross the net or leave the play area; the CPU never commits two-bounce, kitchen-volley, hit-twice or wrong-server faults
- `GAME-02` Same seed → same game
- `GAME-03` A human serves by pressing a shot key (the game waits for them)
- `GAME-04` A human slot driven by actions plays a full game (same pipeline as the keyboard)
- `GAME-05` An idle human loses the rally
- `GAME-06` Four-CPU doubles plays to a finish; partners never both hit one ball
- `GAME-07` Timing grades around the ideal contact point (early = swung too early)
- `GAME-08` Buttons become dink/drop, drive/speed-up/smash, lob by context
- `GAME-09` Holding a direction aims the same way from both ends
- `GAME-10` Movement assist steers an idle human toward the ball; off = no movement
- `GAME-11` The server holds the ball in front, above the paddle, until a shot button drops it; it falls straight down and is struck below the waist, a quarter of a second later, by the first button pressed
- `GAME-12` Before the serve the server (within their half) and the receiver move left and right; nobody else moves
- `GAME-13` Changing ends: after the point everyone walks round the net posts to the other end, never through the net or in a jump, stands there while the names show, then serves
- `GAME-14` Children hold the ball lower to serve and hit it lower, and are no likelier to miss

### Random numbers

- `RNG-01` Same seed → same sequence
- `RNG-02` Different seeds → different sequences
- `RNG-03` `next()` stays in [0, 1) and `int()` stays in bounds
- `RNG-04` `gaussian` has roughly zero mean and the requested spread

### Simulation soak

`npm run soak` (a few seconds, part of `npm run check`). Runs whole games: singles Medium vs Medium, Hard vs Easy with rally scoring, and four-CPU doubles, several seeds each.

- `SOK-05` Average rally length within design range (4–16 shots at Medium vs. Medium)

### Venues and characters

- `VEN-01` Every venue builds with a name, a ball sound and an ambience; its animation runs
- `VEN-02` Switching venues removes the old one
- `VEN-03` Nothing in any venue blocks the broadcast, chase or overview camera's view of the court (built-in props and the Quaternius beach props)
- `CHR-01` Characters run, swing (forehand, backhand, overhead) and celebrate with finite poses
- `CHR-02` Characters face what they're looking at
- `CHR-03` Every stroke is smooth and finite, and puts the paddle's face on the ball, for low, wide and close balls and every shot (`tests/unit/strokes.test.ts`)
- `STR-01` The paddle is near its quickest at the hit, and the hips lead the shoulders
- `STR-02` A dink is less than half the swing of a drive
- `STR-03` In real rallies, with the real models (adult, child, older), the paddle meets the ball and doesn't jump
- `STR-04` Forehand, backhand or overhead by where the ball will be met, at either end
- `CHR-04` Clothes are painted by bone: shirt, shorts, socks, shoes; skin elsewhere
- `CHR-05` The paddle is real-sized and legal (~16 × 7.5 in; length ≤ 17 in; length + width ≤ 24 in)
- `CHR-06` Body variety: heights within ±7% and builds within ±12% at variety 1, twice that at 2, everyone the same at 0
- `CHR-09` The chest stays toward the net while the server or receiver steps side to side (real models; it used to spin right round) (`tests/unit/model.test.ts`)
- `CHR-10` Computer players are fair to tan, each different; people can pick any of six skin tones
- `CHR-11` No point on a face is missing its shading direction (they drew black) (`tests/unit/model.test.ts`)
- `CHR-12` The bodies carry the coordinates that place their painted skin, faces included (`tests/unit/model.test.ts`)
- `CHR-13` All the players are one thing to draw, with every point just where their own parts put it, glasses and dropped paddles included (`tests/unit/model.test.ts`)
- `CHR-14` Fingers fixed to the hand look the same, with 26 joints a player instead of 66, whatever the hair (`tests/unit/model.test.ts`)
- `CHR-16` Computers each get a skin tone of their own, hair to suit, and their team's colour on their legs; older ones go grey (`tests/unit/looks.test.ts`)
- `CHR-17` Bob always has the same skin tone, a white shirt, a blue cap, shorts in his team's colour, and no beard (`tests/unit/looks.test.ts`)
- `CHR-18` Bob is a little shorter and stouter than other older men, in a cap that fits his head (`tests/unit/model.test.ts`)
- `CHR-19` At the gym, whoever holds their hands up has a phone in both, and keeps hold of it (`tests/unit/model.test.ts`)
- `AGE-01` Children and older people are the right size, stand on the ground, and children have bigger heads and narrower shoulders (`tests/unit/model.test.ts`)
- `CHR-08` Serving: the free hand holds the ball, then lets go; every pose is finite
- `CHR-07` Each person in a match gets their own ring colour, unlike any team shirt
- `RES-01` Drawing resolution stays at the sharpest when frames are quick, on 60, 75 and 144 Hz screens (`tests/unit/resolution.test.ts`)
- `RES-02` On a slow chip it goes coarser until play is smooth, then settles
- `RES-03` It gets sharp again when the computer is free
- `RES-04` It goes back to sharp and stays there when fewer pixels don't help (a 30 fps limit)
- `RES-05` Pauses and long gaps aren't slow frames; huge screens start below full size
- `RES-06` A late frame now and then doesn't soften the picture
- `RES-07` A busy processor doesn't soften the picture, and it never goes below 70%
- `RES-08` It reacts to a bad slowdown in about half a second, by a small step, and undoes a sharper try that fails at once
- `RES-09` With a limit on the frame rate it soon goes back to the best picture
- `VEN-06` The beach sun rises from the sea on the left, crosses, sets on the right and comes round again with no jumps
- `VEN-07` The beach has sea, drifting clouds, yuccas and no blob bushes; whales are rare (every three to seven minutes), both kinds; four umbrellas; faint shadows; a pause doesn't move the sky
- `VEN-08` Spectators are baked with small hand and head movements, and arms that go up to cheer (`tests/unit/model.test.ts`)
- `VEN-11` Wailupe has its real ridges: high ground on both sides, a gap up the valley, the sea behind
- `VEN-10` A few people sit under the beach umbrellas, feet on the sand (`tests/unit/model.test.ts`)
- `VEN-04` Every file in `public/` has an `ASSETS.md` row (`tests/unit/assets.test.ts`)
- `CRD-01` Everyone in `ASSETS.md` is on the Credits screen, with a licence link and changes for CC BY
- `CRD-02` The version shown in Credits matches the newest one in the changelog and the README
- `VEN-13` Jets cross the sky over Jones Farm now and then, and say when they start
- `VEN-14` Jones Farm: the volleyball net runs across its court; six people have laptops, four on the court benches
- `VEN-15` Wailupe has a flowing stream between the court and the road, and four plantation houses
- `VEN-17` The janitor keeps off the court; the helicopter comes in low but clears people, trees and roofs
- `VEN-18` At Wailupe neighbours in Hawaiian shirts sit cross-legged on the grass, off the court (`tests/unit/model.test.ts`)
- `VEN-19` Nothing pokes out of the front of a basketball backboard
- `VEN-20` Each location's still scenery is only a few pieces to draw, and none of it beyond the reach of shadows looks for any
- `VEN-21` Wailupe leaves out only the hills behind the camera, from every camera
- `VEN-22` Only scenery out of reach of shadows is lit at its corners; a location left behind gives back its shadow picture
- `VEN-23` The gym is fitted out as in the photos: arched end windows, a slanted duct and one into the wall, a closed louvre, panels and curtains on both sides, hoops out from the walls and clear of the bleachers
- `VEN-24` The gym curtain on the near side is never drawn from the side view, and always from inside
- `VEN-25` Every location's spectators watch the ball, and none of them share a place
- `CRW-01` Spectators' heads follow the ball from one end of the court to the other, and back (`tests/unit/watchers.test.ts`)
- `CRW-02` Everyone does it differently: some late, some less, and all glance away at times
- `CRW-03` No head turns too far or too fast, even when the ball jumps or goes behind
- `CRW-04` The same every visit; a pause changes nothing; a new location starts empty
- `END-04` The models sit or lie on the ground with their hands to their face, or dance, and get up again (`tests/unit/model.test.ts`)
- `SND-01` The Hawaiian and Oregon birds have playable calls, each with its own shape (`tests/unit/location.test.ts`)
- `SND-02` Every sound reaches the speakers and ends; muted, or before the first key press, none is made (`tests/unit/sound.test.ts`, against a strict stand-in for Web Audio)
- `SND-04` Recorded hits are used once they load, never the same one twice running; a missing one is skipped
- `SND-05` A jet, helicopter, janitor or flock is only heard at its own location, and passes
- `SND-06` The volume and mute settings change what is already playing
- `AST-01` The asset manifest only names files that exist; `public/assets` stays under 3 MB
- `AST-02` With no manifest, or a broken one, the game goes on with its built-in shapes (`tests/unit/assetLoading.test.ts`)
- `AST-03` A model file that is missing or broken only leaves out what was in it
- `AST-04` The preview page's wrapped models load the same as the real ones, and only once

## By hand

- [ ] A pickleball coach has read every situation's words and agrees with them
- [ ] The swings look right in slow motion, from the side
- [ ] Every view, in every location
- [ ] Turning and zooming by touch: iPhone, iPad, an Android phone
- [ ] Readable from across a room on a TV or projector
