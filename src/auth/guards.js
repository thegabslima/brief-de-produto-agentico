import { page } from '../web/layout.js';

function loginRedirect(req, res) {
  res.redirect(302, `/login?next=${encodeURIComponent(req.originalUrl)}`);
}

function forbidden(req, res, message) {
  res.status(403).send(page({ title: 'Acesso negado', user: req.user, body: `<h1>Acesso negado</h1><p>${message}</p>` }));
}

/** Área de organizador (R13): visitante vai ao login; participante recebe 403. */
export function requireOrganizer(req, res, next) {
  if (!req.user) return loginRedirect(req, res);
  if (req.user.role !== 'organizer') return forbidden(req, res, 'Acesso restrito a organizadores.');
  next();
}

export function requireParticipant(req, res, next) {
  if (!req.user) return loginRedirect(req, res);
  if (req.user.role !== 'participant') return forbidden(req, res, 'Acesso restrito a participantes.');
  next();
}
