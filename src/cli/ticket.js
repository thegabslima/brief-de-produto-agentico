import { pool } from '../db/pool.js';
import { getTicket } from '../sales/service.js';

const [ticketId] = process.argv.slice(2);

try {
  const ticket = await getTicket(ticketId);
  if (!ticket) {
    console.log(JSON.stringify({ error: 'ticket_not_found' }));
    process.exitCode = 1;
  } else {
    console.log(JSON.stringify({
      ticketId: ticket.ticketId,
      id: ticket.id,
      code: ticket.code,
      eventId: ticket.eventId,
      status: ticket.status,
      price_cents: ticket.price_cents,
      checkedIn: ticket.checkedIn,
      checked_in_at: ticket.checked_in_at,
    }));
  }
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
