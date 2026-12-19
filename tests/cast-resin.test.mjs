import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/lib/castDice.ts', import.meta.url), 'utf8');

test('cast resin has no unconditional artificial pigment inclusion', () => {
  assert.doesNotMatch(source, /pigmentFleck\s*\(/);
});
