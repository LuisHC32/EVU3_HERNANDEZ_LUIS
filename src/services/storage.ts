import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Task, TaskLocation } from '../types/Task';
import { isIsoDate } from './dates';
import { storageKey } from './session';

function tasksKey(): string {
  return storageKey('tasks');
}

export async function saveTasks(tasks: Task[]): Promise<void> {
  await AsyncStorage.setItem(tasksKey(), JSON.stringify(tasks));
}

export async function loadTasks(): Promise<Task[]> {
  try {
    const raw = await AsyncStorage.getItem(tasksKey());
    if (!raw) {
      return [];
    }
    return parseTasks(raw);
  } catch {
    return [];
  }
}

function parseTasks(raw: string): Task[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.flatMap((item) => {
      const task = toTask(item);
      return task ? [task] : [];
    });
  } catch {
    return [];
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function toLocation(value: unknown): TaskLocation | undefined | null {
  if (value === undefined) {
    return undefined;
  }
  if (!isRecord(value)) {
    return null;
  }
  const { latitude, longitude, address } = value;
  if (typeof latitude !== 'number' || typeof longitude !== 'number') {
    return null;
  }
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }
  if (address !== undefined && typeof address !== 'string') {
    return null;
  }
  const trimmed = typeof address === 'string' ? address.trim() : '';
  return trimmed ? { latitude, longitude, address: trimmed } : { latitude, longitude };
}

function toPhotoUris(value: Record<string, unknown>): string[] | null {
  if (value.photoUris !== undefined) {
    if (!Array.isArray(value.photoUris)) {
      return null;
    }
    const uris: string[] = [];
    for (const item of value.photoUris) {
      if (typeof item !== 'string') {
        return null;
      }
      if (item.length > 0) {
        uris.push(item);
      }
    }
    return uris;
  }
  if (value.photoUri === undefined) {
    return [];
  }
  if (typeof value.photoUri !== 'string') {
    return null;
  }
  return value.photoUri.length > 0 ? [value.photoUri] : [];
}

function toTask(value: unknown): Task | null {
  if (!isRecord(value)) {
    return null;
  }
  if (typeof value.id !== 'string' || value.id.length === 0) {
    return null;
  }
  if (typeof value.titulo !== 'string' || typeof value.descripcion !== 'string') {
    return null;
  }
  if (typeof value.completada !== 'boolean') {
    return null;
  }
  if (value.createdAt !== undefined && typeof value.createdAt !== 'string') {
    return null;
  }

  const photos = toPhotoUris(value);
  if (photos === null) {
    return null;
  }

  const location = toLocation(value.location);
  if (location === null) {
    return null;
  }

  const task: Task = {
    id: value.id,
    titulo: value.titulo,
    descripcion: value.descripcion,
    completada: value.completada,
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : '',
  };
  if (photos.length > 0) {
    task.photoUris = photos;
  }
  if (location) {
    task.location = location;
  }
  if (typeof value.remoteId === 'number' && Number.isInteger(value.remoteId) && value.remoteId > 0) {
    task.remoteId = value.remoteId;
  }
  if (typeof value.updatedAt === 'string' && value.updatedAt.length > 0) {
    task.updatedAt = value.updatedAt;
  }
  if (typeof value.syncedAt === 'string' && value.syncedAt.length > 0) {
    task.syncedAt = value.syncedAt;
  }
  const fecha = readFecha(value.fechaLimite);
  if (fecha === null) return null;
  const feriado = readFeriado(value.feriado, fecha);
  if (feriado === null) return null;
  if (fecha) task.fechaLimite = fecha;
  if (feriado) task.feriado = feriado;
  return task;
}

function readFecha(value: unknown): string | undefined | null {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !isIsoDate(value)) return null;
  return value;
}

function readFeriado(
  value: unknown,
  fecha: string | undefined,
): { fecha: string; nombre: string } | undefined | null {
  if (value === undefined) return undefined;
  if (!fecha || typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (typeof row.fecha !== 'string' || typeof row.nombre !== 'string') return null;
  if (!isIsoDate(row.fecha) || row.nombre.trim() === '' || row.fecha !== fecha) return null;
  return { fecha: row.fecha, nombre: row.nombre.trim() };
}
