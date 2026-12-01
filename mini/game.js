import { W, H, createGame, movePaddle, launch, pause, nextLevel, step } from './engine.js';

const $ = id => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
let state = createGame();
let last = 0;
let signature = '';
let best = 0;
let sound = false;
let audio;
let trail = [];
const held = new Set();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
try { best = Math.max(0, Number(localStorage.getItem('otskok.best')) || 0); } catch {}

function tone(event) {
  if (!sound) return;
  try {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = event === 'miss' ? 140 : event === 'brick' ? 580 : 340;
    gain.gain.setValueAtTime(0.035, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.09);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.1);
  } catch { sound = false; $('sound').textContent = 'Звук недоступен'; $('sound').setAttribute('aria-pressed', 'false'); }
}

function act() {
  if (state.status === 'paused') pause(state);
  else if (state.status === 'level') { nextLevel(state); trail = []; }
  else if (state.status === 'lost' || state.status === 'won') reset();
  else launch(state);
  sync();
  canvas.focus({ preventScroll: true });
}

function reset() {
  state = createGame();
  trail = [];
  held.clear();
  sync();
}

function sync() {
  $('level').textContent = `${state.level} / 3`;
  $('score').textContent = state.score;
  $('lives').textContent = state.lives;
  $('remaining').textContent = state.bricks.filter(brick => brick.hp > 0).length;
  if (state.score > best) {
    best = state.score;
    try { localStorage.setItem('otskok.best', best); } catch {}
  }
  $('best').textContent = best;
  $('pause').disabled = !['playing', 'paused'].includes(state.status);
  $('pause').textContent = state.status === 'paused' ? 'Продолжить' : 'Пауза';
  const names = { ready: 'Готов к запуску', playing: 'Мяч в игре', paused: 'Игра на паузе', level: 'Уровень пройден', lost: 'Попытки закончились', won: 'Все уровни пройдены' };
  $('status').textContent = names[state.status];
  $('overlay').hidden = state.status === 'playing';
  const text = {
    ready: [state.lives === 3 ? ['Поймай ритм', 'Быстрее', 'Двойной удар'][state.level - 1] : 'Ещё одна попытка', state.level === 3 ? 'Блоки с полоской требуют два попадания. Отбей все мячи и очисти поле.' : 'Отбивай мяч платформой и убери все блоки. На всю игру у тебя три попытки.', state.score === 0 ? 'Начать игру' : 'Запустить мяч'],
    paused: ['Небольшая пауза', 'Мяч подождёт. Продолжи, когда будешь готов.', 'Продолжить'],
    level: ['Поле очищено', 'Следующий уровень быстрее. Оставшиеся попытки сохраняются.', 'Следующий уровень'],
    lost: ['Попробуем ещё?', `Ты набрал ${state.score} очков. Лови мяч ближе к центру платформы, чтобы управлять им точнее.`, 'Играть снова'],
    won: ['Все три уровня пройдены', `Твой результат: ${state.score} очков. Можно сыграть ещё и попробовать сохранить больше мячей.`, 'Играть снова']
  }[state.status];
  if (text) {
    $('overlay-label').textContent = `Уровень ${state.level}`;
    $('overlay-title').textContent = text[0];
    $('overlay-text').textContent = text[1];
    $('action').textContent = text[2];
  }
}

function round(x, y, w, h, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

function draw() {
  ctx.fillStyle = '#102833';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#1d3946';
  ctx.lineWidth = 1;
  for (let x = 30; x < W; x += 60) {
    ctx.beginPath();ctx.moveTo(x, 0);ctx.lineTo(x, H);ctx.stroke();
  }
  for (let y = 30; y < H; y += 60) {
    ctx.beginPath();ctx.moveTo(0, y);ctx.lineTo(W, y);ctx.stroke();
  }
  const colors = ['#f0a965', '#f5c18d', '#86c8bb', '#67b4b7', '#6596a9'];
  for (const b of state.bricks) {
    if (!b.hp) continue;
    round(b.x, b.y, b.w, b.h, 5, colors[b.row]);
    if (b.hp > 1) round(b.x + 12, b.y + 9, b.w - 24, 4, 2, '#253e4c');
  }
  if (state.status === 'playing' && !reduced.matches) {
    trail.push({ x: state.ball.x, y: state.ball.y });
    if (trail.length > 7) trail.shift();
    trail.forEach((point, i) => {
      ctx.globalAlpha = i / 30;
      ctx.fillStyle = '#ffb45f';
      ctx.beginPath();ctx.arc(point.x, point.y, state.ball.r * i / 7, 0, Math.PI * 2);ctx.fill();
    });
    ctx.globalAlpha = 1;
  }
  const p = state.paddle;
  round(p.x - p.w / 2, p.y, p.w, p.h, 6, '#8ce3d9');
  ctx.fillStyle = '#ffb45f';ctx.beginPath();ctx.arc(state.ball.x, state.ball.y, state.ball.r, 0, Math.PI * 2);ctx.fill();
  ctx.fillStyle = '#49636f';ctx.fillRect(24, H - 10, W - 48, 1);
}

function frame(now) {
  const dt = Math.min((now - last) / 1000 || 0, 0.035);
  last = now;
  const direction = Number(held.has('right')) - Number(held.has('left'));
  if (['ready', 'playing'].includes(state.status)) movePaddle(state, state.paddle.x + direction * 620 * dt);
  const events = step(state, dt);
  if (events.length) tone(events[events.length - 1]);
  const current = `${state.status}:${state.level}:${state.score}:${state.lives}`;
  if (current !== signature) { sync();signature = current; }
  draw();
  requestAnimationFrame(frame);
}

function pointer(event) {
  if (!['ready', 'playing'].includes(state.status)) return;
  const rect = canvas.getBoundingClientRect();
  movePaddle(state, (event.clientX - rect.left) * W / rect.width);
}
canvas.addEventListener('pointermove', pointer);
canvas.addEventListener('pointerdown', event => {
  pointer(event);
  canvas.focus({ preventScroll: true });
  canvas.setPointerCapture(event.pointerId);
});
document.addEventListener('keydown', event => {
  if (event.target.closest('a, button') && ['Space', 'Enter'].includes(event.code)) return;
  if (['ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD', 'Space', 'KeyP'].includes(event.code)) event.preventDefault();
  if (['ArrowLeft', 'KeyA'].includes(event.code)) held.add('left');
  if (['ArrowRight', 'KeyD'].includes(event.code)) held.add('right');
  if (event.repeat) return;
  if (event.code === 'Space') act();
  if (event.code === 'KeyP') { pause(state);sync(); }
});
document.addEventListener('keyup', event => {
  if (['ArrowLeft', 'KeyA'].includes(event.code)) held.delete('left');
  if (['ArrowRight', 'KeyD'].includes(event.code)) held.delete('right');
});
for (const direction of ['left', 'right']) {
  $(direction).addEventListener('pointerdown', event => {
    event.preventDefault();held.add(direction);$(direction).setPointerCapture(event.pointerId);
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) $(direction).addEventListener(name, () => held.delete(direction));
}
function suspend() {
  held.clear();
  if (state.status === 'playing') { pause(state);sync(); }
}
window.addEventListener('blur', suspend);
document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });
$('action').addEventListener('click', act);
$('pause').addEventListener('click', () => { pause(state);sync();canvas.focus({ preventScroll: true }); });
$('restart').addEventListener('click', () => { reset();canvas.focus({ preventScroll: true }); });
$('sound').addEventListener('click', () => {
  sound = !sound;$('sound').textContent = sound ? 'Звук включён' : 'Звук выключен';$('sound').setAttribute('aria-pressed', String(sound));
  if (sound) tone('paddle');
});
sync();
requestAnimationFrame(frame);
