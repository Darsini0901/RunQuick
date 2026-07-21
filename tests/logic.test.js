import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateLevel, createCoinLayout, createObstacleLayout } from '../logic.js';

test('level increases at every 200-point milestone', () => {
  assert.equal(calculateLevel(0), 1);
  assert.equal(calculateLevel(199), 1);
  assert.equal(calculateLevel(200), 2);
  assert.equal(calculateLevel(400), 3);
});

test('coin layout and obstacle layout are created with content', () => {
  const coins = createCoinLayout(6);
  const obstacles = createObstacleLayout();

  assert.equal(coins.length, 6);
  assert.ok(coins.every((coin) => coin.radius > 0));
  assert.equal(obstacles.length, 6);
  assert.ok(obstacles.some((obstacle) => obstacle.floating));
  assert.ok(obstacles.some((obstacle) => obstacle.width <= 34));
  assert.ok(obstacles.some((obstacle) => obstacle.width > 34 && obstacle.width <= 44));
});
