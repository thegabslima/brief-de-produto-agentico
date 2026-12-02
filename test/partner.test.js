import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  startApp,
  userId,
  futureLocal,
  rand,
  waitFor,
  SEED,
} from './helpers.js';
import { config } from '../src/config.js';
import { query } from '../src/db/pool.js';
import { createEvent, publishEvent, updateEvent } from '../src/events/service.js';
import { purchaseTicket } from '../src/sales/service.js';

let app;
let orgAId;
let participantId;

const VALID_KEY = config.partnerApiKey;

before(async () => {
  app = await startApp();
  orgAId = await userId(SEED.orgA.email);
  participantId = await userId(SEED.participant.email);
});

after(async () => {
  await app.close();
});

async function apiRequest(method, path, { key = VALID_KEY, body, rawBody, contentType } = {}) {
  const headers = {};
  if (key !== undefined && key !== null) {
    headers['X-Api-Key'] = key;
  }
  let payload;
  if (rawBody !== undefined) {
    payload = rawBody;
    headers['Content-Type'] = contentType || 'application/json';
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
    headers['Content-Type'] = contentType || 'application/json';
  }
  const res = await fetch(app.base + path, {
    method,
    headers,
    body: payload,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, text, json };
}

async function createDraftEvent({ capacity = 5, price = '100,00', days = 20 } = {}) {
  return createEvent(orgAId, {
    name: `Evento Parceiro ${rand()}`,
    startsAt: futureLocal(days),
    venue: 'Auditório Central',
    capacity,
    price,
  });
}

async function createPublishedEvent(opts = {}) {
  const draft = await createDraftEvent(opts);
  return publishEvent(orgAId, draft.id);
}

test('CA-F05-01 / CX-08: rotas de parceiro exigem X-Api-Key válida (401 unauthorized)', async () => {
  const routes = [
    ['GET', '/api/partner/events'],
    ['POST', '/api/partner/events/evt_x/purchases'],
    ['GET', '/api/partner/tickets/tkt_x'],
    ['GET', '/api/partner/rota-desconhecida'],
  ];

  // Sem cabeçalho X-Api-Key
  for (const [method, path] of routes) {
    const res = await apiRequest(method, path, { key: null });
    assert.equal(res.status, 401, `${method} ${path} sem chave`);
    assert.deepEqual(res.json, { error: 'unauthorized' });
  }

  // Com chave inválida (tamanhos diferente, igual e vazio)
  const sameLenWrongKey = 'x'.repeat(VALID_KEY.length);
  for (const badKey of ['errada', sameLenWrongKey, '']) {
    for (const [method, path] of routes) {
      const res = await apiRequest(method, path, { key: badKey });
      assert.equal(res.status, 401, `${method} ${path} chave=${JSON.stringify(badKey)}`);
      assert.deepEqual(res.json, { error: 'unauthorized' });
    }
  }

  // Rota desconhecida com chave válida -> 404 not_found
  const notFound = await apiRequest('GET', '/api/partner/rota-desconhecida');
  assert.equal(notFound.status, 404);
  assert.deepEqual(notFound.json, { error: 'not_found' });
});

test('CA-F05-02 / CX-09: GET /api/partner/events lista apenas publicados não cancelados com formato fixo e reflete edições', async () => {
  const draft = await createDraftEvent({ capacity: 3, price: '80,00' });
  const startsAt = futureLocal(25);
  const publishedDraft = await createEvent(orgAId, {
    name: `Show Parceiro ${rand()}`,
    startsAt,
    venue: 'Teatro Municipal',
    capacity: 2,
    price: '100,00',
  });
  const published = await publishEvent(orgAId, publishedDraft.id);

  const cancelled = await createPublishedEvent({ capacity: 5, price: '90,00' });
  await query("UPDATE events SET status = 'cancelled', cancelled_at = now() WHERE id = $1", [cancelled.id]);

  const res = await apiRequest('GET', '/api/partner/events');
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.json));

  assert.equal(res.json.find((e) => e.id === draft.id), undefined, 'rascunho não deve aparecer');
  assert.equal(res.json.find((e) => e.id === cancelled.id), undefined, 'cancelado não deve aparecer');

  const item = res.json.find((e) => e.id === published.id);
  assert.ok(item, 'evento publicado deve aparecer');
  assert.deepEqual(Object.keys(item).sort(), ['availableSeats', 'id', 'name', 'priceCents', 'startsAt']);
  assert.equal(item.id, published.id);
  assert.equal(item.name, published.name);
  assert.match(item.startsAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}-03:00$/);
  assert.equal(item.priceCents, 10000);
  assert.equal(item.availableSeats, 2);

  // Edita preço e lotação em F02 e verifica reflexo imediato na API
  await updateEvent(orgAId, published.id, {
    name: published.name,
    startsAt,
    venue: published.venue,
    capacity: 4,
    price: '150,00',
  });

  const afterEdit = await apiRequest('GET', '/api/partner/events');
  assert.equal(afterEdit.status, 200);
  const updated = afterEdit.json.find((e) => e.id === published.id);
  assert.equal(updated.priceCents, 15000);
  assert.equal(updated.availableSeats, 4);
});

test('CA-F05-03 / CA-F05-05 / CX-10: POST compra retorna 202 pending, reduz availableSeats e GET ticket reflete confirmação', async () => {
  const ev = await createPublishedEvent({ capacity: 2, price: '100,00' });

  const buy = await apiRequest('POST', `/api/partner/events/${ev.id}/purchases`, {
    body: {
      buyerEmail: 'comprador@example.com',
      cardNumber: '4000000000000001',
    },
  });
  assert.equal(buy.status, 202);
  assert.deepEqual(Object.keys(buy.json).sort(), ['code', 'status', 'ticketId']);
  assert.match(buy.json.ticketId, /^tkt_[a-z0-9]{10}$/);
  assert.match(buy.json.code, /^[A-Z2-9]{8}$/);
  assert.equal(buy.json.status, 'pending');

  // Listagem já reflete vaga ocupada
  const list = await apiRequest('GET', '/api/partner/events');
  const listed = list.json.find((e) => e.id === ev.id);
  assert.equal(listed.availableSeats, 1);

  // Aguarda gateway confirmar e consulta via GET /api/partner/tickets/:id
  const confirmed = await waitFor(async () => {
    const t = await apiRequest('GET', `/api/partner/tickets/${buy.json.ticketId}`);
    return t.status === 200 && t.json.status === 'confirmed' ? t.json : false;
  });

  assert.deepEqual(confirmed, {
    ticketId: buy.json.ticketId,
    code: buy.json.code,
    eventId: ev.id,
    status: 'confirmed',
    checkedIn: false,
  });
});

test('CA-F05-04 / CX-09: ordem de erros 422 invalid_request -> 404 event_not_available -> 409 sold_out', async () => {
  const draft = await createDraftEvent({ capacity: 2, price: '50,00' });
  const ev = await createPublishedEvent({ capacity: 1, price: '50,00' });

  // 422 antes de verificar o evento (inclusive em evento inexistente e rascunho)
  const invalidPayloads = [
    { path: '/api/partner/events/evt_inexistente/purchases', body: { buyerEmail: 't@example.com', cardNumber: '123' } },
    { path: `/api/partner/events/${draft.id}/purchases`, body: { buyerEmail: 't@example.com', cardNumber: '123' } },
    { path: `/api/partner/events/${ev.id}/purchases`, body: { buyerEmail: 'x', cardNumber: '4000000000000001' } },
    { path: `/api/partner/events/${ev.id}/purchases`, body: { cardNumber: '4000000000000001' } },
    { path: `/api/partner/events/${ev.id}/purchases`, body: { buyerEmail: 't@example.com' } },
    { path: `/api/partner/events/${ev.id}/purchases`, body: [] },
    { path: '/api/partner/events/evt_inexistente/purchases', rawBody: '{malformado' },
    { path: `/api/partner/events/${ev.id}/purchases`, rawBody: '{malformado' },
  ];

  for (const c of invalidPayloads) {
    const res = await apiRequest('POST', c.path, c);
    assert.equal(res.status, 422, `esperado 422 para ${c.path} ${JSON.stringify(c.body ?? c.rawBody)}`);
    assert.deepEqual(res.json, { error: 'invalid_request' });
  }

  // 404 para corpo válido em evento inexistente e em rascunho
  const validBody = { buyerEmail: 'ok@example.com', cardNumber: '4000000000000001' };
  for (const targetId of ['evt_inexistente', draft.id]) {
    const res = await apiRequest('POST', `/api/partner/events/${targetId}/purchases`, { body: validBody });
    assert.equal(res.status, 404, `esperado 404 para ${targetId}`);
    assert.deepEqual(res.json, { error: 'event_not_available' });
  }

  // Ocupa a única vaga -> 202, segunda tentativa -> 409 sold_out
  const first = await apiRequest('POST', `/api/partner/events/${ev.id}/purchases`, { body: validBody });
  assert.equal(first.status, 202);

  const second = await apiRequest('POST', `/api/partner/events/${ev.id}/purchases`, { body: validBody });
  assert.equal(second.status, 409);
  assert.deepEqual(second.json, { error: 'sold_out' });
});

test('CA-F05-05: GET /api/partner/tickets/:id consulta ingresso de qualquer canal (web e partner) e retorna 404 para inexistente', async () => {
  const missing = await apiRequest('GET', '/api/partner/tickets/tkt_naoexiste');
  assert.equal(missing.status, 404);
  assert.deepEqual(missing.json, { error: 'ticket_not_found' });

  const ev = await createPublishedEvent({ capacity: 2, price: '75,00' });
  const webTicket = await purchaseTicket({
    eventId: ev.id,
    cardNumber: '4000000000000001',
    buyerEmail: SEED.participant.email,
    userId: participantId,
    channel: 'web',
  });

  const res = await apiRequest('GET', `/api/partner/tickets/${webTicket.id}`);
  assert.equal(res.status, 200);
  assert.deepEqual(Object.keys(res.json).sort(), ['checkedIn', 'code', 'eventId', 'status', 'ticketId']);
  assert.equal(res.json.ticketId, webTicket.id);
  assert.equal(res.json.code, webTicket.code);
  assert.equal(res.json.eventId, ev.id);
  assert.ok(['pending', 'confirmed'].includes(res.json.status));
  assert.equal(res.json.checkedIn, false);
});

test('CX-10: ingresso recusado pelo gateway (0004) libera vaga na API', async () => {
  const ev = await createPublishedEvent({ capacity: 1, price: '90,00' });

  const first = await apiRequest('POST', `/api/partner/events/${ev.id}/purchases`, {
    body: {
      buyerEmail: 'recusado@example.com',
      cardNumber: '4000000000000004',
    },
  });
  assert.equal(first.status, 202);

  // Enquanto pendente, evento está esgotado
  const blocked = await apiRequest('POST', `/api/partner/events/${ev.id}/purchases`, {
    body: {
      buyerEmail: 'segundo@example.com',
      cardNumber: '4000000000000001',
    },
  });
  assert.equal(blocked.status, 409);
  assert.deepEqual(blocked.json, { error: 'sold_out' });

  // Aguarda recusa pelo gateway
  await waitFor(async () => {
    const t = await apiRequest('GET', `/api/partner/tickets/${first.json.ticketId}`);
    return t.status === 200 && t.json.status === 'declined';
  });

  // Vaga liberada na listagem
  const list = await apiRequest('GET', '/api/partner/events');
  const listed = list.json.find((e) => e.id === ev.id);
  assert.equal(listed.availableSeats, 1);

  // Nova compra agora é aceita
  const retry = await apiRequest('POST', `/api/partner/events/${ev.id}/purchases`, {
    body: {
      buyerEmail: 'segundo@example.com',
      cardNumber: '4000000000000001',
    },
  });
  assert.equal(retry.status, 202);
});

test('CX-10 / R07: concorrência HTTP — 2 rodadas de 30 requisições simultâneas em lotação 5 -> exatamente 5x202 e 25x409', async () => {
  for (let round = 1; round <= 2; round += 1) {
    const ev = await createPublishedEvent({ capacity: 5, price: '120,00' });

    const responses = await Promise.all(
      Array.from({ length: 30 }, (_, idx) => apiRequest('POST', `/api/partner/events/${ev.id}/purchases`, {
        body: {
          buyerEmail: `burst-r${round}-${idx}@example.com`,
          cardNumber: '4000000000000001',
        },
      })),
    );

    const accepted = responses.filter((r) => r.status === 202);
    const soldOut = responses.filter((r) => r.status === 409);
    const others = responses.filter((r) => r.status !== 202 && r.status !== 409);

    assert.equal(others.length, 0, `rodada ${round}: status inesperados ${others.map((r) => r.status).join(',')}`);
    assert.equal(accepted.length, 5, `rodada ${round}: esperado 5x202, veio ${accepted.length}`);
    assert.equal(soldOut.length, 25, `rodada ${round}: esperado 25x409, veio ${soldOut.length}`);

    for (const r of soldOut) {
      assert.deepEqual(r.json, { error: 'sold_out' });
    }

    const codes = new Set(accepted.map((r) => r.json.code));
    assert.equal(codes.size, 5, `rodada ${round}: códigos devem ser únicos`);

    const list = await apiRequest('GET', '/api/partner/events');
    const listed = list.json.find((e) => e.id === ev.id);
    assert.equal(listed.availableSeats, 0, `rodada ${round}: availableSeats deve ser 0`);
  }
});
