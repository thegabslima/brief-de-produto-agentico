import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, agent, login, signup, rand, SEED } from './helpers.js';
import { seed } from '../src/db/seed.js';

let app;
before(async () => { app = await startApp(); });
after(async () => { await app.close(); });

test('health responde ok', async () => {
  const res = await agent(app.base).get('/health');
  assert.equal(res.status, 200);
  assert.deepEqual(JSON.parse(res.text), { ok: true });
});

test('seed é idempotente e as três contas entram', async () => {
  await seed();
  await seed();
  for (const acc of Object.values(SEED)) {
    const a = await login(app.base, acc);
    assert.ok(a.cookie.startsWith('sid='));
  }
});

test('cadastro de participante, sessão e logout', async () => {
  const email = `${rand('ana')}@example.com`;
  const a = await signup(app.base, { name: 'Ana Teste', email });
  const home = await a.get('/');
  assert.match(home.text, /Ana Teste/);
  const out = await a.post('/logout', {});
  assert.equal(out.status, 302);
  const after = await a.get('/');
  assert.doesNotMatch(after.text, /Ana Teste/);
  // participante entra de novo com a senha cadastrada
  await login(app.base, { email, password: 'segredo1' });
});

test('cadastro rejeita e-mail duplicado e dados inválidos', async () => {
  const email = `${rand('dup')}@example.com`;
  await signup(app.base, { email });
  const dup = await agent(app.base).post('/signup', { name: 'X', email, password: 'segredo1' });
  assert.equal(dup.status, 422);
  assert.match(dup.text, /E-mail já cadastrado/);
  const bad = await agent(app.base).post('/signup', { name: '', email: 'nao-e-email', password: '123' });
  assert.equal(bad.status, 422);
  assert.match(bad.text, /pelo menos 6 caracteres/);
});

test('cadastro não permite virar organizador', async () => {
  const a = await signup(app.base, {});
  const res = await a.get('/organizer');
  assert.equal(res.status, 403);
});

test('login inválido é recusado', async () => {
  const res = await agent(app.base).post('/login', { email: SEED.orgA.email, password: 'errada' });
  assert.equal(res.status, 401);
});

test('R13: visitante vai ao login e participante recebe 403 na área de organizador', async () => {
  const visitor = await agent(app.base).get('/organizer');
  assert.equal(visitor.status, 302);
  assert.match(visitor.location, /^\/login/);
  const p = await login(app.base, SEED.participant);
  const res = await p.get('/organizer');
  assert.equal(res.status, 403);
  assert.match(res.text, /Acesso restrito a organizadores/);
  const org = await login(app.base, SEED.orgA);
  assert.equal((await org.get('/organizer')).status, 200);
});
