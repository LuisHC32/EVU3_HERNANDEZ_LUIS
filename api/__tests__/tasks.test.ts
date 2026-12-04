import request from 'supertest';
import { Client } from 'pg';
import { app } from '../src/app';
import { pool } from '../src/db/pool';
import { migrate } from '../src/db/migrate';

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

let token = '';

async function registerToken(email: string, nombre = 'Ana'): Promise<string> {
  const res = await request(app).post('/auth/register').send({
    nombre,
    email,
    password: 'secreto12',
  });
  if (res.status !== 201) {
    throw new Error(`register respondió ${res.status}`);
  }
  return res.body.token as string;
}

function client(value = token) {
  const auth = `Bearer ${value}`;
  const http = request(app);
  return {
    get: (url: string) => http.get(url).set('Authorization', auth),
    post: (url: string) => http.post(url).set('Authorization', auth),
    put: (url: string) => http.put(url).set('Authorization', auth),
    patch: (url: string) => http.patch(url).set('Authorization', auth),
    delete: (url: string) => http.delete(url).set('Authorization', auth),
  };
}

beforeEach(async () => {
  await pool.query('DELETE FROM tasks');
  await pool.query('DELETE FROM users');
  token = await registerToken('ana@test.com');
});

afterAll(async () => {
  await pool.end();
});

test('GET /tasks devuelve 200 y un arreglo', async () => {
  const res = await client().get('/tasks');
  expect(res.status).toBe(200);
  expect(Array.isArray(res.body)).toBe(true);
});

test('POST /tasks devuelve 201 y asigna id, createdAt y updatedAt', async () => {
  const res = await client()
    .post('/tasks')
    .send({ titulo: 'Comprar pan', descripcion: 'Integral' });

  expect(res.status).toBe(201);
  expect(typeof res.body.id).toBe('number');
  expect(res.body.titulo).toBe('Comprar pan');
  expect(res.body.descripcion).toBe('Integral');
  expect(res.body.completada).toBe(false);
  expect(Number.isNaN(Date.parse(res.body.createdAt))).toBe(false);
  expect(Number.isNaN(Date.parse(res.body.updatedAt))).toBe(false);
  expect(res.body).not.toHaveProperty('photoUri');
  expect(res.body).not.toHaveProperty('location');
});

test('POST /tasks sin titulo devuelve 400 con error', async () => {
  const res = await client().post('/tasks').send({ descripcion: 'sin titulo' });
  expect(res.status).toBe(400);
  expect(typeof res.body.error).toBe('string');
  expect(res.body.error.toLowerCase()).toContain('título');
});

test('GET /tasks/:id devuelve la tarea o 404', async () => {
  const created = await client().post('/tasks').send({ titulo: 'Una' });
  const ok = await client().get(`/tasks/${created.body.id}`);
  expect(ok.status).toBe(200);
  expect(ok.body.id).toBe(created.body.id);
  expect(ok.body.titulo).toBe('Una');

  const missing = await client().get('/tasks/999999');
  expect(missing.status).toBe(404);
  expect(missing.body.error.toLowerCase()).toContain('no encontr');
});

test('PUT y PATCH cambian los campos y updatedAt', async () => {
  const created = await client().post('/tasks').send({ titulo: 'Antes' });
  await new Promise((resolve) => setTimeout(resolve, 20));

  const put = await client().put(`/tasks/${created.body.id}`).send({
    titulo: 'Despues',
    descripcion: 'nota',
    completada: true,
  });
  expect(put.status).toBe(200);
  expect(put.body.titulo).toBe('Despues');
  expect(put.body.descripcion).toBe('nota');
  expect(put.body.completada).toBe(true);
  expect(put.body.updatedAt).not.toBe(created.body.updatedAt);

  await new Promise((resolve) => setTimeout(resolve, 20));
  const patch = await client()
    .patch(`/tasks/${created.body.id}`)
    .send({ completada: false });
  expect(patch.status).toBe(200);
  expect(patch.body.completada).toBe(false);
  expect(patch.body.titulo).toBe('Despues');
  expect(patch.body.updatedAt).not.toBe(put.body.updatedAt);
});

test('DELETE /tasks/:id devuelve 204 y la tarea ya no aparece', async () => {
  const created = await client().post('/tasks').send({ titulo: 'Borrar' });
  const del = await client().delete(`/tasks/${created.body.id}`);
  expect(del.status).toBe(204);

  const gone = await client().get(`/tasks/${created.body.id}`);
  expect(gone.status).toBe(404);
  const list = await client().get('/tasks');
  expect(list.body).toEqual([]);
});

test('GET /tasks?completada=true devuelve solo las completadas', async () => {
  await client().post('/tasks').send({ titulo: 'Abierta' });
  await client().post('/tasks').send({ titulo: 'Cerrada', completada: true });

  const res = await client().get('/tasks').query({ completada: 'true' });
  expect(res.status).toBe(200);
  expect(res.body).toHaveLength(1);
  expect(res.body[0].titulo).toBe('Cerrada');
  expect(res.body[0].completada).toBe(true);
});

test('POST guarda photoUri y location y los devuelve juntos', async () => {
  const res = await client().post('/tasks').send({
    titulo: 'Foto',
    photoUri: 'file:///foto.jpg',
    location: { latitude: -33.5, longitude: -70.5, address: 'Santiago' },
  });

  expect(res.status).toBe(201);
  expect(res.body.photoUri).toBe('file:///foto.jpg');
  expect(res.body.location).toEqual({
    latitude: -33.5,
    longitude: -70.5,
    address: 'Santiago',
  });
});

test('POST /auth/register devuelve token y usuario sin password_hash', async () => {
  const res = await request(app).post('/auth/register').send({
    nombre: 'Luis',
    email: 'Luis@Test.com',
    password: 'secreto12',
  });

  expect(res.status).toBe(201);
  expect(typeof res.body.token).toBe('string');
  expect(res.body.user).toEqual({
    id: expect.any(Number),
    nombre: 'Luis',
    email: 'luis@test.com',
  });
  expect(JSON.stringify(res.body)).not.toContain('password_hash');
  expect(JSON.stringify(res.body)).not.toContain('secreto12');
});

test('un email duplicado responde 409', async () => {
  const res = await request(app).post('/auth/register').send({
    nombre: 'Ana',
    email: 'ana@test.com',
    password: 'secreto12',
  });
  expect(res.status).toBe(409);
  expect(res.body.error).toBe('El email ya está registrado');
});

test('login con contraseña incorrecta o email desconocido responde 401', async () => {
  const wrong = await request(app).post('/auth/login').send({
    email: 'ana@test.com',
    password: 'otra-clave',
  });
  const missing = await request(app).post('/auth/login').send({
    email: 'nadie@test.com',
    password: 'secreto12',
  });
  expect(wrong.status).toBe(401);
  expect(missing.status).toBe(401);
  expect(wrong.body.error).toBe('Email o contraseña incorrectos');
  expect(missing.body.error).toBe('Email o contraseña incorrectos');
});

test('GET /tasks sin token responde 401', async () => {
  const res = await request(app).get('/tasks');
  expect(res.status).toBe(401);
  expect(res.body.error).toBe('Autenticación requerida.');
});

test('un usuario no ve, edita ni borra las tareas de otro', async () => {
  const other = await registerToken('otro@test.com', 'Otro');
  const created = await client().post('/tasks').send({ titulo: 'Mia' });
  expect(created.status).toBe(201);

  const list = await client(other).get('/tasks');
  expect(list.status).toBe(200);
  expect(list.body).toEqual([]);

  const seen = await client(other).get(`/tasks/${created.body.id}`);
  const edited = await client(other).put(`/tasks/${created.body.id}`).send({
    titulo: 'Ajena',
    descripcion: '',
    completada: false,
  });
  const patched = await client(other).patch(`/tasks/${created.body.id}`).send({
    titulo: 'Parcheada',
    completada: true,
  });
  const removed = await client(other).delete(`/tasks/${created.body.id}`);
  expect(seen.status).toBe(404);
  expect(edited.status).toBe(404);
  expect(patched.status).toBe(404);
  expect(removed.status).toBe(404);

  const still = await client().get(`/tasks/${created.body.id}`);
  expect(still.status).toBe(200);
  expect(still.body.titulo).toBe('Mia');
  expect(still.body.completada).toBe(false);
});

test('la contraseña se guarda como hash y no en texto plano', async () => {
  const row = await pool.query<{ password_hash: string }>(
    'SELECT password_hash FROM users WHERE email = $1',
    ['ana@test.com'],
  );
  expect(row.rows[0].password_hash.startsWith('$2')).toBe(true);
  expect(row.rows[0].password_hash).not.toContain('secreto12');
});

test('POST guarda fechaLimite y feriado', async () => {
  const res = await client().post('/tasks').send({
    titulo: 'Navidad',
    fechaLimite: '2026-12-25',
    feriado: { fecha: '2026-12-25', nombre: 'Navidad' },
  });
  expect(res.status).toBe(201);
  expect(res.body.fechaLimite).toBe('2026-12-25');
  expect(res.body.feriado).toEqual({ fecha: '2026-12-25', nombre: 'Navidad' });
});
