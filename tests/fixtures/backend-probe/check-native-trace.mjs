import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

const directory = process.argv[2];
assert.ok(directory, 'Pass the live evidence directory');
const read = (file) => readFileSync(join(directory, `${file}.jsonl`), 'utf8')
  .trim().split('\n').filter(Boolean).map(JSON.parse);
const before = read('native-before');
const swipes = read('native-swipes');
const after = read('native-swipes-and-pinch');
assert.deepEqual(before, [], 'Fixture trace was not empty at start');
assert.deepEqual(after.slice(0, swipes.length), swipes, 'The touch trace must be append-only');
after.forEach((event, index) => assert.equal(event.sequence, index, 'Sequence gap'));

function assertGestures(events, gestures, count) {
  const active = new Map();
  const durations = [];
  let moveSamples = 0;
  for (const {phase, active: observed, changed} of events) {
    assert.ok(changed.length > 0);
    for (const {id, timestamp, x, y} of changed) {
      assert.ok([id, timestamp, x, y].every(Number.isFinite));
      if (phase === 'begin') {
        assert.ok(!active.has(id), 'Touch began twice');
        active.set(id, {start: timestamp, x, y, moved: false});
      } else {
        const touch = active.get(id);
        assert.ok(touch && timestamp >= touch.start, 'Unexpected touch ID or timestamp');
        if (phase === 'move') {
          touch.moved ||= x !== touch.x || y !== touch.y;
          moveSamples++;
        } else {
          assert.equal(phase, 'end', `Unexpected phase ${phase}`);
          assert.ok(touch.moved, 'Touch never moved');
          const milliseconds = (timestamp - touch.start) * 1000;
          assert.ok(milliseconds >= 800 && milliseconds <= 1200, `Unexpected duration: ${milliseconds} ms`);
          durations.push(Math.round(milliseconds));
          active.delete(id);
        }
      }
    }
    assert.deepEqual([...active.keys()].sort((a, b) => a - b), observed);
    if (phase === 'move') assert.equal(observed.length, count, 'Wrong touch overlap while moving');
    assert.ok(observed.length <= count, 'Too many active touches');
  }
  assert.equal(durations.length, gestures * count);
  assert.equal(active.size, 0, 'Unreleased touches');
  return {events: events.length, moveSamples, durationsMs: durations, activeWhileMoving: count};
}

console.log('Native sequential swipes', JSON.stringify(assertGestures(swipes, 2, 1)));
console.log('Native two-finger pinch', JSON.stringify(assertGestures(after.slice(swipes.length), 1, 2)));
