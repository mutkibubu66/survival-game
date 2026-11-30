// The screenshot scenes behind ?shot=start|play|night|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot, so the
// frame is what a short game really looks like and the same seed always gives the same frame.
//
// The autopilot: walk to the nearest useful resource and swing at it, eat when hungry, build a
// campfire once it can afford one, and swing at any wolf that gets close.
import { STEP, DAY_LENGTH } from './config.js';
import { KIND_BERRY } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { distance, angleTo } from './random.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 34;
const NIGHT_SECONDS = DAY_LENGTH * 0.66 + 9;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** One autopilot decision: which keys the survivor holds this step. */
function autopilot(state) {
  const p = state.player;
  const out = {
    up: false, down: false, left: false, right: false, sprint: false,
    attack: false, aimX: null, aimY: null, craft: null, eat: false, cook: false, eatMeal: false,
  };
  // A wolf in range is always the priority.
  let threat = null;
  let threatD = 120;
  for (const w of state.wolves) {
    const d = distance(p.x, p.y, w.x, w.y);
    if (d < threatD) { threatD = d; threat = w; }
  }
  if (threat) {
    out.aimX = threat.x;
    out.aimY = threat.y;
    out.attack = threatD < 80;
    if (threatD > 60) {
      const a = angleTo(p.x, p.y, threat.x, threat.y);
      steer(out, a);
    }
    return out;
  }
  // Build a campfire as soon as it is affordable, right where we stand.
  if (state.inv.wood >= 5 && state.inv.stone >= 3 && !state.structures.some((s) => s.kind === 'campfire')) {
    out.craft = 'campfire';
    return out;
  }
  // Eat when hungry and carrying food.
  if (p.hunger < 55 && state.inv.berry > 0) {
    out.eat = true;
  }
  // Walk to the nearest living resource (berries first when hungry, else trees, then rocks).
  let target = null;
  let targetD = Infinity;
  for (const r of state.resources) {
    if (!r.alive) continue;
    const hungry = p.hunger < 60;
    const want = hungry ? r.kind === KIND_BERRY : true;
    if (!want) continue;
    const d = distance(p.x, p.y, r.x, r.y);
    if (d < targetD) { targetD = d; target = r; }
  }
  if (!target) return out;
  out.aimX = target.x;
  out.aimY = target.y;
  out.attack = targetD < 76;
  if (targetD > 60) steer(out, angleTo(p.x, p.y, target.x, target.y));
  return out;
}

function steer(out, angle) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  if (dx > 0.35) out.right = true;
  if (dx < -0.35) out.left = true;
  if (dy > 0.35) out.down = true;
  if (dy < -0.35) out.up = true;
}

/** Advance `seconds` of play under the autopilot. Returns the event mask. */
function runFor(state, seconds, stepFn) {
  let events = 0;
  for (let t = 0; t < seconds; t += SAMPLE) {
    events |= stepFn(state, SAMPLE, autopilot(state));
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play, night or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world, stepFn) {
  world.reset();
  if (name !== 'play' && name !== 'night' && name !== 'end') {
    runFor(world.state, START_SECONDS, stepFn);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'night') {
    runFor(world.state, NIGHT_SECONDS, stepFn);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  runFor(world.state, limit, stepFn);
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
