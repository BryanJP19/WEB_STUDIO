import { db } from '../db/index.js';

export const findUserByEmail = (email) =>
  db.one(
    `SELECT u.*, b.id AS barber_id FROM users u LEFT JOIN barbers b ON b.user_id = u.id
      WHERE LOWER(u.email) = LOWER(:email)`,
    { email },
  );
export const getUser = (id) =>
  db.one(
    `SELECT u.id, u.name, u.email, u.role, u.active, b.id AS barber_id
       FROM users u LEFT JOIN barbers b ON b.user_id = u.id WHERE u.id = :id`,
    { id },
  );
export const createUser = (row, exec = db) => exec.insert('users', row);
export const updateUser = (id, patch, exec = db) => exec.update('users', id, patch);
