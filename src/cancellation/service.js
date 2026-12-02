import { tx } from '../db/pool.js';
import {
  EventConflictError,
  EventNotFoundError,
  lockEvent,
} from '../events/service.js';

export async function cancelEvent(ownerId, eventId) {
  return tx(async (client) => {
    const event = await lockEvent(client, eventId);
    if (!event || event.owner_id !== Number(ownerId)) {
      throw new EventNotFoundError();
    }
    if (event.status === 'cancelled') {
      throw new EventConflictError('Evento já está cancelado');
    }
    if (event.status !== 'published') {
      throw new EventConflictError('Só eventos publicados podem ser cancelados');
    }

    const { rows } = await client.query(
      `UPDATE events
       SET status = 'cancelled', cancelled_at = now(), updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [eventId],
    );

    await client.query(
      `SELECT id FROM tickets
       WHERE event_id = $1 AND status IN ('confirmed', 'pending')
       ORDER BY id ASC
       FOR UPDATE`,
      [eventId],
    );

    await client.query(
      `UPDATE tickets
       SET status = CASE WHEN status = 'confirmed' THEN 'refunded' ELSE 'cancelled' END
       WHERE event_id = $1 AND status IN ('confirmed', 'pending')`,
      [eventId],
    );

    return rows[0];
  });
}
