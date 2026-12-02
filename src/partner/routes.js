import crypto from 'node:crypto';
import express from 'express';
import { config } from '../config.js';
import { listOnSale } from '../events/service.js';
import { toIsoOffset } from '../lib/format.js';
import { getTicket, purchaseTicket } from '../sales/service.js';
import {
  EventNotAvailableError,
  InvalidRequestError,
  SoldOutError,
} from '../sales/errors.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CARD_RE = /^\d{16}$/;

function requireApiKey(req, res, next) {
  const provided = req.get('X-Api-Key');
  if (typeof provided !== 'string' || provided.length === 0) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  const expectedBuf = Buffer.from(config.partnerApiKey, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  return next();
}

export const partnerRouter = express.Router();

partnerRouter.use(requireApiKey);
partnerRouter.use(express.json());
partnerRouter.use((err, req, res, next) => {
  if (err && (err.type === 'entity.parse.failed' || err instanceof SyntaxError)) {
    return res.status(422).json({ error: 'invalid_request' });
  }
  return next(err);
});

partnerRouter.get('/events', async (req, res, next) => {
  try {
    const events = await listOnSale();
    return res.status(200).json(
      events.map((e) => ({
        id: e.id,
        name: e.name,
        startsAt: toIsoOffset(e.starts_at),
        priceCents: Number(e.price_cents),
        availableSeats: Number(e.available_seats),
      })),
    );
  } catch (err) {
    return next(err);
  }
});

partnerRouter.post('/events/:eventId/purchases', async (req, res, next) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(422).json({ error: 'invalid_request' });
    }

    const { buyerEmail, cardNumber } = body;
    if (
      typeof buyerEmail !== 'string' ||
      !EMAIL_RE.test(buyerEmail.trim()) ||
      typeof cardNumber !== 'string' ||
      !CARD_RE.test(cardNumber)
    ) {
      return res.status(422).json({ error: 'invalid_request' });
    }

    const ticket = await purchaseTicket({
      eventId: req.params.eventId,
      cardNumber,
      buyerEmail: buyerEmail.trim(),
      channel: 'partner',
    });

    return res.status(202).json({
      ticketId: ticket.id,
      code: ticket.code,
      status: ticket.status,
    });
  } catch (err) {
    if (err instanceof InvalidRequestError) {
      return res.status(422).json({ error: 'invalid_request' });
    }
    if (err instanceof EventNotAvailableError) {
      return res.status(404).json({ error: 'event_not_available' });
    }
    if (err instanceof SoldOutError) {
      return res.status(409).json({ error: 'sold_out' });
    }
    return next(err);
  }
});

partnerRouter.get('/tickets/:ticketId', async (req, res, next) => {
  try {
    const ticket = await getTicket(req.params.ticketId);
    if (!ticket) {
      return res.status(404).json({ error: 'ticket_not_found' });
    }
    return res.status(200).json({
      ticketId: ticket.id,
      code: ticket.code,
      eventId: ticket.event_id,
      status: ticket.status,
      checkedIn: Boolean(ticket.checked_in_at),
    });
  } catch (err) {
    return next(err);
  }
});

partnerRouter.use((req, res) => {
  res.status(404).json({ error: 'not_found' });
});

// eslint-disable-next-line no-unused-vars
partnerRouter.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'internal_error' });
});
