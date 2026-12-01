import bcrypt from 'bcryptjs';
import { query } from './pool.js';

export const SEED_PASSWORD = 'catraca123';
export const SEED_USERS = [
  { name: 'Organizadora A', email: 'org.a@catraca.dev', role: 'organizer' },
  { name: 'Organizador B', email: 'org.b@catraca.dev', role: 'organizer' },
  { name: 'Participante Seed', email: 'participante@catraca.dev', role: 'participant' },
];

/** Idempotente: pode rodar a cada subida; restaura nome, papel e senha das contas da seed. */
export async function seed() {
  const hash = await bcrypt.hash(SEED_PASSWORD, 10);
  for (const u of SEED_USERS) {
    await query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash, role = EXCLUDED.role`,
      [u.name, u.email, hash, u.role],
    );
  }
}
