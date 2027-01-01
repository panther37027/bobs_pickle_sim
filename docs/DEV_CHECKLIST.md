# Development checklist

## v0.1 — Ready-made situations

- [x] Cloned from pickleball_1226 v1.18.0; match-only parts removed
- [x] Situations played out by the ball physics (SIT-01..06)
- [x] Players filmed once, shown at any moment (FLM-01..04)
- [x] Playback, views, paths, Bob's words (TIM, WRD, VEW, PTH)
- [x] Page for computers, phones and tablets (E2E-01..09, E2E-20..22)
- [ ] Hands-on look: Dan
- [ ] Words checked by a coach

## Next — Lessons

- [ ] The student picks a choice before seeing the verdict
- [ ] The student plays the shot, and Bob says what happened

## Every change

- Branch → PR → CI green → squash-merge (auto-deploys)
- Tests with every change to a situation or to playback; `npm run check` before pushing
- `CHANGELOG.md`, the README status line, and `ASSETS.md` for anything third-party
