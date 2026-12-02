import { query } from '../db/pool.js';
import { availableSeats } from '../events/service.js';

export async function getDashboard(eventOrId) {
  let event = eventOrId;
  if (typeof eventOrId === 'string') {
    const { rows } = await query('SELECT * FROM events WHERE id = $1', [eventOrId]);
    event = rows[0] || null;
  }
  if (!event) return null;

  const { rows } = await query(
    `SELECT
       count(*) FILTER (WHERE status = 'confirmed')                               AS confirmed,
       count(*) FILTER (WHERE status = 'pending')                                 AS pending,
       count(*) FILTER (WHERE status = 'confirmed' AND checked_in_at IS NOT NULL) AS checked_in,
       count(*) FILTER (WHERE status = 'refunded')                                AS refunded,
       coalesce(sum(price_cents) FILTER (WHERE status = 'confirmed'), 0)          AS revenue_cents
     FROM tickets
     WHERE event_id = $1`,
    [event.id],
  );

  const row = rows[0];
  const confirmed = Number(row.confirmed);
  const pending = Number(row.pending);
  const checkedIn = Number(row.checked_in);
  const refunded = Number(row.refunded);
  const revenueCents = Number(row.revenue_cents);
  const available = availableSeats(event, confirmed + pending);

  return {
    confirmed,
    pending,
    checkedIn,
    available,
    revenueCents,
    refunded,
  };
}
