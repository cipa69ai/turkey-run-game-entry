// Gobble Dash — Turkey Escape: game loop, states, input, HUD and the
// screenshot mode the maker uses for the entry's screenshots (?shot=).
import { clamp, mulberry32 } from './rng.js';
import { SoundBank } from './audio.js';
import { Turkey, GROUND_Y } from './turkey.js';
import { Farmer } from './farmer.js';
import { World, STAGES, ESCAPE_DISTANCE } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = 960;
const H = 540;

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const seed = Number(params.get('seed') || 20261127);

const sounds = new SoundBank();
const turkey = new Turkey();
const farmer = new Farmer();
const world = new World(seed);

let state = 'title'; // title | playing | caught | escaped | paused
let prevState = 'title';
let score = 0;
let lives = 3;
let speed = 250;
let time = 0;
let shake = 0;
let cleanStretch = 0;
let stageBanner = 0;
let shownStage = 0;
let best = 0;
try {
  best = Number(localStorage.getItem('gobble-dash-best') || 0);
} catch {
  best = 0;
}

function saveBest() {
  if (score > best) {
    best = score;
    try {
      localStorage.setItem('gobble-dash-best', String(best));
    } catch {
      /* storage unavailable: best score is session-only */
    }
  }
}

function resetGame() {
  turkey.reset();
  farmer.reset();
  world.reset(seed);
  score = 0;
  lives = 3;
  speed = 250;
  cleanStretch = 0;
  stageBanner = 0;
  shownStage = 0;
  state = 'playing';
}

function startGame() {
  sounds.unlock();
  resetGame();
}

function endGame(escaped) {
  saveBest();
  state = escaped ? 'escaped' : 'caught';
  if (escaped) sounds.escaped();
  else sounds.caught();
}

function stageSpeed() {
  const stage = world.stageIndex();
  const ramp = Math.min(90, world.distance * 0.06);
  return 250 + stage * 42 + ramp;
}

function update(dt) {
  time += dt;
  if (state !== 'playing') return;
  speed = stageSpeed();
  if (world.stageIndex() !== shownStage) {
    shownStage = world.stageIndex();
    stageBanner = 2.2;
    sounds.alarm();
  }
  if (stageBanner > 0) stageBanner -= dt;
  if (shake > 0) shake -= dt;

  turkey.update(dt, speed);
  const wantKnife = world.stageIndex() >= 1;
  if (farmer.update(dt, speed, world.stageIndex(), wantKnife)) {
    const fx = turkey.x - farmer.gap - 46;
    world.throwKnife(fx + 30, GROUND_Y - 100);
  }
  world.update(dt, speed, 1);

  // Score ticks up with every metre run.
  const gained = Math.floor(world.distance) - Math.floor(world.distance - (speed * dt) / 22);
  score += Math.max(0, gained);
  cleanStretch += (speed * dt) / 22;

  const event = world.collide(turkey.hitbox());
  if (event) {
    if (event.type === 'hit') {
      lives -= 1;
      turkey.stumble = 0.55;
      turkey.blink = 1.1;
      farmer.surge(55);
      shake = 0.35;
      cleanStretch = 0;
      sounds.thud();
      if (lives <= 0) endGame(false);
    } else if (event.type === 'corn') {
      score += 25;
      sounds.coin();
    } else if (event.type === 'pumpkin') {
      score += 50;
      sounds.coin();
    } else if (event.type === 'feather') {
      score += 100;
      sounds.feather();
    }
  }
  if (cleanStretch >= 120) {
    cleanStretch = 0;
    farmer.fallBehind(18);
  }
  if (farmer.caught()) {
    endGame(false);
    return;
  }
  if (world.gateX !== null && world.gateX <= turkey.x + 10) {
    endGame(true);
  }
}

// ---------- Drawing ----------

function drawBackground() {
  world.drawBackground(ctx, time);
}

function drawHUD() {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(43, 26, 18, 0.55)';
  roundRect(14, 12, 250, 64, 10);
  ctx.fill();
  ctx.fillStyle = '#fff8e1';
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  ctx.fillText(`SCORE ${score}`, 26, 40);
  ctx.font = '16px "Trebuchet MS", sans-serif';
  ctx.fillText(`${Math.floor(world.distance)} m  ·  ${STAGES[world.stageIndex()].name}`, 26, 64);

  // Lives as hearts.
  ctx.textAlign = 'right';
  for (let i = 0; i < 3; i++) {
    const x = 946 - i * 34;
    ctx.fillStyle = i < lives ? '#e74c3c' : 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(x - 7, 28, 9, 0, Math.PI * 2);
    ctx.arc(x + 7, 28, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 15, 30);
    ctx.lineTo(x, 46);
    ctx.lineTo(x + 15, 30);
    ctx.closePath();
    ctx.fill();
  }

  // Farmer proximity bar: the closer he gets, the redder it burns.
  const prox = 1 - farmer.gap / 220;
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(43, 26, 18, 0.55)';
  roundRect(14, H - 44, 250, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#fff8e1';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillText('FARMER', 24, H - 24);
  ctx.fillStyle = prox > 0.75 ? '#e74c3c' : prox > 0.45 ? '#e67e22' : '#f1c40f';
  roundRect(96, H - 36, 150 * prox, 14, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1.5;
  roundRect(96, H - 36, 150, 14, 7);
  ctx.stroke();

  if (sounds.muted) {
    ctx.fillStyle = '#fff8e1';
    ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('MUTED (M)', 946, H - 52);
  }

  if (stageBanner > 0) {
    ctx.globalAlpha = clamp(stageBanner, 0, 1);
    ctx.fillStyle = 'rgba(43, 26, 18, 0.8)';
    roundRect(W / 2 - 190, 110, 380, 62, 12);
    ctx.fill();
    ctx.fillStyle = '#f6c453';
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(STAGES[world.stageIndex()].name, W / 2, 150);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTitle() {
  ctx.save();
  ctx.fillStyle = 'rgba(43, 26, 18, 0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6c453';
  ctx.font = 'bold 64px "Trebuchet MS", sans-serif';
  ctx.fillText('GOBBLE DASH', W / 2, 150);
  ctx.fillStyle = '#fff8e1';
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  ctx.fillText('— a turkey escape game —', W / 2, 190);
  ctx.font = '19px "Trebuchet MS", sans-serif';
  ctx.fillText('Thanksgiving is coming. Farmer Buck has the oven hot', W / 2, 236);
  ctx.fillText('and the carving knife out. Run 1,500 m to the woods!', W / 2, 264);
  ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#f6c453';
  ctx.fillText('SPACE / CLICK / TAP — jump (hold for higher)', W / 2, 318);
  ctx.fillText('DOWN ARROW — duck under branches', W / 2, 346);
  ctx.fillText('Dodge fences, logs, ovens and knives. Grab corn!', W / 2, 374);
  ctx.fillStyle = '#ffffff';
  const pulse = 0.65 + Math.sin(time * 4) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO RUN', W / 2, 432);
  ctx.globalAlpha = 1;
  if (best > 0) {
    ctx.fillStyle = '#f6c453';
    ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
    ctx.fillText(`Best score: ${best}`, W / 2, 470);
  }
  ctx.restore();
}

function drawEnd(escaped) {
  ctx.save();
  ctx.fillStyle = escaped ? 'rgba(27, 94, 32, 0.55)' : 'rgba(90, 20, 10, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px "Trebuchet MS", sans-serif';
  ctx.fillText(escaped ? 'ESCAPED!' : 'CAUGHT!', W / 2, 160);
  ctx.font = '21px "Trebuchet MS", sans-serif';
  ctx.fillText(
    escaped
      ? 'Gobbles made it to the woods — no Thanksgiving dinner today!'
      : 'Farmer Buck got you... the oven was already hot.',
    W / 2,
    206,
  );
  ctx.fillStyle = '#f6c453';
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  ctx.fillText(`Score ${score}   ·   ${Math.floor(world.distance)} m`, W / 2, 262);
  if (score >= best && score > 0) {
    ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
    ctx.fillText('NEW BEST SCORE!', W / 2, 296);
  } else if (best > 0) {
    ctx.font = '19px "Trebuchet MS", sans-serif';
    ctx.fillText(`Best score: ${best}`, W / 2, 296);
  }
  const pulse = 0.65 + Math.sin(time * 4) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 23px "Trebuchet MS", sans-serif';
  ctx.fillText('PRESS R OR CLICK TO RUN AGAIN', W / 2, 360);
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawPaused() {
  ctx.save();
  ctx.fillStyle = 'rgba(43, 26, 18, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff8e1';
  ctx.font = 'bold 44px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', W / 2, 250);
  ctx.font = '19px "Trebuchet MS", sans-serif';
  ctx.fillText('Press P to keep running', W / 2, 292);
  ctx.restore();
}

function render() {
  ctx.save();
  if (shake > 0) {
    ctx.translate((Math.random() - 0.5) * shake * 22, (Math.random() - 0.5) * shake * 22);
  }
  drawBackground();
  world.drawObstacles(ctx, time);
  if (state !== 'title') {
    farmer.draw(ctx, turkey.x, GROUND_Y);
    turkey.draw(ctx);
  } else {
    // The turkey waits on the title screen, ruffling its feathers.
    turkey.draw(ctx);
    farmer.draw(ctx, turkey.x, GROUND_Y);
  }
  if (state === 'playing' || state === 'paused' || state === 'caught' || state === 'escaped') {
    drawHUD();
  }
  if (state === 'title') drawTitle();
  if (state === 'caught') drawEnd(false);
  if (state === 'escaped') drawEnd(true);
  if (state === 'paused') drawPaused();
  ctx.restore();
}

// ---------- Screenshot mode ----------
// ?shot=start|play|kitchen|end&seed=N renders one fixed, composed frame so
// the entry's screenshots are real renders of this game's own code.
function setupShot(kind) {
  const rng = mulberry32(seed);
  world.reset(seed);
  turkey.reset();
  farmer.reset();
  score = kind === 'end' ? 1840 : kind === 'kitchen' ? 1120 : kind === 'play' ? 320 : 0;
  lives = kind === 'kitchen' ? 2 : 3;
  if (kind === 'start') {
    state = 'title';
    time = 0.6;
    return;
  }
  if (kind === 'end') {
    state = 'escaped';
    world.distance = ESCAPE_DISTANCE;
    world.gateX = 720;
    time = 1.2;
    return;
  }
  state = 'playing';
  time = 1.2;
  if (kind === 'play') {
    world.distance = 183;
    turkey.y = GROUND_Y - 92;
    turkey.vy = -260;
    turkey.onGround = false;
    turkey.runPhase = 2.4;
    farmer.gap = 150;
    world.obstacles.push({ kind: 'fence', x: 430, y: GROUND_Y, w: 26, h: 52, hit: false, jump: true, duck: false });
    world.obstacles.push({ kind: 'log', x: 700, y: GROUND_Y, w: 64, h: 26, hit: false, jump: true, duck: false });
    world.items.push({ kind: 'corn', x: 470, y: GROUND_Y - 130, taken: false, bob: 1 });
    world.items.push({ kind: 'corn', x: 520, y: GROUND_Y - 96, taken: false, bob: 3 });
    world.items.push({ kind: 'feather', x: 760, y: GROUND_Y - 120, taken: false, bob: 2 });
    return;
  }
  // kitchen
  world.distance = 1150;
  turkey.y = GROUND_Y;
  turkey.onGround = true;
  turkey.runPhase = 4.1;
  farmer.gap = 62;
  farmer.grumbling = 0.8;
  world.obstacles.push({ kind: 'oven', x: 470, y: GROUND_Y, w: 92, h: 74, hit: false, jump: true, duck: false });
  world.obstacles.push({ kind: 'branch', x: 720, y: GROUND_Y, w: 44, h: 30, hit: false, jump: false, duck: true });
  world.knives.push({ x: 560, y: GROUND_Y - 150, vx: 130, vy: -60, rot: 0.9, w: 34, h: 10 });
  world.items.push({ kind: 'pumpkin', x: 660, y: GROUND_Y - 70, taken: false, bob: 0 });
  world.items.push({ kind: 'corn', x: 820, y: GROUND_Y - 66, taken: false, bob: 4 });
}

// ---------- Input ----------

const keys = new Set();
let jumpHeld = false;

function pressJump() {
  sounds.unlock();
  if (state === 'title') {
    startGame();
    return;
  }
  if (state === 'caught' || state === 'escaped') {
    startGame();
    return;
  }
  if (state === 'paused') return;
  if (turkey.jump()) sounds.jump();
}

function togglePause() {
  if (state === 'playing') {
    prevState = 'playing';
    state = 'paused';
  } else if (state === 'paused') {
    state = 'playing';
  }
}

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  keys.add(event.code);
  if (event.code === 'Space' || event.code === 'ArrowUp' || event.code === 'KeyW') {
    event.preventDefault();
    jumpHeld = true;
    pressJump();
  }
  if (event.code === 'ArrowDown' || event.code === 'KeyS') {
    event.preventDefault();
    turkey.duck(true);
  }
  if (event.code === 'Enter') {
    if (state === 'title' || state === 'caught' || state === 'escaped') startGame();
  }
  if (event.code === 'KeyR') {
    if (state === 'caught' || state === 'escaped') startGame();
  }
  if (event.code === 'KeyM') {
    const muted = sounds.toggleMute();
    document.getElementById('hint').textContent = muted
      ? 'Muted — press M to unmute'
      : 'Click to jump · hold to jump higher · press M to mute';
  }
  if (event.code === 'KeyP' || event.code === 'Escape') togglePause();
});

window.addEventListener('keyup', (event) => {
  keys.delete(event.code);
  if (event.code === 'Space' || event.code === 'ArrowUp' || event.code === 'KeyW') {
    jumpHeld = false;
  }
  if (event.code === 'ArrowDown' || event.code === 'KeyS') {
    turkey.duck(false);
  }
});

canvas.addEventListener('pointerdown', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  if (state === 'playing' && x < 0.35) {
    turkey.duck(true);
    return;
  }
  pressJump();
});

canvas.addEventListener('pointerup', () => {
  turkey.duck(false);
  jumpHeld = false;
});

canvas.addEventListener('pointerleave', () => {
  turkey.duck(false);
  jumpHeld = false;
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'playing') togglePause();
});

// ---------- Main loop ----------

let last = performance.now();

function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.033);
  last = now;
  if (jumpHeld && state === 'playing') turkey.holdJump();
  update(dt);
  render();
  if (!shotMode) requestAnimationFrame(frame);
}

if (shotMode) {
  setupShot(shotMode);
  render();
  document.title = 'shot-ready';
} else {
  requestAnimationFrame(frame);
}

// Small read-only handle for automated play-testing (used by the maker's
// own checks; it changes nothing about the game itself).
window.__gobble = {
  get state() {
    return state;
  },
  get score() {
    return score;
  },
  get lives() {
    return lives;
  },
  get distance() {
    return world.distance;
  },
  get turkeyY() {
    return turkey.y;
  },
  get farmerGap() {
    return farmer.gap;
  },
  start: startGame,
  jump: pressJump,
};
