'use strict';

// ── Constants ──────────────────────────────────────────────────────────────
const COLS        = 20;
const ROWS        = 20;
const BASE_SPEED  = 150;   // ms per tick (lower = faster)
const SPEED_STEP  = 5;     // ms subtracted per food eaten
const MIN_SPEED   = 60;    // ms floor
const SCORE_STEP  = 10;    // points per food

const DIR = { UP: 'UP', DOWN: 'DOWN', LEFT: 'LEFT', RIGHT: 'RIGHT' };
const OPPOSITES = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };

const KEY_MAP = {
  ArrowUp: DIR.UP, w: DIR.UP, W: DIR.UP,
  ArrowDown: DIR.DOWN, s: DIR.DOWN, S: DIR.DOWN,
  ArrowLeft: DIR.LEFT, a: DIR.LEFT, A: DIR.LEFT,
  ArrowRight: DIR.RIGHT, d: DIR.RIGHT, D: DIR.RIGHT,
};

// ── DOM refs ───────────────────────────────────────────────────────────────
const canvas        = document.getElementById('game-canvas');
const ctx           = canvas.getContext('2d');
const overlay       = document.getElementById('overlay');
const overlayTitle  = document.getElementById('overlay-title');
const overlayMsg    = document.getElementById('overlay-msg');
const overlayIcon   = document.getElementById('overlay-icon');
const startBtn      = document.getElementById('start-btn');
const scoreEl       = document.getElementById('score');
const bestEl        = document.getElementById('best');
const wrapper       = document.getElementById('canvas-wrapper');

// ── Game state ─────────────────────────────────────────────────────────────
let snake, dir, nextDir, food, score, best, speed, tickTimer, running, dead;

// ── Sizing ─────────────────────────────────────────────────────────────────
let cellSize = 20;

function resize() {
  const header  = document.querySelector('header');
  const footer  = document.querySelector('footer');
  const hh      = header.offsetHeight;
  const fh      = footer.offsetHeight;
  const padding = 32;   // total vertical padding in main
  const availH  = window.innerHeight - hh - fh - padding;
  const availW  = window.innerWidth  - 24;  // horizontal padding
  const size    = Math.floor(Math.min(availH, availW) / COLS) * COLS;

  canvas.width  = size;
  canvas.height = size;
  wrapper.style.width  = size + 'px';
  wrapper.style.height = size + 'px';
  cellSize = size / COLS;

  if (running) draw();
}

window.addEventListener('resize',       resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
resize();

// ── Helpers ────────────────────────────────────────────────────────────────
function rnd(n) { return Math.floor(Math.random() * n); }

function spawnFood() {
  let pos;
  do {
    pos = { x: rnd(COLS), y: rnd(ROWS) };
  } while (snake.some(s => s.x === pos.x && s.y === pos.y));
  return pos;
}

function loadBest() { return parseInt(localStorage.getItem('snakeBest') || '0', 10); }
function saveBest(v) { localStorage.setItem('snakeBest', v); }

// ── Init / reset ───────────────────────────────────────────────────────────
function initGame() {
  const mid = Math.floor(COLS / 2);
  snake   = [{ x: mid, y: mid }, { x: mid - 1, y: mid }, { x: mid - 2, y: mid }];
  dir     = DIR.RIGHT;
  nextDir = DIR.RIGHT;
  score   = 0;
  speed   = BASE_SPEED;
  dead    = false;
  running = true;
  best    = loadBest();

  food = spawnFood();

  scoreEl.textContent = '0';
  bestEl.textContent  = best;

  clearTimeout(tickTimer);
  tick();
}

// ── Game loop ──────────────────────────────────────────────────────────────
function tick() {
  if (!running) return;

  dir = nextDir;
  const head = snake[0];
  let nx = head.x, ny = head.y;

  if (dir === DIR.UP)    ny -= 1;
  if (dir === DIR.DOWN)  ny += 1;
  if (dir === DIR.LEFT)  nx -= 1;
  if (dir === DIR.RIGHT) nx += 1;

  // Wall collision
  if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) { gameOver(); return; }

  // Self collision (skip tail-tip because it will move away)
  for (let i = 0; i < snake.length - 1; i++) {
    if (snake[i].x === nx && snake[i].y === ny) { gameOver(); return; }
  }

  const newHead = { x: nx, y: ny };
  const ate     = nx === food.x && ny === food.y;

  snake.unshift(newHead);
  if (!ate) snake.pop();
  else {
    score  += SCORE_STEP;
    speed   = Math.max(MIN_SPEED, speed - SPEED_STEP);
    food    = spawnFood();
    scoreEl.textContent = score;
    if (score > best) { best = score; bestEl.textContent = best; saveBest(best); }
  }

  draw();
  tickTimer = setTimeout(tick, speed);
}

// ── Game over ──────────────────────────────────────────────────────────────
function gameOver() {
  running = false;
  dead    = true;
  draw();

  overlayIcon.textContent  = '💀';
  overlayTitle.textContent = 'Game Over';
  overlayMsg.textContent   = `Score: ${score}`;
  startBtn.textContent     = 'Play Again';
  overlay.classList.add('visible');
}

// ── Drawing ────────────────────────────────────────────────────────────────
function draw() {
  const w = canvas.width;
  const h = canvas.height;
  const cs = cellSize;

  // Background
  ctx.fillStyle = getComputedStyle(document.documentElement)
    .getPropertyValue('--surface').trim() || '#161b22';
  ctx.fillRect(0, 0, w, h);

  // Grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth   = 1;
  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath(); ctx.moveTo(x * cs, 0); ctx.lineTo(x * cs, h); ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath(); ctx.moveTo(0, y * cs); ctx.lineTo(w, y * cs); ctx.stroke();
  }

  // Food — pulsing red circle with glow
  const pulse = 0.85 + 0.15 * Math.sin(Date.now() / 200);
  const fr    = (cs * 0.38) * pulse;
  const fx    = food.x * cs + cs / 2;
  const fy    = food.y * cs + cs / 2;

  ctx.save();
  ctx.shadowColor = '#f85149';
  ctx.shadowBlur  = 14;
  ctx.fillStyle   = '#f85149';
  ctx.beginPath();
  ctx.arc(fx, fy, fr, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Snake
  snake.forEach((seg, i) => {
    const isHead = i === 0;
    const x = seg.x * cs + 1;
    const y = seg.y * cs + 1;
    const s = cs - 2;
    const r = isHead ? cs * 0.3 : cs * 0.22;

    ctx.save();
    if (isHead) {
      ctx.shadowColor = '#3fb950';
      ctx.shadowBlur  = 12;
    }

    // Body gradient fade
    const t        = snake.length > 1 ? i / (snake.length - 1) : 0;
    const alpha    = 1 - t * 0.55;
    ctx.globalAlpha = alpha;

    ctx.fillStyle = isHead ? '#3fb950' : '#238636';
    roundRect(ctx, x, y, s, s, r);
    ctx.fill();

    // Head details: eyes
    if (isHead && !dead) {
      ctx.globalAlpha = 1;
      ctx.shadowBlur  = 0;
      drawEyes(seg.x, seg.y, cs, dir);
    }

    ctx.restore();
  });

  // Death flash overlay
  if (dead) {
    ctx.fillStyle = 'rgba(248,81,73,0.12)';
    ctx.fillRect(0, 0, w, h);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y,     x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h,     x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y,         x + r, y);
  ctx.closePath();
}

function drawEyes(gx, gy, cs, dir) {
  const cx = gx * cs + cs / 2;
  const cy = gy * cs + cs / 2;
  const er = cs * 0.1;
  const ed = cs * 0.22;   // distance from center

  let eye1, eye2;
  if (dir === DIR.RIGHT) { eye1 = { x: cx + ed * 0.6, y: cy - ed * 0.6 }; eye2 = { x: cx + ed * 0.6, y: cy + ed * 0.6 }; }
  if (dir === DIR.LEFT)  { eye1 = { x: cx - ed * 0.6, y: cy - ed * 0.6 }; eye2 = { x: cx - ed * 0.6, y: cy + ed * 0.6 }; }
  if (dir === DIR.UP)    { eye1 = { x: cx - ed * 0.6, y: cy - ed * 0.6 }; eye2 = { x: cx + ed * 0.6, y: cy - ed * 0.6 }; }
  if (dir === DIR.DOWN)  { eye1 = { x: cx - ed * 0.6, y: cy + ed * 0.6 }; eye2 = { x: cx + ed * 0.6, y: cy + ed * 0.6 }; }

  ctx.fillStyle = '#fff';
  [eye1, eye2].forEach(e => {
    ctx.beginPath(); ctx.arc(e.x, e.y, er, 0, Math.PI * 2); ctx.fill();
  });
}

// Continuously redraw food animation even when paused at start
function animateIdle() {
  if (!running && !dead) requestAnimationFrame(animateIdle);
}

// ── Input — Keyboard ───────────────────────────────────────────────────────
window.addEventListener('keydown', e => {
  const d = KEY_MAP[e.key];
  if (d && running && d !== OPPOSITES[dir]) {
    nextDir = d;
    e.preventDefault();
  }
  if ((e.key === ' ' || e.key === 'Enter') && !running) startGame();
});

// ── Input — Touch (swipe) ──────────────────────────────────────────────────
let touchStartX = 0, touchStartY = 0;
const SWIPE_THRESHOLD = 20;   // px

canvas.addEventListener('touchstart', e => {
  touchStartX = e.changedTouches[0].clientX;
  touchStartY = e.changedTouches[0].clientY;
}, { passive: true });

canvas.addEventListener('touchend', e => {
  if (!running) return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  if (Math.abs(dx) < SWIPE_THRESHOLD && Math.abs(dy) < SWIPE_THRESHOLD) return;

  let d;
  if (Math.abs(dx) > Math.abs(dy)) {
    d = dx > 0 ? DIR.RIGHT : DIR.LEFT;
  } else {
    d = dy > 0 ? DIR.DOWN : DIR.UP;
  }
  if (d !== OPPOSITES[dir]) nextDir = d;
}, { passive: true });

// ── Input — D-pad buttons ──────────────────────────────────────────────────
document.querySelectorAll('.dpad-btn').forEach(btn => {
  const activate = () => {
    if (!running) return;
    const d = DIR[btn.dataset.dir];
    if (d && d !== OPPOSITES[dir]) nextDir = d;
    btn.classList.add('pressed');
  };
  const deactivate = () => btn.classList.remove('pressed');

  btn.addEventListener('touchstart', activate,   { passive: true });
  btn.addEventListener('touchend',   deactivate, { passive: true });
  btn.addEventListener('mousedown',  activate);
  btn.addEventListener('mouseup',    deactivate);
  btn.addEventListener('mouseleave', deactivate);
});

// ── Start button ───────────────────────────────────────────────────────────
function startGame() {
  overlay.classList.remove('visible');
  initGame();
}

startBtn.addEventListener('click', startGame);

// ── Initial best score display ─────────────────────────────────────────────
bestEl.textContent = loadBest();
