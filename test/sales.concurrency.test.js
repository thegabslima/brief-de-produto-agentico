import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, userId, futureLocal, rand, SEED } from './helpers.js';
import { query } from '../src/db/pool.js';
import { createEvent, publishEvent, occupiedSeats } from '../src/events/service.js';
import { purchaseTicket } from '../src/sales/service.js';
import { SoldOutError } from '../src/sales/errors.js';

let app;
let orgAId;

before(async () => {
  app = await startApp();
  orgAId = await userId(SEED.orgA.email);
});

after(async () => {
  await app.close();
});

test('CA-F03-05 / F03-C07 (R07): 5 rodadas de 30 compras simultâneas em evento de lotação 5 → exatamente 5 sucessos e 25 SoldOut', async () => {
  for (let round = 1; round <= 5; round += 1) {
    const ev = await createEvent(orgAId, {
      name: `Rajada R07 #${round} ${rand()}`,
      startsAt: futureLocal(15 + round),
      venue: 'Espaço Concorrência',
      capacity: 5,
      price: '100,00',
    });
    await publishEvent(orgAId, ev.id);

    const attempts = Array.from({ length: 30 }, (_, i) => purchaseTicket({
      eventId: ev.id,
      cardNumber: '4000000000000001',
      buyerEmail: `burst-${round}-${i}@example.com`,
      channel: 'partner',
    }));

    const results = await Promise.allSettled(attempts);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const soldOut = results.filter(
      (r) => r.status === 'rejected'
        && r.reason instanceof SoldOutError
        && r.reason.code === 'sold_out'
        && r.reason.status === 409,
    );

    assert.equal(fulfilled.length, 5, `rodada ${round}: esperava 5 sucessos, obteve ${fulfilled.length}`);
    assert.equal(soldOut.length, 25, `rodada ${round}: esperava 25 SoldOut, obteve ${soldOut.length}`);

    const codes = new Set(fulfilled.map((r) => r.value.code));
    assert.equal(codes.size, 5, `rodada ${round}: códigos gerados devem ser únicos`);

    const occupied = await occupiedSeats(ev.id);
    assert.equal(occupied, 5, `rodada ${round}: occupiedSeats no banco deve ser 5`);

    const { rows } = await query('SELECT count(*) AS count FROM tickets WHERE event_id = $1', [ev.id]);
    assert.equal(rows[0].count, 5, `rodada ${round}: total de registros em tickets deve ser 5`);
  }
});
