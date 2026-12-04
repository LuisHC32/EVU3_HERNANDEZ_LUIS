import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { Request, Response } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { consumeReset, insertReset, listActiveResets, registerFailedAttempt } from '../repository/passwordResetsRepository';
import { createUser, findByEmail, findById } from '../repository/usersRepository';

const ROUNDS = 10;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LOGIN_ERROR = 'Email o contraseña incorrectos';
const RESET_TTL_MS = 15 * 60 * 1000;
const FORGOT_MESSAGE = 'Si el correo existe, se generó un código de recuperación.';
const RESET_ERROR = 'Código inválido o vencido.';

function isUnique(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === '23505';
}

function signToken(userId: number): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('Falta JWT_SECRET');
  const expiresIn = (process.env.JWT_EXPIRES_IN ?? '7d') as SignOptions['expiresIn'];
  return jwt.sign({ sub: userId }, secret, { algorithm: 'HS256', expiresIn });
}

function readBody(body: unknown): Record<string, unknown> | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
  return body as Record<string, unknown>;
}

export async function register(req: Request, res: Response): Promise<void> {
  const body = readBody(req.body);
  if (!body) {
    res.status(400).json({ error: 'El cuerpo debe ser un objeto' });
    return;
  }
  if (typeof body.nombre !== 'string' || body.nombre.trim() === '') {
    res.status(400).json({ error: 'El nombre es obligatorio' });
    return;
  }
  const nombre = body.nombre.trim();
  if (nombre.length > 80) {
    res.status(400).json({ error: 'El nombre no puede superar 80 caracteres' });
    return;
  }
  if (typeof body.email !== 'string' || !EMAIL.test(body.email.trim().toLowerCase())) {
    res.status(400).json({ error: 'El email no es válido' });
    return;
  }
  const email = body.email.trim().toLowerCase();
  if (typeof body.password !== 'string' || body.password.length < 8) {
    res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' });
    return;
  }
  const passwordHash = await bcrypt.hash(body.password, ROUNDS);
  try {
    const user = await createUser(nombre, email, passwordHash);
    res.status(201).json({ token: signToken(user.id), user });
  } catch (err) {
    if (isUnique(err)) {
      res.status(409).json({ error: 'El email ya está registrado' });
      return;
    }
    throw err;
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  const body = readBody(req.body);
  if (!body || typeof body.email !== 'string' || typeof body.password !== 'string') {
    res.status(400).json({ error: 'Email y contraseña son obligatorios' });
    return;
  }
  const email = body.email.trim().toLowerCase();
  const user = EMAIL.test(email) ? await findByEmail(email) : null;
  const matches = user ? await bcrypt.compare(body.password, user.passwordHash) : false;
  if (!user || !matches) {
    res.status(401).json({ error: LOGIN_ERROR });
    return;
  }
  const { passwordHash: _hash, ...publicUser } = user;
  res.json({ token: signToken(publicUser.id), user: publicUser });
}

export async function forgot(req: Request, res: Response): Promise<void> {
  const body = readBody(req.body);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (EMAIL.test(email)) {
    const user = await findByEmail(email);
    if (user) {
      const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
      const codeHash = await bcrypt.hash(code, ROUNDS);
      await insertReset(user.id, codeHash, new Date(Date.now() + RESET_TTL_MS));
      if (process.env.NODE_ENV !== 'production') {
        console.log(`[reset] código para ${email}: ${code}`);
      }
    }
  }
  res.status(200).json({ message: FORGOT_MESSAGE });
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const body = readBody(req.body);
  if (!body || typeof body.email !== 'string' || typeof body.code !== 'string' || typeof body.password !== 'string') {
    res.status(400).json({ error: RESET_ERROR });
    return;
  }
  if (body.password.length < 8) {
    res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' });
    return;
  }
  const email = body.email.trim().toLowerCase();
  const code = body.code.trim();
  const user = EMAIL.test(email) && /^\d{6}$/.test(code) ? await findByEmail(email) : null;
  if (!user) {
    res.status(400).json({ error: RESET_ERROR });
    return;
  }
  const resets = await listActiveResets(user.id);
  for (const reset of resets) {
    if (await bcrypt.compare(code, reset.codeHash)) {
      const passwordHash = await bcrypt.hash(body.password, ROUNDS);
      await consumeReset(reset.id, user.id, passwordHash);
      res.status(200).json({ message: 'Contraseña actualizada.' });
      return;
    }
  }
  const latest = resets[0];
  if (latest) await registerFailedAttempt(latest.id);
  res.status(400).json({ error: RESET_ERROR });
}

export async function me(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    res.status(401).json({ error: 'Autenticación requerida.' });
    return;
  }
  const user = await findById(req.userId);
  if (!user) {
    res.status(401).json({ error: 'Tu sesión expiró. Inicia sesión nuevamente.' });
    return;
  }
  res.json({ user });
}
