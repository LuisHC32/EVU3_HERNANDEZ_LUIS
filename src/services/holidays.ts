import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Task } from '../types/Task';
import { isIsoDate } from './dates';
import { isOnline } from './network';
import { enqueue, taskPayload, withStorage } from './queue';
import { loadTasks, saveTasks } from './storage';

const TIMEOUT_MS = 5000;

export type HolidayHit = { fecha: string; nombre: string };

type HolidayRow = { date: string; localName: string };

export async function getHoliday(fecha: string): Promise<HolidayHit | null> {
  if (!isIsoDate(fecha)) return null;
  const table = await yearTable(fecha.slice(0, 4));
  if (!table) return null;
  const nombre = table.get(fecha);
  return nombre ? { fecha, nombre } : null;
}

export async function syncHolidayFlags(): Promise<void> {
  await withStorage(async () => {
    const tasks = await loadTasks();
    const years = [...new Set(tasks.flatMap((task) => (task.fechaLimite ? [task.fechaLimite.slice(0, 4)] : [])))];
    if (years.length === 0) return;
    const tables = new Map<string, Map<string, string> | null>();
    for (const year of years) tables.set(year, await yearTable(year));

    let changed = false;
    const next = tasks.map((task): Task => {
      if (!task.fechaLimite) {
        if (!task.feriado) return task;
        changed = true;
        const { feriado: _drop, ...rest } = task;
        return rest;
      }
      const table = tables.get(task.fechaLimite.slice(0, 4));
      if (!table) return task;
      const nombre = table.get(task.fechaLimite);
      if (nombre) {
        if (task.feriado?.fecha === task.fechaLimite && task.feriado.nombre === nombre) return task;
        changed = true;
        return { ...task, feriado: { fecha: task.fechaLimite, nombre } };
      }
      if (!task.feriado) return task;
      changed = true;
      const { feriado: _drop, ...rest } = task;
      return rest;
    });
    if (!changed) return;
    await saveTasks(next);
    for (const task of next) {
      const prev = tasks.find((item) => item.id === task.id);
      if (!prev) continue;
      if (prev.feriado?.nombre === task.feriado?.nombre && prev.fechaLimite === task.fechaLimite) continue;
      await enqueue({
        type: task.remoteId ? 'update' : 'create',
        taskId: task.id,
        remoteId: task.remoteId,
        payload: taskPayload(task),
      });
    }
  });
}

async function yearTable(year: string): Promise<Map<string, string> | null> {
  const cached = await readCache(year);
  if (cached) return toMap(cached);
  if (!isOnline()) return null;
  const fresh = await fetchYear(year);
  if (!fresh) return null;
  await writeCache(year, fresh);
  return toMap(fresh);
}

function toMap(rows: HolidayRow[]): Map<string, string> {
  return new Map(rows.map((row) => [row.date, row.localName]));
}

async function readCache(year: string): Promise<HolidayRow[] | null> {
  try {
    const raw = await AsyncStorage.getItem(`holidays:${year}`);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const rows: HolidayRow[] = [];
    for (const item of parsed) {
      if (typeof item !== 'object' || item === null) return null;
      const row = item as Record<string, unknown>;
      if (typeof row.date !== 'string' || typeof row.localName !== 'string') return null;
      rows.push({ date: row.date, localName: row.localName });
    }
    return rows;
  } catch {
    return null;
  }
}

async function writeCache(year: string, rows: HolidayRow[]): Promise<void> {
  await AsyncStorage.setItem(`holidays:${year}`, JSON.stringify(rows));
}

async function fetchYear(year: string): Promise<HolidayRow[] | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/CL`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const parsed: unknown = await response.json().catch(() => null);
    if (!Array.isArray(parsed)) return null;
    const rows: HolidayRow[] = [];
    for (const item of parsed) {
      if (typeof item !== 'object' || item === null) continue;
      const row = item as Record<string, unknown>;
      if (typeof row.date !== 'string' || typeof row.localName !== 'string') continue;
      if (!isIsoDate(row.date) || row.localName.trim() === '') continue;
      rows.push({ date: row.date, localName: row.localName.trim() });
    }
    return rows;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export type { Task };
