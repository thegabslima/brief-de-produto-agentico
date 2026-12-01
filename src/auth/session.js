import { randomBytes } from 'node:crypto';
import { query } from '../db/pool.js';

export const COOKIE = 'sid';

export function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

/** Carrega req.user a partir do cookie de sessão. */
export async function sessionMiddleware(req, res, next) {
  try {
    const sid = parseCookies(req.headers.cookie)[COOKIE];
    req.user = null;
    if (sid) {
      const { rows } = await query(
        `SELECT u.id, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = $1`,
        [sid],
      );
      req.user = rows[0] || null;
      req.sessionId = rows[0] ? sid : null;
    }
    next();
  } catch (err) {
    next(err);
  }
}

export async function startSession(res, userId) {
  const sid = randomBytes(32).toString('hex');
  await query('INSERT INTO sessions (id, user_id) VALUES ($1, $2)', [sid, userId]);
  res.setHeader('Set-Cookie', `${COOKIE}=${sid}; Path=/; HttpOnly; SameSite=Lax`);
}

export async function endSession(req, res) {
  if (req.sessionId) await query('DELETE FROM sessions WHERE id = $1', [req.sessionId]);
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}
