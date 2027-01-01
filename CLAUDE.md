# bobs_pickle_sim — notes for Claude

Bob's Pickle Sim: a 3D pickleball simulator for teaching (Three.js + TypeScript + Vite), for Dan
(GitHub `panther37027`). Made from his game `pickleball_1226` on 2027-01-01. What it's for and how it
works: `docs/PLAN.md`. Progress: `docs/DEV_CHECKLIST.md`. Test IDs and checks by hand:
`docs/QA_CHECKLIST.md`. Layout: `README.md`.

## Commands

```bash
npm install
npm run dev            # http://localhost:5173
npm run check          # lint + typecheck + unit tests + soak + build — run before every push
npm run e2e -- --project=chromium   # or iphone, ipad, android-phone, android-tablet
npm run assets         # rebuild public/assets from the raw downloads (see ASSETS.md)
```

## The game's own repository

`C:\repos\pickleball_1226` is a separate, live project. The git remote `pickleball_1226` is for
fetching only (pushing to it is turned off). Never update the game's preview page from here.

## How work is done here

- Before a major update (a new feature, or a list of changes), ask Dan clarifying questions first.
  Look at the code enough to ask only what it can't answer, a few at a time, each with a
  recommendation, and say what you'll assume for the rest. Small fixes don't need it.
- Branch → pull request into `main` → CI must be green. Merging deploys to
  https://panther37027.github.io/bobs_pickle_sim/
- Merge without asking once the whole CI run on the PR's latest commit passes, as in the game's
  repository: `gh pr merge N --squash --delete-branch --match-head-commit SHA`. Then check the Pages
  deploy and tell Dan.
- If CI fails, debug it. Never skip, weaken or delete a test just to get a pass.
- End the report of a PR or other major update with how long it took, from Dan's request to live, and
  how much was CI and the deploy, from recorded times.
- `src/sim/**` is pure: no three.js, no DOM, no `Math.random`. ESLint enforces it.
- What Bob says must be true of what's shown: a claim about the flight gets a check in `SIT-06`. No
  made-up statistics.
- Every change to a situation or to playback gets a test with an ID from `docs/QA_CHECKLIST.md`.
- Third-party things: a row in `ASSETS.md` and an entry in `src/ui/credits.ts`, together. Never commit
  raw downloads or Mixamo files (`quaternius/`, `downloads/`, `assets-private/`).

## Showing Dan

The live site is how Dan sees it. `npm run preview:page` builds a copy into `.preview/` that works as a
claude.ai artifact; this project has none yet, so make a new one if he asks for a preview.
