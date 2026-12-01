import { randomInt } from 'node:crypto';
import { config } from '../config.js';
import { InvalidRequestError } from '../sales/errors.js';

export function simulate(cardNumber, scale = config.gatewayDelayScale) {
  if (typeof cardNumber !== 'string' || !/^\d{16}$/.test(cardNumber)) {
    throw new InvalidRequestError('Número do cartão inválido');
  }

  const ending = cardNumber.slice(-4);
  let approved;
  let baseDelayMs;

  if (ending === '0001') {
    approved = true;
    baseDelayMs = randomInt(2100, 4401);
  } else if (ending === '0002') {
    approved = false;
    baseDelayMs = randomInt(2100, 4401);
  } else if (ending === '0003') {
    approved = true;
    baseDelayMs = randomInt(31000, 38501);
  } else if (ending === '0004') {
    approved = false;
    baseDelayMs = randomInt(31000, 38501);
  } else {
    approved = false;
    baseDelayMs = randomInt(2100, 4401);
  }

  const effectiveScale = Number.isFinite(scale) ? scale : config.gatewayDelayScale;
  const delayMs = Math.max(0, Math.round(baseDelayMs * effectiveScale));

  return { approved, baseDelayMs, delayMs };
}
