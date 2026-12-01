import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  startApp,
  agent,
  login,
  userId,
  futureLocal,
  pastLocal,
  rand,
  SEED,
} from './helpers.js';
import { query, tx } from '../src/db/pool.js';
import { newEventId, newTicketId } from '../src/lib/ids.js';
import {
  availableSeats,
  createEvent,
  getOnSaleEvent,
  getOwnEvent,
  listOnSale,
  listOwnEvents,
  lockEvent,
  occupiedSeats,
} from '../src/events/service.js';
import {
  registerManagementSection,
  unregisterManagementSection,
} from '../src/events/sections.js';

let app;
before(async () => { app = await startApp(); });
after(async () => { await app.close(); });

function extractEventId(location) {
  const m = /^\/organizer\/events\/(evt_[a-z0-9]{10})$/.exec(String(location || ''));
  assert.ok(m, `location inesperado: ${location}`);
  return m[1];
}

test('IDs newEventId e newTicketId geram formato esperado', () => {
  const e1 = newEventId();
  const e2 = newEventId();
  const t1 = newTicketId();
  const t2 = newTicketId();
  assert.match(e1, /^evt_[a-z0-9]{10}$/);
  assert.match(e2, /^evt_[a-z0-9]{10}$/);
  assert.match(t1, /^tkt_[a-z0-9]{10}$/);
  assert.match(t2, /^tkt_[a-z0-9]{10}$/);
  assert.notEqual(e1, e2);
  assert.notEqual(t1, t2);
});

test('CA-F02-01 / CX-01: organizador cria evento rascunho e acessa página de gestão', async () => {
  const orgA = await login(app.base, SEED.orgA);

  const newPage = await orgA.get('/organizer/events/new');
  assert.equal(newPage.status, 200);
  assert.match(newPage.text, /Novo evento/);

  const name = `Noite de Samba ${rand()}`;
  const res = await orgA.post('/organizer/events', {
    name,
    startsAt: futureLocal(20),
    venue: ' Galpão Centro ',
    capacity: '25',
    price: '1.234,50',
  });
  assert.equal(res.status, 302);
  const eventId = extractEventId(res.location);

  const mgmt = await orgA.get(`/organizer/events/${eventId}`);
  assert.equal(mgmt.status, 200);
  assert.match(mgmt.text, new RegExp(name));
  assert.match(mgmt.text, /Rascunho/);
  assert.match(mgmt.text, /Galpão Centro/);
  assert.match(mgmt.text, /R\$ 1\.234,50/);
  assert.match(mgmt.text, /ocupadas: 0, disponíveis: 25/);
  assert.match(mgmt.text, new RegExp(`action="/organizer/events/${eventId}"`));
  assert.match(mgmt.text, new RegExp(`action="/organizer/events/${eventId}/publish"`));

  const list = await orgA.get('/organizer');
  assert.equal(list.status, 200);
  assert.match(list.text, new RegExp(name));
  assert.match(list.text, /Rascunho/);
});

test('CA-F02-01: criação rejeita campos inválidos com 422 sem criar evento', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const orgAId = await userId(SEED.orgA.email);
  const beforeCount = (await listOwnEvents(orgAId)).length;

  const invalidPayloads = [
    { name: '', startsAt: futureLocal(10), venue: 'Bar', capacity: '10', price: '50,00' },
    { name: 'E1', startsAt: futureLocal(10), venue: '   ', capacity: '10', price: '50,00' },
    { name: 'E1', startsAt: '2026-02-31T20:00', venue: 'Bar', capacity: '10', price: '50,00' },
    { name: 'E1', startsAt: futureLocal(10), venue: 'Bar', capacity: '0', price: '50,00' },
    { name: 'E1', startsAt: futureLocal(10), venue: 'Bar', capacity: '-3', price: '50,00' },
    { name: 'E1', startsAt: futureLocal(10), venue: 'Bar', capacity: '2.5', price: '50,00' },
    { name: 'E1', startsAt: futureLocal(10), venue: 'Bar', capacity: '', price: '50,00' },
    { name: 'E1', startsAt: futureLocal(10), venue: 'Bar', capacity: '10', price: '0' },
    { name: 'E1', startsAt: futureLocal(10), venue: 'Bar', capacity: '10', price: '0,00' },
    { name: 'E1', startsAt: futureLocal(10), venue: 'Bar', capacity: '10', price: '-10' },
    { name: 'E1', startsAt: futureLocal(10), venue: 'Bar', capacity: '10', price: 'gratis' },
  ];

  for (const payload of invalidPayloads) {
    const res = await orgA.post('/organizer/events', payload);
    assert.equal(res.status, 422, `esperava 422 para payload ${JSON.stringify(payload)}`);
    assert.match(res.text, /class="errors"/);
  }

  const afterCount = (await listOwnEvents(orgAId)).length;
  assert.equal(afterCount, beforeCount);
});

test('CA-F02-02: data de início no passado é rejeitada ao criar e ao editar', async () => {
  const orgA = await login(app.base, SEED.orgA);

  const createPast = await orgA.post('/organizer/events', {
    name: `Passado ${rand()}`,
    startsAt: pastLocal(2),
    venue: 'Auditório',
    capacity: '10',
    price: '80,00',
  });
  assert.equal(createPast.status, 422);
  assert.match(createPast.text, /A data de início precisa estar no futuro/);

  const validStarts = futureLocal(25);
  const created = await orgA.post('/organizer/events', {
    name: `Futuro Original ${rand()}`,
    startsAt: validStarts,
    venue: 'Auditório',
    capacity: '10',
    price: '80,00',
  });
  assert.equal(created.status, 302);
  const eventId = extractEventId(created.location);
  const orgAId = await userId(SEED.orgA.email);
  const beforeEdit = await getOwnEvent(orgAId, eventId);

  const editPast = await orgA.post(`/organizer/events/${eventId}`, {
    name: 'Nome Alterado Indevidamente',
    startsAt: pastLocal(1),
    venue: 'Outro Local',
    capacity: '15',
    price: '90,00',
  });
  assert.equal(editPast.status, 422);
  assert.match(editPast.text, /A data de início precisa estar no futuro/);

  const afterEdit = await getOwnEvent(orgAId, eventId);
  assert.equal(afterEdit.name, beforeEdit.name);
  assert.equal(afterEdit.starts_at.toISOString(), beforeEdit.starts_at.toISOString());
});

test('CA-F02-03: draft is not on sale; publicar expõe em listOnSale e cancelado sai', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const orgAId = await userId(SEED.orgA.email);

  const draft = await createEvent(orgAId, {
    name: `Rascunho ${rand()}`,
    startsAt: futureLocal(5),
    venue: 'Sala 1',
    capacity: 10,
    price: '50,00',
  });
  const pubLater = await createEvent(orgAId, {
    name: `Publicado Tarde ${rand()}`,
    startsAt: futureLocal(40),
    venue: 'Sala 2',
    capacity: 8,
    price: '70.00',
  });
  const pubSooner = await createEvent(orgAId, {
    name: `Publicado Cedo ${rand()}`,
    startsAt: futureLocal(10),
    venue: 'Sala 3',
    capacity: 6,
    price: '60',
  });

  // Antes de publicar: nenhum está à venda
  let onSaleIds = (await listOnSale()).map((e) => e.id);
  assert.ok(!onSaleIds.includes(draft.id));
  assert.ok(!onSaleIds.includes(pubLater.id));
  assert.ok(!onSaleIds.includes(pubSooner.id));
  assert.equal(await getOnSaleEvent(draft.id), null);
  assert.equal(await getOnSaleEvent(pubLater.id), null);

  // Publicar os dois eventos via HTTP
  const pubRes1 = await orgA.post(`/organizer/events/${pubLater.id}/publish`, {});
  assert.equal(pubRes1.status, 302);
  assert.equal(pubRes1.location, `/organizer/events/${pubLater.id}`);

  const pubRes2 = await orgA.post(`/organizer/events/${pubSooner.id}/publish`, {});
  assert.equal(pubRes2.status, 302);

  // Republicar evento já publicado retorna 409
  const republish = await orgA.post(`/organizer/events/${pubSooner.id}/publish`, {});
  assert.equal(republish.status, 409);
  assert.match(republish.text, /Só eventos em rascunho podem ser publicados/);

  // Página de gestão mostra status Publicado e esconde botão de publicar
  const mgmt = await orgA.get(`/organizer/events/${pubSooner.id}`);
  assert.equal(mgmt.status, 200);
  assert.match(mgmt.text, /Publicado/);
  assert.doesNotMatch(mgmt.text, new RegExp(`action="/organizer/events/${pubSooner.id}/publish"`));

  // listOnSale retorna apenas publicados, em ordem crescente de starts_at
  const onSale = await listOnSale();
  onSaleIds = onSale.map((e) => e.id);
  assert.ok(!onSaleIds.includes(draft.id));
  const idxSooner = onSaleIds.indexOf(pubSooner.id);
  const idxLater = onSaleIds.indexOf(pubLater.id);
  assert.ok(idxSooner >= 0 && idxLater >= 0 && idxSooner < idxLater);

  const singleOnSale = await getOnSaleEvent(pubSooner.id);
  assert.ok(singleOnSale);
  assert.equal(singleOnSale.available_seats, 6);
  assert.equal(singleOnSale.occupied_seats, 0);

  // Evento cancelado: sai de listOnSale, vagas = 0, esconde edição/publicação e rejeita POST com 409
  await query("UPDATE events SET status = 'cancelled', cancelled_at = now() WHERE id = $1", [pubLater.id]);
  assert.equal(await getOnSaleEvent(pubLater.id), null);
  assert.ok(!(await listOnSale()).some((e) => e.id === pubLater.id));
  assert.equal(availableSeats({ status: 'cancelled', capacity: 8 }, 0), 0);

  const cancelledMgmt = await orgA.get(`/organizer/events/${pubLater.id}`);
  assert.equal(cancelledMgmt.status, 200);
  assert.match(cancelledMgmt.text, /Cancelado/);
  assert.doesNotMatch(cancelledMgmt.text, /data-section="edit"/);
  assert.doesNotMatch(cancelledMgmt.text, new RegExp(`action="/organizer/events/${pubLater.id}/publish"`));

  const editCancelledEmpty = await orgA.post(`/organizer/events/${pubLater.id}`, {});
  assert.equal(editCancelledEmpty.status, 409);
  assert.match(editCancelledEmpty.text, /Evento cancelado não pode ser editado/);

  const pubCancelled = await orgA.post(`/organizer/events/${pubLater.id}/publish`, {});
  assert.equal(pubCancelled.status, 409);
  assert.match(pubCancelled.text, /Evento cancelado não pode ser republicado/);
});

test('CA-F02-04: edição atualiza dados do evento e renderiza seções registradas em ordem', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const created = await orgA.post('/organizer/events', {
    name: `Original ${rand()}`,
    startsAt: futureLocal(12),
    venue: 'Casa Antiga',
    capacity: '5',
    price: '100,00',
  });
  const eventId = extractEventId(created.location);

  const editRes = await orgA.post(`/organizer/events/${eventId}`, {
    name: 'Evento Editado',
    startsAt: futureLocal(18),
    venue: 'Casa Nova',
    capacity: '12',
    price: '150,00',
  });
  assert.equal(editRes.status, 302);
  assert.equal(editRes.location, `/organizer/events/${eventId}`);

  try {
    registerManagementSection({
      id: 'sec_late',
      order: 30,
      async render(ctx) {
        await new Promise((r) => setTimeout(r, 5));
        return `<section id="sec-late">Late avail=${ctx.available}</section>`;
      },
    });
    registerManagementSection({
      id: 'sec_early',
      order: 10,
      async render() {
        return '<section id="sec-early">Versao 1</section>';
      },
    });
    // Re-registrar mesmo id substitui em vez de duplicar
    registerManagementSection({
      id: 'sec_early',
      order: 10,
      async render(ctx) {
        return `<section id="sec-early">Early occ=${ctx.occupied} user=${ctx.user.email}</section>`;
      },
    });

    const mgmt = await orgA.get(`/organizer/events/${eventId}`);
    assert.equal(mgmt.status, 200);
    assert.match(mgmt.text, /Evento Editado/);
    assert.match(mgmt.text, /Casa Nova/);
    assert.match(mgmt.text, /R\$ 150,00/);
    assert.match(mgmt.text, /ocupadas: 0, disponíveis: 12/);
    assert.doesNotMatch(mgmt.text, /Versao 1/);

    const idxEarly = mgmt.text.indexOf('id="sec-early"');
    const idxLate = mgmt.text.indexOf('id="sec-late"');
    assert.ok(idxEarly > 0 && idxLate > idxEarly, 'seções devem respeitar order crescente');
    assert.match(mgmt.text, /Early occ=0 user=org\.a@catraca\.dev/);
    assert.match(mgmt.text, /Late avail=12/);
  } finally {
    unregisterManagementSection('sec_early');
    unregisterManagementSection('sec_late');
  }
});

test('CA-F02-05: capacity below occupied is rejected e aumentar lotação funciona', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const orgAId = await userId(SEED.orgA.email);
  const newStartsAt = futureLocal(30);

  const event = await createEvent(orgAId, {
    name: `Lotação R03 ${rand()}`,
    startsAt: newStartsAt,
    venue: 'Teatro',
    capacity: 2,
    price: '100,00',
  });

  const statuses = ['pending', 'confirmed', 'declined', 'cancelled', 'refunded'];
  for (const st of statuses) {
    await query(
      `INSERT INTO tickets (id, code, event_id, buyer_email, channel, status, price_cents)
       VALUES ($1, $2, $3, 'c@example.com', 'partner', $4, 10000)`,
      [newTicketId(), rand('CD').slice(0, 8).toUpperCase(), event.id, st],
    );
  }

  assert.equal(await occupiedSeats(null, event.id), 2);
  assert.equal(await occupiedSeats(event.id), 2);

  await tx(async (client) => {
    const locked = await lockEvent(client, event.id);
    assert.equal(locked.id, event.id);
    assert.equal(await lockEvent(client, 'evt_inexistente'), null);
  });

  // Reduzir para 1 (< 2 ocupadas) deve falhar com 422 e mensagem literal
  const reduceFail = await orgA.post(`/organizer/events/${event.id}`, {
    name: event.name,
    startsAt: newStartsAt,
    venue: event.venue,
    capacity: '1',
    price: '100,00',
  });
  assert.equal(reduceFail.status, 422);
  assert.match(reduceFail.text, /A lotação não pode ser menor que as vagas ocupadas \(2\)/);
  assert.equal((await getOwnEvent(orgAId, event.id)).capacity, 2);

  // Manter em 2 (= 2 ocupadas) é permitido
  const keepSame = await orgA.post(`/organizer/events/${event.id}`, {
    name: event.name,
    startsAt: newStartsAt,
    venue: event.venue,
    capacity: '2',
    price: '100,00',
  });
  assert.equal(keepSame.status, 302);

  // Aumentar para 3 é aceito e abre 1 vaga disponível
  const increaseOk = await orgA.post(`/organizer/events/${event.id}`, {
    name: event.name,
    startsAt: newStartsAt,
    venue: event.venue,
    capacity: '3',
    price: '120,00',
  });
  assert.equal(increaseOk.status, 302);

  const mgmt = await orgA.get(`/organizer/events/${event.id}`);
  assert.equal(mgmt.status, 200);
  assert.match(mgmt.text, /ocupadas: 2, disponíveis: 1/);

  const ownList = await listOwnEvents(orgAId);
  const row = ownList.find((e) => e.id === event.id);
  assert.equal(row.occupied_seats, 2);
  assert.equal(row.available_seats, 1);
});

test('CA-F02-06 / CX-01 (R13): posse entre organizadores, participante 403 e visitante 302 sem vazar dados', async () => {
  const orgA = await login(app.base, SEED.orgA);
  const orgB = await login(app.base, SEED.orgB);
  const participant = await login(app.base, SEED.participant);
  const visitor = agent(app.base);

  const secretName = `Evento Confidencial OrgA ${rand()}`;
  const created = await orgA.post('/organizer/events', {
    name: secretName,
    startsAt: futureLocal(14),
    venue: 'Sala Secreta',
    capacity: '10',
    price: '99,00',
  });
  const eventId = extractEventId(created.location);

  // Organizador B não vê na lista
  const listB = await orgB.get('/organizer');
  assert.equal(listB.status, 200);
  assert.doesNotMatch(listB.text, new RegExp(secretName));
  assert.doesNotMatch(listB.text, new RegExp(eventId));

  // Organizador B recebe 404 em GET/POST edição/POST publicação sem dados do evento
  const getAsB = await orgB.get(`/organizer/events/${eventId}`);
  assert.equal(getAsB.status, 404);
  assert.match(getAsB.text, /Evento não encontrado/);
  assert.doesNotMatch(getAsB.text, new RegExp(secretName));

  const editAsB = await orgB.post(`/organizer/events/${eventId}`, {
    name: 'Invadido',
    startsAt: futureLocal(20),
    venue: 'X',
    capacity: '99',
    price: '1,00',
  });
  assert.equal(editAsB.status, 404);
  assert.match(editAsB.text, /Evento não encontrado/);
  assert.doesNotMatch(editAsB.text, new RegExp(secretName));

  const pubAsB = await orgB.post(`/organizer/events/${eventId}/publish`, {});
  assert.equal(pubAsB.status, 404);
  assert.match(pubAsB.text, /Evento não encontrado/);
  assert.doesNotMatch(pubAsB.text, new RegExp(secretName));

  // Participante recebe 403 em todas as rotas da área do organizador
  for (const reqFn of [
    () => participant.get('/organizer/events/new'),
    () => participant.post('/organizer/events', { name: 'X', startsAt: futureLocal(5), venue: 'Y', capacity: '2', price: '10' }),
    () => participant.get(`/organizer/events/${eventId}`),
    () => participant.post(`/organizer/events/${eventId}`, { name: 'X', startsAt: futureLocal(5), venue: 'Y', capacity: '2', price: '10' }),
    () => participant.post(`/organizer/events/${eventId}/publish`, {}),
  ]) {
    const res = await reqFn();
    assert.equal(res.status, 403);
    assert.doesNotMatch(res.text, new RegExp(secretName));
  }

  // Visitante recebe 302 para /login em todas as rotas da área do organizador
  for (const reqFn of [
    () => visitor.get('/organizer/events/new'),
    () => visitor.post('/organizer/events', { name: 'X', startsAt: futureLocal(5), venue: 'Y', capacity: '2', price: '10' }),
    () => visitor.get(`/organizer/events/${eventId}`),
    () => visitor.post(`/organizer/events/${eventId}`, { name: 'X', startsAt: futureLocal(5), venue: 'Y', capacity: '2', price: '10' }),
    () => visitor.post(`/organizer/events/${eventId}/publish`, {}),
  ]) {
    const res = await reqFn();
    assert.equal(res.status, 302);
    assert.match(res.location, /^\/login/);
    assert.doesNotMatch(res.text, new RegExp(secretName));
  }

  // Evento de A permanece intacto e em rascunho
  const orgAId = await userId(SEED.orgA.email);
  const unchanged = await getOwnEvent(orgAId, eventId);
  assert.equal(unchanged.name, secretName);
  assert.equal(unchanged.status, 'draft');
});
