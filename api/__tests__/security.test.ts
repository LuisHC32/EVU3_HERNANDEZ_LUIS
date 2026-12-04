import express from 'express';
import jwt from 'jsonwebtoken';
import { Client } from 'pg';
import request from 'supertest';
import { app } from '../src/app';
import { assertConfig } from '../src/config';
import { migrate } from '../src/db/migrate';
import { pool } from '../src/db/pool';
import { createAuthRateLimiter } from '../src/middleware/rateLimit';
import * as tasksRepository from '../src/repository/tasksRepository';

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

beforeEach(async () => {
  await pool.query('DELETE FROM password_resets');
  await pool.query('DELETE FROM tasks');
  await pool.query('DELETE FROM users');
});

async function registerUser(
  email: string,
  nombre = 'Ana',
  password = 'secreto12',
): Promise<{ token: string; id: number }> {
  const res = await request(app).post('/auth/register').send({ nombre, email, password });
  if (res.status !== 201) {
    throw new Error(`register respondió ${res.status}`);
  }
  return { token: res.body.token as string, id: res.body.user.id as number };
}

async function requestResetCode(email: string): Promise<{ status: number; body: unknown; code?: string }> {
  const spy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
  try {
    const res = await request(app).post('/auth/forgot').send({ email });
    const line = spy.mock.calls
      .map((call) => String(call[0]))
      .find((entry) => entry.includes(email));
    const code = line?.match(/(\d{6})$/)?.[1];
    return { status: res.status, body: res.body, code };
  } finally {
    spy.mockRestore();
  }
}

describe('Autenticación JWT', () => {
  test('GET /auth/me y PATCH /tasks/1 sin token responden 401 con Autenticación requerida.', async () => {
    const me = await request(app).get('/auth/me');
    expect(me.status).toBe(401);
    expect(me.body).toEqual({ error: 'Autenticación requerida.' });

    const patch = await request(app).patch('/tasks/1').send({ completada: true });
    expect(patch.status).toBe(401);
    expect(patch.body).toEqual({ error: 'Autenticación requerida.' });
  });

  test('tokens malformados o header sin Bearer responden 401', async () => {
    const headers = ['Bearer not-a-jwt', 'Bearer a.b', 'Basic dXNlcjpwYXNz', 'solo-un-token'];
    for (const value of headers) {
      const res = await request(app).get('/auth/me').set('Authorization', value);
      expect(res.status).toBe(401);
    }
  });

  test('token vencido responde 401', async () => {
    const user = await registerUser('expired@test.com');
    const expired = jwt.sign(
      { sub: user.id, exp: Math.floor(Date.now() / 1000) - 60 },
      process.env.JWT_SECRET as string,
      { algorithm: 'HS256' },
    );

    const res = await request(app).get('/auth/me').set('Authorization', `Bearer ${expired}`);
    expect(res.status).toBe(401);
  });

  test('token firmado con otro secreto responde 401', async () => {
    const user = await registerUser('other-secret@test.com');
    const forged = jwt.sign(
      { sub: user.id },
      'otro-secreto-completamente-distinto-de-al-menos-32-chars',
      { algorithm: 'HS256', expiresIn: '1h' },
    );

    const res = await request(app).get('/auth/me').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });

  test('token con alg: none y sub de un usuario real responde 401 y no autentica', async () => {
    const user = await registerUser('alg-none@test.com');
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }),
    ).toString('base64url');
    const unsigned = `${header}.${payload}.`;

    const res = await request(app).get('/auth/me').set('Authorization', `Bearer ${unsigned}`);
    expect(res.status).toBe(401);
  });
});

describe('Validación, photoUri y mass assignment', () => {
  test('POST /tasks rechaza título vacío o mayor a 120 caracteres con 400', async () => {
    const user = await registerUser('titulo@test.com');

    const empty = await request(app)
      .post('/tasks')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ titulo: '   ' });
    expect(empty.status).toBe(400);

    const long = await request(app)
      .post('/tasks')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ titulo: 'a'.repeat(121) });
    expect(long.status).toBe(400);
  });

  test('POST /tasks rechaza tipos incorrectos con 400', async () => {
    const user = await registerUser('tipos@test.com');

    const payloads = [
      { titulo: 1 },
      { titulo: 'Válida', completada: 'sí' },
      { titulo: 'Válida', descripcion: 3 },
    ];
    for (const body of payloads) {
      const res = await request(app)
        .post('/tasks')
        .set('Authorization', `Bearer ${user.token}`)
        .send(body);
      expect(res.status).toBe(400);
    }
  });

  test('POST /tasks ignora user_id ajeno en el cuerpo y asigna la tarea al usuario del token', async () => {
    const owner = await registerUser('owner@test.com', 'Owner');
    const other = await registerUser('other@test.com', 'Other');

    const created = await request(app)
      .post('/tasks')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ titulo: 'Propia', user_id: other.id, userId: other.id });
    expect(created.status).toBe(201);

    const otherList = await request(app)
      .get('/tasks')
      .set('Authorization', `Bearer ${other.token}`);
    expect(otherList.status).toBe(200);
    expect(otherList.body).toEqual([]);

    const otherGet = await request(app)
      .get(`/tasks/${created.body.id}`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(otherGet.status).toBe(404);

    const ownerList = await request(app)
      .get('/tasks')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownerList.status).toBe(200);
    expect(ownerList.body).toHaveLength(1);
    expect(ownerList.body[0].id).toBe(created.body.id);
  });

  test('photoUri en formato data: o mayor a 2048 caracteres se rechaza en POST, PUT y PATCH', async () => {
    const user = await registerUser('photo@test.com');
    const auth = `Bearer ${user.token}`;
    const dataUri = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA';
    const tooLong = `file:///${'x'.repeat(2050)}.jpg`;

    const postData = await request(app)
      .post('/tasks')
      .set('Authorization', auth)
      .send({ titulo: 'Foto', photoUri: dataUri });
    expect(postData.status).toBe(400);

    const postLong = await request(app)
      .post('/tasks')
      .set('Authorization', auth)
      .send({ titulo: 'Foto', photoUri: tooLong });
    expect(postLong.status).toBe(400);

    const created = await request(app)
      .post('/tasks')
      .set('Authorization', auth)
      .send({ titulo: 'Foto válida', photoUri: 'file:///foto.jpg' });
    expect(created.status).toBe(201);

    const putData = await request(app)
      .put(`/tasks/${created.body.id}`)
      .set('Authorization', auth)
      .send({ titulo: 'Foto', photoUri: 'DATA:image/jpeg;base64,abc' });
    expect(putData.status).toBe(400);

    const putLong = await request(app)
      .put(`/tasks/${created.body.id}`)
      .set('Authorization', auth)
      .send({ titulo: 'Foto', photoUri: tooLong });
    expect(putLong.status).toBe(400);

    const patchData = await request(app)
      .patch(`/tasks/${created.body.id}`)
      .set('Authorization', auth)
      .send({ photoUri: dataUri });
    expect(patchData.status).toBe(400);

    const patchLong = await request(app)
      .patch(`/tasks/${created.body.id}`)
      .set('Authorization', auth)
      .send({ photoUri: tooLong });
    expect(patchLong.status).toBe(400);
  });
});

describe('Inyección SQL', () => {
  test('payloads de inyección SQL en título, email y parámetro :id no rompen la API ni borran tablas', async () => {
    const user = await registerUser('sqli@test.com');
    const auth = `Bearer ${user.token}`;
    const sqliPayloads = ["' OR 1=1 --", '"; DROP TABLE tasks; --'];

    for (const payload of sqliPayloads) {
      const created = await request(app)
        .post('/tasks')
        .set('Authorization', auth)
        .send({ titulo: payload });
      expect(created.status).toBe(201);
      expect(created.body.titulo).toBe(payload);

      const badId = await request(app)
        .get(`/tasks/${encodeURIComponent(payload)}`)
        .set('Authorization', auth);
      expect(badId.status).toBe(400);

      const login = await request(app)
        .post('/auth/login')
        .send({ email: payload, password: 'cualquiera' });
      expect(login.status).toBe(401);

      const forgot = await request(app).post('/auth/forgot').send({ email: payload });
      expect(forgot.status).toBe(200);
    }

    const list = await request(app).get('/tasks').set('Authorization', auth);
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(sqliPayloads.length);
  });
});

describe('Password reset y fuga de campos sensibles', () => {
  test('POST /auth/forgot responde igual para correo existente e inexistente (sin enumeración)', async () => {
    await registerUser('existe@test.com');

    const existing = await requestResetCode('existe@test.com');
    const missing = await requestResetCode('no-existe@test.com');

    expect(existing.status).toBe(200);
    expect(missing.status).toBe(200);
    expect(existing.body).toEqual(missing.body);
  });

  test('contraseña menor a 8 caracteres en register y reset responde 400 y no cambia la clave', async () => {
    const shortReg = await request(app).post('/auth/register').send({
      nombre: 'Corto',
      email: 'corto@test.com',
      password: '1234567',
    });
    expect(shortReg.status).toBe(400);

    await registerUser('reset-corto@test.com', 'Ana', 'secreto12');
    const forgot = await requestResetCode('reset-corto@test.com');
    expect(forgot.code).toMatch(/^\d{6}$/);

    const shortReset = await request(app).post('/auth/reset').send({
      email: 'reset-corto@test.com',
      code: forgot.code,
      password: 'corta',
    });
    expect(shortReset.status).toBe(400);

    const stillWorks = await request(app)
      .post('/auth/login')
      .send({ email: 'reset-corto@test.com', password: 'secreto12' });
    expect(stillWorks.status).toBe(200);
  });

  test('ninguna respuesta de login, me, forgot ni reset expone password_hash, code ni code_hash', async () => {
    await registerUser('noleak@test.com', 'Ana', 'secreto12');

    const login = await request(app)
      .post('/auth/login')
      .send({ email: 'noleak@test.com', password: 'secreto12' });
    expect(login.status).toBe(200);

    const me = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${login.body.token as string}`);
    expect(me.status).toBe(200);

    const forgot = await requestResetCode('noleak@test.com');
    expect(forgot.status).toBe(200);
    expect(forgot.code).toMatch(/^\d{6}$/);

    const reset = await request(app).post('/auth/reset').send({
      email: 'noleak@test.com',
      code: forgot.code,
      password: 'nueva-clave-123',
    });
    expect(reset.status).toBe(200);

    for (const body of [login.body, me.body, forgot.body, reset.body]) {
      const serialized = JSON.stringify(body);
      expect(serialized).not.toContain('password_hash');
      expect(serialized).not.toContain('passwordHash');
      expect(serialized).not.toContain('code_hash');
      expect(serialized).not.toContain('codeHash');
      expect(serialized).not.toContain(forgot.code as string);
      expect(body).not.toHaveProperty('code');
    }
  });

  test('en NODE_ENV=production POST /auth/forgot no imprime el código en consola', async () => {
    await registerUser('prod-forgot@test.com');
    const prevEnv = process.env.NODE_ENV;
    const spy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      process.env.NODE_ENV = 'production';
      const res = await request(app).post('/auth/forgot').send({ email: 'prod-forgot@test.com' });
      expect(res.status).toBe(200);
      expect(spy).not.toHaveBeenCalled();
    } finally {
      process.env.NODE_ENV = prevEnv;
      spy.mockRestore();
    }
  });
});

describe('Errores, plataforma y configuración', () => {
  test('error 500 responde JSON genérico sin stack ni rutas de archivo', async () => {
    const user = await registerUser('err500@test.com');
    const listSpy = jest
      .spyOn(tasksRepository, 'list')
      .mockRejectedValueOnce(new Error('fallo interno en /api/src/repository/tasksRepository.ts'));
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const res = await request(app)
        .get('/tasks')
        .set('Authorization', `Bearer ${user.token}`);
      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: 'Error interno del servidor' });
      const text = JSON.stringify(res.body);
      expect(text).not.toContain('stack');
      expect(text).not.toContain('at ');
      expect(text).not.toContain('tasksRepository');
    } finally {
      listSpy.mockRestore();
      errorSpy.mockRestore();
    }
  });

  test('GET /health incluye cabeceras de Helmet (X-Content-Type-Options: nosniff)', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  test('CORS refleja únicamente orígenes permitidos y omite orígenes no permitidos', async () => {
    const allowed = await request(app).get('/health').set('Origin', 'http://localhost:8081');
    expect(allowed.status).toBe(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:8081');

    const denied = await request(app).get('/health').set('Origin', 'https://evil.example');
    expect(denied.status).toBe(200);
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('cuerpo mayor a 50 kb responde 413', async () => {
    const user = await registerUser('payload@test.com');
    const largeDescription = 'x'.repeat(60 * 1024);

    const res = await request(app)
      .post('/tasks')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ titulo: 'Grande', descripcion: largeDescription });
    expect(res.status).toBe(413);
    expect(typeof res.body.error).toBe('string');
  });

  test('rate limit responde 429 al superar el máximo configurado', async () => {
    const mini = express();
    mini.use(express.json());
    mini.post('/auth/login', createAuthRateLimiter(3), (_req, res) => {
      res.status(401).json({ error: 'Email o contraseña incorrectos' });
    });

    for (let i = 0; i < 3; i += 1) {
      const attempt = await request(mini)
        .post('/auth/login')
        .send({ email: 'a@test.com', password: 'mal' });
      expect(attempt.status).toBe(401);
    }

    const blocked = await request(mini)
      .post('/auth/login')
      .send({ email: 'a@test.com', password: 'mal' });
    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({ error: 'Demasiados intentos. Prueba más tarde.' });
  });

  test('assertConfig lanza si JWT_SECRET falta, es corto, es el placeholder o falta CORS_ORIGIN en producción', () => {
    expect(() => assertConfig({} as NodeJS.ProcessEnv)).toThrow(/JWT_SECRET/i);
    expect(() => assertConfig({ JWT_SECRET: 'corto-123' } as NodeJS.ProcessEnv)).toThrow(/32/);
    expect(() =>
      assertConfig({
        JWT_SECRET: 'cambia-esto-por-un-secreto-de-al-menos-32-caracteres',
      } as NodeJS.ProcessEnv),
    ).toThrow(/ejemplo/i);
    expect(() =>
      assertConfig({
        NODE_ENV: 'production',
        JWT_SECRET: 'secreto-real-de-produccion-con-mas-de-32-caracteres',
      } as NodeJS.ProcessEnv),
    ).toThrow(/CORS_ORIGIN/i);
    expect(() =>
      assertConfig({
        NODE_ENV: 'production',
        JWT_SECRET: 'secreto-real-de-produccion-con-mas-de-32-caracteres',
        CORS_ORIGIN: '*',
      } as NodeJS.ProcessEnv),
    ).toThrow(/CORS_ORIGIN/i);
    expect(() =>
      assertConfig({
        NODE_ENV: 'production',
        JWT_SECRET: 'secreto-real-de-produccion-con-mas-de-32-caracteres',
        CORS_ORIGIN: 'https://app.example.com',
      } as NodeJS.ProcessEnv),
    ).not.toThrow();
  });
});
