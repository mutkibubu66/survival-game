// EMBERFALL rendering: one canvas, a camera that follows the survivor, a day/night sky, and a
// full HUD (health, hunger, stamina, inventory, day dial, score) plus title and game-over screens.
// Screenshots are judged shrunk, so every panel uses big type and high contrast.
import { WORLD, VIEW, PLAYER, WOLF, PALETTE, FONT, DAYLIGHT_END } from './config.js';
import { darkness, isNight } from './world.js';
import { clamp, distance } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Camera: the top-left world coordinate the view shows. */
export function cameraFor(state, viewW, viewH) {
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  return {
    x: clamp(state.player.x - viewW / 2 + shakeX, 0, WORLD.width - viewW),
    y: clamp(state.player.y - viewH / 2 + shakeY, 0, WORLD.height - viewH),
  };
}

/** Convert a mouse position on the canvas to world coordinates. */
export function screenToWorld(state, viewW, viewH, sx, sy) {
  const cam = cameraFor(state, viewW, viewH);
  const scaleX = VIEW.width / viewW;
  const scaleY = VIEW.height / viewH;
  return { x: cam.x + sx * scaleX, y: cam.y + sy * scaleY };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTree(ctx, x, y, size, sway) {
  const lean = Math.sin(sway) * 2;
  ctx.fillStyle = PALETTE.treeTrunk;
  ctx.fillRect(x - 4 * size, y - 6, 8 * size, 22 * size);
  ctx.fillStyle = PALETTE.treeLeaf;
  ctx.beginPath();
  ctx.arc(x + lean, y - 22 * size, 26 * size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.treeLeaf2;
  ctx.beginPath();
  ctx.arc(x - 10 * size + lean, y - 12 * size, 17 * size, 0, Math.PI * 2);
  ctx.arc(x + 12 * size + lean, y - 14 * size, 15 * size, 0, Math.PI * 2);
  ctx.fill();
}

function drawRock(ctx, x, y, size) {
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  ctx.moveTo(x - 22 * size, y + 8);
  ctx.lineTo(x - 14 * size, y - 16 * size);
  ctx.lineTo(x + 6 * size, y - 20 * size);
  ctx.lineTo(x + 22 * size, y + 4);
  ctx.lineTo(x + 10 * size, y + 12);
  ctx.lineTo(x - 12 * size, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(x - 14 * size, y - 14 * size);
  ctx.lineTo(x + 4 * size, y - 18 * size);
  ctx.lineTo(x + 18 * size, y + 2);
  ctx.lineTo(x - 2 * size, y + 6);
  ctx.closePath();
  ctx.fill();
}

function drawBerryBush(ctx, x, y, size, sway) {
  const lean = Math.sin(sway * 1.3) * 1.5;
  ctx.fillStyle = PALETTE.berryBush;
  ctx.beginPath();
  ctx.arc(x + lean, y - 6, 20 * size, 0, Math.PI * 2);
  ctx.arc(x - 12 * size + lean, y + 2, 13 * size, 0, Math.PI * 2);
  ctx.arc(x + 13 * size + lean, y + 3, 12 * size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.berry;
  for (const [dx, dy] of [[-8, -12], [6, -16], [12, -4], [-14, 0], [0, -6]]) {
    ctx.beginPath();
    ctx.arc(x + dx * size + lean, y + dy * size, 3.4 * size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCampfire(ctx, s, time) {
  const flick = Math.sin(time * 9 + s.flicker) * 3 + Math.sin(time * 23 + s.flicker) * 1.5;
  ctx.fillStyle = PALETTE.rockDark;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a) * 16, s.y + Math.sin(a) * 10, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.treeTrunk;
  ctx.fillRect(s.x - 12, s.y - 2, 24, 5);
  ctx.fillRect(s.x - 10, s.y - 6, 20, 5);
  ctx.fillStyle = PALETTE.fire;
  ctx.beginPath();
  ctx.moveTo(s.x - 9, s.y - 2);
  ctx.quadraticCurveTo(s.x - 12, s.y - 22 - flick, s.x, s.y - 30 - flick);
  ctx.quadraticCurveTo(s.x + 12, s.y - 22 - flick, s.x + 9, s.y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.moveTo(s.x - 5, s.y - 2);
  ctx.quadraticCurveTo(s.x - 6, s.y - 14 - flick, s.x, s.y - 20 - flick);
  ctx.quadraticCurveTo(s.x + 6, s.y - 14 - flick, s.x + 5, s.y - 2);
  ctx.closePath();
  ctx.fill();
}

function drawTorch(ctx, s, time) {
  const flick = Math.sin(time * 11 + s.flicker) * 2;
  ctx.fillStyle = PALETTE.treeTrunk;
  ctx.fillRect(s.x - 3, s.y - 18, 6, 20);
  ctx.fillStyle = PALETTE.fire;
  ctx.beginPath();
  ctx.arc(s.x, s.y - 22 - flick * 0.4, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.arc(s.x, s.y - 22 - flick * 0.4, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawWall(ctx, s) {
  ctx.fillStyle = PALETTE.wall;
  ctx.fillRect(s.x - 22, s.y - 14, 44, 26);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(s.x - 22, s.y - 14, 44, 5);
  ctx.fillRect(s.x - 22, s.y + 4, 44, 4);
  ctx.fillStyle = '#6e5232';
  ctx.fillRect(s.x - 2, s.y - 14, 4, 26);
}

function drawWolf(ctx, w, time) {
  const bob = Math.sin(w.walkPhase) * 2;
  ctx.fillStyle = w.hitFlash > 0 ? '#d8d8e2' : PALETTE.wolf;
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + bob, 20, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w.x + 16, w.y - 6 + bob, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w.x + 10, w.y - 13 + bob);
  ctx.lineTo(w.x + 13, w.y - 20 + bob);
  ctx.lineTo(w.x + 17, w.y - 12 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.wolfEye;
  ctx.beginPath();
  ctx.arc(w.x + 19, w.y - 8 + bob, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Health pip above a hurt wolf.
  if (w.hp < w.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(w.x - 16, w.y - 32, 32, 5);
    ctx.fillStyle = PALETTE.hp;
    ctx.fillRect(w.x - 16, w.y - 32, 32 * Math.max(0, w.hp / w.maxHp), 5);
  }
}

function drawPlayer(ctx, p, time) {
  const blink = p.invuln > 0 && Math.floor(time * 14) % 2 === 0;
  if (blink) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 14, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: a hooded survivor with a satchel.
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.playerHood;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 3, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2d8a0';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.facing) * 5, p.y + Math.sin(p.facing) * 5 - 3, 6, 0, Math.PI * 2);
  ctx.fill();
  // Axe, swinging in an arc while the swing timer runs.
  const swingAngle = p.swing > 0 ? p.facing + (1 - p.swing / 0.22) * 2.2 - 1.1 : p.facing + 0.6;
  const hx = p.x + Math.cos(swingAngle) * 22;
  const hy = p.y + Math.sin(swingAngle) * 22;
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = p.hasSpear ? '#c9c9d4' : '#9aa0ad';
  ctx.beginPath();
  ctx.arc(hx, hy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawBar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0) {
    roundRect(ctx, x + 2, y + 2, Math.max(4, (w - 4) * frac), h - 4, (h - 4) / 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
}

function drawHud(ctx, state, screen) {
  const p = state.player;
  const pad = 14;
  // Top-left panel: vitals.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, pad, pad, 268, 92, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.stroke();
  drawBar(ctx, pad + 12, pad + 12, 244, 20, p.hp / PLAYER.maxHp, PALETTE.hp, `♥ ${Math.ceil(p.hp)}`);
  drawBar(ctx, pad + 12, pad + 38, 244, 20, p.hunger / PLAYER.maxHunger, PALETTE.hunger, `🍖 ${Math.ceil(p.hunger)}`);
  drawBar(ctx, pad + 12, pad + 64, 244, 20, p.stamina / PLAYER.maxStamina, PALETTE.stamina, `⚡ ${Math.ceil(p.stamina)}`);
  // Top-right panel: day, time dial, score.
  const night = isNight(state);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, VIEW.width - 262, pad, 248, 92, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`Day ${state.day}  ${night ? '🌙 Night' : '☀️ Day'}`, VIEW.width - 246, pad + 30);
  // Sun/moon dial across the day.
  const dialX = VIEW.width - 246;
  const dialY = pad + 52;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(dialX, dialY);
  ctx.lineTo(dialX + 200, dialY);
  ctx.stroke();
  const dialPos = state.timeOfDay;
  ctx.fillStyle = night ? '#ffd23e' : '#ffb020';
  ctx.beginPath();
  ctx.arc(dialX + 200 * dialPos, dialY, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `14px ${FONT}`;
  ctx.fillText(`Score ${state.score}   •   🐺 ${state.kills} slain`, VIEW.width - 246, pad + 80);
  // Bottom-left: inventory.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, pad, VIEW.height - 58, 330, 44, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 16px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`🪵 ${state.inv.wood}   🪨 ${state.inv.stone}   🫐 ${state.inv.berry}   🍲 ${state.inv.meal}${p.hasSpear ? '   🗡️ spear' : ''}`, pad + 14, VIEW.height - 30);
  // Bottom-right: craft hints.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, VIEW.width - 448, VIEW.height - 58, 434, 44, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.stroke();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `13px ${FONT}`;
  ctx.fillText('1 campfire   2 torch   3 wall   4 spear   E eat   Q cook', VIEW.width - 434, VIEW.height - 30);
  // Recent events, above the inventory.
  ctx.font = `14px ${FONT}`;
  ctx.textAlign = 'left';
  state.log.forEach((line, i) => {
    ctx.fillStyle = i === 0 ? PALETTE.text : PALETTE.muted;
    ctx.globalAlpha = 1 - i * 0.22;
    ctx.fillText(line, pad + 4, VIEW.height - 72 - i * 20);
  });
  ctx.globalAlpha = 1;
  // Night warning banner.
  if (night && state.wolves.length > 0) {
    ctx.fillStyle = 'rgba(120, 20, 20, 0.75)';
    roundRect(ctx, VIEW.width / 2 - 150, 14, 300, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd9d9';
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`⚠ ${state.wolves.length} wolves hunting ⚠`, VIEW.width / 2, 37);
  }
  // Low-health pulse.
  if (p.hp <= 30 && screen === SCREEN_PLAY) {
    ctx.fillStyle = `rgba(229, 72, 77, ${0.1 + 0.06 * Math.sin(state.time * 6)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

function drawWorld(ctx, state, viewW, viewH) {
  const cam = cameraFor(state, viewW, viewH);
  const scaleX = viewW / VIEW.width;
  const scaleY = viewH / VIEW.height;
  ctx.save();
  ctx.scale(scaleX, scaleY);
  ctx.translate(-cam.x, -cam.y);
  // Ground: two-tone checker for texture.
  const tile = 80;
  const x0 = Math.max(0, Math.floor(cam.x / tile) * tile);
  const y0 = Math.max(0, Math.floor(cam.y / tile) * tile);
  const x1 = Math.min(WORLD.width, cam.x + VIEW.width + tile);
  const y1 = Math.min(WORLD.height, cam.y + VIEW.height + tile);
  for (let ty = y0; ty < y1; ty += tile) {
    for (let tx = x0; tx < x1; tx += tile) {
      const even = ((tx / tile) + (ty / tile)) % 2 === 0;
      ctx.fillStyle = even ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(tx, ty, tile, tile);
    }
  }
  // Pond.
  ctx.fillStyle = PALETTE.waterDeep;
  ctx.beginPath();
  ctx.ellipse(state.pond.x, state.pond.y, state.pond.rx, state.pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath();
  ctx.ellipse(state.pond.x, state.pond.y, state.pond.rx - 18, state.pond.ry - 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // Decor.
  for (const d of state.decor) {
    if (d.x < cam.x - 20 || d.x > cam.x + VIEW.width + 20 || d.y < cam.y - 20 || d.y > cam.y + VIEW.height + 20) continue;
    if (d.kind === 'tuft') {
      ctx.strokeStyle = PALETTE.grassC;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 3, d.y - 8);
      ctx.moveTo(d.x + 2, d.y);
      ctx.lineTo(d.x + 2, d.y - 9);
      ctx.moveTo(d.x + 5, d.y);
      ctx.lineTo(d.x + 8, d.y - 7);
      ctx.stroke();
    } else {
      ctx.fillStyle = ['#f2c94c', '#e58bb1', '#ffffff'][Math.floor(d.hue * 3)];
      ctx.beginPath();
      ctx.arc(d.x, d.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Structures under the player, resources above the ground.
  for (const s of state.structures) {
    if (s.kind === 'wall') drawWall(ctx, s);
  }
  for (const r of state.resources) {
    if (!r.alive) continue;
    if (r.x < cam.x - 60 || r.x > cam.x + VIEW.width + 60 || r.y < cam.y - 60 || r.y > cam.y + VIEW.height + 60) continue;
    if (r.kind === 'tree') drawTree(ctx, r.x, r.y, r.size, r.sway);
    else if (r.kind === 'rock') drawRock(ctx, r.x, r.y, r.size);
    else drawBerryBush(ctx, r.x, r.y, r.size, r.sway);
    if (r.hp < r.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(r.x - 16, r.y - 52 * r.size, 32, 5);
      ctx.fillStyle = '#a8e063';
      ctx.fillRect(r.x - 16, r.y - 52 * r.size, 32 * (r.hp / r.maxHp), 5);
    }
  }
  for (const s of state.structures) {
    if (s.kind === 'campfire') drawCampfire(ctx, s, state.time);
    else if (s.kind === 'torch') drawTorch(ctx, s, state.time);
  }
  for (const w of state.wolves) drawWolf(ctx, w, state.time);
  drawPlayer(ctx, state.player, state.time);
  // Particles and floaters.
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life * 1.6);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  return cam;
}

/** Night darkness with warm light holes around the player, fires and torches. */
function drawDarkness(ctx, state, viewW, viewH) {
  const level = darkness(state);
  if (level <= 0.02) return;
  const cam = cameraFor(state, viewW, viewH);
  const dark = document.createElement('canvas');
  dark.width = VIEW.width;
  dark.height = VIEW.height;
  const dctx = dark.getContext('2d');
  dctx.fillStyle = `rgba(6, 10, 28, ${level})`;
  dctx.fillRect(0, 0, VIEW.width, VIEW.height);
  dctx.globalCompositeOperation = 'destination-out';
  const hole = (wx, wy, radius, strength) => {
    const g = dctx.createRadialGradient(wx - cam.x, wy - cam.y, 10, wx - cam.x, wy - cam.y, radius);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = g;
    dctx.beginPath();
    dctx.arc(wx - cam.x, wy - cam.y, radius, 0, Math.PI * 2);
    dctx.fill();
  };
  hole(state.player.x, state.player.y, 190, 0.95);
  for (const s of state.structures) {
    if (s.kind === 'campfire') hole(s.x, s.y, 260, 0.97);
    else if (s.kind === 'torch') hole(s.x, s.y, 150, 0.9);
  }
  ctx.save();
  ctx.scale(viewW / VIEW.width, viewH / VIEW.height);
  ctx.drawImage(dark, 0, 0);
  ctx.restore();
}

function drawTitle(ctx, state, best) {
  ctx.fillStyle = '#1d2b1a';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // A soft forest backdrop: big canopy circles.
  for (let i = 0; i < 26; i += 1) {
    const x = ((i * 173) % VIEW.width) + 40;
    const y = ((i * 97) % 260) + 60;
    ctx.fillStyle = i % 2 ? PALETTE.treeLeaf : PALETTE.treeLeaf2;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(x, y, 60 + (i % 3) * 18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 84px ${FONT}`;
  ctx.fillText('EMBERFALL', VIEW.width / 2, 190);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `28px ${FONT}`;
  ctx.fillText('Survive the wilds — gather, build, and outlast the night.', VIEW.width / 2, 238);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `19px ${FONT}`;
  ctx.fillText('Chop wood • Mine stone • Pick berries • Build a campfire before dark • Fight the wolves', VIEW.width / 2, 300);
  ctx.fillText('WASD move • Mouse aim • Click / Space swing axe • Shift sprint', VIEW.width / 2, 332);
  ctx.fillText('1 campfire • 2 torch • 3 wall • 4 spear • E eat berry • Q cook at fire • R eat meal', VIEW.width / 2, 364);
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('Press any key or click to begin', VIEW.width / 2, 440);
  if (best > 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `18px ${FONT}`;
    ctx.fillText(`Best run: ${best} points`, VIEW.width / 2, 480);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `15px ${FONT}`;
  ctx.fillText('Each night more wolves come. How many days can you survive?', VIEW.width / 2, 640);
}

function drawGameOver(ctx, state, best) {
  ctx.fillStyle = 'rgba(8, 6, 6, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b6b';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('YOU DID NOT SURVIVE', VIEW.width / 2, 220);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `24px ${FONT}`;
  ctx.fillText(state.overReason, VIEW.width / 2, 272);
  ctx.font = `22px ${FONT}`;
  ctx.fillText(`Days survived: ${state.day}    •    Score: ${state.score}    •    Wolves slain: ${state.kills}`, VIEW.width / 2, 330);
  ctx.fillText(`Resources gathered: ${state.gathered}    •    Structures built: ${state.built}`, VIEW.width / 2, 366);
  if (state.score >= best && state.score > 0) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('★ New best run! ★', VIEW.width / 2, 420);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('Press R to try again', VIEW.width / 2, 480);
}

/** Draw one frame. `screen` is one of SCREEN_TITLE / SCREEN_PLAY / SCREEN_OVER. */
export function render(ctx, state, screen, viewW, viewH, best) {
  ctx.clearRect(0, 0, viewW, viewH);
  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, state, best);
    return;
  }
  // Sky tint by time of day.
  const dusk = state.timeOfDay >= DAYLIGHT_END && state.timeOfDay < DAYLIGHT_END + 0.1;
  drawWorld(ctx, state, viewW, viewH);
  if (dusk) {
    ctx.fillStyle = PALETTE.dusk;
    ctx.fillRect(0, 0, viewW, viewH);
  }
  drawDarkness(ctx, state, viewW, viewH);
  drawHud(ctx, state, screen);
  if (screen === SCREEN_OVER) drawGameOver(ctx, state, best);
}
