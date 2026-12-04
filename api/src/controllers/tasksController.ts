import { Request, Response } from 'express';
import {
  create as createTask,
  getById,
  list as listTasks,
  remove as removeTask,
  replace as replaceTask,
  update as updateTask,
  TaskFields,
  TaskLocation,
  TaskPatch,
} from '../repository/tasksRepository';

const TITULO_MAX = 120;
const PHOTO_URI_MAX = 2048;

function readPhotoUri(value: unknown): string | null | { error: string } {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return { error: 'photoUri debe ser texto' };
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (/^data:/i.test(trimmed)) {
    return { error: 'photoUri no puede usar formato data:' };
  }
  if (trimmed.length > PHOTO_URI_MAX) {
    return { error: `photoUri no puede superar ${PHOTO_URI_MAX} caracteres` };
  }
  return trimmed;
}

function isFail(value: object): value is { error: string } {
  return 'error' in value;
}

function parseId(raw: string): number | null {
  if (!/^[1-9]\d*$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}

function readLocation(value: unknown): TaskLocation | { error: string } {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { error: 'La ubicación no es válida' };
  }
  const loc = value as Record<string, unknown>;
  const { latitude, longitude } = loc;
  if (
    typeof latitude !== 'number' ||
    typeof longitude !== 'number' ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return { error: 'latitude y longitude deben ser números' };
  }
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return { error: 'latitude o longitude fuera de rango' };
  }
  if (loc.address !== undefined && loc.address !== null && typeof loc.address !== 'string') {
    return { error: 'address debe ser texto' };
  }
  const address =
    typeof loc.address === 'string' && loc.address.trim() !== '' ? loc.address.trim() : null;
  return { latitude, longitude, address };
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function readDue(value: unknown): string | null | { error: string } {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !isIsoDate(value)) return { error: 'La fecha límite no es válida' };
  return value;
}

function readHoliday(value: unknown, fecha: string | null): string | null | { error: string } {
  if (value === undefined || value === null) return null;
  if (!fecha) return { error: 'El feriado requiere una fecha límite' };
  if (typeof value !== 'object' || Array.isArray(value)) return { error: 'El feriado no es válido' };
  const holiday = value as Record<string, unknown>;
  if (typeof holiday.nombre !== 'string' || holiday.nombre.trim() === '') return { error: 'El feriado no es válido' };
  if (holiday.fecha !== undefined && holiday.fecha !== fecha) return { error: 'El feriado no coincide con la fecha límite' };
  return holiday.nombre.trim();
}


function parseWrite(body: unknown): TaskFields | { error: string } {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { error: 'El cuerpo debe ser un objeto' };
  }
  const b = body as Record<string, unknown>;
  if (typeof b.titulo !== 'string' || b.titulo.trim() === '') {
    return { error: 'El título es obligatorio' };
  }
  const titulo = b.titulo.trim();
  if (titulo.length > TITULO_MAX) {
    return { error: 'El título no puede superar 120 caracteres' };
  }
  if (b.descripcion !== undefined && typeof b.descripcion !== 'string') {
    return { error: 'La descripción debe ser texto' };
  }
  if (b.completada !== undefined && typeof b.completada !== 'boolean') {
    return { error: 'completada debe ser verdadero o falso' };
  }
  const photoUri = readPhotoUri(b.photoUri);
  if (photoUri !== null && typeof photoUri === 'object') return photoUri;
  let location: TaskLocation | null = null;
  if (b.location !== undefined && b.location !== null) {
    const loc = readLocation(b.location);
    if (isFail(loc)) return loc;
    location = loc;
  }
  const due = readDue(b.fechaLimite);
  if (due !== null && typeof due === 'object') return due;
  const holiday = readHoliday(b.feriado, due);
  if (holiday !== null && typeof holiday === 'object') return holiday;
  return {
    titulo,
    descripcion: typeof b.descripcion === 'string' ? b.descripcion : '',
    completada: b.completada === true,
    photoUri,
    location,
    fechaLimite: due,
    feriadoNombre: holiday,
  };
}

function parsePatch(body: unknown): TaskPatch | { error: string } {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { error: 'El cuerpo debe ser un objeto' };
  }
  const b = body as Record<string, unknown>;
  const patch: TaskPatch = {};
  if ('titulo' in b) {
    if (typeof b.titulo !== 'string' || b.titulo.trim() === '') {
      return { error: 'El título es obligatorio' };
    }
    const titulo = b.titulo.trim();
    if (titulo.length > TITULO_MAX) {
      return { error: 'El título no puede superar 120 caracteres' };
    }
    patch.titulo = titulo;
  }
  if ('descripcion' in b) {
    if (typeof b.descripcion !== 'string') return { error: 'La descripción debe ser texto' };
    patch.descripcion = b.descripcion;
  }
  if ('completada' in b) {
    if (typeof b.completada !== 'boolean') return { error: 'completada debe ser verdadero o falso' };
    patch.completada = b.completada;
  }
  if ('photoUri' in b) {
    const parsed = readPhotoUri(b.photoUri);
    if (parsed !== null && typeof parsed === 'object') return parsed;
    patch.photoUri = parsed;
  }
  if ('location' in b) {
    if (b.location === null) patch.location = null;
    else {
      const loc = readLocation(b.location);
      if (isFail(loc)) return loc;
      patch.location = loc;
    }
  }
  if ('fechaLimite' in b) {
    const parsed = readDue(b.fechaLimite);
    if (parsed !== null && typeof parsed === 'object') return parsed;
    patch.fechaLimite = parsed;
    if (parsed === null) patch.feriadoNombre = null;
  }
  if ('feriado' in b) {
    const fecha = patch.fechaLimite === undefined ? null : patch.fechaLimite;
    if (patch.fechaLimite === undefined && b.feriado !== null) {
      return { error: 'El feriado requiere una fecha límite' };
    }
    const parsed = readHoliday(b.feriado, fecha);
    if (parsed !== null && typeof parsed === 'object') return parsed;
    patch.feriadoNombre = parsed;
  }
  if (Object.keys(patch).length === 0) {
    return { error: 'No hay campos para actualizar' };
  }
  return patch;
}

function idFrom(req: Request, res: Response): number | null {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseId(raw ?? '');
  if (id === null) {
    res.status(400).json({ error: 'Id inválido' });
    return null;
  }
  return id;
}

function userFrom(req: Request, res: Response): number | null {
  if (!req.userId) {
    res.status(401).json({ error: 'Autenticación requerida.' });
    return null;
  }
  return req.userId;
}

export async function list(req: Request, res: Response): Promise<void> {
  const userId = userFrom(req, res);
  if (userId === null) return;
  const raw = req.query.completada;
  if (raw !== undefined && raw !== 'true' && raw !== 'false') {
    res.status(400).json({ error: 'completada debe ser true o false' });
    return;
  }
  const tasks = await listTasks(userId, raw === undefined ? undefined : raw === 'true');
  res.json(tasks);
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const userId = userFrom(req, res);
  if (userId === null) return;
  const id = idFrom(req, res);
  if (id === null) return;
  const task = await getById(userId, id);
  if (!task) {
    res.status(404).json({ error: 'Tarea no encontrada' });
    return;
  }
  res.json(task);
}

export async function create(req: Request, res: Response): Promise<void> {
  const userId = userFrom(req, res);
  if (userId === null) return;
  const parsed = parseWrite(req.body);
  if (isFail(parsed)) {
    res.status(400).json(parsed);
    return;
  }
  res.status(201).json(await createTask(userId, parsed));
}

export async function replace(req: Request, res: Response): Promise<void> {
  const userId = userFrom(req, res);
  if (userId === null) return;
  const id = idFrom(req, res);
  if (id === null) return;
  const parsed = parseWrite(req.body);
  if (isFail(parsed)) {
    res.status(400).json(parsed);
    return;
  }
  const task = await replaceTask(userId, id, parsed);
  if (!task) {
    res.status(404).json({ error: 'Tarea no encontrada' });
    return;
  }
  res.json(task);
}

export async function update(req: Request, res: Response): Promise<void> {
  const userId = userFrom(req, res);
  if (userId === null) return;
  const id = idFrom(req, res);
  if (id === null) return;
  const parsed = parsePatch(req.body);
  if (isFail(parsed)) {
    res.status(400).json(parsed);
    return;
  }
  const task = await updateTask(userId, id, parsed);
  if (!task) {
    res.status(404).json({ error: 'Tarea no encontrada' });
    return;
  }
  res.json(task);
}

export async function remove(req: Request, res: Response): Promise<void> {
  const userId = userFrom(req, res);
  if (userId === null) return;
  const id = idFrom(req, res);
  if (id === null) return;
  const deleted = await removeTask(userId, id);
  if (!deleted) {
    res.status(404).json({ error: 'Tarea no encontrada' });
    return;
  }
  res.status(204).end();
}
