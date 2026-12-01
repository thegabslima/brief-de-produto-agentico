import { pool, query, tx } from '../db/pool.js';
import { newEventId } from '../lib/ids.js';
import { validateEventInput } from './validate.js';

export class EventValidationError extends Error {
  constructor(errors) {
    const list = Array.isArray(errors) ? errors : [String(errors)];
    super(list[0] || 'Dados inválidos');
    this.name = 'EventValidationError';
    this.status = 422;
    this.code = 'validation_error';
    this.errors = list;
  }
}

export class EventNotFoundError extends Error {
  constructor(message = 'Evento não encontrado') {
    super(message);
    this.name = 'EventNotFoundError';
    this.status = 404;
    this.code = 'not_found';
    this.errors = [message];
  }
}

export class EventConflictError extends Error {
  constructor(message) {
    super(message);
    this.name = 'EventConflictError';
    this.status = 409;
    this.code = 'conflict';
    this.errors = [message];
  }
}

export async function occupiedSeats(clientOrPool, maybeEventId) {
  const db = typeof clientOrPool === 'string' ? pool : (clientOrPool || pool);
  const eventId = typeof clientOrPool === 'string' ? clientOrPool : maybeEventId;
  const { rows } = await db.query(
    `SELECT count(*) AS count FROM tickets WHERE event_id = $1 AND status IN ('pending', 'confirmed')`,
    [eventId],
  );
  return Number(rows[0].count);
}

export function availableSeats(event, occupied) {
  if (!event || event.status === 'cancelled') return 0;
  const occ = occupied ?? event.occupied_seats ?? 0;
  return Math.max(0, Number(event.capacity) - Number(occ));
}

export async function lockEvent(client, eventId) {
  const { rows } = await client.query('SELECT * FROM events WHERE id = $1 FOR UPDATE', [eventId]);
  return rows[0] || null;
}

function withSeatCounts(row) {
  const occupied = Number(row.occupied_seats ?? 0);
  return {
    ...row,
    occupied_seats: occupied,
    available_seats: availableSeats(row, occupied),
  };
}

export async function createEvent(ownerId, input) {
  const v = validateEventInput(input);
  if (!v.ok) {
    throw new EventValidationError(v.errors);
  }
  const { name, startsAt, venue, capacity, priceCents } = v.data;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const id = newEventId();
    try {
      const { rows } = await query(
        `INSERT INTO events (id, owner_id, name, starts_at, venue, capacity, price_cents, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'draft')
         RETURNING *`,
        [id, Number(ownerId), name, startsAt, venue, capacity, priceCents],
      );
      return rows[0];
    } catch (err) {
      if (err.code === '23505' && attempt < 4) continue;
      throw err;
    }
  }
  throw new Error('Não foi possível gerar ID único para o evento');
}

export async function updateEvent(ownerId, eventId, input) {
  return tx(async (client) => {
    const event = await lockEvent(client, eventId);
    if (!event || event.owner_id !== Number(ownerId)) {
      throw new EventNotFoundError();
    }
    if (event.status === 'cancelled') {
      throw new EventConflictError('Evento cancelado não pode ser editado');
    }

    const v = validateEventInput(input);
    if (!v.ok) {
      throw new EventValidationError(v.errors);
    }

    const occupied = await occupiedSeats(client, eventId);
    if (v.data.capacity < occupied) {
      throw new EventValidationError([`A lotação não pode ser menor que as vagas ocupadas (${occupied})`]);
    }

    const { rows } = await client.query(
      `UPDATE events
       SET name = $1, starts_at = $2, venue = $3, capacity = $4, price_cents = $5, updated_at = now()
       WHERE id = $6
       RETURNING *`,
      [v.data.name, v.data.startsAt, v.data.venue, v.data.capacity, v.data.priceCents, eventId],
    );
    return rows[0];
  });
}

export async function publishEvent(ownerId, eventId) {
  return tx(async (client) => {
    const event = await lockEvent(client, eventId);
    if (!event || event.owner_id !== Number(ownerId)) {
      throw new EventNotFoundError();
    }
    if (event.status === 'cancelled') {
      throw new EventConflictError('Evento cancelado não pode ser republicado');
    }
    if (event.status !== 'draft') {
      throw new EventConflictError('Só eventos em rascunho podem ser publicados');
    }

    const { rows } = await client.query(
      `UPDATE events
       SET status = 'published', published_at = now(), updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [eventId],
    );
    return rows[0];
  });
}

export async function getOwnEvent(ownerId, eventId) {
  if (!ownerId || !eventId) return null;
  const { rows } = await query(
    'SELECT * FROM events WHERE id = $1 AND owner_id = $2',
    [String(eventId), Number(ownerId)],
  );
  return rows[0] || null;
}

export async function listOwnEvents(ownerId) {
  const { rows } = await query(
    `SELECT e.*,
       (SELECT count(*) FROM tickets t WHERE t.event_id = e.id AND t.status IN ('pending', 'confirmed')) AS occupied_seats
     FROM events e
     WHERE e.owner_id = $1
     ORDER BY e.starts_at ASC, e.created_at ASC`,
    [Number(ownerId)],
  );
  return rows.map(withSeatCounts);
}

export async function listOnSale() {
  const { rows } = await query(
    `SELECT e.*,
       (SELECT count(*) FROM tickets t WHERE t.event_id = e.id AND t.status IN ('pending', 'confirmed')) AS occupied_seats
     FROM events e
     WHERE e.status = 'published'
     ORDER BY e.starts_at ASC, e.created_at ASC`,
  );
  return rows.map(withSeatCounts);
}

export async function getOnSaleEvent(eventId) {
  if (!eventId) return null;
  const { rows } = await query(
    `SELECT e.*,
       (SELECT count(*) FROM tickets t WHERE t.event_id = e.id AND t.status IN ('pending', 'confirmed')) AS occupied_seats
     FROM events e
     WHERE e.id = $1 AND e.status = 'published'`,
    [String(eventId)],
  );
  return rows[0] ? withSeatCounts(rows[0]) : null;
}
