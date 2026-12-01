import { parseDatetimeLocal, parseBRL } from '../lib/format.js';

const MAX_PG_INT = 2147483647;

export function validateEventInput(input = {}) {
  const errors = [];
  const name = String(input.name ?? '').trim();
  const venue = String(input.venue ?? '').trim();
  const rawStartsAt = input.startsAt;
  const rawCapacity = String(input.capacity ?? '').trim();

  if (!name) {
    errors.push('Informe o nome do evento');
  }

  if (!venue) {
    errors.push('Informe o local do evento');
  }

  const startsAt = rawStartsAt instanceof Date && !Number.isNaN(rawStartsAt.getTime())
    ? rawStartsAt
    : parseDatetimeLocal(rawStartsAt);

  if (!startsAt) {
    errors.push('Informe uma data de início válida');
  } else if (startsAt.getTime() <= Date.now()) {
    errors.push('A data de início precisa estar no futuro');
  }

  let capacity = null;
  if (/^\d+$/.test(rawCapacity)) {
    const parsed = Number(rawCapacity);
    if (Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= MAX_PG_INT) {
      capacity = parsed;
    }
  }
  if (capacity === null) {
    errors.push('A lotação deve ser um número inteiro maior ou igual a 1');
  }

  let priceCents = null;
  if (input.price !== undefined || input.priceCents === undefined) {
    const parsedPrice = parseBRL(input.price);
    if (parsedPrice !== null && parsedPrice > 0 && parsedPrice <= MAX_PG_INT) {
      priceCents = parsedPrice;
    }
  } else if (Number.isInteger(input.priceCents) && input.priceCents > 0 && input.priceCents <= MAX_PG_INT) {
    priceCents = input.priceCents;
  }
  if (priceCents === null) {
    errors.push('O preço deve ser maior que zero');
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: [],
    data: { name, startsAt, venue, capacity, priceCents },
  };
}
