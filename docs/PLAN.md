# Bob’s Pickle Sim — plan

## What it's for

Teaching pickleball, in two ways (Dan, 2027-01-01):

1. **A coach shows students** (v0.1): set up a situation, play it, pause, rewind and explain.
2. **Students on their own** (next): lessons with Bob, built from the same situations, where the student plays the shot. The plan is in [`LESSONS.md`](LESSONS.md).

It teaches **shot choice and ball flight** first. Positioning, rules and scoring, and swing technique may come later.

## How it works

- A **situation** (`src/teach/situations.ts`) is a question, where four players start, and two or three **choices**. A choice is a list of planned shots (who, what kind, where to, how the next player meets it) and moves.
- `playOut` (`src/sim/situation.ts`) turns a choice into a **take**: the whole flight of the ball, by the game's physics, and everyone's steps. It's pure and always comes out the same.
- A **film** (`src/teach/film.ts`) performs the take once with the animated players and keeps every joint at 60 pictures a second. Showing a moment is a lookup, which makes slow motion and rewinding exact.
- `Timeline` plays, pauses and steps. `PathView` draws the paths. `Panel` is everything on the page.
- Paused, nothing is drawn, to save power.

## Adding a situation

Add it to `SITUATIONS`. The tests then check by themselves that it keeps the rules, that everyone can get to the ball, that it ends as it says, and that the paddle meets the ball. Anything Bob claims about the flight gets a line in `SIT-06`.

## Decisions

- You're always the near team's right-hand player, in red.
- Verdicts are "best choice", "sometimes" and "avoid", in words as well as colours.
- Feet, inches and miles an hour.
- The game engine (`game.ts`, `rules.ts`, `ai.ts`) stays, with its tests, for lessons where the student plays. The game's menus, controls and match screens were taken out; they're in the history if needed.
- Bob's advice is common coaching advice, written by Claude, and read by a coach (2027-01-01). The tips in “Play it yourself” (v0.3.0) are newer, and haven't been.
