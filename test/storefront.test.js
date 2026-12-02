import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  startApp,
  agent,
  login,
  signup,
  userId,
  futureLocal,
  rand,
  waitFor,
  SEED,
} from './helpers.js';
import { query } from '../src/db/pool.js';
import { createEvent, publishEvent } from '../src/events/service.js';
import { getTicket, purchaseTicket } from '../src/sales/service.js';

let app;
let orgAId;

before(async () => {
  app = await startApp();
  orgAId = await userId(SEED.orgA.email);
});

after(async () => {
  await app.close();
});

async function makeEvent({ name, capacity = 5, price = '100,00', publish = false } = {}) {
  const ev = await createEvent(orgAId, {
    name: name || `Show Vitrine ${rand()}`,
    startsAt: futureLocal(20),
    venue: 'Teatro Central',
    capacity,
    price,
  });
  return publish ? publishEvent(orgAId, ev.id) : ev;
}

test('CA-F04-01 / CX-06 (F04-C01, F04-C02): vitrine lista só publicados e não cancelados; publicar exibe com preço e vagas', async () => {
  const visitor = agent(app.base);

  const draft = await makeEvent({ name: `Rascunho Vitrine ${rand()}`, capacity: 4, price: '75,00', publish: false });
  const published = await makeEvent({ name: `Publicado Vitrine ${rand()}`, capacity: 2, price: '100,00', publish: true });
  const cancelled = await makeEvent({ name: `Cancelado Vitrine ${rand()}`, capacity: 3, price: '50,00', publish: true });
  await query("UPDATE events SET status = 'cancelled', cancelled_at = now() WHERE id = $1", [cancelled.id]);

  const home1 = await visitor.get('/');
  assert.equal(home1.status, 200);
  assert.match(home1.text, new RegExp(published.name));
  assert.match(home1.text, /R\$ 100,00/);
  assert.match(home1.text, new RegExp(`/events/${published.id}`));
  assert.doesNotMatch(home1.text, new RegExp(draft.name));
  assert.doesNotMatch(home1.text, new RegExp(cancelled.name));

  // Rascunho, cancelado e inexistente retornam 404 na página do evento
  for (const id of [draft.id, cancelled.id, 'evt_naoexiste1']) {
    const res = await visitor.get(`/events/${id}`);
    assert.equal(res.status, 404);
    assert.match(res.text, /Evento não disponível/);
  }

  // Publicar o rascunho faz aparecer na vitrine com preço e vagas
  await publishEvent(orgAId, draft.id);

  const home2 = await visitor.get('/');
  assert.equal(home2.status, 200);
  assert.match(home2.text, new RegExp(draft.name));
  assert.match(home2.text, /R\$ 75,00/);
  assert.match(home2.text, /Vagas disponíveis:<\/strong>\s*4/);

  const detail = await visitor.get(`/events/${draft.id}`);
  assert.equal(detail.status, 200);
  assert.match(detail.text, new RegExp(draft.name));
  assert.match(detail.text, /Entre para comprar/);
  assert.match(detail.text, new RegExp(`/login\\?next=${encodeURIComponent(`/events/${draft.id}`).replace(/%/g, '%')}`));
});

test('CA-F04-02 / CX-05 / CX-07 (F04-C03, F04-C04, F04-C05): participante compra na vitrine, vê pendente → confirmado e outro participante não vê', async () => {
  const ev = await makeEvent({ name: `Festival Web ${rand()}`, capacity: 5, price: '120,00', publish: true });
  const p1 = await signup(app.base, { name: 'Participante Um' });
  const p2 = await signup(app.base, { name: 'Participante Dois' });

  const detail = await p1.get(`/events/${ev.id}`);
  assert.equal(detail.status, 200);
  assert.match(detail.text, /Meus ingressos/);
  assert.match(detail.text, new RegExp(`action="/events/${ev.id}/purchase"`));
  assert.match(detail.text, /name="cardNumber"/);

  // Compra com cartão lento aprovado (0003) para verificar pendente imediato → confirmado
  const buySlow = await p1.post(`/events/${ev.id}/purchase`, { cardNumber: '4000000000000003' });
  assert.equal(buySlow.status, 302);
  const slowMatch = /^\/my-tickets\?ok=(tkt_[a-z0-9]{10})$/.exec(buySlow.location || '');
  assert.ok(slowMatch, `location inesperado: ${buySlow.location}`);
  const slowTicket = await getTicket(slowMatch[1]);
  assert.match(slowTicket.code, /^[A-Z2-9]{8}$/);

  const myTicketsPending = await p1.get(buySlow.location);
  assert.equal(myTicketsPending.status, 200);
  assert.match(myTicketsPending.text, /Compra recebida! Recarregue para ver a confirmação\./);
  assert.match(myTicketsPending.text, new RegExp(ev.name));
  assert.match(myTicketsPending.text, new RegExp(slowTicket.code));
  assert.match(myTicketsPending.text, /pendente/);

  // Aguarda confirmação do gateway e recarrega /my-tickets
  const confirmedPage = await waitFor(async () => {
    const res = await p1.get('/my-tickets');
    if (res.status === 200 && res.text.includes(slowTicket.code) && res.text.includes('confirmado')) {
      return res;
    }
    return false;
  }, { timeout: 5000, interval: 30 });
  assert.match(confirmedPage.text, new RegExp(slowTicket.code));
  assert.match(confirmedPage.text, /confirmado/);

  // Compra com cartão rápido aprovado (0001) com espaços (devem ser removidos)
  const buyFast = await p1.post(`/events/${ev.id}/purchase`, { cardNumber: '4000 0000 0000 0001' });
  assert.equal(buyFast.status, 302);
  const fastMatch = /^\/my-tickets\?ok=(tkt_[a-z0-9]{10})$/.exec(buyFast.location || '');
  assert.ok(fastMatch, `location inesperado: ${buyFast.location}`);
  const fastTicket = await getTicket(fastMatch[1]);

  await waitFor(async () => {
    const t = await getTicket(fastTicket.id);
    return t.status === 'confirmed';
  }, { timeout: 5000, interval: 30 });

  // Marca check-in no ingresso e verifica rótulo "Check-in feito"
  await query('UPDATE tickets SET checked_in_at = now() WHERE id = $1', [fastTicket.id]);
  const afterCheckIn = await p1.get('/my-tickets');
  assert.equal(afterCheckIn.status, 200);
  assert.match(afterCheckIn.text, new RegExp(fastTicket.code));
  assert.match(afterCheckIn.text, /Check-in feito/);

  // Isolamento: outro participante não vê os ingressos de p1
  const p2Tickets = await p2.get('/my-tickets');
  assert.equal(p2Tickets.status, 200);
  assert.doesNotMatch(p2Tickets.text, new RegExp(slowTicket.code));
  assert.doesNotMatch(p2Tickets.text, new RegExp(fastTicket.code));
});

test('CA-F04-03 / CX-07 (F04-C06, F04-C07): vagas ocupadas pelo canal partner esgotam vitrine e POST retorna 409', async () => {
  const ev = await makeEvent({ name: `Lotação Dupla ${rand()}`, capacity: 2, price: '100,00', publish: true });
  const p1 = await signup(app.base);

  // 1ª vaga pela vitrine
  const first = await p1.post(`/events/${ev.id}/purchase`, { cardNumber: '4000000000000001' });
  assert.equal(first.status, 302);

  // 2ª vaga pelo canal partner (mesmo inventário)
  await purchaseTicket({
    eventId: ev.id,
    cardNumber: '4000000000000001',
    buyerEmail: 'parceiro@example.com',
    channel: 'partner',
  });

  // Vitrine mostra "Ingressos esgotados"
  const home = await p1.get('/');
  assert.equal(home.status, 200);
  const cardMatch = new RegExp(`data-event-id="${ev.id}"[\\s\\S]*?<\\/section>`).exec(home.text);
  assert.ok(cardMatch, 'card do evento não encontrado na vitrine');
  assert.match(cardMatch[0], /Ingressos esgotados/);

  // Página do evento mostra "Ingressos esgotados" e nenhum formulário de compra
  const detail = await p1.get(`/events/${ev.id}`);
  assert.equal(detail.status, 200);
  assert.match(detail.text, /Ingressos esgotados/);
  assert.doesNotMatch(detail.text, new RegExp(`action="/events/${ev.id}/purchase"`));

  // POST direto em evento lotado → 409 com "Ingressos esgotados" e nenhum ingresso criado
  const soldOutPost = await p1.post(`/events/${ev.id}/purchase`, { cardNumber: '4000000000000001' });
  assert.equal(soldOutPost.status, 409);
  assert.match(soldOutPost.text, /Ingressos esgotados/);
  assert.doesNotMatch(soldOutPost.text, new RegExp(`action="/events/${ev.id}/purchase"`));

  const { rows } = await query('SELECT count(*) AS count FROM tickets WHERE event_id = $1', [ev.id]);
  assert.equal(Number(rows[0].count), 2);
});

test('CA-F04-04 (F04-C08, F04-C09): visitante redirecionado ao login, organizador bloqueado e cartão inválido retorna 422 sem criar ingresso', async () => {
  const ev = await makeEvent({ name: `Validação Web ${rand()}`, capacity: 5, price: '90,00', publish: true });
  const draft = await makeEvent({ name: `Rascunho Compra ${rand()}`, capacity: 5, price: '90,00', publish: false });
  const visitor = agent(app.base);
  const orgA = await login(app.base, SEED.orgA);
  const p1 = await signup(app.base);

  // Visitante não compra e não acessa /my-tickets
  const visitorPost = await visitor.post(`/events/${ev.id}/purchase`, { cardNumber: '4000000000000001' });
  assert.equal(visitorPost.status, 302);
  assert.match(visitorPost.location, /^\/login/);

  const visitorTickets = await visitor.get('/my-tickets');
  assert.equal(visitorTickets.status, 302);
  assert.match(visitorTickets.location, /^\/login/);

  // Organizador vê aviso na página do evento e recebe 403 em POST compra e /my-tickets
  const orgDetail = await orgA.get(`/events/${ev.id}`);
  assert.equal(orgDetail.status, 200);
  assert.match(orgDetail.text, /Compras são feitas por contas de participante\./);
  assert.doesNotMatch(orgDetail.text, new RegExp(`action="/events/${ev.id}/purchase"`));

  const orgPost = await orgA.post(`/events/${ev.id}/purchase`, { cardNumber: '4000000000000001' });
  assert.equal(orgPost.status, 403);

  const orgTickets = await orgA.get('/my-tickets');
  assert.equal(orgTickets.status, 403);

  // Participante com cartão inválido (123) → 422 sem criar ingresso
  const badCard = await p1.post(`/events/${ev.id}/purchase`, { cardNumber: '123' });
  assert.equal(badCard.status, 422);
  assert.match(badCard.text, /Número do cartão deve ter 16 dígitos/);
  assert.match(badCard.text, new RegExp(`action="/events/${ev.id}/purchase"`));

  const { rows } = await query('SELECT count(*) AS count FROM tickets WHERE event_id = $1', [ev.id]);
  assert.equal(Number(rows[0].count), 0);

  // POST de compra em evento rascunho → 404 "Evento não disponível"
  const buyDraft = await p1.post(`/events/${draft.id}/purchase`, { cardNumber: '4000000000000001' });
  assert.equal(buyDraft.status, 404);
  assert.match(buyDraft.text, /Evento não disponível/);
});
