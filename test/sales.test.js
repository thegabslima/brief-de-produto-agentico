import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  startApp,
  userId,
  futureLocal,
  rand,
  waitFor,
  SEED,
} from './helpers.js';
import { query } from '../src/db/pool.js';
import {
  availableSeats,
  createEvent,
  getOwnEvent,
  occupiedSeats,
  publishEvent,
  updateEvent,
  EventValidationError,
} from '../src/events/service.js';
import {
  purchaseTicket,
  getTicket,
  ticketsByUser,
} from '../src/sales/service.js';
import {
  InvalidRequestError,
  EventNotAvailableError,
  SoldOutError,
} from '../src/sales/errors.js';
import {
  applyGatewayResult,
  processDueGatewayRequests,
} from '../src/gateway/worker.js';

const execFileAsync = promisify(execFile);

let app;
let orgAId;
let participantId;

before(async () => {
  app = await startApp();
  orgAId = await userId(SEED.orgA.email);
  participantId = await userId(SEED.participant.email);
});

after(async () => {
  await app.close();
});

async function createPublishedEvent({ capacity = 10, price = '100,00', days = 20 } = {}) {
  const ev = await createEvent(orgAId, {
    name: `Evento Vendas ${rand()}`,
    startsAt: futureLocal(days),
    venue: 'Casa de Shows',
    capacity,
    price,
  });
  return publishEvent(orgAId, ev.id);
}

test('CA-F03-01 / F03-C01: compra cria ingresso pending imediato com código único de 8 caracteres [A-Z2-9]', async () => {
  const ev = await createPublishedEvent({ capacity: 5, price: '85,00' });
  const t0 = Date.now();
  const ticket = await purchaseTicket({
    eventId: ev.id,
    cardNumber: '4000000000000003',
    buyerEmail: 'comprador@example.com',
    channel: 'partner',
  });
  const elapsed = Date.now() - t0;

  assert.ok(elapsed < 1000, `compra demorou ${elapsed}ms`);
  assert.match(ticket.id, /^tkt_[a-z0-9]{10}$/);
  assert.equal(ticket.ticketId, ticket.id);
  assert.equal(ticket.eventId, ev.id);
  assert.match(ticket.code, /^[A-Z2-9]{8}$/);
  assert.equal(ticket.status, 'pending');
  assert.equal(ticket.price_cents, 8500);
  assert.equal(ticket.checkedIn, false);
  assert.equal(ticket.checked_in_at, null);
  assert.equal(ticket.user_id, null);

  const gw = await query('SELECT * FROM gateway_requests WHERE ticket_id = $1', [ticket.id]);
  assert.equal(gw.rows.length, 1);
  assert.equal(gw.rows[0].approved, true);
});

test('CA-F03-02 / F03-C02 / F03-C03: worker processa respostas do gateway para 0001, 0002, 0003, 0004 e outros', async () => {
  const ev = await createPublishedEvent({ capacity: 10, price: '50,00' });

  const cases = [
    { card: '4000000000000001', expected: 'confirmed' },
    { card: '4000000000000002', expected: 'declined' },
    { card: '4000000000000003', expected: 'confirmed' },
    { card: '4000000000000004', expected: 'declined' },
    { card: '4000000000009999', expected: 'declined' },
  ];

  const created = await Promise.all(
    cases.map((c) => purchaseTicket({
      eventId: ev.id,
      cardNumber: c.card,
      buyerEmail: 'buyer@example.com',
      channel: 'partner',
    })),
  );

  await waitFor(async () => {
    const loaded = await Promise.all(created.map((t) => getTicket(t.id)));
    return loaded.every((t) => t.status !== 'pending') ? loaded : false;
  }, { timeout: 5000, interval: 25 });

  for (let i = 0; i < cases.length; i += 1) {
    const finalTicket = await getTicket(created[i].id);
    assert.equal(finalTicket.status, cases[i].expected, `cartão ${cases[i].card}`);
    const gw = await query('SELECT delivered_at FROM gateway_requests WHERE ticket_id = $1', [created[i].id]);
    assert.ok(gw.rows[0].delivered_at !== null);
  }
});

test('CA-F03-03 / F03-C05: cartão inválido, e-mail inválido e canal inválido rejeitam antes de criar ingresso', async () => {
  const ev = await createPublishedEvent({ capacity: 5, price: '40,00' });
  const beforeTickets = await query('SELECT count(*) AS count FROM tickets WHERE event_id = $1', [ev.id]);

  const invalidCalls = [
    { eventId: ev.id, cardNumber: '123', buyerEmail: 'ok@example.com', channel: 'partner' },
    { eventId: ev.id, cardNumber: '', buyerEmail: 'ok@example.com', channel: 'partner' },
    { eventId: ev.id, cardNumber: 'abcd1234abcd1234', buyerEmail: 'ok@example.com', channel: 'partner' },
    { eventId: ev.id, cardNumber: '4000 0000 0000 0001', buyerEmail: 'ok@example.com', channel: 'web' },
    { eventId: ev.id, cardNumber: '12345678901234567', buyerEmail: 'ok@example.com', channel: 'web' },
    { eventId: 'evt_inexistente', cardNumber: '123', buyerEmail: 'ok@example.com', channel: 'partner' },
    { eventId: ev.id, cardNumber: '4000000000000001', buyerEmail: 'invalido', channel: 'partner' },
    { eventId: ev.id, cardNumber: '4000000000000001', buyerEmail: '', channel: 'partner' },
    { eventId: ev.id, cardNumber: '4000000000000001', buyerEmail: 'ok@example.com', channel: 'sms' },
  ];

  for (const input of invalidCalls) {
    await assert.rejects(
      () => purchaseTicket(input),
      (err) => err instanceof InvalidRequestError && err.status === 422 && err.code === 'invalid_request',
    );
  }

  const afterTickets = await query('SELECT count(*) AS count FROM tickets WHERE event_id = $1', [ev.id]);
  assert.equal(afterTickets.rows[0].count, beforeTickets.rows[0].count);
});

test('CA-F03-04 / CA-F03-05 / F03-C06: pendente ocupa vaga e recusado libera a vaga', async () => {
  const ev = await createPublishedEvent({ capacity: 1, price: '60,00' });

  const t1 = await purchaseTicket({
    eventId: ev.id,
    cardNumber: '4000000000000004',
    buyerEmail: 'u1@example.com',
    channel: 'partner',
  });
  assert.equal(t1.status, 'pending');
  assert.equal(await occupiedSeats(ev.id), 1);
  assert.equal(availableSeats(ev, await occupiedSeats(ev.id)), 0);

  await assert.rejects(
    () => purchaseTicket({
      eventId: ev.id,
      cardNumber: '4000000000000001',
      buyerEmail: 'u2@example.com',
      channel: 'partner',
    }),
    (err) => err instanceof SoldOutError && err.status === 409 && err.code === 'sold_out',
  );

  await waitFor(async () => (await getTicket(t1.id)).status === 'declined', { timeout: 5000, interval: 25 });
  assert.equal(await occupiedSeats(ev.id), 0);
  assert.equal(availableSeats(ev, await occupiedSeats(ev.id)), 1);

  const t2 = await purchaseTicket({
    eventId: ev.id,
    cardNumber: '4000000000000001',
    buyerEmail: 'u2@example.com',
    channel: 'partner',
  });
  assert.equal(t2.status, 'pending');
  await waitFor(async () => (await getTicket(t2.id)).status === 'confirmed', { timeout: 5000, interval: 25 });
  assert.equal(await occupiedSeats(ev.id), 1);
});

test('CA-F03-06 / F03-C08: price is frozen per purchase', async () => {
  const startsAt = futureLocal(25);
  const ev = await createEvent(orgAId, {
    name: `Preço Congelado ${rand()}`,
    startsAt,
    venue: 'Auditório',
    capacity: 5,
    price: '100,00',
  });
  await publishEvent(orgAId, ev.id);

  const t1 = await purchaseTicket({
    eventId: ev.id,
    cardNumber: '4000000000000001',
    buyerEmail: 'p1@example.com',
    channel: 'partner',
  });
  assert.equal(t1.price_cents, 10000);

  await updateEvent(orgAId, ev.id, {
    name: ev.name,
    startsAt,
    venue: ev.venue,
    capacity: 5,
    price: '150,00',
  });

  const t2 = await purchaseTicket({
    eventId: ev.id,
    cardNumber: '4000000000000001',
    buyerEmail: 'p2@example.com',
    channel: 'web',
    userId: participantId,
  });
  assert.equal(t2.price_cents, 15000);

  await waitFor(async () => {
    const a = await getTicket(t1.id);
    const b = await getTicket(t2.id);
    return a.status === 'confirmed' && b.status === 'confirmed';
  });

  assert.equal((await getTicket(t1.id)).price_cents, 10000);
  assert.equal((await getTicket(t2.id)).price_cents, 15000);
});

test('CA-F03-07 / F03-C09: late gateway response is ignored', async () => {
  const ev = await createPublishedEvent({ capacity: 5, price: '90,00' });

  const tCancelled = await purchaseTicket({
    eventId: ev.id,
    cardNumber: '4000000000000003',
    buyerEmail: 'c1@example.com',
    channel: 'partner',
  });
  const tRefunded = await purchaseTicket({
    eventId: ev.id,
    cardNumber: '4000000000000004',
    buyerEmail: 'c2@example.com',
    channel: 'partner',
  });

  // Pausa a entrega empurrando respond_at, simula cancelamento/estorno (R11) e força vencimento imediato
  await query(
    "UPDATE gateway_requests SET respond_at = now() + interval '60 seconds', delivered_at = NULL WHERE ticket_id = ANY($1)",
    [[tCancelled.id, tRefunded.id]],
  );
  await query("UPDATE tickets SET status = 'cancelled' WHERE id = $1", [tCancelled.id]);
  await query("UPDATE tickets SET status = 'refunded' WHERE id = $1", [tRefunded.id]);

  // Testa guarda direta de applyGatewayResult
  assert.equal(await applyGatewayResult(null, tCancelled.id, true), null);
  assert.equal(await applyGatewayResult(null, tRefunded.id, false), null);
  assert.equal((await getTicket(tCancelled.id)).status, 'cancelled');
  assert.equal((await getTicket(tRefunded.id)).status, 'refunded');

  // Testa entrega via worker/processDueGatewayRequests
  await query(
    "UPDATE gateway_requests SET respond_at = now() - interval '1 second' WHERE ticket_id = ANY($1)",
    [[tCancelled.id, tRefunded.id]],
  );
  await processDueGatewayRequests();

  const gwRows = await query(
    'SELECT ticket_id, delivered_at FROM gateway_requests WHERE ticket_id = ANY($1)',
    [[tCancelled.id, tRefunded.id]],
  );
  assert.equal(gwRows.rows.length, 2);
  assert.ok(gwRows.rows.every((r) => r.delivered_at !== null));

  assert.equal((await getTicket(tCancelled.id)).status, 'cancelled');
  assert.equal((await getTicket(tRefunded.id)).status, 'refunded');
});

test('CX-03 / F03-C10: rascunho, inexistente e cancelado rejeitam compra com EventNotAvailableError', async () => {
  const draft = await createEvent(orgAId, {
    name: `Rascunho ${rand()}`,
    startsAt: futureLocal(15),
    venue: 'Sala A',
    capacity: 10,
    price: '70,00',
  });

  const cancelled = await createPublishedEvent({ capacity: 10, price: '70,00' });
  await query("UPDATE events SET status = 'cancelled', cancelled_at = now() WHERE id = $1", [cancelled.id]);

  for (const targetId of ['evt_naoexiste1', '', null, draft.id, cancelled.id]) {
    await assert.rejects(
      () => purchaseTicket({
        eventId: targetId,
        cardNumber: '4000000000000001',
        buyerEmail: 'x@example.com',
        channel: 'partner',
      }),
      (err) => err instanceof EventNotAvailableError && err.status === 404 && err.code === 'event_not_available',
    );
  }

  assert.equal(await occupiedSeats(draft.id), 0);
  assert.equal(await occupiedSeats(cancelled.id), 0);
});

test('CX-03 / CX-04 / F03-C11: capacity edit applies to sales', async () => {
  const startsAt = futureLocal(22);
  const ev = await createEvent(orgAId, {
    name: `Lotação Editada ${rand()}`,
    startsAt,
    venue: 'Galpão',
    capacity: 1,
    price: '100,00',
  });
  await publishEvent(orgAId, ev.id);

  await purchaseTicket({
    eventId: ev.id,
    cardNumber: '4000000000000001',
    buyerEmail: 'a@example.com',
    channel: 'partner',
  });

  await assert.rejects(
    () => purchaseTicket({
      eventId: ev.id,
      cardNumber: '4000000000000001',
      buyerEmail: 'b@example.com',
      channel: 'partner',
    }),
    (err) => err instanceof SoldOutError && err.code === 'sold_out',
  );

  // Aumenta lotação para 2 -> nova compra passa a ser aceita
  await updateEvent(orgAId, ev.id, {
    name: ev.name,
    startsAt,
    venue: ev.venue,
    capacity: 2,
    price: '100,00',
  });

  const t2 = await purchaseTicket({
    eventId: ev.id,
    cardNumber: '4000000000000001',
    buyerEmail: 'b@example.com',
    channel: 'partner',
  });
  assert.ok(t2.id);
  assert.equal(await occupiedSeats(ev.id), 2);

  // Reduzir para occupied - 1 (1) é rejeitado
  await assert.rejects(
    () => updateEvent(orgAId, ev.id, {
      name: ev.name,
      startsAt,
      venue: ev.venue,
      capacity: 1,
      price: '100,00',
    }),
    (err) => err instanceof EventValidationError && err.status === 422,
  );
  assert.equal((await getOwnEvent(orgAId, ev.id)).capacity, 2);
});

test('CX-04 / F03-C12: capacity reduction races purchases', async () => {
  for (let round = 0; round < 5; round += 1) {
    const startsAt = futureLocal(30);
    const ev = await createEvent(orgAId, {
      name: `Corrida Lotação ${round} ${rand()}`,
      startsAt,
      venue: 'Arena',
      capacity: 10,
      price: '50,00',
    });
    await publishEvent(orgAId, ev.id);

    const ops = [
      updateEvent(orgAId, ev.id, {
        name: ev.name,
        startsAt,
        venue: ev.venue,
        capacity: 4,
        price: '50,00',
      }),
      updateEvent(orgAId, ev.id, {
        name: ev.name,
        startsAt,
        venue: ev.venue,
        capacity: 3,
        price: '50,00',
      }),
      ...Array.from({ length: 15 }, (_, idx) => purchaseTicket({
        eventId: ev.id,
        cardNumber: '4000000000000001',
        buyerEmail: `race-${round}-${idx}@example.com`,
        channel: 'partner',
      })),
    ];

    const results = await Promise.allSettled(ops);
    for (const r of results) {
      if (r.status === 'rejected') {
        assert.ok(
          r.reason instanceof SoldOutError || r.reason instanceof EventValidationError,
          `erro inesperado na corrida: ${r.reason?.stack || r.reason}`,
        );
      }
    }

    const finalEvent = await getOwnEvent(orgAId, ev.id);
    const occupied = await occupiedSeats(ev.id);
    assert.ok(
      occupied <= finalEvent.capacity,
      `rodada ${round}: ocupadas (${occupied}) > lotação final (${finalEvent.capacity})`,
    );
  }
});

test('ticketsByUser retorna ingressos do usuário com dados do evento e CLIs funcionam', async () => {
  const ev = await createPublishedEvent({ capacity: 5, price: '110,00' });

  const webTicket = await purchaseTicket({
    eventId: ev.id,
    cardNumber: '4000000000000001',
    buyerEmail: SEED.participant.email,
    userId: participantId,
    channel: 'web',
  });

  const userTickets = await ticketsByUser(participantId);
  const found = userTickets.find((t) => t.id === webTicket.id);
  assert.ok(found);
  assert.equal(found.event_name, ev.name);
  assert.equal(found.event_venue, ev.venue);
  assert.equal(found.event_status, 'published');
  assert.equal(found.checkedIn, false);
  assert.ok(['pendente', 'confirmado'].includes(found.statusLabel));
  assert.deepEqual(await ticketsByUser(null), []);

  // CLI purchase.js sucesso
  const { stdout: buyOut } = await execFileAsync(
    process.execPath,
    ['src/cli/purchase.js', ev.id, '4000000000000001', 'cli-test@example.com'],
  );
  const parsedBuy = JSON.parse(buyOut.trim());
  assert.equal(parsedBuy.status, 'pending');
  assert.equal(parsedBuy.eventId, ev.id);
  assert.equal(parsedBuy.price_cents, 11000);
  assert.match(parsedBuy.code, /^[A-Z2-9]{8}$/);

  // CLI ticket.js sucesso
  const { stdout: tktOut } = await execFileAsync(
    process.execPath,
    ['src/cli/ticket.js', parsedBuy.ticketId],
  );
  const parsedTkt = JSON.parse(tktOut.trim());
  assert.equal(parsedTkt.ticketId, parsedBuy.ticketId);
  assert.equal(parsedTkt.code, parsedBuy.code);
  assert.equal(parsedTkt.checkedIn, false);
  assert.ok(['pending', 'confirmed'].includes(parsedTkt.status));

  // CLI purchase.js erro de cartão inválido
  const badCardRes = await execFileAsync(
    process.execPath,
    ['src/cli/purchase.js', ev.id, '123'],
  ).then(() => null, (err) => err);
  assert.ok(badCardRes);
  assert.equal(badCardRes.code, 1);
  assert.deepEqual(JSON.parse(badCardRes.stdout.trim()), { error: 'invalid_request' });

  // CLI purchase.js em rascunho -> event_not_available
  const draftForCli = await createEvent(orgAId, {
    name: `Rascunho CLI ${rand()}`,
    startsAt: futureLocal(12),
    venue: 'Sala CLI',
    capacity: 2,
    price: '30,00',
  });
  const draftCliRes = await execFileAsync(
    process.execPath,
    ['src/cli/purchase.js', draftForCli.id, '4000000000000001'],
  ).then(() => null, (err) => err);
  assert.ok(draftCliRes);
  assert.equal(draftCliRes.code, 1);
  assert.deepEqual(JSON.parse(draftCliRes.stdout.trim()), { error: 'event_not_available' });

  // CLI ticket.js inexistente
  const notFoundRes = await execFileAsync(
    process.execPath,
    ['src/cli/ticket.js', 'tkt_inexistente'],
  ).then(() => null, (err) => err);
  assert.ok(notFoundRes);
  assert.equal(notFoundRes.code, 1);
  assert.deepEqual(JSON.parse(notFoundRes.stdout.trim()), { error: 'ticket_not_found' });
});
