import './ui/ui.css';
import { type MeshBasicMaterial, Plane, Raycaster, Vector2, Vector3 } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Sfx } from './audio/sfx';
import { assetBase, getAssets, loadAssets } from './render/assets';
import { BallView } from './render/ballView';
import { type CameraPose, fitCourt, smoothPose } from './render/cameraMath';
import { cssColor } from './render/color';
import { makeRing } from './render/playerMarks';
import { AdaptiveResolution, sharpest } from './render/resolution';
import { createScene } from './render/scene';
import { SmoothPicture } from './render/smoothing';
import { watched } from './render/spectators';
import { type VenueHandle, type VenueId, emptyVenue, loadVenue } from './render/venues';
import { HALF_WIDTH } from './sim/court';
import { clamp } from './sim/num';
import { DEFAULT_PHYSICS } from './sim/physics';
import {
  type Choice,
  type Situation,
  type Spot,
  type Take,
  type TakeEvent,
  playOut,
} from './sim/situation';
import { SHIRTS, buildCast } from './teach/cast';
import { Film } from './teach/film';
import { type Freeze, LessonRun } from './teach/lesson';
import { PathView } from './teach/paths';
import { Practice, type Shot } from './teach/practice';
import { Progress } from './teach/progress';
import type { Answer } from './teach/questions';
import { SITUATIONS, findSituation } from './teach/situations';
import { Timeline } from './teach/timeline';
import { type ViewId, VIEWS, viewPose } from './teach/views';
import { bobSays, factsOf, nameOf, shotAt } from './teach/words';
import './testHook';
import { LessonPanel } from './ui/lessonPanel';
import { type Place, coachLink, placeOf } from './ui/links';
import { locationFromUrl } from './ui/location';
import { NameTags } from './ui/nameTags';
import { Panel, type Switch } from './ui/panel';
import { PracticePanel } from './ui/practicePanel';
import { Start } from './ui/start';

const { renderer, scene, camera } = createScene(document.getElementById('app')!);
const sharpestNow = () => sharpest(window.devicePixelRatio, window.innerWidth, window.innerHeight);
const resolution = new AdaptiveResolution(sharpestNow());
renderer.setPixelRatio(resolution.ratio);
const picture = new SmoothPicture(renderer);
const sfx = new Sfx();
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// ---------- What's being shown ----------
const on: Record<Switch, boolean> = {
  paths: true,
  compare: false,
  names: true,
  stopAtShots: false,
  sound: true,
};

/** Every choice's take, worked out when it's first needed. */
const takes = new Map<Choice, Take>();
function takeOf(s: Situation, c: Choice): Take {
  let found = takes.get(c);
  if (!found) takes.set(c, (found = playOut(s.start, c)));
  return found;
}
/** The films of the last few choices: each is a few megabytes. A lesson's are its own: see Film. */
const films = new Map<Choice, Film>();
const lessonFilms = new Map<Choice, Film>();
const FILMS_KEPT = 4;

/** Where the link goes: the opening screen, the coach's tool, or the lessons. */
const linked = () => placeOf(window.location.hash);
let place: Place = linked();
const FIRST = { situation: SITUATIONS[0]!, choice: SITUATIONS[0]!.choices[0]! };
// The court is behind every screen, so there's always a situation on it.
let { situation, choice } = place.at === 'coach' ? place : FIRST;
let take = takeOf(situation, choice);
const timeline = new Timeline(take);
/** The lesson being taken, if there is one. It has its own timeline. */
let run: LessonRun | null = null;
/** The shot being played by a student, if one is. It has its own timeline too. */
let practice: Practice | null = null;
const line = (): Timeline => (practice ?? run)?.timeline ?? timeline;

// ---------- The scene ----------
let venue: VenueHandle = emptyVenue(locationFromUrl(window.location) ?? 'gym');
let cast: ReturnType<typeof buildCast> = null;
let film: Film | null = null;
const ball = new BallView(DEFAULT_PHYSICS.ballRadius);
const paths = new PathView();
const ring = makeRing(0xffffff);
const names = new NameTags(document.body);
/** Where a student is aiming: seen through the net. */
const target = makeRing(0xf28c28);
(target.material as MeshBasicMaterial).depthTest = false;
target.scale.setScalar(0.8);
target.visible = false;
const BOBS_PATH = 0x5cc8ff;
scene.add(ball.root, paths.root, ring, target);

/** Something has changed: draw again, even while paused. */
let dirty = true;
let ready = false;

/** The film of the take being shown. */
function filmOf(c: Choice, freeze: Freeze | null = null): Film | null {
  if (!cast) return null;
  const kept = freeze ? lessonFilms : films;
  const found = kept.get(c) ?? new Film(take, cast, freeze);
  // The newest goes last, and the oldest go.
  kept.delete(c);
  kept.set(c, found);
  for (const old of kept.keys()) {
    if (kept.size <= FILMS_KEPT) break;
    kept.delete(old);
  }
  return found;
}

function choose(s: Situation, c: Choice): void {
  const moved = s !== situation;
  situation = s;
  choice = c;
  take = takeOf(s, c);
  timeline.load(take);
  film = filmOf(c);
  paths.set(
    c,
    take,
    s.choices.filter((o) => o !== c).map((o) => ({ choice: o, take: takeOf(s, o) })),
  );
  panel.situation(s, c.id, take);
  if (place.at === 'coach') history.replaceState(null, '', coachLink(s, c));
  if (moved && view) lookFrom(view);
  dirty = true;
}

/** Put a lesson's take on the court: the way in to the question, or the answer they picked. */
function stage(lesson: LessonRun): void {
  const { answers } = lesson.question;
  situation = lesson.lesson.situation;
  choice = (lesson.answer ?? answers[0]!).choice;
  take = lesson.take;
  film = filmOf(choice, lesson.freeze);
  // To compare with: only the answers they've already seen.
  const seen = answers
    .map((a) => a.choice)
    .filter((c, i) => c !== choice && lesson.tried(answers[i]!));
  paths.set(
    choice,
    take,
    lesson.answer ? seen.map((c) => ({ choice: c, take: takeOf(situation, c) })) : [],
  );
  dirty = true;
}
/** Put a student's ball on the court: on its way, or as they've hit it. */
function stageBall(p: Practice): void {
  situation = p.lesson.situation;
  choice = p.choice;
  take = p.take;
  if (p.played) film?.retake(take, p.freeze);
  else film = filmOfBall(p);
  paths.set(choice, take, p.played ? [{ ...p.bob, color: BOBS_PATH }] : []);
  dirty = true;
}
/** Filmed as it's played: nobody knows yet how it ends. */
const filmOfBall = (p: Practice): Film | null => cast && new Film(p.take, cast, p.freeze, true);
/** The next ball, or carry on with this one if the page was left. */
function sendBall(): void {
  if (!practice) return;
  if (practice.send()) stageBall(practice);
  else if (!practice.timeline.playing) practice.timeline.toggle();
  dirty = true;
}
function hitBall(shot: Shot): void {
  if (practice?.hit(shot)) stageBall(practice);
}
/**
 * From behind you, what's far off is too thin a strip to aim at: their kitchen, from deep in the
 * court, or their baseline, for a lob. So it's seen from over the net between balls, which also
 * shows where the last one went.
 */
const viewFor = (p: Practice): ViewId =>
  (p.takeFrom.z > DEEP || p.taught === 'lob') &&
  !p.timeline.playing &&
  (p.step === 'ready' || p.step === 'over')
    ? 'aim'
    : p.serving
      ? 'serve'
      : 'you';
const DEEP = 4;
let practiceView: ViewId | null = null;
function aimBall(at: Spot): void {
  if (practice?.aimAt(at)) dirty = true;
}
function answerWith(answer: Answer): void {
  if (run?.pick(answer)) stage(run);
}

/** To another screen. */
function go(to: Place): void {
  line().playing = false;
  if (run || practice) view = 'coach';
  place = to;
  run = to.at === 'learn' && to.lesson ? new LessonRun(to.lesson, takeOf) : null;
  practice = to.at === 'practice' ? new Practice(to.lesson, Date.now()) : null;
  document.body.dataset.place = run ? 'lesson' : to.at;
  start.show(to);
  if (run) {
    stage(run);
    lessonPanel.open(run);
    view = 'you'; // close enough to judge the ball
  } else if (practice) {
    stageBall(practice);
    practicePanel.open(practice);
    view = practiceView = viewFor(practice);
  } else if (to.at === 'coach') choose(to.situation, to.choice);
  else choose(FIRST.situation, FIRST.choice);
  // There's more or less of the window to show the court in.
  if (view) lookFrom(view);
  else frameView();
  dirty = true;
}

function showVenue(id: VenueId): void {
  venue = loadVenue(scene, id, venue, getAssets());
  venue.setScore([
    { name: 'You', score: 0, serving: false, color: cssColor(SHIRTS[0]) },
    { name: 'Them', score: 0, serving: false, color: cssColor(SHIRTS[2]) },
  ]);
  venue.update(scenery, 0);
  dirty = true;
}

// ---------- The camera: a view to choose, or turned by hand ----------
let view: ViewId | null = 'coach';
/** Where the camera is on its way to, or null once it's there. */
let goal: CameraPose | null = null;
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.minDistance = 2;
orbit.maxDistance = 26;
orbit.maxPolarAngle = 1.53; // never under the floor
orbit.addEventListener('start', () => {
  goal = null;
  view = null;
  showSettings();
});
orbit.addEventListener('change', () => (dirty = true));

/** In the top view, everything higher than any lob here is left out: the gym has rafters. */
const CEILING = 5.4;
/** The view is composed for the clear part of the window; the rest of it carries on above and below. */
function frameView(): number {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const { top, bottom } = (practice ? practicePanel : run ? lessonPanel : panel).clear;
  const clear = Math.max(h * 0.2, bottom - top);
  camera.aspect = w / clear;
  camera.setViewOffset(w, clear, 0, -top, w, h);
  return camera.aspect;
}

function aim(p: CameraPose): void {
  camera.position.set(p.pos.x, p.pos.y, p.pos.z);
  orbit.target.set(p.look.x, p.look.y, p.look.z);
  camera.fov = p.fov;
  camera.updateProjectionMatrix();
  camera.lookAt(orbit.target);
  dirty = true;
}
function arrive(): void {
  if (goal) aim(goal);
  goal = null;
}
/** The furthest back you go in any of a situation's choices, so the view from behind keeps you in it. */
function backmost(s: Situation): Spot {
  const { x, z } = s.start[s.focus]!;
  const hits = s.choices.flatMap((c) => {
    const played = takeOf(s, c);
    return played.hits.filter((h) => h.by === s.focus).map((h) => played.feetAt(h.by, h.t).z);
  });
  return { x, z: Math.max(z, ...hits) };
}
function lookFrom(id: ViewId): void {
  view = id;
  const you = backmost(situation);
  // To hit the ball you have to see it, and it can come out to the side.
  if (practice) you.x = practice.takeFrom.x;
  const pose = viewPose(id, you);
  // From behind you isn't a view of the whole court, so a narrow window needn't widen it.
  const aspect = frameView();
  // A wide window has room at the sides, so come closer: on a phone held sideways it's small.
  if (id === 'aim' && aspect > 1.5) pose.fov = 42;
  goal = id === 'you' || id === 'aim' || id === 'serve' ? pose : fitCourt(pose, aspect);
  if (reducedMotion.matches || !ready) arrive();
  showSettings();
}
function moveCamera(dt: number): void {
  if (!goal) return;
  const { x, y, z } = camera.position;
  const { target } = orbit;
  const now = {
    pos: { x, y, z },
    look: { x: target.x, y: target.y, z: target.z },
    fov: camera.fov,
  };
  const next = smoothPose(now, goal, dt, 5);
  const left = Math.hypot(
    next.pos.x - goal.pos.x,
    next.pos.y - goal.pos.y,
    next.pos.z - goal.pos.z,
  );
  if (left < 0.02 && Math.abs(next.fov - goal.fov) < 0.05) arrive();
  else aim(next);
}

// ---------- The page ----------
function play(): void {
  line().toggle();
  dirty = true;
}
function jump(way: 1 | -1): void {
  timeline.jump(way);
  dirty = true;
}
function seek(t: number): void {
  timeline.seek(t);
  dirty = true;
}
/** Another choice of the same situation: straight into it. */
function tryChoice(c: Choice): void {
  choose(situation, c);
  play();
}
const progress = new Progress();
const start = new Start(document.body, progress);
const lessonPanel = new LessonPanel(document.body, {
  toggle: play,
  pick: answerWith,
  next: () => {
    if (run?.next()) stage(run);
  },
});
const practicePanel = new PracticePanel(document.body, {
  send: sendBall,
  hit: hitBall,
  replay: () => {
    practice?.replay();
    dirty = true;
  },
});
const panel = new Panel(document.body, {
  situation: (id) => {
    const s = findSituation(id)!;
    choose(s, s.choices[0]!);
  },
  choice: (id) => tryChoice(situation.choices.find((c) => c.id === id)!),
  toggle: play,
  jump,
  seek: (part) => seek(part * take.length),
  speed: (x) => {
    timeline.speed = x;
    showSettings();
  },
  view: lookFrom,
  set: (what, value) => {
    on[what] = value;
    timeline.stopAtShots = on.stopAtShots;
    sfx.muted = !on.sound;
    sfx.refreshLevels();
    dirty = true;
  },
  venue: (id) => {
    showVenue(id);
    showSettings();
  },
});
function showSettings(): void {
  panel.settings({ view, speed: timeline.speed, venue: venue.id, on });
}

const pan = (x: number) => clamp(x / (HALF_WIDTH + 1), -1, 1);
function hear(events: readonly TakeEvent[]): void {
  for (const e of events) {
    if (e.type === 'hit') {
      const { hit } = e;
      const soft = hit.type === 'dink' || hit.type === 'drop';
      sfx.paddle(Math.min(1, hit.speed / 20), pan(hit.at.x), soft);
    } else if (e.type === 'bounce') sfx.bounce(venue.surface, 0.6, pan(e.at.x));
    else sfx.net(pan(e.at.x));
  }
}

// ---------- Drawing ----------
let frames = 0;
function draw(): void {
  const { t, shot, ended } = line();
  const at = take.ballAt(t);
  ball.update(at, null, false, 0);
  // What the coach has switched off is still there for a lesson.
  const learning = run !== null || practice !== null;
  paths.update(
    t,
    learning || on.paths,
    // Bob's way, once theirs has been played.
    practice ? practice.step === 'over' : learning || on.compare,
  );
  target.visible = practice !== null && practice.step !== 'away';
  if (practice) target.position.set(practice.aim.x, 0.02, practice.aim.z);
  if (cast) film?.show(t, cast.mesh);
  const feet = situation.start.map((_, p) => take.feetAt(p, t));
  const you = feet[situation.focus]!;
  ring.position.set(you.x, 0.015, you.z);
  const near = view === 'top' && !goal ? camera.position.y - CEILING : 0.1;
  if (camera.near !== near) {
    camera.near = near;
    camera.updateProjectionMatrix();
  }
  watched.x = at.x;
  watched.z = at.z;
  camera.updateMatrixWorld();
  names.update(
    learning || on.names
      ? feet.map((f, p) => ({
          name: nameOf(p, situation.focus),
          color: cssColor(SHIRTS[p]!),
          feet: f,
        }))
      : null,
    camera,
  );
  if (practice) practicePanel.now(practice);
  else if (run) lessonPanel.now(run);
  else tellCoach(t, shot, ended);
  venue.cull?.(camera);
  picture.render(scene, camera);
  frames++;
}
function tellCoach(t: number, shot: number, ended: boolean): void {
  // At the end, the numbers of the shot it was all about.
  const shown = shotAt(take, ended ? choice.key : shot);
  panel.now({
    at: t / take.length,
    playing: timeline.playing,
    ended,
    label: ended ? choice.name : (choice.shots[shot]?.label ?? situation.title),
    words: bobSays(situation, choice, shot, ended),
    facts: shown ? factsOf(shown.hit, shown.flight) : [],
  });
}

let last: number | null = null;
/** The crowd and scenery's own clock: it stops when nothing's playing, to save power. */
let scenery = 0;
function frame(ms: number): void {
  requestAnimationFrame(frame);
  if (!ready) return;
  const gap = last === null ? 0 : ms - last;
  const dt = Math.min(gap / 1000, 0.25);
  last = ms;
  moveCamera(dt);
  const { playing } = line();
  hear((practice ?? run ?? timeline).advance(dt));
  // Only when it changes, so a view turned by hand stays.
  if (practice && viewFor(practice) !== practiceView) lookFrom((practiceView = viewFor(practice)));
  if (run?.done) progress.finish(run.lesson.situation.id);
  if (!playing && !dirty) {
    resolution.pause();
    return;
  }
  dirty = false;
  const start = performance.now();
  if (renderer.getPixelRatio() !== resolution.ratio) renderer.setPixelRatio(resolution.ratio);
  if (playing) {
    scenery += dt;
    const { position } = camera;
    venue.update(scenery, Math.atan2(orbit.target.x - position.x, position.z - orbit.target.z));
  }
  draw();
  if (playing) resolution.frame(gap, performance.now() - start);
}

// ---------- Keys, windows and sound ----------
/** In a lesson: space plays, and the numbers pick. A button that's been tabbed to keeps its own keys. */
function lessonKey(lesson: LessonRun, e: KeyboardEvent): void {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const answer = [...lesson.question.answers, lesson.slip][Number(e.key) - 1];
  if (answer) answerWith(answer);
  else if (e.code === 'Space' && !(e.target as Element).closest?.('a, button')) play();
  else return;
  e.preventDefault();
}
/** Playing a shot: the arrows aim, the numbers hit, and space sends the ball. */
function practiceKey(p: Practice, e: KeyboardEvent): void {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const way = AIM_KEYS[e.code];
  const shot = p.shots[Number(e.key) - 1];
  if (way) aimBall({ x: p.aim.x + way[0] * AIM_STEP, z: p.aim.z + way[1] * AIM_STEP });
  else if (e.repeat) return;
  else if (shot) hitBall(shot);
  else if (e.code === 'Space' && !(e.target as Element).closest?.('a, button')) sendBall();
  else return;
  e.preventDefault();
}
const AIM_STEP = 0.2;
const AIM_KEYS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** A tap on the court aims there; a drag turns the picture. */
const TAP = 10;
const FLOOR = new Plane(new Vector3(0, 1, 0));
const ray = new Raycaster();
let pressed: { id: number; x: number; y: number } | null = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  pressed = e.isPrimary ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
});
renderer.domElement.addEventListener('pointerup', (e) => {
  const from = pressed;
  pressed = null;
  if (!practice || from?.id !== e.pointerId) return;
  if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > TAP) return;
  const { innerWidth: w, innerHeight: h } = window;
  ray.setFromCamera(new Vector2((e.clientX / w) * 2 - 1, 1 - (e.clientY / h) * 2), camera);
  const at = ray.ray.intersectPlane(FLOOR, new Vector3());
  // Only on their side: a tap on your own court isn't aiming.
  if (at && at.z < 0) aimBall(at);
});

window.addEventListener('keydown', (e) => {
  sfx.unlock();
  if (practice) return practiceKey(practice, e);
  if (run) return lessonKey(run, e);
  if (place.at !== 'coach' || panel.open || e.target instanceof HTMLSelectElement) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const choiceKey = situation.choices[Number(e.key) - 1];
  if (e.code === 'Space') {
    // Whatever was clicked last shouldn't be pressed again.
    (document.activeElement as HTMLElement | null)?.blur();
    if (!e.repeat) play();
  } else if (e.code === 'ArrowLeft') jump(-1);
  else if (e.code === 'ArrowRight') jump(1);
  else if (e.code === 'Comma') seek(timeline.t - 1 / 30);
  else if (e.code === 'Period') seek(timeline.t + 1 / 30);
  else if (e.repeat) return;
  else if (e.code === 'BracketLeft') panel.step(-1);
  else if (e.code === 'BracketRight') panel.step(1);
  else if (e.code === 'KeyV')
    lookFrom(VIEWS[(VIEWS.findIndex((v) => v.id === view) + 1) % VIEWS.length]!.id);
  else if (choiceKey) tryChoice(choiceKey);
  else return;
  e.preventDefault();
});
// Safari starts sound when a finger lifts, not when it lands.
for (const type of ['pointerdown', 'touchend']) window.addEventListener(type, () => sfx.unlock());
window.addEventListener('hashchange', () => go(linked()));
document.addEventListener('visibilitychange', () => {
  last = null;
  if (document.hidden) line().playing = false;
  dirty = true;
});
window.addEventListener('resize', () => {
  resolution.reset(sharpestNow());
  renderer.setPixelRatio(resolution.ratio);
  if (view) lookFrom(view);
  else frameView();
  dirty = true;
});

// ---------- Start ----------
choose(situation, choice);
go(place);
/** Shaders can take a while: have them ready before the first picture, but never wait for ever. */
const prepared = () =>
  Promise.race([
    renderer.compileAsync(scene, camera).catch(() => {}),
    new Promise((done) => window.setTimeout(done, 5000)),
  ]);
void loadAssets().then(async (assets) => {
  if (assets) sfx.loadSamples(assetBase(), assets.manifest);
  showVenue(venue.id);
  cast = buildCast(assets);
  if (cast) scene.add(cast.mesh);
  film = practice ? filmOfBall(practice) : filmOf(choice, run?.freeze);
  camera.updateMatrixWorld();
  await prepared();
  ready = true;
  dirty = true;
  document.getElementById('loading')?.remove();
});
requestAnimationFrame(frame);

window.__sim = {
  ready: () => ready && frames > 0,
  people: () => cast !== null,
  frames: () => frames,
  state: () => ({
    place: place.at,
    step: (practice ?? run)?.step ?? null,
    situation: situation.id,
    choice: choice.id,
    t: line().t,
    length: take.length,
    playing: line().playing,
    shot: line().shot,
    view,
    venue: venue.id,
  }),
  ball: () => take.ballAt(line().t),
  aim: () => practice && { ...practice.aim },
  onScreen: (x, z) => {
    const p = new Vector3(x, 0, z).project(camera);
    return { x: ((p.x + 1) / 2) * window.innerWidth, y: ((1 - p.y) / 2) * window.innerHeight };
  },
  camera: () => ({ x: camera.position.x, y: camera.position.y, z: camera.position.z }),
  renderInfo: () => ({
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
  }),
};
