import { test } from 'node:test';
import assert from 'node:assert/strict';

test('the built file loads where there is no DOM, as during an Astro build', async () => {
  const m = await import('../dist/passeport-lecture.js');
  assert.equal(typeof m.PasseportLecture, 'function');
  assert.equal(typeof m.planches, 'function');
});

test('the class can be had without registering the tag', async () => {
  const m = await import('../src/classe.js');
  assert.equal(typeof m.PasseportLecture, 'function');
});
