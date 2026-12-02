import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  startApp,
  agent,
  login,
  userId,
  futureLocal,
  rand,
  waitFor,
  SEED,
} from './helpers.js';
import { config } from '../src/config.js';
import { query } from '../src/db/pool.js';
import {
  createEvent,
  getOwnEvent,
  listOnSale,
  publishEvent,
  EventNotFoundError,
} from '../src/events/service.js';
import { purchaseTicket, getTicket } from '../src/sales/service.js';
import { EventNotAvailableError } from '../src/sales/errors.js';
import { processDueGatewayRequests } from '../src/gateway/worker.js';
import { checkIn } from '../src/checkin/service.js';
import { getDashboard } from '../src/dashboard/service.js';
import { cancelEvent } from '../src/cancellation/service.js';

const API_HEADERS = { 'X-Api-Key': config.partnerApiKey };

let app;
let orgAId;
let orgBId;

before(async () => {
  app = await startApp();
  orgAId = await userId(SEED.orgA.email);
  orgBId = await userId(SEED.orgB.email);
});

after(async () => {
  await app.close();
});

async function createPublished(ownerId, { namePrefix = 'Evento Cancelamento', capacity = 5, price = '50,00' } = {}) {
  const ev = await createEvent(ownerId, {
    name: `${namePrefix} ${rand()}`,
    startsAt: futureLocal(25),
    venue: 'Teatro Municipal',
    capacity,
    price,
  });
  return publishEvent(ownerId, ev.id);
}

test('CA-F08-01 / CA-F08-02 / CA-F08-03 / CX-16 / CX-17 / CX-18 / CX-19 / CX-20: cancelamento propaga para ingressos, gateway tardio, vitrine, API, check-in e painel', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const participant = await login(app.base, SEED.participant);
  const api = agent(app.base);

  const ev = await createPublished(orgAId, { namePrefix: 'Show Cancelado', capacity: 5, price: '50,00' });
  const otherEv = await createPublished(orgBId, { namePrefix: 'Outro Show', capacity: 5, price: '50,00' });

  // Antes de cancelar: seção cancelar aparece na página de gestão de evento publicado
  const beforeMgmt = await orgA.get(`/organizer/events/${ev.id}`);
  assert.equal(beforeMgmt.status, 200);
  assert.match(beforeMgmt.text, /data-section="cancel"/);
  assert.match(beforeMgmt.text, new RegExp(`action="/organizer/events/${ev.id}/cancel"`));
  assert.match(beforeMgmt.text, /Cancelar evento/);

  // Compra ingresso lento (0003 -> pending), ingresso rápido (0001 -> confirmed) e recusado (0002 -> declined)
  const slowRes = await api.request('POST', `/api/partner/events/${ev.id}/purchases`, {
    headers: API_HEADERS,
    json: { buyerEmail: `slow-${rand()}@example.com`, cardNumber: '4000000000000003' },
  });
  assert.equal(slowRes.status, 202);
  const slowTicket = JSON.parse(slowRes.text);

  // Garante que o ingresso lento ainda esteja pendente no momento do cancelamento
  await query(
    "UPDATE gateway_requests SET respond_at = now() + interval '60 seconds' WHERE ticket_id = $1 AND delivered_at IS NULL",
    [slowTicket.ticketId],
  );
  await query("UPDATE tickets SET status = 'pending' WHERE id = $1", [slowTicket.ticketId]);

  const fastRes = await api.request('POST', `/api/partner/events/${ev.id}/purchases`, {
    headers: API_HEADERS,
    json: { buyerEmail: `fast-${rand()}@example.com`, cardNumber: '4000000000000001' },
  });
  assert.equal(fastRes.status, 202);
  const fastTicket = JSON.parse(fastRes.text);

  const declinedRes = await api.request('POST', `/api/partner/events/${ev.id}/purchases`, {
    headers: API_HEADERS,
    json: { buyerEmail: `declined-${rand()}@example.com`, cardNumber: '4000000000000002' },
  });
  assert.equal(declinedRes.status, 202);
  const declinedTicket = JSON.parse(declinedRes.text);

  const otherTicket = await purchaseTicket({
    eventId: otherEv.id,
    cardNumber: '4000000000000001',
    buyerEmail: `other-${rand()}@example.com`,
    channel: 'partner',
  });

  await waitFor(async () => {
    const [f, d, o] = await Promise.all([
      getTicket(fastTicket.ticketId),
      getTicket(declinedTicket.ticketId),
      getTicket(otherTicket.id),
    ]);
    return f.status === 'confirmed' && d.status === 'declined' && o.status === 'confirmed';
  }, { timeout: 5000, interval: 25 });

  assert.equal((await getTicket(slowTicket.ticketId)).status, 'pending');

  // Cancela o evento via rota POST
  const cancelRes = await orgA.post(`/organizer/events/${ev.id}/cancel`, {});
  assert.equal(cancelRes.status, 302);
  assert.equal(cancelRes.location, `/organizer/events/${ev.id}`);

  // CA-F08-02 / CX-16 / CX-18: transição imediata confirmed -> refunded, pending -> cancelled, declined intacto
  const [afterFast, afterSlow, afterDeclined] = await Promise.all([
    getTicket(fastTicket.ticketId),
    getTicket(slowTicket.ticketId),
    getTicket(declinedTicket.ticketId),
  ]);
  assert.equal(afterFast.status, 'refunded');
  assert.equal(afterSlow.status, 'cancelled');
  assert.equal(afterDeclined.status, 'declined');

  // Consulta pela API de parceiros (CX-18)
  const apiFast = await api.get(`/api/partner/tickets/${fastTicket.ticketId}`, { headers: API_HEADERS });
  assert.equal(apiFast.status, 200);
  assert.equal(JSON.parse(apiFast.text).status, 'refunded');

  const apiSlow = await api.get(`/api/partner/tickets/${slowTicket.ticketId}`, { headers: API_HEADERS });
  assert.equal(apiSlow.status, 200);
  assert.equal(JSON.parse(apiSlow.text).status, 'cancelled');

  // CA-F08-03 / CX-16: entrega tardia do gateway não altera o ingresso cancelado nem o estornado
  await query(
    "UPDATE gateway_requests SET respond_at = now() - interval '1 second' WHERE ticket_id = $1",
    [slowTicket.ticketId],
  );
  await processDueGatewayRequests();
  await waitFor(async () => {
    const { rows } = await query('SELECT delivered_at FROM gateway_requests WHERE ticket_id = $1', [slowTicket.ticketId]);
    return rows[0]?.delivered_at != null;
  }, { timeout: 5000, interval: 25 });

  assert.equal((await getTicket(slowTicket.ticketId)).status, 'cancelled');
  assert.equal((await getTicket(fastTicket.ticketId)).status, 'refunded');

  // CX-16: nova compra no motor de vendas falha com EventNotAvailableError
  await assert.rejects(
    () => purchaseTicket({
      eventId: ev.id,
      cardNumber: '4000000000000001',
      buyerEmail: 'late@example.com',
      channel: 'partner',
    }),
    EventNotAvailableError,
  );

  // CX-17: evento some da vitrine e listOnSale; /events/:id e POST purchase retornam 404
  const onSaleIds = (await listOnSale()).map((e) => e.id);
  assert.ok(!onSaleIds.includes(ev.id));

  const storefront = await api.get('/');
  assert.equal(storefront.status, 200);
  assert.doesNotMatch(storefront.text, new RegExp(ev.id));

  const eventPage = await api.get(`/events/${ev.id}`);
  assert.equal(eventPage.status, 404);

  const webPurchase = await participant.post(`/events/${ev.id}/purchase`, {
    cardNumber: '4000000000000001',
  });
  assert.equal(webPurchase.status, 404);

  // CX-18: evento some de GET /api/partner/events e compra pela API -> 404 event_not_available
  const apiEventsRes = await api.get('/api/partner/events', { headers: API_HEADERS });
  assert.equal(apiEventsRes.status, 200);
  const apiEvents = JSON.parse(apiEventsRes.text);
  assert.ok(!apiEvents.some((e) => e.id === ev.id));

  const apiPurchase = await api.request('POST', `/api/partner/events/${ev.id}/purchases`, {
    headers: API_HEADERS,
    json: { buyerEmail: 'partner@example.com', cardNumber: '4000000000000001' },
  });
  assert.equal(apiPurchase.status, 404);
  assert.deepEqual(JSON.parse(apiPurchase.text), { error: 'event_not_available' });

  // CA-F08-01 / CX-15 / CX-19 / CX-20: página de gestão do evento cancelado
  const mgmt = await orgA.get(`/organizer/events/${ev.id}`);
  assert.equal(mgmt.status, 200);
  assert.match(mgmt.text, /data-status="cancelled">Cancelado<\/span>/);
  assert.doesNotMatch(mgmt.text, /data-section="edit"/);
  assert.doesNotMatch(mgmt.text, /\/publish"/);
  assert.doesNotMatch(mgmt.text, /data-section="cancel"/);
  assert.doesNotMatch(mgmt.text, /\/cancel"/);

  // CX-19: check-in mostra "Evento cancelado" no lugar do campo e preserva ordem R10
  assert.match(mgmt.text, /data-section="checkin"/);
  assert.match(mgmt.text, /Evento cancelado/);
  assert.doesNotMatch(mgmt.text, /<input name="code"/);

  const checkinOwn = await orgA.post(`/organizer/events/${ev.id}/checkin`, { code: fastTicket.code });
  assert.equal(checkinOwn.status, 200);
  assert.match(checkinOwn.text, /Evento cancelado/);
  assert.deepEqual(await checkIn(ev.id, fastTicket.code), { ok: false, message: 'Evento cancelado' });

  const checkinOther = await orgA.post(`/organizer/events/${ev.id}/checkin`, { code: otherTicket.code });
  assert.equal(checkinOther.status, 200);
  assert.match(checkinOther.text, /Ingresso inválido para este evento/);
  assert.deepEqual(await checkIn(ev.id, otherTicket.code), {
    ok: false,
    message: 'Ingresso inválido para este evento',
  });

  // CX-20: painel de evento cancelado
  const dash = await getDashboard(ev.id);
  assert.deepEqual(dash, {
    confirmed: 0,
    pending: 0,
    checkedIn: 0,
    available: 0,
    revenueCents: 0,
    refunded: 1,
  });
  assert.match(mgmt.text, /data-metric="confirmed">0<\/td>/);
  assert.match(mgmt.text, /data-metric="pending">0<\/td>/);
  assert.match(mgmt.text, /data-metric="checked_in">0<\/td>/);
  assert.match(mgmt.text, /data-metric="available">0<\/td>/);
  assert.match(mgmt.text, /data-metric="revenue">R\$\s*0,00<\/td>/);
  assert.match(mgmt.text, /data-metric="refunded">1<\/td>/);
});

test('CA-F08-01 / CX-15: POST direto de edição, publicação e cancelamento em evento cancelado retorna 409 e não altera o evento', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const ev = await createPublished(orgAId, { namePrefix: 'Evento Irreversível', capacity: 10, price: '90,00' });

  await cancelEvent(orgAId, ev.id);

  // POST direto de edição -> 409
  const editRes = await orgA.post(`/organizer/events/${ev.id}`, {
    name: 'Nome Alterado Indevidamente',
    startsAt: futureLocal(30),
    venue: 'Outro Local',
    capacity: '20',
    price: '120,00',
  });
  assert.equal(editRes.status, 409);
  assert.match(editRes.text, /Evento cancelado não pode ser editado/);

  // POST direto de publicação -> 409
  const pubRes = await orgA.post(`/organizer/events/${ev.id}/publish`, {});
  assert.equal(pubRes.status, 409);
  assert.match(pubRes.text, /Evento cancelado não pode ser republicado/);

  // POST direto de cancelamento -> 409
  const recancelRes = await orgA.post(`/organizer/events/${ev.id}/cancel`, {});
  assert.equal(recancelRes.status, 409);
  assert.match(recancelRes.text, /Evento já está cancelado/);

  // Evento continua inalterado no banco
  const stored = await getOwnEvent(orgAId, ev.id);
  assert.equal(stored.status, 'cancelled');
  assert.equal(stored.name, ev.name);
  assert.equal(stored.capacity, 10);
  assert.equal(stored.price_cents, 9000);
});

test('CA-F08-04 (R13): rascunho retorna 409; organizador B recebe 404, participante 403 e visitante 302 sem alterar evento de A', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const orgB = await login(app.base, SEED.orgB);
  const participant = await login(app.base, SEED.participant);
  const visitor = agent(app.base);

  // Rascunho não exibe botão cancelar e POST direto -> 409
  const draft = await createEvent(orgAId, {
    name: `Rascunho ${rand()}`,
    startsAt: futureLocal(20),
    venue: 'Sala 1',
    capacity: 15,
    price: '40,00',
  });

  const draftMgmt = await orgA.get(`/organizer/events/${draft.id}`);
  assert.equal(draftMgmt.status, 200);
  assert.doesNotMatch(draftMgmt.text, /data-section="cancel"/);

  const cancelDraftRes = await orgA.post(`/organizer/events/${draft.id}/cancel`, {});
  assert.equal(cancelDraftRes.status, 409);
  assert.match(cancelDraftRes.text, /Só eventos publicados podem ser cancelados/);
  assert.equal((await getOwnEvent(orgAId, draft.id)).status, 'draft');

  // Evento publicado de A: B -> 404, participante -> 403, visitante -> 302 /login
  const secretName = `Evento Secreto Cancel ${rand()}`;
  const evA = await createPublished(orgAId, { namePrefix: secretName });

  const asOrgB = await orgB.post(`/organizer/events/${evA.id}/cancel`, {});
  assert.equal(asOrgB.status, 404);
  assert.doesNotMatch(asOrgB.text, new RegExp(secretName));

  await assert.rejects(() => cancelEvent(orgBId, evA.id), EventNotFoundError);

  const asParticipant = await participant.post(`/organizer/events/${evA.id}/cancel`, {});
  assert.equal(asParticipant.status, 403);
  assert.doesNotMatch(asParticipant.text, new RegExp(secretName));

  const asVisitor = await visitor.post(`/organizer/events/${evA.id}/cancel`, {});
  assert.equal(asVisitor.status, 302);
  assert.match(asVisitor.location, /^\/login/);

  // Evento de A permanece publicado
  assert.equal((await getOwnEvent(orgAId, evA.id)).status, 'published');
});
