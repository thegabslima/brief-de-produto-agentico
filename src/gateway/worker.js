import { config } from '../config.js';
import { pool, tx } from '../db/pool.js';
import { registerBackground } from '../background.js';

export async function applyGatewayResult(clientOrPool, maybeTicketId, maybeApproved) {
  const hasClient = typeof clientOrPool !== 'string';
  const db = hasClient ? (clientOrPool || pool) : pool;
  const ticketId = hasClient ? maybeTicketId : clientOrPool;
  const approved = hasClient ? maybeApproved : maybeTicketId;
  const nextStatus = approved ? 'confirmed' : 'declined';

  const { rows } = await db.query(
    `UPDATE tickets
     SET status = $2
     WHERE id = $1 AND status = 'pending'
     RETURNING *`,
    [ticketId, nextStatus],
  );
  return rows[0] || null;
}

export async function processDueGatewayRequests() {
  return tx(async (client) => {
    const { rows } = await client.query(
      `SELECT ticket_id, approved
       FROM gateway_requests
       WHERE delivered_at IS NULL AND respond_at <= now()
       ORDER BY respond_at ASC, ticket_id ASC
       FOR UPDATE SKIP LOCKED
       LIMIT 100`,
    );

    const sorted = [...rows].sort((a, b) => a.ticket_id.localeCompare(b.ticket_id));
    for (const row of sorted) {
      await applyGatewayResult(client, row.ticket_id, row.approved);
      await client.query(
        'UPDATE gateway_requests SET delivered_at = now() WHERE ticket_id = $1',
        [row.ticket_id],
      );
    }

    return rows.length;
  });
}

export function startGatewayWorker({ intervalMs } = {}) {
  const ms = intervalMs ?? Math.max(20, Math.min(200, Math.round(200 * config.gatewayDelayScale)));
  let running = false;
  let stopped = false;

  async function tick() {
    if (running || stopped) return;
    running = true;
    try {
      await processDueGatewayRequests();
    } catch (err) {
      if (!stopped) {
        console.error('gateway worker error:', err);
      }
    } finally {
      running = false;
    }
  }

  const timer = setInterval(tick, ms);
  timer.unref();

  return function stop() {
    stopped = true;
    clearInterval(timer);
  };
}

registerBackground(startGatewayWorker);
