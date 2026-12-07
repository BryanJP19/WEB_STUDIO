import bcrypt from 'bcryptjs';
import { unauthorized } from '../utils/errors.js';
import { findUserByEmail, getUser } from '../repositories/userRepo.js';
import { signToken } from '../middlewares/auth.js';

export async function login(email, password) {
  const user = await findUserByEmail(email);
  // Compara aunque el usuario no exista para no filtrar qué correos están registrados por el tiempo de respuesta.
  const ok = await bcrypt.compare(password, user?.password_hash ?? '$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv');
  if (!user || !ok || !user.active) throw unauthorized('Correo o contraseña incorrectos');
  const { password_hash, ...safe } = user; // eslint-disable-line no-unused-vars
  return { token: signToken(user), user: safe };
}

export const me = (id) => getUser(id);
export const hashPassword = (plain) => bcrypt.hash(plain, 10);
