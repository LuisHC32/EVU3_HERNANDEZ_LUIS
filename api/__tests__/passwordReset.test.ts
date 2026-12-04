import { Client } from 'pg';
import request from 'supertest';
import { app } from '../src/app';
import { migrate } from '../src/db/migrate';
import { pool } from '../src/db/pool';

const MESSAGE = 'Si el correo existe, se generó un código de recuperación.';
const RESET_ERROR = 'Código inválido o vencido.';

async function ensureTestDatabase(): Promise<void> {
  const url = new URL(process.env.DATABASE_URL as string);
  const dbName = url.pathname.replace(/^\//, '');
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error('Nombre de base de prueba inválido');
  }
  const admin = new URL(url.toString());
  admin.pathname = '/postgres';
  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    const found = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (found.rowCount === 0) {
      await client.query(`CREATE DATABASE "${dbName}"`);
    }
  } finally {
    await client.end();
  }
}

beforeAll(async () => {
  await ensureTestDatabase();
  await migrate();
});

afterAll(async () => {
  await pool.end();
});

async function registerUser(email: string): Promise<void> {
  const res = await request(app).post('/auth/register').send({
    nombre: 'Ana',
    email,
    password: 'secreto12',
  });
  if (res.status !== 201) throw new Error(`register respondió ${res.status}`);
}

async function requestCode(email: string): Promise<string> {
  const spy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
  try {
    const res = await request(app).post('/auth/forgot').send({ email });
    const line = spy.mock.calls
      .map((call) => String(call[0]))
      .find((entry) => entry.includes(email));
    const code = line?.match(/(\d{6})$/)?.[1];
    if (res.status !== 200 || !code) throw new Error(`sin código: ${res.status} ${line ?? ''}`);
    return code;
  } finally {
    spy.mockRestore();
  }
}

test('forgot responde 200 aunque el correo no exista', async () => {
  const res = await request(app).post('/auth/forgot').send({ email: 'nadie-reset@test.com' });
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ message: MESSAGE });
});

test('un código correcto cambia la clave y la anterior deja de servir', async () => {
  const email = 'reset-ok@test.com';
  await registerUser(email);
  const code = await requestCode(email);

  const reset = await request(app).post('/auth/reset').send({
    email,
    code,
    password: 'nueva1234',
  });
  expect(reset.status).toBe(200);

  const oldLogin = await request(app).post('/auth/login').send({ email, password: 'secreto12' });
  expect(oldLogin.status).toBe(401);

  const nextLogin = await request(app).post('/auth/login').send({ email, password: 'nueva1234' });
  expect(nextLogin.status).toBe(200);
  expect(nextLogin.body.token).toEqual(expect.any(String));
});

test('un código vencido o ya usado responde 400', async () => {
  const expiredEmail = 'reset-vencido@test.com';
  await registerUser(expiredEmail);
  const expiredCode = await requestCode(expiredEmail);
  await pool.query(
    `UPDATE password_resets
     SET expires_at = now() - interval '1 minute'
     WHERE user_id = (SELECT id FROM users WHERE email = $1)`,
    [expiredEmail],
  );
  const expired = await request(app).post('/auth/reset').send({
    email: expiredEmail,
    code: expiredCode,
    password: 'nueva1234',
  });
  expect(expired.status).toBe(400);
  expect(expired.body.error).toBe(RESET_ERROR);

  const usedEmail = 'reset-usado@test.com';
  await registerUser(usedEmail);
  const usedCode = await requestCode(usedEmail);
  const first = await request(app).post('/auth/reset').send({
    email: usedEmail,
    code: usedCode,
    password: 'nueva1234',
  });
  expect(first.status).toBe(200);
  const second = await request(app).post('/auth/reset').send({
    email: usedEmail,
    code: usedCode,
    password: 'otra12345',
  });
  expect(second.status).toBe(400);
  expect(second.body.error).toBe(RESET_ERROR);
});

test('cinco intentos fallidos invalidan el código', async () => {
  const email = 'reset-intentos@test.com';
  await registerUser(email);
  const code = await requestCode(email);
  const wrong = code === '000000' ? '111111' : '000000';
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const failed = await request(app).post('/auth/reset').send({
      email,
      code: wrong,
      password: 'nueva1234',
    });
    expect(failed.status).toBe(400);
    expect(failed.body.error).toBe(RESET_ERROR);
  }
  const after = await request(app).post('/auth/reset').send({
    email,
    code,
    password: 'nueva1234',
  });
  expect(after.status).toBe(400);
  expect(after.body.error).toBe(RESET_ERROR);
});
