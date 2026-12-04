import { pool } from '../db/pool';

export type User = {
  id: number;
  nombre: string;
  email: string;
};

export type UserWithHash = User & { passwordHash: string };

type UserRow = {
  id: number;
  nombre: string;
  email: string;
  password_hash?: string;
};

function toUser(row: UserRow): User {
  return { id: Number(row.id), nombre: row.nombre, email: row.email };
}

export async function createUser(nombre: string, email: string, passwordHash: string): Promise<User> {
  const result = await pool.query<UserRow>(
    `INSERT INTO users (nombre, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, nombre, email`,
    [nombre, email, passwordHash],
  );
  return toUser(result.rows[0]);
}

export async function findByEmail(email: string): Promise<UserWithHash | null> {
  const result = await pool.query<UserRow>(
    'SELECT id, nombre, email, password_hash FROM users WHERE email = $1',
    [email],
  );
  const row = result.rows[0];
  if (!row || typeof row.password_hash !== 'string') return null;
  return { ...toUser(row), passwordHash: row.password_hash };
}

export async function findById(id: number): Promise<User | null> {
  const result = await pool.query<UserRow>('SELECT id, nombre, email FROM users WHERE id = $1', [id]);
  const row = result.rows[0];
  return row ? toUser(row) : null;
}
