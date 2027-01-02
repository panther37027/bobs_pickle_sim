# Development checklist

## v0.1 — Ready-made situations

- [x] Cloned from pickleball_1226 v1.18.0; match-only parts removed
- [x] Situations played out by the ball physics (SIT-01..06)
- [x] Players filmed once, shown at any moment (FLM-01..04)
- [x] Playback, views, paths, Bob's words (TIM, WRD, VEW, PTH)
- [x] Page for computers, phones and tablets (E2E-01..09, E2E-20..22)
- [ ] Hands-on look: Dan
- [x] Words checked by a coach

## Next — Lessons

The plan, and what each task involves: [`LESSONS.md`](LESSONS.md).

### v0.2 — Choose

- [x] 0.2-A Lesson content, with the speed-up and the lob sorted out
- [x] 0.2-B Lesson steps, and the moment to freeze
- [x] 0.2-C Progress saved on the device
- [x] 0.2-D Coach or Learn, and links
- [x] 0.2-E Lesson screens

### v0.3 — Play

- [x] Bob’s advice read by a coach first
- [x] The dink, to play
- [ ] The dink, tried by real people, and its tips read by a coach
- [x] The third shot, to play
- [ ] The third shot, tried by real people, and its tips read by a coach
- [x] The serve, to play
- [ ] The serve, tried by real people, and its tips read by a coach

### v0.4 — Finish

- [x] The return and the lob, to play
- [ ] The reset, the smash and the speed-up, to play: hit out of the air
- [ ] All of them tried by real people, and their tips read by a coach
- [ ] Mixed quiz
- [ ] Tuning, and real devices

## Every change

- Branch → PR → CI green → squash-merge (auto-deploys)
- Tests with every change to a situation or to playback; `npm run check` before pushing
- `CHANGELOG.md`, the README status line, and `ASSETS.md` for anything third-party
