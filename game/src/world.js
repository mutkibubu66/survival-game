// EMBERFALL world: the whole simulation. A fresh world is built from a seed, then stepped at a
// fixed rate. The renderer only reads `state`; nothing in here touches the canvas.
//
// The loop: gather wood and stone by day, eat berries to stay fed, build a campfire before dark,
// and fight the wolves that hunt you each night. Survive as many days as you can.
import { WORLD, DAY_LENGTH, DAYLIGHT_END, PLAYER, RESOURCE, WOLF, CRAFT, COOK, SCORE } from './config.js';
import { mulberry32, range, clamp, distance, angleTo, angleDiff } from './random.js';

export const EVENT_OVER = 1;
export const EVENT_DAY = 2;
export const EVENT_NIGHT = 4;
export const EVENT_KILL = 8;

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BERRY = 'berry';

/** How far the survivor must stand from a resource to work on it. */
const WORK_RADIUS = 86;

function makeResource(rng, kind, x, y) {
  const hp = kind === KIND_TREE ? RESOURCE.treeHp : kind === KIND_ROCK ? RESOURCE.rockHp : RESOURCE.berryHp;
  return {
    kind, x, y, hp, maxHp: hp, alive: true,
    sway: rng() * Math.PI * 2,
    size: kind === KIND_TREE ? range(rng, 0.9, 1.25) : kind === KIND_ROCK ? range(rng, 0.85, 1.2) : range(rng, 0.9, 1.15),
  };
}

/** Build a fresh world. `seed` fixes every tree, rock and berry bush. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const state = {
    seed,
    time: 0,
    day: 1,
    timeOfDay: 0.08,
    night: false,
    nightSpawned: false,
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2,
      hp: PLAYER.maxHp, hunger: PLAYER.maxHunger, stamina: PLAYER.maxStamina,
      facing: -Math.PI / 2, attackCd: 0, invuln: 0, swing: 0, sprinting: false,
      hasSpear: false,
    },
    inv: { wood: 0, stone: 0, berry: 2, meal: 0 },
    resources: [],
    structures: [],
    wolves: [],
    particles: [],
    floaters: [],
    log: [],
    score: 0,
    kills: 0,
    gathered: 0,
    built: 0,
    over: false,
    overReason: '',
    shake: 0,
  };
  // A pond in the south-east corner: pretty, and resources keep clear of it.
  state.pond = { x: WORLD.width - 380, y: WORLD.height - 330, rx: 300, ry: 220 };
  const inPond = (x, y) => {
    const dx = (x - state.pond.x) / state.pond.rx;
    const dy = (y - state.pond.y) / state.pond.ry;
    return dx * dx + dy * dy < 1.15;
  };
  const farFromSpawn = (x, y) => distance(x, y, state.player.x, state.player.y) > 170;
  const scatter = (kind, count) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      const x = range(rng, 70, WORLD.width - 70);
      const y = range(rng, 70, WORLD.height - 70);
      if (inPond(x, y) || !farFromSpawn(x, y)) continue;
      if (state.resources.some((r) => distance(r.x, r.y, x, y) < 74)) continue;
      state.resources.push(makeResource(rng, kind, x, y));
      placed += 1;
    }
  };
  scatter(KIND_TREE, 46);
  scatter(KIND_ROCK, 26);
  scatter(KIND_BERRY, 22);
  // Grass tufts and flowers are decoration, placed once per world.
  state.decor = [];
  for (let i = 0; i < 260; i += 1) {
    const x = range(rng, 30, WORLD.width - 30);
    const y = range(rng, 30, WORLD.height - 30);
    if (inPond(x, y)) continue;
    state.decor.push({ x, y, kind: rng() < 0.75 ? 'tuft' : 'flower', hue: rng() });
  }
  return state;
}

export function resetWorld(state) {
  const fresh = createWorld(state.seed);
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
}

function addLog(state, text) {
  state.log.unshift(text);
  if (state.log.length > 4) state.log.length = 4;
}

function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 1.1 });
}

function burst(state, x, y, color, count, speed = 90) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    state.particles.push({ x, y, vx: Math.cos(a) * speed * (0.4 + Math.random() * 0.8), vy: Math.sin(a) * speed * (0.4 + Math.random() * 0.8), life: 0.5 + Math.random() * 0.4, color, size: 2 + Math.random() * 3 });
  }
}

/** 0 = full daylight, 1 = deep night. Drives the sky tint and the darkness overlay. */
export function darkness(state) {
  const t = state.timeOfDay;
  if (t < DAYLIGHT_END) return 0;
  if (t < DAYLIGHT_END + 0.08) return (t - DAYLIGHT_END) / 0.08 * 0.55;
  if (t < 0.94) return 0.55 + ((t - DAYLIGHT_END - 0.08) / (0.94 - DAYLIGHT_END - 0.08)) * 0.45;
  return 1 - ((t - 0.94) / 0.06) * 0.55;
}

export function isNight(state) {
  return state.timeOfDay >= DAYLIGHT_END + 0.02;
}

function nearestFire(state, x, y, maxDist = 150) {
  let best = null;
  let bestD = maxDist;
  for (const s of state.structures) {
    if (s.kind !== 'campfire') continue;
    const d = distance(x, y, s.x, s.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

function spawnWolves(state) {
  const count = 2 + state.day;
  const rng = mulberry32(state.seed * 7919 + state.day * 131);
  for (let i = 0; i < count; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = 520 + rng() * 260;
    state.wolves.push({
      x: clamp(state.player.x + Math.cos(a) * r, 40, WORLD.width - 40),
      y: clamp(state.player.y + Math.sin(a) * r, 40, WORLD.height - 40),
      hp: WOLF.hp + (state.day - 1) * 12,
      maxHp: WOLF.hp + (state.day - 1) * 12,
      speed: WOLF.speed + (state.day - 1) * WOLF.speedPerNight,
      attackCd: 0,
      hitFlash: 0,
      walkPhase: rng() * 6,
    });
  }
  addLog(state, `Night ${state.day}: ${count} wolves are hunting you!`);
}

function hurtPlayer(state, amount, fromX, fromY) {
  const p = state.player;
  if (p.invuln > 0 || state.over) return;
  p.hp -= amount;
  p.invuln = PLAYER.invulnerable;
  state.shake = 9;
  burst(state, p.x, p.y, '#e5484d', 10, 140);
  addFloater(state, p.x, p.y - 24, `-${amount}`, '#ff6b6b');
  if (p.hp <= 0) {
    p.hp = 0;
    state.over = true;
    state.overReason = 'The wilds claimed you on night ' + state.day + '.';
  }
}

/** The survivor's axe swing: hits the nearest workable thing inside the arc. */
function attack(state) {
  const p = state.player;
  if (p.attackCd > 0) return;
  p.attackCd = PLAYER.attackCooldown;
  p.swing = 0.22;
  const damage = PLAYER.axeDamage + (p.hasSpear ? 22 : 0);
  // Wolves first — they are the danger.
  let bestWolf = null;
  let bestD = PLAYER.attackRange;
  for (const w of state.wolves) {
    const d = distance(p.x, p.y, w.x, w.y);
    if (d < bestD + WOLF.radius && Math.abs(angleDiff(p.facing, angleTo(p.x, p.y, w.x, w.y))) < PLAYER.attackArc) {
      bestD = d;
      bestWolf = w;
    }
  }
  if (bestWolf) {
    bestWolf.hp -= damage;
    bestWolf.hitFlash = 0.15;
    const a = angleTo(p.x, p.y, bestWolf.x, bestWolf.y);
    bestWolf.x += Math.cos(a) * 26;
    bestWolf.y += Math.sin(a) * 26;
    burst(state, bestWolf.x, bestWolf.y, '#c9c9d4', 8, 120);
    addFloater(state, bestWolf.x, bestWolf.y - 20, `-${damage}`, '#ffd23e');
    if (bestWolf.hp <= 0) {
      state.wolves.splice(state.wolves.indexOf(bestWolf), 1);
      state.kills += 1;
      state.score += SCORE.perWolf;
      burst(state, bestWolf.x, bestWolf.y, '#8a8f9e', 16, 160);
      if (Math.random() < WOLF.dropBerryChance) {
        state.inv.berry += 1;
        addFloater(state, bestWolf.x, bestWolf.y - 36, '+1 berry', '#ff8a8a');
      }
      addLog(state, 'Wolf down! +' + SCORE.perWolf + ' pts');
    }
    return;
  }
  // Then resources: chop, mine, pick.
  let best = null;
  let bestResD = WORK_RADIUS;
  for (const r of state.resources) {
    if (!r.alive) continue;
    const d = distance(p.x, p.y, r.x, r.y);
    if (d < bestResD && Math.abs(angleDiff(p.facing, angleTo(p.x, p.y, r.x, r.y))) < PLAYER.attackArc) {
      bestResD = d;
      best = r;
    }
  }
  if (!best) return;
  best.hp -= 1;
  const colors = { tree: '#7fb069', rock: '#b9b9c0', berry: '#ff8a8a' };
  burst(state, best.x, best.y, colors[best.kind], 7, 100);
  if (best.hp > 0) {
    addFloater(state, best.x, best.y - 26, best.kind === KIND_TREE ? 'chop!' : best.kind === KIND_ROCK ? 'clink!' : 'pick!', '#ffffff');
    return;
  }
  best.alive = false;
  best.respawnIn = RESOURCE.respawnSeconds;
  state.gathered += 1;
  state.score += SCORE.perGather;
  if (best.kind === KIND_TREE) {
    state.inv.wood += 2;
    addFloater(state, best.x, best.y - 26, '+2 wood', '#a8e063');
  } else if (best.kind === KIND_ROCK) {
    state.inv.stone += 2;
    addFloater(state, best.x, best.y - 26, '+2 stone', '#d5d5dc');
  } else {
    state.inv.berry += 3;
    addFloater(state, best.x, best.y - 26, '+3 berries', '#ff8a8a');
  }
}

function tryCraft(state, kind) {
  const p = state.player;
  const cost = CRAFT[kind];
  if (!cost) return false;
  if (state.inv.wood < cost.wood || state.inv.stone < cost.stone) {
    addLog(state, `Need ${cost.wood} wood${cost.stone ? ` + ${cost.stone} stone` : ''} for a ${kind}.`);
    return false;
  }
  if (kind === 'spear') {
    if (p.hasSpear) { addLog(state, 'You already carry a spear.'); return false; }
    state.inv.wood -= cost.wood;
    state.inv.stone -= cost.stone;
    p.hasSpear = true;
    state.score += SCORE.perBuild;
    addLog(state, 'Spear crafted — your axe hits much harder now.');
    return true;
  }
  const a = p.facing;
  const x = clamp(p.x + Math.cos(a) * 52, 40, WORLD.width - 40);
  const y = clamp(p.y + Math.sin(a) * 52, 40, WORLD.height - 40);
  state.inv.wood -= cost.wood;
  state.inv.stone -= cost.stone;
  state.structures.push({ kind, x, y, born: state.time, flicker: Math.random() * 10 });
  state.built += 1;
  state.score += SCORE.perBuild;
  burst(state, x, y, kind === 'campfire' ? '#ff9a2e' : '#c98f3d', 12, 90);
  addLog(state, kind === 'campfire' ? 'Campfire lit — its light and warmth keep the night at bay.' : kind === 'torch' ? 'Torch planted — a small circle of light.' : 'Wall raised — wolves must walk around it.');
  return true;
}

function eatBerry(state) {
  const p = state.player;
  if (state.inv.berry <= 0) { addLog(state, 'No berries — pick some from the bushes.'); return; }
  if (p.hunger >= PLAYER.maxHunger) { addLog(state, 'You are full.'); return; }
  state.inv.berry -= 1;
  p.hunger = clamp(p.hunger + 25, 0, PLAYER.maxHunger);
  addFloater(state, p.x, p.y - 26, '+25 food', '#a8e063');
}

function cookMeal(state) {
  const p = state.player;
  const fire = nearestFire(state, p.x, p.y, 170);
  if (!fire) { addLog(state, 'Stand by a campfire to cook.'); return; }
  if (state.inv.berry < COOK.berries) { addLog(state, 'Need a berry to cook.'); return; }
  state.inv.berry -= COOK.berries;
  state.inv.meal += 1;
  addFloater(state, p.x, p.y - 26, '+1 cooked meal', '#ffb020');
  addLog(state, 'Cooked a meal over the fire (+' + COOK.hunger + ' food).');
}

function eatMeal(state) {
  const p = state.player;
  if (state.inv.meal <= 0) { addLog(state, 'No cooked meals — cook berries at a campfire (Q).'); return; }
  if (p.hunger >= PLAYER.maxHunger) { addLog(state, 'You are full.'); return; }
  state.inv.meal -= 1;
  p.hunger = clamp(p.hunger + COOK.hunger, 0, PLAYER.maxHunger);
  addFloater(state, p.x, p.y - 26, `+${COOK.hunger} food`, '#ffb020');
}

/**
 * Step the simulation by `dt` seconds. `input` carries the current keys and mouse:
 * { up, down, left, right, sprint, attack, aimX, aimY, craft, eat, cook, eatMeal }.
 * `craft` is a one-shot string ('campfire' | 'torch' | 'wall' | 'spear') or null; the eat/cook
 * flags are one-shot too. Returns a bitmask of events (EVENT_*).
 */
export function stepWorld(state, dt, input) {
  if (state.over) return 0;
  let events = 0;
  const p = state.player;
  state.time += dt;
  const prevTimeOfDay = state.timeOfDay;
  state.timeOfDay = (state.time % DAY_LENGTH) / DAY_LENGTH;
  if (prevTimeOfDay > state.timeOfDay) {
    state.day += 1;
    state.score += SCORE.perDay;
    state.nightSpawned = false;
    events |= EVENT_DAY;
    addLog(state, `Day ${state.day} — the sun rises again. +${SCORE.perDay} pts`);
  }
  const night = isNight(state);
  if (night && !state.nightSpawned) {
    state.nightSpawned = true;
    spawnWolves(state);
    events |= EVENT_NIGHT;
  }
  if (state.nightSpawned && state.wolves.length === 0 && night) {
    // A quiet night: a straggler may still wander in.
    if (Math.random() < dt * 0.02) spawnWolves(state);
  }

  // --- movement ---
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const moving = mx !== 0 || my !== 0;
  if (moving) {
    const len = Math.sqrt(mx * mx + my * my);
    mx /= len;
    my /= len;
    p.sprinting = !!input.sprint && p.stamina > 1 && p.hunger > 5;
    const speed = p.sprinting ? PLAYER.sprintSpeed : PLAYER.speed;
    p.x = clamp(p.x + mx * speed * dt, PLAYER.radius, WORLD.width - PLAYER.radius);
    p.y = clamp(p.y + my * speed * dt, PLAYER.radius, WORLD.height - PLAYER.radius);
    if (p.sprinting) p.stamina = clamp(p.stamina - PLAYER.staminaDrain * dt, 0, PLAYER.maxStamina);
  } else {
    p.sprinting = false;
  }
  p.stamina = clamp(p.stamina + (p.sprinting ? 0 : PLAYER.staminaRegen * dt), 0, PLAYER.maxStamina);

  // Aim: face the mouse (world coords) when it moved, else face the walk direction.
  if (input.aimX !== null && input.aimY !== null) {
    if (distance(p.x, p.y, input.aimX, input.aimY) > 24) p.facing = angleTo(p.x, p.y, input.aimX, input.aimY);
  } else if (moving) {
    p.facing = Math.atan2(my, mx);
  }

  // --- one-shot actions ---
  if (input.attack) attack(state);
  if (input.craft) tryCraft(state, input.craft);
  if (input.eat) eatBerry(state);
  if (input.cook) cookMeal(state);
  if (input.eatMeal) eatMeal(state);

  // --- needs ---
  p.hunger = clamp(p.hunger - PLAYER.hungerPerSecond * dt, 0, PLAYER.maxHunger);
  if (p.hunger <= 0) {
    p.hp -= PLAYER.starvePerSecond * dt;
    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      state.overReason = 'You starved on day ' + state.day + '.';
      return events | EVENT_OVER;
    }
  } else if (nearestFire(state, p.x, p.y, 170)) {
    p.hp = clamp(p.hp + PLAYER.regenNearFire * dt, 0, PLAYER.maxHp);
  }
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.swing = Math.max(0, p.swing - dt);
  state.shake = Math.max(0, state.shake - dt * 30);

  // --- resources regrow ---
  for (const r of state.resources) {
    if (!r.alive) {
      r.respawnIn -= dt;
      if (r.respawnIn <= 0) {
        r.alive = true;
        r.hp = r.maxHp;
      }
    }
    r.sway += dt * 0.8;
  }

  // --- wolves hunt ---
  for (const w of state.wolves) {
    w.attackCd = Math.max(0, w.attackCd - dt);
    w.hitFlash = Math.max(0, w.hitFlash - dt);
    w.walkPhase += dt * 9;
    const d = distance(w.x, w.y, p.x, p.y);
    if (d < WOLF.senseRadius || night) {
      const a = angleTo(w.x, w.y, p.x, p.y);
      let vx = Math.cos(a);
      let vy = Math.sin(a);
      // Walls block wolves: slide around them.
      for (const s of state.structures) {
        if (s.kind !== 'wall') continue;
        const wd = distance(w.x, w.y, s.x, s.y);
        if (wd < 46) {
          const wa = angleTo(s.x, s.y, w.x, w.y);
          vx = Math.cos(wa) * 0.4 + vx * 0.6;
          vy = Math.sin(wa) * 0.4 + vy * 0.6;
        }
      }
      const len = Math.sqrt(vx * vx + vy * vy) || 1;
      w.x = clamp(w.x + (vx / len) * w.speed * dt, WOLF.radius, WORLD.width - WOLF.radius);
      w.y = clamp(w.y + (vy / len) * w.speed * dt, WOLF.radius, WORLD.height - WOLF.radius);
      if (distance(w.x, w.y, p.x, p.y) < WOLF.radius + PLAYER.radius + 2) {
        if (w.attackCd <= 0) {
          w.attackCd = WOLF.attackCooldown;
          hurtPlayer(state, WOLF.damage, w.x, w.y);
        }
      }
    }
  }

  // --- particles & floaters ---
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
    const f = state.floaters[i];
    f.y -= 26 * dt;
    f.life -= dt;
    if (f.life <= 0) state.floaters.splice(i, 1);
  }

  if (state.over) events |= EVENT_OVER;
  return events;
}

/** A short, readable summary for the title and game-over screens. */
export function runSummary(state) {
  return {
    days: state.day,
    score: state.score,
    kills: state.kills,
    gathered: state.gathered,
    built: state.built,
  };
}
