import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatBRL, toIsoOffset, parseDatetimeLocal, parseBRL, formatDateTime } from '../src/lib/format.js';

test('formatBRL', () => {
  assert.equal(formatBRL(35000), 'R$ 350,00');
  assert.equal(formatBRL(0), 'R$ 0,00');
  assert.equal(formatBRL(123450), 'R$ 1.234,50');
});

test('datas em -03:00', () => {
  const d = parseDatetimeLocal('2026-12-05T21:00');
  assert.equal(d.toISOString(), '2026-12-06T00:00:00.000Z');
  assert.equal(toIsoOffset(d), '2026-12-05T21:00:00-03:00');
  assert.equal(formatDateTime(d), '05/12/2026 21:00');
  assert.equal(parseDatetimeLocal('2026-02-31T10:00'), null);
  assert.equal(parseDatetimeLocal('ontem'), null);
});

test('parseBRL', () => {
  assert.equal(parseBRL('100'), 10000);
  assert.equal(parseBRL('100,00'), 10000);
  assert.equal(parseBRL('150.5'), 15050);
  assert.equal(parseBRL('1.234,50'), 123450);
  assert.equal(parseBRL('R$ 20,00'), 2000);
  assert.equal(parseBRL('abc'), null);
  assert.equal(parseBRL(''), null);
});
