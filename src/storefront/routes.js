import { Router } from 'express';
import { requireParticipant } from '../auth/guards.js';
import { getOnSaleEvent, listOnSale } from '../events/service.js';
import { formatBRL, formatDateTime } from '../lib/format.js';
import {
  EventNotAvailableError,
  InvalidRequestError,
  SoldOutError,
} from '../sales/errors.js';
import { ticketStatusLabel } from '../sales/labels.js';
import { purchaseTicket, ticketsByUser } from '../sales/service.js';
import { errorList, esc, page } from '../web/layout.js';

function renderNotAvailable(req, res) {
  return res.status(404).send(page({
    title: 'Evento não disponível',
    user: req.user,
    body: '<h1>Evento não disponível</h1><p><a href="/">← Voltar para a vitrine</a></p>',
  }));
}

function renderStorefrontBody(events) {
  if (!events.length) {
    return `
      <h1>Eventos disponíveis</h1>
      <p>Nenhum evento disponível no momento.</p>
    `;
  }

  const cards = events.map((ev) => {
    const availabilityHtml = ev.available_seats === 0
      ? '<p class="warn">Ingressos esgotados</p>'
      : `<p><strong>Vagas disponíveis:</strong> ${esc(ev.available_seats)}</p>`;

    return `
      <section data-event-id="${esc(ev.id)}">
        <h2><a href="/events/${esc(ev.id)}">${esc(ev.name)}</a></h2>
        <p><strong>Data:</strong> ${esc(formatDateTime(ev.starts_at))}</p>
        <p><strong>Local:</strong> ${esc(ev.venue)}</p>
        <p><strong>Preço:</strong> ${esc(formatBRL(ev.price_cents))}</p>
        ${availabilityHtml}
        <p><a href="/events/${esc(ev.id)}">Ver detalhes</a></p>
      </section>
    `;
  }).join('');

  return `
    <h1>Eventos disponíveis</h1>
    ${cards}
  `;
}

function renderEventBody({ event, user, errors = [], cardNumber = '', forceSoldOut = false }) {
  const soldOut = forceSoldOut || event.available_seats === 0;
  let purchaseSection;

  if (soldOut) {
    purchaseSection = '<p class="warn">Ingressos esgotados</p>';
  } else if (!user) {
    const nextUrl = encodeURIComponent(`/events/${event.id}`);
    purchaseSection = `<p><a href="/login?next=${nextUrl}">Entre para comprar</a></p>`;
  } else if (user.role !== 'participant') {
    purchaseSection = '<p>Compras são feitas por contas de participante.</p>';
  } else {
    purchaseSection = `
      ${errorList(errors)}
      <form method="post" action="/events/${esc(event.id)}/purchase">
        <label>Número do cartão (16 dígitos)
          <input name="cardNumber" value="${esc(cardNumber)}" inputmode="numeric" autocomplete="off" required>
        </label>
        <button type="submit">Comprar ingresso</button>
      </form>
    `;
  }

  return `
    <p><a href="/">← Voltar para a vitrine</a></p>
    <h1>${esc(event.name)}</h1>
    <section data-section="event-details">
      <p><strong>Data:</strong> ${esc(formatDateTime(event.starts_at))}</p>
      <p><strong>Local:</strong> ${esc(event.venue)}</p>
      <p><strong>Preço:</strong> ${esc(formatBRL(event.price_cents))}</p>
      <p><strong>Vagas disponíveis:</strong> ${esc(soldOut ? 0 : event.available_seats)}</p>
    </section>
    <section data-section="purchase">
      <h2>Comprar ingresso</h2>
      ${purchaseSection}
    </section>
  `;
}

function renderMyTicketsBody(tickets, showOkNotice) {
  const noticeHtml = showOkNotice
    ? '<p class="ok">Compra recebida! Recarregue para ver a confirmação.</p>'
    : '';

  if (!tickets.length) {
    return `
      <h1>Meus ingressos</h1>
      ${noticeHtml}
      <p>Você ainda não possui ingressos.</p>
    `;
  }

  const rows = tickets.map((t) => `
    <tr>
      <td>${esc(t.event_name)}</td>
      <td>${esc(formatDateTime(t.event_starts_at))}</td>
      <td>${esc(ticketStatusLabel(t.status))}</td>
      <td><code>${esc(t.code)}</code></td>
      <td>${t.checkedIn ? 'Check-in feito' : '—'}</td>
    </tr>
  `).join('');

  return `
    <h1>Meus ingressos</h1>
    ${noticeHtml}
    <table>
      <thead>
        <tr>
          <th>Evento</th>
          <th>Data</th>
          <th>Status</th>
          <th>Código</th>
          <th>Check-in</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

export const storefrontRouter = Router();

storefrontRouter.get('/', async (req, res, next) => {
  try {
    const events = await listOnSale();
    res.send(page({
      title: 'Vitrine',
      user: req.user,
      body: renderStorefrontBody(events),
    }));
  } catch (err) {
    next(err);
  }
});

storefrontRouter.get('/events/:id', async (req, res, next) => {
  try {
    const event = await getOnSaleEvent(req.params.id);
    if (!event) return renderNotAvailable(req, res);
    res.send(page({
      title: event.name,
      user: req.user,
      body: renderEventBody({ event, user: req.user }),
    }));
  } catch (err) {
    next(err);
  }
});

storefrontRouter.post('/events/:id/purchase', requireParticipant, async (req, res, next) => {
  const rawCard = String(req.body?.cardNumber ?? '');
  const cardNumber = rawCard.replace(/\s+/g, '');

  try {
    const ticket = await purchaseTicket({
      eventId: req.params.id,
      cardNumber,
      buyerEmail: req.user.email,
      userId: req.user.id,
      channel: 'web',
    });
    return res.redirect(302, `/my-tickets?ok=${encodeURIComponent(ticket.id)}`);
  } catch (err) {
    if (err instanceof EventNotAvailableError) {
      return renderNotAvailable(req, res);
    }
    if (err instanceof InvalidRequestError) {
      const event = await getOnSaleEvent(req.params.id);
      if (!event) return renderNotAvailable(req, res);
      return res.status(422).send(page({
        title: event.name,
        user: req.user,
        body: renderEventBody({
          event,
          user: req.user,
          errors: ['Número do cartão deve ter 16 dígitos'],
          cardNumber: rawCard,
        }),
      }));
    }
    if (err instanceof SoldOutError) {
      const event = await getOnSaleEvent(req.params.id);
      if (!event) return renderNotAvailable(req, res);
      return res.status(409).send(page({
        title: event.name,
        user: req.user,
        body: renderEventBody({
          event,
          user: req.user,
          forceSoldOut: true,
        }),
      }));
    }
    return next(err);
  }
});

storefrontRouter.get('/my-tickets', requireParticipant, async (req, res, next) => {
  try {
    const tickets = await ticketsByUser(req.user.id);
    res.send(page({
      title: 'Meus ingressos',
      user: req.user,
      body: renderMyTicketsBody(tickets, Boolean(req.query.ok)),
    }));
  } catch (err) {
    next(err);
  }
});
