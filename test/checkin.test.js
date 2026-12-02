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
import { query } from '../src/db/pool.js';
import { createEvent, publishEvent } from '../src/events/service.js';
import { purchaseTicket, getTicket } from '../src/sales/service.js';
import { checkIn } from '../src/checkin/service.js';

let app;
let orgAId;
let orgBId;
let participantId;

before(async () => {
  app = await startApp();
  orgAId = await userId(SEED.orgA.email);
  orgBId = await userId(SEED.orgB.email);
  participantId = await userId(SEED.participant.email);
});

after(async () => {
  await app.close();
});

async function createPublished(ownerId, namePrefix = 'Evento Checkin') {
  const ev = await createEvent(ownerId, {
    name: `${namePrefix} ${rand()}`,
    startsAt: futureLocal(20),
    venue: 'Auditório Central',
    capacity: 20,
    price: '80,00',
  });
  return publishEvent(ownerId, ev.id);
}

async function buyAndWait(eventId, { cardNumber, channel = 'partner', user = null, targetStatus }) {
  const ticket = await purchaseTicket({
    eventId,
    cardNumber,
    buyerEmail: channel === 'web' ? SEED.participant.email : `buyer-${rand()}@example.com`,
    userId: user,
    channel,
  });
  if (targetStatus) {
    await waitFor(async () => (await getTicket(ticket.id)).status === targetStatus, {
      timeout: 5000,
      interval: 25,
    });
  }
  return getTicket(ticket.id);
}

test('CX-11 / F06-C01: página de gestão exibe seção de check-in com campo code', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const ev = await createPublished(orgAId);

  const res = await orgA.get(`/organizer/events/${ev.id}`);
  assert.equal(res.status, 200);
  assert.match(res.text, /data-section="checkin"/);
  assert.match(res.text, new RegExp(`action="/organizer/events/${ev.id}/checkin"`));
  assert.match(res.text, /<input name="code" required>/);
});

test('CA-F06-01 / CA-F06-02 / CX-12: check-in libera ingressos web e partner, não muda status e bloqueia duplicado', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const ev = await createPublished(orgAId);

  const webTicket = await buyAndWait(ev.id, {
    cardNumber: '4000000000000001',
    channel: 'web',
    user: participantId,
    targetStatus: 'confirmed',
  });
  const partnerTicket = await buyAndWait(ev.id, {
    cardNumber: '4000000000000001',
    channel: 'partner',
    targetStatus: 'confirmed',
  });

  // Canal web
  const firstWeb = await orgA.post(`/organizer/events/${ev.id}/checkin`, { code: webTicket.code });
  assert.equal(firstWeb.status, 200);
  assert.match(firstWeb.text, /class="checkin-result ok" data-ok="true">Entrada liberada<\/p>/);

  const loadedWeb = await getTicket(webTicket.id);
  assert.equal(loadedWeb.status, 'confirmed');
  assert.equal(loadedWeb.checkedIn, true);
  assert.ok(loadedWeb.checked_in_at !== null);

  // Repetição -> Ingresso já utilizado
  const secondWeb = await orgA.post(`/organizer/events/${ev.id}/checkin`, { code: webTicket.code });
  assert.equal(secondWeb.status, 200);
  assert.match(secondWeb.text, /class="checkin-result errors" data-ok="false">Ingresso já utilizado<\/p>/);

  // Canal partner
  const firstPartner = await orgA.post(`/organizer/events/${ev.id}/checkin`, { code: partnerTicket.code });
  assert.equal(firstPartner.status, 200);
  assert.match(firstPartner.text, /class="checkin-result ok" data-ok="true">Entrada liberada<\/p>/);

  const loadedPartner = await getTicket(partnerTicket.id);
  assert.equal(loadedPartner.status, 'confirmed');
  assert.equal(loadedPartner.checkedIn, true);
  assert.ok(loadedPartner.checked_in_at !== null);

  // Concorrência no mesmo ingresso -> apenas 1 Entrada liberada
  const raceTicket = await buyAndWait(ev.id, {
    cardNumber: '4000000000000001',
    channel: 'partner',
    targetStatus: 'confirmed',
  });
  const concurrent = await Promise.all(
    Array.from({ length: 6 }, () => checkIn(ev.id, raceTicket.code)),
  );
  assert.equal(concurrent.filter((r) => r.ok && r.message === 'Entrada liberada').length, 1);
  assert.equal(concurrent.filter((r) => !r.ok && r.message === 'Ingresso já utilizado').length, 5);
});

test('CA-F06-01 / CX-12: ingresso pendente ou recusado retorna Ingresso não confirmado', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const ev = await createPublished(orgAId);

  const pendingTicket = await buyAndWait(ev.id, {
    cardNumber: '4000000000000003',
    channel: 'partner',
  });
  await query(
    "UPDATE gateway_requests SET respond_at = now() + interval '60 seconds' WHERE ticket_id = $1",
    [pendingTicket.id],
  );
  await query("UPDATE tickets SET status = 'pending' WHERE id = $1", [pendingTicket.id]);

  const resPending = await orgA.post(`/organizer/events/${ev.id}/checkin`, { code: pendingTicket.code });
  assert.equal(resPending.status, 200);
  assert.match(resPending.text, /class="checkin-result errors" data-ok="false">Ingresso não confirmado<\/p>/);
  assert.equal((await getTicket(pendingTicket.id)).checkedIn, false);

  const declinedTicket = await buyAndWait(ev.id, {
    cardNumber: '4000000000000002',
    channel: 'partner',
    targetStatus: 'declined',
  });

  const resDeclined = await orgA.post(`/organizer/events/${ev.id}/checkin`, { code: declinedTicket.code });
  assert.equal(resDeclined.status, 200);
  assert.match(resDeclined.text, /class="checkin-result errors" data-ok="false">Ingresso não confirmado<\/p>/);
  assert.equal((await getTicket(declinedTicket.id)).checkedIn, false);
});

test('CA-F06-01 / CX-11: código inexistente, vazio ou de outro evento retorna Ingresso inválido para este evento', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const evA = await createPublished(orgAId, 'Evento A');
  const evB = await createPublished(orgBId, 'Evento B');

  const otherTicket = await buyAndWait(evB.id, {
    cardNumber: '4000000000000001',
    channel: 'partner',
    targetStatus: 'confirmed',
  });

  for (const code of ['ZZZZZZZZ', '   ', otherTicket.code]) {
    const res = await orgA.post(`/organizer/events/${evA.id}/checkin`, { code });
    assert.equal(res.status, 200);
    assert.match(
      res.text,
      /class="checkin-result errors" data-ok="false">Ingresso inválido para este evento<\/p>/,
    );
  }

  assert.equal((await getTicket(otherTicket.id)).checkedIn, false);
});

test('CA-F06-01 / F06-C06: normalização de código minúsculo com espaços libera entrada', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const ev = await createPublished(orgAId);

  const ticket = await buyAndWait(ev.id, {
    cardNumber: '4000000000000001',
    channel: 'partner',
    targetStatus: 'confirmed',
  });

  const rawCode = `  ${ticket.code.toLowerCase()}  `;
  const res = await orgA.post(`/organizer/events/${ev.id}/checkin`, { code: rawCode });
  assert.equal(res.status, 200);
  assert.match(res.text, /class="checkin-result ok" data-ok="true">Entrada liberada<\/p>/);

  const loaded = await getTicket(ticket.id);
  assert.equal(loaded.status, 'confirmed');
  assert.equal(loaded.checkedIn, true);
});

test('CA-F06-01 / F06-C09: evento cancelado exibe Evento cancelado e preserva ordem R10 para código alheio', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const evCancelled = await createPublished(orgAId, 'Evento Cancelado');
  const evOther = await createPublished(orgBId, 'Outro Evento');

  const ownTicket = await buyAndWait(evCancelled.id, {
    cardNumber: '4000000000000001',
    channel: 'partner',
    targetStatus: 'confirmed',
  });
  const otherTicket = await buyAndWait(evOther.id, {
    cardNumber: '4000000000000001',
    channel: 'partner',
    targetStatus: 'confirmed',
  });

  await query("UPDATE events SET status = 'cancelled', cancelled_at = now() WHERE id = $1", [evCancelled.id]);

  // Seção na página de gestão mostra "Evento cancelado" no lugar do campo
  const mgmt = await orgA.get(`/organizer/events/${evCancelled.id}`);
  assert.equal(mgmt.status, 200);
  assert.match(mgmt.text, /data-section="checkin"/);
  assert.match(mgmt.text, /Evento cancelado/);
  assert.doesNotMatch(mgmt.text, /<input name="code"/);

  // Ingresso do próprio evento cancelado -> Evento cancelado
  const ownRes = await orgA.post(`/organizer/events/${evCancelled.id}/checkin`, { code: ownTicket.code });
  assert.equal(ownRes.status, 200);
  assert.match(ownRes.text, /Evento cancelado/);
  assert.deepEqual(await checkIn(evCancelled.id, ownTicket.code), {
    ok: false,
    message: 'Evento cancelado',
  });
  assert.equal((await getTicket(ownTicket.id)).checkedIn, false);

  // Código de outro evento em evento cancelado -> Ingresso inválido para este evento (regra 1 antes da regra 2)
  const otherRes = await orgA.post(`/organizer/events/${evCancelled.id}/checkin`, { code: otherTicket.code });
  assert.equal(otherRes.status, 200);
  assert.match(otherRes.text, /Ingresso inválido para este evento/);
  assert.deepEqual(await checkIn(evCancelled.id, otherTicket.code), {
    ok: false,
    message: 'Ingresso inválido para este evento',
  });
});

test('CA-F06-03 / CX-11 (R13): organizador B recebe 404, participante 403 e visitante 302 sem alterar ingresso', async () => {
  const orgB = await login(app.base, SEED.orgB);
  const participant = await login(app.base, SEED.participant);
  const visitor = agent(app.base);

  const secretName = `Evento Secreto Checkin ${rand()}`;
  const evA = await createPublished(orgAId, secretName);
  const ticketA = await buyAndWait(evA.id, {
    cardNumber: '4000000000000001',
    channel: 'partner',
    targetStatus: 'confirmed',
  });

  const asOrgB = await orgB.post(`/organizer/events/${evA.id}/checkin`, { code: ticketA.code });
  assert.equal(asOrgB.status, 404);
  assert.doesNotMatch(asOrgB.text, new RegExp(secretName));

  const asParticipant = await participant.post(`/organizer/events/${evA.id}/checkin`, { code: ticketA.code });
  assert.equal(asParticipant.status, 403);
  assert.doesNotMatch(asParticipant.text, new RegExp(secretName));

  const asVisitor = await visitor.post(`/organizer/events/${evA.id}/checkin`, { code: ticketA.code });
  assert.equal(asVisitor.status, 302);
  assert.match(asVisitor.location, /^\/login/);
  assert.doesNotMatch(asVisitor.text, new RegExp(secretName));

  const loaded = await getTicket(ticketA.id);
  assert.equal(loaded.status, 'confirmed');
  assert.equal(loaded.checkedIn, false);
  assert.equal(loaded.checked_in_at, null);
});
