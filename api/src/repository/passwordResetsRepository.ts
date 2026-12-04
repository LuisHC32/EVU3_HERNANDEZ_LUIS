import { pool } from '../db/pool';

export type ActiveReset = {
  id: number;
  codeHash: string;
  attempts: number;
};

type ResetRow = {
  id: number;
  code_hash: string;
  attempts: number;
};

export async function insertReset(userId: number, codeHash: string, expiresAt: Date): Promise<void> {
  await pool.query(
    `INSERT INTO password_resets (user_id, code_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [userId, codeHash, expiresAt],
  );
}

export async function listActiveResets(userId: number): Promise<ActiveReset[]> {
  const result = await pool.query<ResetRow>(
    `SELECT id, code_hash, attempts
     FROM password_resets
     WHERE user_id = $1 AND used = false AND attempts < 5 AND expires_at > now()
     ORDER BY created_at DESC`,
    [userId],
  );
  return result.rows.map((row) => ({
    id: Number(row.id),
    codeHash: row.code_hash,
    attempts: Number(row.attempts),
  }));
}

export async function registerFailedAttempt(id: number): Promise<void> {
  await pool.query(
    `UPDATE password_resets
     SET attempts = attempts + 1,
         used = attempts + 1 >= 5
     WHERE id = $1`,
    [id],
  );
}

export async function consumeReset(id: number, userId: number, passwordHash: string): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, userId]);
    await client.query('UPDATE password_resets SET used = true WHERE id = $1', [id]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
