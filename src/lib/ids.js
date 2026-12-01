import { randomInt } from 'node:crypto';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

function randomId(prefix, length = 10) {
  let out = prefix;
  for (let i = 0; i < length; i += 1) {
    out += ALPHABET[randomInt(ALPHABET.length)];
  }
  return out;
}

export function newEventId() {
  return randomId('evt_', 10);
}

export function newTicketId() {
  return randomId('tkt_', 10);
}
