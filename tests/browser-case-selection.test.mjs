import test from 'node:test';
import assert from 'node:assert/strict';
import * as checks from './browser-assertions.mjs';

const filter = options => {
  assert.equal(typeof checks.createBrowserCaseFilter, 'function');
  return checks.createBrowserCaseFilter(options);
};

test('browser shards cover every journey exactly once, including newly added cases', () => {
  const visits = Array(53).fill(0);
  for (let shard = 1; shard <= 4; shard++) {
    const selected = filter({ shard: `${shard}/4` });
    visits.forEach((_, index) => { if (selected(`case ${index}`)) visits[index]++; });
  }
  assert.deepEqual(visits, Array(53).fill(1));
});

test('unsharded browser checks run every case and focused checks retain their shard positions', () => {
  const all = filter({});
  assert.deepEqual(['a', 'b', 'c'].map(all), [true, true, true]);
  const focused = filter({ shard: '2/2', pattern: '^keep' });
  assert.deepEqual(['drop', 'keep one', 'keep two', 'keep three'].map(focused), [false, true, false, true]);
});

test('invalid browser shard settings fail rather than silently skipping coverage', () => {
  for (const shard of ['0/4', '5/4', '1/0', '1', 'x/4', '1/2/3', '1/2.5']) {
    assert.throws(() => filter({ shard }), /Invalid browser shard/);
  }
});
