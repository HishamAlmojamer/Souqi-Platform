import assert from 'node:assert/strict';
import test from 'node:test';

import { durations, easing, staggerStep } from './design';

test('entrance and screen transitions stay in the calm 200-300ms range', () => {
  assert.ok(durations.normal >= 200 && durations.normal <= 300);
  assert.ok(durations.slow >= 200 && durations.slow <= 300);
  assert.ok(durations.fast < durations.normal);
  assert.ok(durations.instant < durations.fast);
  assert.equal(durations.normal, 240);
});

test('stagger remains brief for long lists', () => {
  assert.equal(staggerStep, 45);
  assert.ok(staggerStep * 4 <= durations.slow * 2, 'four staggered items must not outstay two transitions');
});

test('named easing curves are valid cubic-bezier control points', () => {
  for (const curve of Object.values(easing)) {
    assert.equal(curve.length, 4);
    for (const point of curve) {
      assert.ok(point >= 0 && point <= 1);
    }
  }
});
