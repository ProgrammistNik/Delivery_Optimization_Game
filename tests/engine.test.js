import test from 'node:test';
import assert from 'node:assert/strict';
import { W, H, createGame, movePaddle, launch, pause, step, nextLevel } from '../site/mini/engine.js';

test('старт и ограничение платформы', () => {
  const s = createGame();
  movePaddle(s, -1000);
  assert.equal(s.paddle.x, s.paddle.w / 2 + 8);
  assert.equal(s.ball.x, s.paddle.x);
  movePaddle(s, 2000);
  assert.equal(s.paddle.x, W - s.paddle.w / 2 - 8);
  assert.equal(launch(s), true);
  assert.equal(launch(s), false);
  assert.ok(s.ball.vy < 0);
});

test('пауза сохраняет положение и счёт', () => {
  const s = createGame();launch(s);pause(s);
  const copy = structuredClone(s);
  step(s, 1);
  assert.deepEqual(s, copy);
  pause(s);step(s, 0.016);
  assert.ok(s.ball.y < copy.ball.y);
});

test('боковая и верхняя стены отражают мяч', () => {
  const s = createGame();launch(s);
  Object.assign(s.ball, { x: 8, y: 320, vx: -250, vy: -100 });
  step(s, 0.016);assert.ok(s.ball.vx > 0);
  Object.assign(s.ball, { x: 400, y: 8, vx: 20, vy: -320 });
  step(s, 0.016);assert.ok(s.ball.vy > 0);
});

test('платформа меняет угол, сохраняя скорость', () => {
  for (const offset of [-40, 0, 40]) {
    const s = createGame();launch(s);
    Object.assign(s.ball, { x: s.paddle.x + offset, y: s.paddle.y - 10, vx: 0, vy: 320 });
    assert.ok(step(s, 0.016).includes('paddle'));
    assert.ok(s.ball.vy < 0);
    assert.equal(Math.sign(s.ball.vx), Math.sign(offset));
    assert.ok(Math.abs(Math.hypot(s.ball.vx, s.ball.vy) - 320) < 0.001);
  }
});

test('промах отнимает одну жизнь, три промаха завершают игру', () => {
  const s = createGame();
  for (let lives = 2; lives >= 0; lives--) {
    launch(s);Object.assign(s.ball, { y: H + 10, vy: 320 });
    assert.ok(step(s, 0.01).includes('miss'));
    assert.equal(s.lives, lives);
    assert.equal(s.status, lives ? 'ready' : 'lost');
  }
  step(s, 0.05);assert.equal(s.lives, 0);assert.equal(launch(s), false);
});

test('блок с двумя попаданиями начисляет 5 и 10 очков', () => {
  const s = createGame();launch(s);const b = s.bricks[32];b.hp = 2;
  for (const expected of [5, 15]) {
    Object.assign(s.ball, { x: b.x + b.w / 2, y: b.y + b.h + 9, vx: 0, vy: -320 });
    assert.ok(step(s, 0.016).includes('brick'));assert.equal(s.score, expected);
  }
  assert.equal(b.hp, 0);
});

test('все три уровня проходимы, победа и новый запуск независимы', () => {
  const s = createGame();
  for (let level = 1; level <= 3; level++) {
    assert.equal(s.level, level);launch(s);
    for (const b of s.bricks) {
      while (b.hp > 0) {
        Object.assign(s.ball, { x: b.x + b.w / 2, y: b.y + b.h + 9, vx: 0, vy: -320 });
        step(s, 0.016);
      }
    }
    assert.equal(s.status, level === 3 ? 'won' : 'level');
    if (level < 3) assert.equal(nextLevel(s), true);
  }
  assert.equal(s.score, 1280);assert.equal(nextLevel(s), false);
  const fresh = createGame();assert.equal(fresh.score, 0);assert.equal(fresh.lives, 3);
});

test('большой интервал не пропускает ряд блоков', () => {
  const s = createGame();launch(s);
  const b = s.bricks[32];
  Object.assign(s.ball, { x: b.x + 45, y: b.y + b.h + 15, vx: 0, vy: -900 });
  step(s, 1);assert.equal(b.hp, 0);assert.ok(s.ball.vy > 0);
  const copy = structuredClone(s);step(s, NaN);assert.deepEqual(s, copy);
});
