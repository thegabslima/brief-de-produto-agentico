import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db/pool.js';
import { startSession, endSession } from './session.js';
import { page, esc, errorList } from '../web/layout.js';

export const authRouter = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function safeNext(next, fallback) {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}

function homeFor(user) {
  return user.role === 'organizer' ? '/organizer' : '/';
}

function signupForm({ errors = [], values = {} } = {}) {
  return `<h1>Criar conta</h1>${errorList(errors)}
  <form method="post" action="/signup">
    <label>Nome <input name="name" value="${esc(values.name || '')}" required></label>
    <label>E-mail <input name="email" type="email" value="${esc(values.email || '')}" required></label>
    <label>Senha <input name="password" type="password" minlength="6" required></label>
    <button type="submit">Criar conta</button>
  </form>
  <p>Já tem conta? <a href="/login">Entrar</a></p>`;
}

function loginForm({ errors = [], email = '', next = '' } = {}) {
  return `<h1>Entrar</h1>${errorList(errors)}
  <form method="post" action="/login">
    <input type="hidden" name="next" value="${esc(next)}">
    <label>E-mail <input name="email" type="email" value="${esc(email)}" required></label>
    <label>Senha <input name="password" type="password" required></label>
    <button type="submit">Entrar</button>
  </form>
  <p>Não tem conta? <a href="/signup">Criar conta de participante</a></p>`;
}

authRouter.get('/signup', (req, res) => {
  res.send(page({ title: 'Criar conta', user: req.user, body: signupForm() }));
});

authRouter.post('/signup', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const errors = [];
    if (!name) errors.push('Informe o nome.');
    if (!EMAIL_RE.test(email)) errors.push('Informe um e-mail válido.');
    if (password.length < 6) errors.push('A senha precisa ter pelo menos 6 caracteres.');
    if (!errors.length) {
      const exists = await query('SELECT 1 FROM users WHERE email = $1', [email]);
      if (exists.rowCount) errors.push('E-mail já cadastrado.');
    }
    if (errors.length) {
      return res.status(422).send(page({ title: 'Criar conta', user: req.user, body: signupForm({ errors, values: { name, email } }) }));
    }
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'participant')
       ON CONFLICT (email) DO NOTHING RETURNING id`,
      [name, email, hash],
    );
    if (!rows[0]) {
      return res.status(422).send(page({ title: 'Criar conta', user: req.user, body: signupForm({ errors: ['E-mail já cadastrado.'], values: { name, email } }) }));
    }
    await startSession(res, rows[0].id);
    res.redirect(302, '/');
  } catch (err) {
    next(err);
  }
});

authRouter.get('/login', (req, res) => {
  res.send(page({ title: 'Entrar', user: req.user, body: loginForm({ next: req.query.next || '' }) }));
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const { rows } = await query('SELECT id, role, password_hash FROM users WHERE email = $1', [email]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).send(page({ title: 'Entrar', user: req.user, body: loginForm({ errors: ['E-mail ou senha inválidos.'], email, next: req.body.next }) }));
    }
    await startSession(res, user.id);
    res.redirect(302, safeNext(req.body.next, homeFor(user)));
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    await endSession(req, res);
    res.redirect(302, '/');
  } catch (err) {
    next(err);
  }
});
