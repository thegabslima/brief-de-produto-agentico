import { config } from '../config.js';

const pad = (n) => String(n).padStart(2, '0');

/** 35000 → "R$ 350,00"; 123450 → "R$ 1.234,50" */
export function formatBRL(cents) {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const reais = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${neg ? '-' : ''}R$ ${reais},${pad(abs % 100)}`;
}

/** Desloca a data para o fuso do produto e devolve os campos em UTC "local". */
function shifted(date) {
  return new Date(new Date(date).getTime() + config.tzOffsetMinutes * 60000);
}

function offsetString() {
  const m = config.tzOffsetMinutes;
  const sign = m < 0 ? '-' : '+';
  const a = Math.abs(m);
  return `${sign}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
}

/** "05/12/2026 21:00" no fuso do produto. */
export function formatDateTime(date) {
  const d = shifted(date);
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** "2026-12-05T21:00:00-03:00" */
export function toIsoOffset(date) {
  const d = shifted(date);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}${offsetString()}`;
}

/** Valor para <input type="datetime-local">: "2026-12-05T21:00" */
export function toDatetimeLocal(date) {
  return toIsoOffset(date).slice(0, 16);
}

/** "2026-12-05T21:00" (hora do produto) → Date. Retorna null se inválido. */
export function parseDatetimeLocal(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(value || '').trim());
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m.map((x) => (x === undefined ? undefined : Number(x)));
  const utc = Date.UTC(y, mo - 1, d, h, mi, s || 0) - config.tzOffsetMinutes * 60000;
  const date = new Date(utc);
  // rejeita datas como 2026-02-31
  const back = shifted(date);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return date;
}

/** "100", "100,00", "100.00", "1.234,50", "R$ 150,00" → centavos (inteiro) ou null. */
export function parseBRL(value) {
  let s = String(value ?? '').replace(/R\$/i, '').replace(/\s/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}
