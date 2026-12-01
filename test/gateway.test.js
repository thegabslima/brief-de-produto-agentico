import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulate } from '../src/gateway/simulator.js';
import { generateTicketCode } from '../src/sales/codes.js';
import { ticketStatusLabel, TICKET_STATUS_LABELS } from '../src/sales/labels.js';
import { InvalidRequestError } from '../src/sales/errors.js';

test('CA-F03-02 / F03-C04: simulate na escala real (scale = 1) respeita tabela de finais e faixas de atraso', () => {
  for (let i = 0; i < 200; i += 1) {
    const c1 = simulate('4000000000000001', 1);
    assert.equal(c1.approved, true);
    assert.equal(c1.delayMs, c1.baseDelayMs);
    assert.ok(c1.delayMs >= 2000 && c1.delayMs <= 5000, `0001 fora de 2-5s: ${c1.delayMs}`);
    assert.ok(c1.delayMs + 200 <= 5000, `0001 sem margem para worker: ${c1.delayMs}`);

    const c2 = simulate('4000000000000002', 1);
    assert.equal(c2.approved, false);
    assert.ok(c2.delayMs >= 2000 && c2.delayMs <= 5000, `0002 fora de 2-5s: ${c2.delayMs}`);

    const c3 = simulate('4000000000000003', 1);
    assert.equal(c3.approved, true);
    assert.ok(c3.delayMs > 30000 && c3.delayMs < 40000, `0003 fora de 30-40s: ${c3.delayMs}`);
    assert.ok(c3.delayMs + 200 < 40000, `0003 sem margem para worker: ${c3.delayMs}`);

    const c4 = simulate('4000000000000004', 1);
    assert.equal(c4.approved, false);
    assert.ok(c4.delayMs > 30000 && c4.delayMs < 40000, `0004 fora de 30-40s: ${c4.delayMs}`);

    for (const card of ['4000000000009999', '4000000000000000', '5555444433331234']) {
      const other = simulate(card, 1);
      assert.equal(other.approved, false);
      assert.ok(other.delayMs >= 2000 && other.delayMs <= 5000, `${card} fora de 2-5s: ${other.delayMs}`);
    }
  }
});

test('simulate aplica escala customizada (GATEWAY_DELAY_SCALE)', () => {
  const fast = simulate('4000000000000001', 0.01);
  assert.equal(fast.approved, true);
  assert.equal(fast.delayMs, Math.round(fast.baseDelayMs * 0.01));
  assert.ok(fast.delayMs >= 21 && fast.delayMs <= 44);

  const slowScaled = simulate('4000000000000003', 0.01);
  assert.equal(slowScaled.approved, true);
  assert.equal(slowScaled.delayMs, Math.round(slowScaled.baseDelayMs * 0.01));
  assert.ok(slowScaled.delayMs >= 310 && slowScaled.delayMs <= 385);

  const zero = simulate('4000000000000002', 0);
  assert.equal(zero.approved, false);
  assert.equal(zero.delayMs, 0);
});

test('simulate rejeita número de cartão inválido', () => {
  for (const invalid of [
    '123',
    '',
    '400000000000000a',
    '4000 0000 0000 0001',
    '123456789012345',
    '12345678901234567',
    null,
    undefined,
    4000000000000001,
  ]) {
    assert.throws(
      () => simulate(invalid, 1),
      (err) => err instanceof InvalidRequestError && err.code === 'invalid_request' && err.status === 422,
    );
  }
});

test('CA-F03-01: generateTicketCode gera 8 caracteres [A-Z2-9] sem ambíguos e ticketStatusLabel traduz status', () => {
  for (let i = 0; i < 300; i += 1) {
    const code = generateTicketCode();
    assert.match(code, /^[A-Z2-9]{8}$/);
    assert.doesNotMatch(code, /[01IO]/);
  }

  assert.equal(TICKET_STATUS_LABELS.pending, 'pendente');
  assert.equal(ticketStatusLabel('pending'), 'pendente');
  assert.equal(ticketStatusLabel('confirmed'), 'confirmado');
  assert.equal(ticketStatusLabel('declined'), 'recusado');
  assert.equal(ticketStatusLabel('cancelled'), 'cancelado');
  assert.equal(ticketStatusLabel('refunded'), 'estornado');
});
