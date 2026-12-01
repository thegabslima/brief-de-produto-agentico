import express from 'express';
import { sessionMiddleware } from './auth/session.js';
import { authRouter } from './auth/routes.js';
import { requireOrganizer } from './auth/guards.js';
import { page, esc } from './web/layout.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/health', (req, res) => res.json({ ok: true }));

  app.use(express.urlencoded({ extended: false }));
  app.use(sessionMiddleware);

  app.use(authRouter);

  app.get('/', (req, res) => {
    res.send(page({ title: 'Catraca', user: req.user, body: '<h1>Catraca</h1><p>Ingressos para eventos pequenos.</p>' }));
  });

  app.get('/organizer', requireOrganizer, (req, res) => {
    res.send(page({ title: 'Área do organizador', user: req.user, body: `<h1>Área do organizador</h1><p>Olá, ${esc(req.user.name)}.</p>` }));
  });

  app.use((req, res) => {
    res.status(404).send(page({ title: 'Não encontrado', user: req.user, body: '<h1>Página não encontrada</h1>' }));
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).send(page({ title: 'Erro', user: req.user, body: '<h1>Erro interno</h1>' }));
  });

  return app;
}
