# Lessons — plan for 0.2, 0.3 and 0.4

Students learn on their own, with Bob. Each of the eight situations becomes a lesson of about three minutes. The coach's tool (v0.1) stays as it is.

**Status (2027-01-01):** 0.2 is done, and a coach has read Bob's advice and changed nothing. Five can be played: the serve, the return, the third shot, the dink and the lob. Next in 0.4 are the three hit out of the air, then the quiz. Nobody has tried them yet. Read [`PLAN.md`](PLAN.md) first for how situations, takes and films work.

## A lesson

1. **Watch.** Bob sets the scene, and play freezes just before your shot.
2. **Choose.** "What would you do here?" Nothing gives the answer away until the student picks. Their choice plays out, and Bob says why it's best, sometimes right, or one to avoid.
3. **Play.** The same ball comes. The student picks the shot, aims and times it, and the opponents respond.
4. **Review.** A slow-motion replay with the student's path beside Bob's, and one tip. The lesson is finished with 3 good shots out of 5.

## Releases

| Release        | What's in it                                                             | Needs |
| -------------- | ------------------------------------------------------------------------ | ----- |
| **0.2 Choose** | Steps 1 and 2 for all eight situations, and a lesson list with ticks     | –     |
| **0.3 Play**   | Steps 3 and 4 for the dink, the third shot and the serve                 | 0.2   |
| **0.4 Finish** | Steps 3 and 4 for the other five, a mixed quiz, tuning, and real devices | 0.3   |

0.3 is the riskiest: hitting the ball has to feel fair.

## Working assumptions

Build to these unless Dan changes them.

- Running is automatic. Students choose, aim and time the shot; they don't steer.
- To hit: tap or click the court to aim, then Dink, Drive or Lob. It's slower for beginners.
- Progress stays on the device. No accounts, names or data collection.
- The opening screen offers **Coach** or **Learn**. Existing links, such as `#third-shot/drop`, still open the coach's tool.
- What Bob says about the ball is checked by a test, as in `SIT-06`.

## 0.2 Choose

### Known problems to solve first

- **The speed-up can't freeze as it is.** Its two choices begin with different balls (a high dink and a low one), so there's no shared moment to ask the question. In the other seven, every choice is the same up to your shot. Suggested: ask about each ball in turn, "Attack this one, or dink it?", which needs a dink added as an answer to each.
- **The lob has no "best" choice**, only "sometimes" and "avoid". The lesson can't assume there's one right answer.
- **Some names give the answer away**, such as "Drop, too high" and "Pop-up". These are also badly hit shots rather than decisions. Learn needs its own wording for them, or should leave them out of the question.
- **The page gives it away too.** `Panel.situation` shows each verdict in words and colour, `PathView` colours the key shot by its verdict, and the best choice is usually listed first. In Learn, all three must wait until the student picks.
- **So can the player's swing.** The film starts your stroke before the hit, so freeze before the swing begins, not at the hit.

### What 0.2-A settled

The content is in `src/teach/questions.ts`. `LESSONS` has one lesson for each situation, and each question has a `scene`, what to `ask`, and its `answers` in the order to show them.

- **The speed-up** is two questions, one for each ball: attack it, or dink it?
- **The lob** is now a choice between the lob (“sometimes”) and a dink (“best”). The short lob isn't an answer.
- **Mishits** (“Drop, too high”, “Pop-up” and the short lob) aren't answers. Each is its question's `slip`, to show afterwards if wanted.
- **Three new dinks** are only in lessons. The coach's tool doesn't show them.
- **For 0.2-E:** up to the freeze, show `scene` and not the shots' own notes, which say what you're about to do (“This time you hit it hard”).

### What 0.2-B settled

`LessonRun` in `src/teach/lesson.ts` takes a student through a lesson. It owns the `timeline`, and gives the `step`, the `question`, what Bob `says`, and whether the lesson is `done`.

- **The freeze is 0.35 s before you hit the ball** (for a serve, just before the ball is let go). Players usually shape up 0.9 s before a hit, but stopping before that would be too soon to see a hard shot or a high ball coming.
- **So in a lesson your swing waits for the freeze**, and so does an opponent getting ready to answer it. For 0.2-E: film a lesson with `new Film(take, cast, run.freeze)`, and keep those films apart from the coach's.
- **Until they pick, play can't go past the freeze**, by playing or by dragging the time. Playing from there shows it again from the start.
- **Another answer** can be picked once the last has been explained, and plays on from the freeze.
- **The tick** needs one answer explained for every question, so two for the speed-up. Any answer counts.

### What 0.2-C settled

`Progress` in `src/teach/progress.ts` keeps the ids of finished lessons in the browser's storage, and nothing else.

- **For 0.2-E:** make one `Progress`. When `run.done` turns true, call `finish(run.lesson.situation.id)`; use `has(id)` for the ticks and `count` for how many.
- **If storage is blocked, full or broken**, lessons still work, and ticks last until the page is closed.
- **Ticks belong to one browser on one device.** Clearing the browser's data clears them, and there's no reset button yet.

### What 0.2-D settled

- **The opening screen shows on every visit**, so on a shared tablet the next student doesn't land where the last one left off. A link to a situation or a lesson skips it.
- **Links** are in `src/ui/links.ts`: `#learn` is the list, `#learn/dink` a lesson, `#coach` the coach's tool, and v0.1's links are unchanged. `placeOf` says where a link goes.
- **The screens** in front of the court are in `src/ui/start.ts`. They're plain links, so the browser's back button works.

### What 0.2-E settled

- The lesson on the page is `src/ui/lessonPanel.ts`; `main.ts` puts the `LessonRun` on the court.
- **Lessons are watched from behind you**, close enough to judge how high the ball is. The picture can still be turned and zoomed.
- **A lesson waits for Start**, so there's time to read the scene.
- **After the pick**, the ball's path is in its verdict's colour. Answers already tried are drawn too, to compare.
- **What can go wrong** (v0.2.1): a question's `slip` is a dashed button after the answers, from when one has been explained. It plays from the freeze like an answer, but doesn't earn the tick.
- **Not done:** there's no button to clear the ticks.

### Tasks

| ID        | Task                                                                                                                                                                                                                    | Mostly in                                      | Needs      |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ---------- |
| **0.2-A** | **Lesson content.** Questions and answer wording for all eight, including the speed-up and lob fixes above. Keep the coach's tool working the same.                                                                     | `src/teach/situations.ts`                      | –          |
| **0.2-B** | **Lesson steps.** Pure logic, no page: watch → frozen → picked → explained, try another answer, next lesson. Works out the moment to freeze.                                                                            | new `src/teach/lesson.ts`, `timeline.ts`       | –          |
| **0.2-C** | **Progress.** Which lessons are done, saved on the device. Carries on without saving if storage is blocked or its contents are broken.                                                                                  | new `src/teach/progress.ts`                    | –          |
| **0.2-D** | **Coach or Learn, and links.** The opening screen, a link for each lesson, and a way back. Old links still open the coach's tool.                                                                                       | `src/main.ts`, `src/ui/`                       | –          |
| **0.2-E** | **Lesson screens.** The lesson list with ticks, the question with its answers, and Bob's explanation. Verdicts, colours and order hidden until the pick. Works by keyboard and touch, on phones, tablets and computers. | new files in `src/ui/`, `panel.ts`, `paths.ts` | A, B, C, D |

A, B, C and D can be worked on at the same time. D and E both change `main.ts`, so E comes after D.

### Done when

- A student can go through all eight lessons from the list without a coach, and come back later to find their ticks.
- Nothing on the screen or in the link gives the answer away before they pick.
- Everything the coach's tool did in v0.1 still works.

### Tests to add

| ID       | Checks                                                                                               |
| -------- | ---------------------------------------------------------------------------------------------------- |
| `LSN-01` | In every lesson, the ball and all four players are the same for every answer until you hit it (done) |
| `LSN-02` | The freeze comes before your swing starts (done)                                                     |
| `LSN-03` | The steps go in order, and a lesson is ticked only once an answer has been explained (done)          |
| `LSN-04` | Progress is saved and read back; missing, blocked or broken storage starts fresh (done)              |
| `LSN-05` | Every situation has a lesson, and its wording doesn't give the answer away (done)                    |
| `LSN-06` | What the questions and the lesson-only shots say about the ball is true (done)                       |
| `LSN-07` | After each lesson comes the next, and Bob gives nothing away before the pick (done)                  |
| `LSN-08` | Progress uses the browser's own storage, and keeps other tabs' ticks (done)                          |
| `E2E-10` | A whole lesson, from the list to its tick, and the tick is there after a reload (done)               |
| `E2E-11` | No verdict, in words, colour or link, before the pick (done)                                         |
| `LNK-01` | Links go to the opening screen, a situation, or a lesson, and give nothing away (done)               |
| `E2E-12` | The opening screen leads to Coach and Learn, and v0.1 links still work (done)                        |
| `E2E-23` | A lesson by touch, with everything on the screen and big enough to tap (done)                        |

Add each to [`QA_CHECKLIST.md`](QA_CHECKLIST.md) in the pull request that adds the test.

## 0.3 Play

Start with the dink alone, and have people try it before doing the third shot and the serve.

### What the dink settled (v0.3.0)

- **Where it is:** `#learn/dink/play`, from “Play it” at the end of the lesson. `Practice` in `src/teach/practice.ts` takes a student through five balls; `PLAYABLE` lists the lessons that have it.
- **Hitting:** tap their court to aim (or the arrow keys), then press Dink, Drive or Lob. The ball comes at half speed. It can be hit from its bounce until it arrives, 0.29 s (0.6 s as they see it), and the best moment to press is 0.14 s before it arrives, as in the game. A press before the bounce does nothing.
- **Timing** is graded by `gradeFor`, and `applyShotError` makes an early or late shot less exact. The ball is always met at the same place, whatever the timing.
- **A good shot** is a dink that lands in their kitchen and that they can't attack. Timing counts only through where the ball goes.
- **The opponents** are in `src/sim/respond.ts`. They hit it down if they can reach it above the net, or let it bounce, or block it; and a shot nobody can reach wins the point.
- **Filming** is done as it's played (`live` in `Film`), so there's no wait when they hit it.
- **The tick** still comes from the questions. 3 good out of 5 is “well played”, and isn't saved, until every lesson can be played.
- **Not read by a coach yet:** the tips after each shot (`tipFor`), which are new.

### What the third shot settled (v0.3.1)

- **It was built before anyone had tried the dink**, so what people find there may change both.
- **Each lesson has the shot it teaches** (`PLAYABLE`): Dink or Drop, then Drive and Lob. A good drop is judged like a good dink.
- **It can be hit for 0.39 s** after the bounce (0.8 s as they see it). Timing matters more from back there: a badly timed drop into the kitchen comes out good about two times in three in tests, and a well-timed one nearly always.
- **A fast ball is blocked**, not hit down: above 12 m/s there's no time to swing at it. That's what the coach's drive shows.
- **You and your partner follow the shot** as in the coach's tool: in behind a drop, and only a step or so after a drive.
- **Between balls it's seen from over the net** (the `aim` view), because their kitchen is too thin a strip to tap from behind the baseline. The ball is hit from behind you, as in the dink.

### What the serve settled (v0.3.2)

- **It's timed by the ball falling from the hand**, which takes only 0.26 s. So that part is at quarter speed (1 s as they see it), from the very moment it's let go. The best moment to press is still 0.14 s before it's hit, about halfway down in time.
- **Two ways to hit it**, Serve and High serve. Short or deep isn't a button: that's where they aim, and it starts in the middle of the box, so finding the depth is up to them.
- **The aim stays in the box** diagonally across, 0.3 m inside its lines. A badly timed one can still miss it, and `callServe` says how.
- **A good serve is in and deep:** within 5 ft of the baseline (`DEEP_SERVE`, the back third of the box), low or high. Well timed and aimed deep, nearly every one is good in tests; badly timed, a bit over half.
- **The receiver lets it bounce**, and only the one it's served to can return it (`returnsOf` in `respond.ts`).
- **It's seen past your right shoulder** (the `serve` view): from straight behind, your head hides the ball as it drops.

### To try with people

- Is that long enough to press, and do they know when to?
- A well-aimed dink nearly always comes out good. Is that encouraging, or too easy?

### The plan

- **Hitting.** `playOut` is pure, so a student's shot can take the place of the planned one: their aim becomes `to`, and their button becomes the shot type. The game engine already has timing grades (`gradeFor` in `src/sim/game.ts`) and errors that depend on them (`applyShotError` in `src/sim/shots.ts`).
- **Opponents.** They need to respond to shots nobody planned. `src/sim/ai.ts` has the game's computer players.
- **Players.** A film is made for a whole take before it's shown. A student's shot isn't known until they hit it, so the rest has to be filmed then, without a visible pause.
- **Review.** Both paths, slowed down, and one tip that's true of what just happened.

**Before 0.3 began,** a coach read Bob's advice (2027-01-01) and it stayed as it was.

## 0.4 Finish

- Play and review for the reset, the speed-up and the smash. These are hit out of the air, so there's no bounce to time them by: `Practice.opens` needs another moment. The speed-up is two balls, one to attack and one to dink.
- A mixed quiz across all the situations.
- Tuning, and a check on real phones and tablets.

### What the return and the lob settled (v0.4.0)

- **They came first** because they're hit after a bounce, like the dink.
- **Each lesson's plan** is in `PLAYABLE`: the shot it teaches, what else can be hit, and where the aim begins. The taught shot flies as Bob's does (his `profile`).
- **Good is deep**, within 5 ft of the baseline, as for the serve. The aim begins in the middle of their court, so finding the depth is up to them.
- **The return** has only Return and Drive. It has to bounce before the servers hit it (`thirdsOf` in `respond.ts`), and they hit from the back if it's deep or drive if it's short.
- **The lob** is taught even though the lesson says a dink is the steadier choice, and a dink's tip says so.
- **Both are aimed from over the net:** from behind you, their baseline is too thin a strip to tap.

## Still to decide (Dan)

- Whether what counts as a good shot for "3 out of 5" is right, for each of the three. See above.
- Does any answer finish a 0.2 lesson, or only a good one? Until decided: any answer, once Bob has explained it.

## Working on it

1. Take a task, and tell the others, so two people don't change the same files.
2. Branch from `main`. Set-up and commands are in the [README](../README.md#run-it-locally).
3. Add tests with IDs, as above. `src/sim/` stays pure: no three.js, no page, no `Math.random`.
4. Run `npm run check`, then open a pull request into `main`. All of CI must pass.
5. Merging puts it on the live site straight away, so an unfinished feature mustn't be reachable from the page.
