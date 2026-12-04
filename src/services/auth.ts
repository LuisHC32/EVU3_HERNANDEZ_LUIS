import { apiBase } from './api';
import type { AuthUser } from './session';

export type AuthResult = { ok: true; token: string; user: AuthUser } | { ok: false; error: string };

export type MeResult = AuthUser | 'unauthorized' | 'offline';

const TIMEOUT_MS = 8000;

export function login(email: string, password: string): Promise<AuthResult> {
  return post('/auth/login', { email, password });
}

export function register(nombre: string, email: string, password: string): Promise<AuthResult> {
  return post('/auth/register', { nombre, email, password });
}

export type MessageResult = { ok: true; message: string } | { ok: false; error: string };

export function forgotPassword(email: string): Promise<MessageResult> {
  return postMessage('/auth/forgot', { email });
}

export function resetPassword(email: string, code: string, password: string): Promise<MessageResult> {
  return postMessage('/auth/reset', { email, code, password });
}

export async function fetchMe(token: string): Promise<MeResult> {
  const base = apiBase();
  if (!base) return 'offline';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${base}/auth/me`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    if (response.status === 401) return 'unauthorized';
    if (!response.ok) return 'offline';
    const parsed: unknown = await response.json().catch(() => null);
    return readUser(unwrapUser(parsed)) ?? 'offline';
  } catch {
    return 'offline';
  } finally {
    clearTimeout(timer);
  }
}

async function post(path: string, body: Record<string, string>): Promise<AuthResult> {
  const base = apiBase();
  if (!base) return { ok: false, error: 'No se pudo conectar con el servidor.' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const parsed: unknown = await response.json().catch(() => null);
    if (!response.ok) return { ok: false, error: readError(parsed) ?? 'No se pudo iniciar sesión.' };
    const session = readSession(parsed);
    if (!session) return { ok: false, error: 'Respuesta inválida del servidor.' };
    return { ok: true, token: session.token, user: session.user };
  } catch {
    return { ok: false, error: 'No se pudo conectar con el servidor.' };
  } finally {
    clearTimeout(timer);
  }
}

async function postMessage(path: string, body: Record<string, string>): Promise<MessageResult> {
  const base = apiBase();
  if (!base) return { ok: false, error: 'No se pudo conectar con el servidor.' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const parsed: unknown = await response.json().catch(() => null);
    if (!response.ok) return { ok: false, error: readError(parsed) ?? 'No se pudo completar la solicitud.' };
    return { ok: true, message: readMessage(parsed) ?? '' };
  } catch {
    return { ok: false, error: 'No se pudo conectar con el servidor.' };
  } finally {
    clearTimeout(timer);
  }
}

function readMessage(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || !('message' in value)) return null;
  return typeof value.message === 'string' ? value.message : null;
}

function readError(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || !('error' in value)) return null;
  return typeof value.error === 'string' ? value.error : null;
}

function unwrapUser(value: unknown): unknown {
  if (typeof value !== 'object' || value === null || !('user' in value)) return value;
  return value.user;
}

function readUser(value: unknown): AuthUser | null {
  if (typeof value !== 'object' || value === null) return null;
  const user = value as Record<string, unknown>;
  if (typeof user.id !== 'number' || !Number.isInteger(user.id) || user.id <= 0) return null;
  if (typeof user.nombre !== 'string' || typeof user.email !== 'string') return null;
  return { id: user.id, nombre: user.nombre, email: user.email };
}

function readSession(value: unknown): { token: string; user: AuthUser } | null {
  if (typeof value !== 'object' || value === null) return null;
  const record = value as Record<string, unknown>;
  if (typeof record.token !== 'string' || record.token.length === 0) return null;
  const user = readUser(unwrapUser(record));
  if (!user) return null;
  return { token: record.token, user };
}
