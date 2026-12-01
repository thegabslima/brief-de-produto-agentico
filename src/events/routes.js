import { Router } from 'express';
import { requireOrganizer } from '../auth/guards.js';
import { page, esc, errorList } from '../web/layout.js';
import { formatBRL, formatDateTime, toDatetimeLocal } from '../lib/format.js';
import {
  availableSeats,
  createEvent,
  getOwnEvent,
  listOwnEvents,
  occupiedSeats,
  publishEvent,
  updateEvent,
} from './service.js';
import { renderManagementSections } from './sections.js';

const STATUS_LABELS = {
  draft: 'Rascunho',
  published: 'Publicado',
  cancelled: 'Cancelado',
};

export function statusLabel(status) {
  return STATUS_LABELS[status] || String(status || '');
}

function formatPriceInput(priceCents) {
  return (Number(priceCents) / 100).toFixed(2).replace('.', ',');
}

function eventFormFields(values = {}) {
  return `
    <label>Nome do evento <input name="name" value="${esc(values.name ?? '')}" required></label>
    <label>Data e hora de início <input name="startsAt" type="datetime-local" value="${esc(values.startsAt ?? '')}" required></label>
    <label>Local <input name="venue" value="${esc(values.venue ?? '')}" required></label>
    <label>Lotação <input name="capacity" type="number" min="1" step="1" value="${esc(values.capacity ?? '')}" required></label>
    <label>Preço (R$) <input name="price" value="${esc(values.price ?? '')}" placeholder="100,00" required></label>
  `;
}

function renderNewEventBody({ errors = [], values = {} } = {}) {
  return `
    <h1>Novo evento</h1>
    <p><a href="/organizer">← Voltar para meus eventos</a></p>
    ${errorList(errors)}
    <form method="post" action="/organizer/events">
      ${eventFormFields(values)}
      <button type="submit">Criar evento</button>
    </form>
  `;
}

function renderOrganizerListBody(user, events) {
  const rows = events.map((ev) => `
    <tr>
      <td><a href="/organizer/events/${esc(ev.id)}">${esc(ev.name)}</a></td>
      <td>${esc(formatDateTime(ev.starts_at))}</td>
      <td>${esc(ev.venue)}</td>
      <td>${esc(formatBRL(ev.price_cents))}</td>
      <td>${esc(ev.available_seats)} / ${esc(ev.capacity)}</td>
      <td>${esc(statusLabel(ev.status))}</td>
      <td><a href="/organizer/events/${esc(ev.id)}">Gerenciar</a></td>
    </tr>
  `).join('');

  const listHtml = events.length
    ? `<table>
        <thead>
          <tr>
            <th>Evento</th>
            <th>Data</th>
            <th>Local</th>
            <th>Preço</th>
            <th>Vagas disponíveis</th>
            <th>Status</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`
    : '<p>Nenhum evento cadastrado ainda.</p>';

  return `
    <h1>Área do organizador</h1>
    <p>Olá, ${esc(user.name)}. <a href="/organizer/events/new">Novo evento</a></p>
    ${listHtml}
  `;
}

export async function loadOwnEvent(req, res, next) {
  try {
    if (!req.user || req.user.role !== 'organizer') {
      return requireOrganizer(req, res, () => {});
    }
    const event = await getOwnEvent(req.user.id, req.params.id);
    if (!event) {
      return res.status(404).send(page({
        title: 'Evento não encontrado',
        user: req.user,
        body: '<h1>Evento não encontrado</h1>',
      }));
    }
    req.event = event;
    next();
  } catch (err) {
    next(err);
  }
}

export async function renderManagementPage(
  req,
  res,
  { event = req.event, errors = [], values = null, flash = {}, status = 200 } = {},
) {
  const occupied = await occupiedSeats(null, event.id);
  const available = availableSeats(event, occupied);

  const formValues = {
    name: values?.name ?? event.name,
    startsAt: values?.startsAt ?? toDatetimeLocal(event.starts_at),
    venue: values?.venue ?? event.venue,
    capacity: values?.capacity ?? event.capacity,
    price: values?.price ?? formatPriceInput(event.price_cents),
  };

  const publishHtml = event.status === 'draft'
    ? `<form method="post" action="/organizer/events/${esc(event.id)}/publish" class="inline">
        <button type="submit">Publicar evento</button>
      </form>`
    : '';

  const editHtml = event.status !== 'cancelled'
    ? `<section data-section="edit">
        <h2>Editar evento</h2>
        <form method="post" action="/organizer/events/${esc(event.id)}">
          ${eventFormFields(formValues)}
          <button type="submit">Salvar alterações</button>
        </form>
      </section>`
    : '';

  const sectionsHtml = await renderManagementSections({
    event,
    user: req.user,
    flash,
    available,
    occupied,
  });

  const noticeHtml = flash?.notice ? `<p class="ok">${esc(flash.notice)}</p>` : '';

  const body = `
    <p><a href="/organizer">← Meus eventos</a></p>
    <h1>${esc(event.name)}</h1>
    ${noticeHtml}
    ${errorList(errors)}
    <section data-section="summary">
      <p><strong>Status:</strong> <span data-status="${esc(event.status)}">${esc(statusLabel(event.status))}</span></p>
      <p><strong>Data:</strong> ${esc(formatDateTime(event.starts_at))}</p>
      <p><strong>Local:</strong> ${esc(event.venue)}</p>
      <p><strong>Preço:</strong> ${esc(formatBRL(event.price_cents))}</p>
      <p><strong>Lotação:</strong> ${esc(event.capacity)} (ocupadas: ${esc(occupied)}, disponíveis: ${esc(available)})</p>
      ${publishHtml}
    </section>
    ${editHtml}
    ${sectionsHtml}
  `;

  return res.status(status).send(page({ title: event.name, user: req.user, body }));
}

export const organizerEventsRouter = Router();
export const organizerEventRouter = Router({ mergeParams: true });

organizerEventsRouter.get('/organizer', requireOrganizer, async (req, res, next) => {
  try {
    const events = await listOwnEvents(req.user.id);
    res.send(page({
      title: 'Área do organizador',
      user: req.user,
      body: renderOrganizerListBody(req.user, events),
    }));
  } catch (err) {
    next(err);
  }
});

organizerEventsRouter.get('/organizer/events/new', requireOrganizer, (req, res) => {
  res.send(page({
    title: 'Novo evento',
    user: req.user,
    body: renderNewEventBody(),
  }));
});

organizerEventsRouter.post('/organizer/events', requireOrganizer, async (req, res, next) => {
  try {
    const event = await createEvent(req.user.id, req.body);
    res.redirect(302, `/organizer/events/${event.id}`);
  } catch (err) {
    if (err.status === 422) {
      return res.status(422).send(page({
        title: 'Novo evento',
        user: req.user,
        body: renderNewEventBody({ errors: err.errors, values: req.body }),
      }));
    }
    next(err);
  }
});

organizerEventRouter.use(requireOrganizer, loadOwnEvent);

organizerEventRouter.get('/', async (req, res, next) => {
  try {
    await renderManagementPage(req, res, { event: req.event });
  } catch (err) {
    next(err);
  }
});

organizerEventRouter.post('/', async (req, res, next) => {
  try {
    await updateEvent(req.user.id, req.event.id, req.body);
    res.redirect(302, `/organizer/events/${req.event.id}`);
  } catch (err) {
    if (err.status === 422 || err.status === 409) {
      const fresh = (await getOwnEvent(req.user.id, req.event.id)) || req.event;
      req.event = fresh;
      return renderManagementPage(req, res, {
        event: fresh,
        errors: err.errors || [err.message],
        values: err.status === 422 ? req.body : null,
        status: err.status,
      });
    }
    next(err);
  }
});

organizerEventRouter.post('/publish', async (req, res, next) => {
  try {
    await publishEvent(req.user.id, req.event.id);
    res.redirect(302, `/organizer/events/${req.event.id}`);
  } catch (err) {
    if (err.status === 409) {
      const fresh = (await getOwnEvent(req.user.id, req.event.id)) || req.event;
      req.event = fresh;
      return renderManagementPage(req, res, {
        event: fresh,
        errors: err.errors || [err.message],
        status: 409,
      });
    }
    next(err);
  }
});

organizerEventsRouter.use('/organizer/events/:id', organizerEventRouter);
