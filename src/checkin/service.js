import { tx } from '../db/pool.js';

export async function checkIn(eventId, rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) {
    return { ok: false, message: 'Ingresso inválido para este evento' };
  }

  return tx(async (client) => {
    const { rows: eventRows } = await client.query(
      'SELECT id, status FROM events WHERE id = $1',
      [eventId],
    );
    const event = eventRows[0] || null;

    const { rows: ticketRows } = await client.query(
      'SELECT * FROM tickets WHERE code = $1 AND event_id = $2 FOR UPDATE',
      [code, eventId],
    );
    const ticket = ticketRows[0] || null;

    if (!ticket) {
      return { ok: false, message: 'Ingresso inválido para este evento' };
    }
    if (event?.status === 'cancelled') {
      return { ok: false, message: 'Evento cancelado' };
    }
    if (ticket.status !== 'confirmed') {
      return { ok: false, message: 'Ingresso não confirmado' };
    }
    if (ticket.checked_in_at !== null) {
      return { ok: false, message: 'Ingresso já utilizado' };
    }

    await client.query(
      'UPDATE tickets SET checked_in_at = now() WHERE id = $1',
      [ticket.id],
    );

    return { ok: true, message: 'Entrada liberada' };
  });
}
