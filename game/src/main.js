// EMBERFALL — a single-player survival game: gather by day, build before dark, fight the
// wolves each night, and see how many days you last. Plain static files, no network, no library.
import { VIEW, STEP, BEST_KEY } from './config.js';
import { createWorld, resetWorld, stepWorld, EVENT_OVER } from './world.js';
import { createInput } from './input.js';
import { render, screenToWorld, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1');
const shotName = params.get('shot');

const world = { state: createWorld(seed), reset() { resetWorld(this.state); } };
const { input, holdAttack, consumeOneShots } = createInput(canvas);

let screen = SCREEN_TITLE;
let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY) || '0');
} catch {
  best = 0;
}

function saveBest() {
  try {
    window.localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // Private mode: the best run just does not persist.
  }
}

function announce(text) {
  statusEl.textContent = text;
}

if (shotName) {
  // A staged screenshot scene: play the real rules forward, then draw one frame.
  const staged = stageShot(shotName, world, stepWorld);
  screen = staged.screen;
  best = Math.max(best, staged.best);
  resize();
  render(ctx, world.state, screen, canvas.width, canvas.height, best);
  announce(`EMBERFALL screenshot scene: ${shotName}. Day ${world.state.day}, score ${world.state.score}.`);
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (screen === SCREEN_TITLE) {
      if (input.anyKey) {
        screen = SCREEN_PLAY;
        announce('Day 1. Gather wood and stone, eat berries, build a campfire before nightfall.');
      }
      resize();
      render(ctx, world.state, screen, canvas.width, canvas.height, best);
      consumeOneShots();
      return;
    }
    if (screen === SCREEN_OVER) {
      if (input.anyKey) {
        world.reset();
        screen = SCREEN_PLAY;
        announce('A new run begins. Day 1.');
      }
      resize();
      render(ctx, world.state, screen, canvas.width, canvas.height, best);
      consumeOneShots();
      return;
    }
    // Live play: fixed-step simulation, mouse aim in world coordinates.
    holdAttack();
    if (input.mouseX !== undefined && input.mouseY !== undefined) {
      const aim = screenToWorld(world.state, canvas.width, canvas.height, input.mouseX, input.mouseY);
      input.aimX = aim.x;
      input.aimY = aim.y;
    }
    acc += dt;
    let events = 0;
    while (acc >= STEP) {
      events |= stepWorld(world.state, STEP, input);
      consumeOneShots();
      holdAttack();
      acc -= STEP;
    }
    if (events & EVENT_OVER) {
      screen = SCREEN_OVER;
      if (world.state.score > best) {
        best = world.state.score;
        saveBest();
      }
      announce(`Game over. ${world.state.overReason} Score ${world.state.score}.`);
    } else if (world.state.player.hp < 30) {
      announce(`Danger: health ${Math.ceil(world.state.player.hp)}, hunger ${Math.ceil(world.state.player.hunger)}.`);
    }
    resize();
    render(ctx, world.state, screen, canvas.width, canvas.height, best);
  }
  requestAnimationFrame(frame);
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}
window.addEventListener('resize', resize);
resize();
