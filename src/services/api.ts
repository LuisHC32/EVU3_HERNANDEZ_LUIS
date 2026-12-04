import type { RemoteTask, TaskLocation, TaskPayload } from '../types/Task';
import { isIsoDate } from './dates';
import { getToken, notifyUnauthorized } from './session';

const TIMEOUT_MS = 8000;

export type ApiResult =
  | { kind: 'ok'; remoteId?: number }
  | { kind: 'drop'; status: number }
  | { kind: 'stop' };

export type ListResult = { kind: 'ok'; ids: number[] } | { kind: 'error' };

export type RemoteListResult = { kind: 'ok'; tasks: RemoteTask[] } | { kind: 'error' };

export function apiBase(): string {
  const raw = process.env.EXPO_PUBLIC_API_URL;
  return (typeof raw === 'string' ? raw : '').replace(/\/$/, '');
}

export async function listRemoteTasks(): Promise<RemoteListResult> {
  const listed = await getJson('/tasks');
  if (listed.kind !== 'ok' || !Array.isArray(listed.body)) return { kind: 'error' };
  const tasks: RemoteTask[] = [];
  for (const item of listed.body) {
    const task = readRemote(item);
    if (task) tasks.push(task);
  }
  return { kind: 'ok', tasks };
}

export async function listTaskIds(): Promise<ListResult> {
  const listed = await listRemoteTasks();
  if (listed.kind !== 'ok') return { kind: 'error' };
  return { kind: 'ok', ids: listed.tasks.map((task) => task.id) };
}

export function createTask(payload: TaskPayload): Promise<ApiResult> {
  return request('POST', '/tasks', payload, true);
}

export function updateTask(id: number, payload: TaskPayload): Promise<ApiResult> {
  return request('PUT', `/tasks/${id}`, payload, false);
}

export function deleteTask(id: number): Promise<ApiResult> {
  return request('DELETE', `/tasks/${id}`, undefined, false);
}

async function getJson(path: string): Promise<{ kind: 'ok'; body: unknown } | { kind: 'error' }> {
  const base = apiBase();
  if (!base) return { kind: 'error' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${base}${path}`, {
      method: 'GET',
      headers: authHeaders(),
      signal: controller.signal,
    });
    if (response.status === 401) {
      notifyUnauthorized();
      return { kind: 'error' };
    }
    if (!response.ok) return { kind: 'error' };
    return { kind: 'ok', body: await response.json().catch(() => null) };
  } catch {
    return { kind: 'error' };
  } finally {
    clearTimeout(timer);
  }
}

async function request(
  method: string,
  path: string,
  body: TaskPayload | undefined,
  needId: boolean,
): Promise<ApiResult> {
  const base = apiBase();
  if (!base) return { kind: 'stop' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...authHeaders(),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    if (response.status === 401) {
      notifyUnauthorized();
      return { kind: 'stop' };
    }
    if (response.status >= 500) return { kind: 'stop' };
    if (response.status >= 400) return { kind: 'drop', status: response.status };
    if (!needId) return { kind: 'ok' };
    const parsed: unknown = await response.json().catch(() => null);
    const remoteId = readId(parsed);
    if (!remoteId) {
      console.error('sync: POST /tasks respondió sin id');
      return { kind: 'drop', status: response.status };
    }
    return { kind: 'ok', remoteId };
  } catch {
    return { kind: 'stop' };
  } finally {
    clearTimeout(timer);
  }
}

function authHeaders(): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function readId(value: unknown): number | undefined {
  if (typeof value !== 'object' || value === null || !('id' in value)) return undefined;
  const id = value.id;
  return typeof id === 'number' && Number.isInteger(id) && id > 0 ? id : undefined;
}

function readRemote(value: unknown): RemoteTask | null {
  if (typeof value !== 'object' || value === null) return null;
  const row = value as Record<string, unknown>;
  const id = readId(row);
  if (!id || typeof row.titulo !== 'string' || typeof row.descripcion !== 'string') return null;
  if (typeof row.completada !== 'boolean') return null;
  if (typeof row.createdAt !== 'string' || typeof row.updatedAt !== 'string') return null;
  const task: RemoteTask = {
    id,
    titulo: row.titulo,
    descripcion: row.descripcion,
    completada: row.completada,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
  if (typeof row.photoUri === 'string' && row.photoUri.length > 0) task.photoUri = row.photoUri;
  const location = readLocation(row.location);
  if (location === null) return null;
  if (location) task.location = location;
  if (row.fechaLimite !== undefined && row.fechaLimite !== null) {
    if (typeof row.fechaLimite !== 'string' || !isIsoDate(row.fechaLimite)) return null;
    task.fechaLimite = row.fechaLimite;
  }
  if (row.feriado !== undefined && row.feriado !== null) {
    if (typeof row.feriado !== 'object' || Array.isArray(row.feriado)) return null;
    const holiday = row.feriado as Record<string, unknown>;
    if (typeof holiday.fecha !== 'string' || typeof holiday.nombre !== 'string') return null;
    if (!isIsoDate(holiday.fecha) || holiday.nombre.trim() === '') return null;
    task.feriado = { fecha: holiday.fecha, nombre: holiday.nombre.trim() };
  }
  return task;
}

function readLocation(value: unknown): TaskLocation | undefined | null {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'object' || Array.isArray(value)) return null;
  const loc = value as Record<string, unknown>;
  if (typeof loc.latitude !== 'number' || typeof loc.longitude !== 'number') return null;
  if (!Number.isFinite(loc.latitude) || !Number.isFinite(loc.longitude)) return null;
  if (loc.address !== undefined && loc.address !== null && typeof loc.address !== 'string') return null;
  const address = typeof loc.address === 'string' ? loc.address.trim() : '';
  return address
    ? { latitude: loc.latitude, longitude: loc.longitude, address }
    : { latitude: loc.latitude, longitude: loc.longitude };
}
