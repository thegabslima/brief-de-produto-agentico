import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  startApp,
  login,
  userId,
  futureLocal,
  rand,
  waitFor,
  SEED,
} from './helpers.js';
import { query } from '../src/db/pool.js';
import {
  createEvent,
  publishEvent,
  updateEvent,
} from '../src/events/service.js';
import {
  purchaseTicket,
  getTicket,
} from '../src/sales/service.js';
import { getDashboard } from '../src/dashboard/service.js';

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

function parseMetrics(html) {
  const metrics = {};
  const re = /data-metric="([a-z_]+)">([^<]*)</g;
  let m;
  while ((m = re.exec(html)) !== null) {
    metrics[m[1]] = m[2];
  }
  return metrics;
}

async function createPublishedEvent({ capacity = 5, price = '100,00', days = 20, name } = {}) {
  const startsAt = futureLocal(days);
  const ev = await createEvent(orgAId, {
    name: name || `Evento Painel ${rand()}`,
    startsAt,
    venue: 'Auditório Central',
    capacity,
    price,
  });
  const published = await publishEvent(orgAId, ev.id);
  return { event: published, startsAt };
}

test('CA-F07-01 / CX-13: evento novo publicado exibe painel zerado com vagas disponíveis iguais à lotação', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const { event } = await createPublishedEvent({ capacity: 2, price: '100,00' });

  const res = await orgA.get(`/organizer/events/${event.id}`);
  assert.equal(res.status, 200);
  assert.match(res.text, /data-section="dashboard"/);
  assert.match(res.text, /Painel do evento/);
  assert.match(res.text, /Confirmados/);
  assert.match(res.text, /Pendentes/);
  assert.match(res.text, /Check-ins/);
  assert.match(res.text, /Vagas disponíveis/);
  assert.match(res.text, /Receita/);
  assert.match(res.text, /Estornados/);

  assert.deepEqual(parseMetrics(res.text), {
    confirmed: '0',
    pending: '0',
    checked_in: '0',
    available: '2',
    revenue: 'R$ 0,00',
    refunded: '0',
  });

  const byId = await getDashboard(event.id);
  assert.deepEqual(byId, {
    confirmed: 0,
    pending: 0,
    checkedIn: 0,
    available: 2,
    revenueCents: 0,
    refunded: 0,
  });
  assert.equal(await getDashboard('evt_inexistente'), null);
});

test('CA-F07-02 / CX-13 / CX-14: revenue uses price at purchase', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const { event, startsAt } = await createPublishedEvent({ capacity: 2, price: '100,00' });

  const tWeb = await purchaseTicket({
    eventId: event.id,
    cardNumber: '4000000000000001',
    buyerEmail: SEED.participant.email,
    userId: participantId,
    channel: 'web',
  });
  const tPartner1 = await purchaseTicket({
    eventId: event.id,
    cardNumber: '4000000000000001',
    buyerEmail: 'partner1@example.com',
    channel: 'partner',
  });

  await waitFor(async () => {
    const a = await getTicket(tWeb.id);
    const b = await getTicket(tPartner1.id);
    return a.status === 'confirmed' && b.status === 'confirmed';
  });

  const beforeEdit = await orgA.get(`/organizer/events/${event.id}`);
  assert.deepEqual(parseMetrics(beforeEdit.text), {
    confirmed: '2',
    pending: '0',
    checked_in: '0',
    available: '0',
    revenue: 'R$ 200,00',
    refunded: '0',
  });

  // Muda preço para R$ 150,00 e lotação para 3; receita já confirmada não muda e abre 1 vaga
  await updateEvent(orgAId, event.id, {
    name: event.name,
    startsAt,
    venue: event.venue,
    capacity: 3,
    price: '150,00',
  });

  const afterEdit = await orgA.get(`/organizer/events/${event.id}`);
  assert.deepEqual(parseMetrics(afterEdit.text), {
    confirmed: '2',
    pending: '0',
    checked_in: '0',
    available: '1',
    revenue: 'R$ 200,00',
    refunded: '0',
  });

  const tPartner2 = await purchaseTicket({
    eventId: event.id,
    cardNumber: '4000000000000001',
    buyerEmail: 'partner2@example.com',
    channel: 'partner',
  });
  await waitFor(async () => (await getTicket(tPartner2.id)).status === 'confirmed');

  const finalPage = await orgA.get(`/organizer/events/${event.id}`);
  assert.deepEqual(parseMetrics(finalPage.text), {
    confirmed: '3',
    pending: '0',
    checked_in: '0',
    available: '0',
    revenue: 'R$ 350,00',
    refunded: '0',
  });

  const data = await getDashboard(event.id);
  assert.equal(data.confirmed, 3);
  assert.equal(data.available, 0);
  assert.equal(data.revenueCents, 35000);
});

test('CA-F07-01 / CX-14: estados mistos (confirmado, check-in, pendente, recusado, estornado) nos canais web e partner', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const { event } = await createPublishedEvent({ capacity: 10, price: '100,00' });

  // 1) Confirmado (web)
  const tConfirmed = await purchaseTicket({
    eventId: event.id,
    cardNumber: '4000000000000001',
    buyerEmail: SEED.participant.email,
    userId: participantId,
    channel: 'web',
  });

  // 2) Confirmado com check-in (partner)
  const tCheckedIn = await purchaseTicket({
    eventId: event.id,
    cardNumber: '4000000000000001',
    buyerEmail: 'checkin@example.com',
    channel: 'partner',
  });

  // 3) Recusado (web)
  const tDeclined = await purchaseTicket({
    eventId: event.id,
    cardNumber: '4000000000000002',
    buyerEmail: 'declined@example.com',
    userId: participantId,
    channel: 'web',
  });

  // 4) Estornado (partner)
  const tRefunded = await purchaseTicket({
    eventId: event.id,
    cardNumber: '4000000000000001',
    buyerEmail: 'refunded@example.com',
    channel: 'partner',
  });

  await waitFor(async () => {
    const statuses = await Promise.all([
      getTicket(tConfirmed.id),
      getTicket(tCheckedIn.id),
      getTicket(tDeclined.id),
      getTicket(tRefunded.id),
    ]);
    return statuses.every((t) => t.status !== 'pending');
  });

  assert.equal((await getTicket(tConfirmed.id)).status, 'confirmed');
  assert.equal((await getTicket(tCheckedIn.id)).status, 'confirmed');
  assert.equal((await getTicket(tDeclined.id)).status, 'declined');
  assert.equal((await getTicket(tRefunded.id)).status, 'confirmed');

  await query('UPDATE tickets SET checked_in_at = now() WHERE id = $1', [tCheckedIn.id]);
  await query("UPDATE tickets SET status = 'refunded' WHERE id = $1", [tRefunded.id]);

  // 5) Pendente (partner) — mantém pendente adiando respond_at do gateway simulado
  const tPending = await purchaseTicket({
    eventId: event.id,
    cardNumber: '4000000000000003',
    buyerEmail: 'pending@example.com',
    channel: 'partner',
  });
  await query(
    "UPDATE gateway_requests SET respond_at = now() + interval '60 seconds' WHERE ticket_id = $1 AND delivered_at IS NULL",
    [tPending.id],
  );
  await query("UPDATE tickets SET status = 'pending' WHERE id = $1", [tPending.id]);

  const res = await orgA.get(`/organizer/events/${event.id}`);
  assert.equal(res.status, 200);
  assert.deepEqual(parseMetrics(res.text), {
    confirmed: '2',
    pending: '1',
    checked_in: '1',
    available: '7',
    revenue: 'R$ 200,00',
    refunded: '1',
  });
});

test('CA-F07-01: evento cancelado exibe vagas disponíveis 0, estornados corretos e receita apenas de confirmados', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const { event } = await createPublishedEvent({ capacity: 5, price: '120,00' });

  const t1 = await purchaseTicket({
    eventId: event.id,
    cardNumber: '4000000000000001',
    buyerEmail: 'c1@example.com',
    channel: 'partner',
  });
  const t2 = await purchaseTicket({
    eventId: event.id,
    cardNumber: '4000000000000001',
    buyerEmail: 'c2@example.com',
    channel: 'partner',
  });
  await waitFor(async () => (await getTicket(t1.id)).status === 'confirmed' && (await getTicket(t2.id)).status === 'confirmed');

  // Força evento cancelado com 1 estornado e 1 ainda confirmado: vagas = 0 e receita só de confirmados
  await query("UPDATE tickets SET status = 'refunded' WHERE id = $1", [t1.id]);
  await query("UPDATE events SET status = 'cancelled', cancelled_at = now() WHERE id = $1", [event.id]);

  const partial = await orgA.get(`/organizer/events/${event.id}`);
  assert.equal(partial.status, 200);
  assert.deepEqual(parseMetrics(partial.text), {
    confirmed: '1',
    pending: '0',
    checked_in: '0',
    available: '0',
    revenue: 'R$ 120,00',
    refunded: '1',
  });

  // Todos estornados após cancelamento: confirmados 0, vagas 0, receita R$ 0,00, estornados 2
  await query("UPDATE tickets SET status = 'refunded' WHERE id = $1", [t2.id]);
  const full = await orgA.get(`/organizer/events/${event.id}`);
  assert.equal(full.status, 200);
  assert.deepEqual(parseMetrics(full.text), {
    confirmed: '0',
    pending: '0',
    checked_in: '0',
    available: '0',
    revenue: 'R$ 0,00',
    refunded: '2',
  });
});

test('CA-F07-03 (R13): organizador B recebe 404 ao acessar painel de evento de A sem vazar dados', async () => {
  const orgB = await login(app.base, SEED.orgB);
  const secretName = `Painel Restrito OrgA ${rand()}`;
  const { event } = await createPublishedEvent({ capacity: 4, price: '80,00', name: secretName });

  const t = await purchaseTicket({
    eventId: event.id,
    cardNumber: '4000000000000001',
    buyerEmail: 'buyer@example.com',
    channel: 'partner',
  });
  await waitFor(async () => (await getTicket(t.id)).status === 'confirmed');

  const res = await orgB.get(`/organizer/events/${event.id}`);
  assert.equal(res.status, 404);
  assert.doesNotMatch(res.text, /data-metric/);
  assert.doesNotMatch(res.text, /data-section="dashboard"/);
  assert.doesNotMatch(res.text, new RegExp(secretName));
});
