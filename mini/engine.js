export const W = 900;
export const H = 610;
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function makeBricks(level) {
  return Array.from({ length: 40 }, (_, i) => ({
    x: 40 + (i % 8) * 104,
    y: 78 + Math.floor(i / 8) * 35,
    w: 92,
    h: 23,
    hp: level === 3 && i < 16 ? 2 : 1,
    row: Math.floor(i / 8)
  }));
}

export function createGame() {
  const state = {
    status: 'ready', level: 1, lives: 3, score: 0,
    paddle: { x: W / 2, y: H - 45, w: 128, h: 13 },
    ball: { x: W / 2, y: H - 60, vx: 0, vy: 0, r: 8 },
    bricks: makeBricks(1)
  };
  return state;
}

export function movePaddle(state, x) {
  state.paddle.x = clamp(x, state.paddle.w / 2 + 8, W - state.paddle.w / 2 - 8);
  if (state.status === 'ready') {
    state.ball.x = state.paddle.x;
    state.ball.y = state.paddle.y - state.ball.r - 2;
  }
}

export function launch(state) {
  if (state.status !== 'ready') return false;
  state.status = 'playing';
  const speed = 320 + (state.level - 1) * 45;
  state.ball.vx = speed * 0.35;
  state.ball.vy = -Math.sqrt(speed ** 2 - state.ball.vx ** 2);
  return true;
}

export function pause(state) {
  if (state.status === 'playing') state.status = 'paused';
  else if (state.status === 'paused') state.status = 'playing';
}

export function nextLevel(state) {
  if (state.status !== 'level') return false;
  state.level++;
  state.paddle.w = 128 - (state.level - 1) * 12;
  state.bricks = makeBricks(state.level);
  state.status = 'ready';
  movePaddle(state, W / 2);
  return true;
}

function hitBox(ball, box) {
  const x = clamp(ball.x, box.x, box.x + box.w);
  const y = clamp(ball.y, box.y, box.y + box.h);
  return (ball.x - x) ** 2 + (ball.y - y) ** 2 <= ball.r ** 2;
}

export function step(state, dt) {
  const events = [];
  if (state.status !== 'playing' || !Number.isFinite(dt) || dt <= 0) return events;
  const parts = Math.ceil(Math.min(dt, 0.05) / 0.004);
  const tick = Math.min(dt, 0.05) / parts;
  const b = state.ball;
  for (let k = 0; k < parts && state.status === 'playing'; k++) {
    const oldX = b.x;
    const oldY = b.y;
    b.x += b.vx * tick;
    b.y += b.vy * tick;
    if (b.x < b.r || b.x > W - b.r) {
      b.x = clamp(b.x, b.r, W - b.r);
      b.vx = -b.vx;
      events.push('wall');
    }
    if (b.y < b.r) {
      b.y = b.r;
      b.vy = Math.abs(b.vy);
      events.push('wall');
    }
    const p = state.paddle;
    if (b.vy > 0 && oldY + b.r <= p.y + 3 && hitBox(b, { x: p.x - p.w / 2, y: p.y, w: p.w, h: p.h })) {
      const angle = clamp((b.x - p.x) / (p.w / 2), -1, 1) * Math.PI / 3;
      const speed = Math.hypot(b.vx, b.vy);
      b.vx = speed * Math.sin(angle);
      b.vy = -speed * Math.cos(angle);
      b.y = p.y - b.r - 0.1;
      events.push('paddle');
    }
    for (const brick of state.bricks) {
      if (brick.hp <= 0 || !hitBox(b, brick)) continue;
      const fromSide = oldX + b.r <= brick.x || oldX - b.r >= brick.x + brick.w;
      if (fromSide) {
        b.vx = -b.vx;
        b.x = b.vx < 0 ? brick.x - b.r - 0.1 : brick.x + brick.w + b.r + 0.1;
      } else {
        b.vy = -b.vy;
        b.y = b.vy < 0 ? brick.y - b.r - 0.1 : brick.y + brick.h + b.r + 0.1;
      }
      brick.hp--;
      state.score += brick.hp === 0 ? 10 : 5;
      events.push('brick');
      if (state.bricks.every(item => item.hp === 0)) {
        state.status = state.level === 3 ? 'won' : 'level';
        events.push(state.status);
      }
      break;
    }
    if (b.y - b.r > H) {
      state.lives--;
      state.status = state.lives ? 'ready' : 'lost';
      movePaddle(state, p.x);
      events.push('miss');
    }
  }
  return events;
}
