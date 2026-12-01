import { query, tx } from '../db/pool.js';
import { newTicketId } from '../lib/ids.js';
import { lockEvent, occupiedSeats } from '../events/service.js';
import { simulate } from '../gateway/simulator.js';
import { generateTicketCode } from './codes.js';
import { ticketStatusLabel } from './labels.js';
import {
  InvalidRequestError,
  EventNotAvailableError,
  SoldOutError,
} from './errors.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatTicket(row) {
  return {
    ...row,
    ticketId: row.id,
    eventId: row.event_id,
    checkedIn: row.checked_in_at !== null && row.checked_in_at !== undefined,
  };
}

export async function purchaseTicket({
  eventId,
  cardNumber,
  buyerEmail,
  userId = null,
  channel,
} = {}) {
  if (typeof cardNumber !== 'string' || !/^\d{16}$/.test(cardNumber)) {
    throw new InvalidRequestError('Número do cartão inválido');
  }
  if (typeof buyerEmail !== 'string' || !EMAIL_RE.test(buyerEmail.trim())) {
    throw new InvalidRequestError('E-mail inválido');
  }
  if (channel !== 'web' && channel !== 'partner') {
    throw new InvalidRequestError('Canal inválido');
  }
  if (!eventId || typeof eventId !== 'string') {
    throw new EventNotAvailableError();
  }

  const normalizedEmail = buyerEmail.trim();
  const normalizedUserId = userId == null ? null : Number(userId);

  return tx(async (client) => {
    const event = await lockEvent(client, eventId);
    if (!event || event.status !== 'published') {
      throw new EventNotAvailableError();
    }

    const occupied = await occupiedSeats(client, eventId);
    if (occupied >= event.capacity) {
      throw new SoldOutError();
    }

    let ticketRow = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const id = newTicketId();
      const code = generateTicketCode();
      await client.query('SAVEPOINT sp_ticket');
      try {
        const { rows } = await client.query(
          `INSERT INTO tickets (id, code, event_id, user_id, buyer_email, channel, status, price_cents)
           VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7)
           RETURNING *`,
          [id, code, eventId, normalizedUserId, normalizedEmail, channel, event.price_cents],
        );
        await client.query('RELEASE SAVEPOINT sp_ticket');
        ticketRow = rows[0];
        break;
      } catch (err) {
        await client.query('ROLLBACK TO SAVEPOINT sp_ticket');
        await client.query('RELEASE SAVEPOINT sp_ticket');
        if (err.code === '23505' && attempt < 4) continue;
        throw err;
      }
    }

    if (!ticketRow) {
      throw new Error('Não foi possível gerar identificador único para o ingresso');
    }

    const sim = simulate(cardNumber);
    const respondAt = new Date(Date.now() + sim.delayMs);
    await client.query(
      `INSERT INTO gateway_requests (ticket_id, approved, respond_at)
       VALUES ($1, $2, $3)`,
      [ticketRow.id, sim.approved, respondAt],
    );

    return formatTicket(ticketRow);
  });
}

export async function getTicket(ticketId) {
  if (!ticketId || typeof ticketId !== 'string') return null;
  const { rows } = await query('SELECT * FROM tickets WHERE id = $1', [ticketId]);
  if (!rows[0]) return null;
  return formatTicket(rows[0]);
}

export async function ticketsByUser(userId) {
  if (userId == null) return [];
  const { rows } = await query(
    `SELECT
       t.*,
       e.name AS event_name,
       e.starts_at AS event_starts_at,
       e.venue AS event_venue,
       e.status AS event_status
     FROM tickets t
     JOIN events e ON e.id = t.event_id
     WHERE t.user_id = $1
     ORDER BY t.created_at DESC, t.id DESC`,
    [Number(userId)],
  );
  return rows.map((row) => ({
    ...formatTicket(row),
    statusLabel: ticketStatusLabel(row.status),
  }));
}
