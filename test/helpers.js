// Utilitários de teste: sobem o app em porta aleatória contra o banco de teste.
import { randomBytes } from 'node:crypto';
import { migrate } from '../src/db/migrate.js';
import { seed } from '../src/db/seed.js';
import { pool, query } from '../src/db/pool.js';
import { createApp } from '../src/app.js';
import { startBackground, stopBackground } from '../src/background.js';

export const SEED = {
  orgA: { email: 'org.a@catraca.dev', password: 'catraca123' },
  orgB: { email: 'org.b@catraca.dev', password: 'catraca123' },
  participant: { email: 'participante@catraca.dev', password: 'catraca123' },
};

export async function startApp() {
  await migrate();
  await seed();
  startBackground();
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    async close() {
      stopBackground();
      await new Promise((r) => server.close(r));
      await pool.end();
    },
  };
}

export function rand(prefix = '') {
  return prefix + randomBytes(4).toString('hex');
}

/** Cliente HTTP com cookie jar simples; não segue redirecionamentos. */
export function agent(base) {
  let cookie = '';
  async function request(method, path, { form, json, headers = {} } = {}) {
    const h = { ...headers };
    if (cookie) h.cookie = cookie;
    let body;
    if (form) {
      h['content-type'] = 'application/x-www-form-urlencoded';
      body = new URLSearchParams(form).toString();
    } else if (json !== undefined) {
      h['content-type'] = 'application/json';
      body = typeof json === 'string' ? json : JSON.stringify(json);
    }
    const res = await fetch(base + path, { method, headers: h, body, redirect: 'manual' });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const [pair] = setCookie.split(';');
      cookie = pair.endsWith('=') ? '' : pair;
    }
    const text = await res.text();
    return { status: res.status, headers: res.headers, text, location: res.headers.get('location') };
  }
  return {
    get: (path, opts) => request('GET', path, opts),
    post: (path, form, opts = {}) => request('POST', path, { ...opts, form }),
    request,
    get cookie() { return cookie; },
  };
}

export async function login(base, { email, password }) {
  const a = agent(base);
  const res = await a.post('/login', { email, password });
  if (res.status !== 302) throw new Error(`login falhou para ${email}: ${res.status}`);
  return a;
}

export async function signup(base, { name = 'Pessoa Teste', email = `${rand('p')}@example.com`, password = 'segredo1' } = {}) {
  const a = agent(base);
  const res = await a.post('/signup', { name, email, password });
  if (res.status !== 302) throw new Error(`signup falhou: ${res.status} ${res.text}`);
  return Object.assign(a, { email, name });
}

export async function userId(email) {
  const { rows } = await query('SELECT id FROM users WHERE email = $1', [email]);
  return rows[0]?.id;
}

/** Data futura no formato datetime-local, N dias à frente. */
export function futureLocal(days = 30) {
  const d = new Date(Date.now() + days * 86400000 - 3 * 3600000);
  return d.toISOString().slice(0, 16);
}

export function pastLocal(days = 1) {
  const d = new Date(Date.now() - days * 86400000 - 3 * 3600000);
  return d.toISOString().slice(0, 16);
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Espera até fn() retornar truthy (ou estoura timeout). */
export async function waitFor(fn, { timeout = 5000, interval = 50 } = {}) {
  const end = Date.now() + timeout;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error('waitFor: timeout');
    await sleep(interval);
  }
}
