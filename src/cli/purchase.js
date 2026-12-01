import { pool } from '../db/pool.js';
import { purchaseTicket } from '../sales/service.js';

const [eventId, cardNumber, email] = process.argv.slice(2);

try {
  const ticket = await purchaseTicket({
    eventId,
    cardNumber,
    buyerEmail: email || 'cli@example.com',
    channel: 'partner',
  });
  console.log(JSON.stringify({
    ticketId: ticket.ticketId,
    id: ticket.id,
    code: ticket.code,
    eventId: ticket.eventId,
    status: ticket.status,
    price_cents: ticket.price_cents,
  }));
} catch (err) {
  if (err && typeof err.status === 'number' && err.code) {
    console.log(JSON.stringify({ error: err.code }));
  } else {
    console.error(err);
  }
  process.exitCode = 1;
} finally {
  await pool.end();
}
