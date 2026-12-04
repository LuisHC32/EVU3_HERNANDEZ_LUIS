import { pool } from '../db/pool';
import { Task } from '../types/Task';

const COLUMNS =
  "id, titulo, descripcion, completada, photo_uri, latitude, longitude, address, to_char(fecha_limite, 'YYYY-MM-DD') AS fecha_limite, feriado_nombre, created_at, updated_at";

type TaskRow = {
  id: number;
  titulo: string;
  descripcion: string;
  completada: boolean;
  photo_uri: string | null;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  fecha_limite: string | null;
  feriado_nombre: string | null;
  created_at: Date | string;
  updated_at: Date | string;
};

export type TaskLocation = {
  latitude: number;
  longitude: number;
  address: string | null;
};

export type TaskFields = {
  titulo: string;
  descripcion: string;
  completada: boolean;
  photoUri: string | null;
  location: TaskLocation | null;
  fechaLimite: string | null;
  feriadoNombre: string | null;
};

export type TaskPatch = {
  titulo?: string;
  descripcion?: string;
  completada?: boolean;
  photoUri?: string | null;
  location?: TaskLocation | null;
  fechaLimite?: string | null;
  feriadoNombre?: string | null;
};

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toTask(row: TaskRow): Task {
  const task: Task = {
    id: Number(row.id),
    titulo: row.titulo,
    descripcion: row.descripcion,
    completada: row.completada,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
  if (row.photo_uri) task.photoUri = row.photo_uri;
  if (row.latitude !== null && row.longitude !== null) {
    task.location = {
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
    };
    if (row.address) task.location.address = row.address;
  }
  if (row.fecha_limite) {
    task.fechaLimite = row.fecha_limite;
    if (row.feriado_nombre) task.feriado = { fecha: row.fecha_limite, nombre: row.feriado_nombre };
  }
  return task;
}

export async function list(userId: number, completada?: boolean): Promise<Task[]> {
  const result = await pool.query<TaskRow>(
    `SELECT ${COLUMNS} FROM tasks
     WHERE user_id = $1 AND ($2::boolean IS NULL OR completada = $2)
     ORDER BY id`,
    [userId, completada ?? null],
  );
  return result.rows.map(toTask);
}

export async function getById(userId: number, id: number): Promise<Task | null> {
  const result = await pool.query<TaskRow>(
    `SELECT ${COLUMNS} FROM tasks WHERE id = $1 AND user_id = $2`,
    [id, userId],
  );
  const row = result.rows[0];
  return row ? toTask(row) : null;
}

export async function create(userId: number, fields: TaskFields): Promise<Task> {
  const result = await pool.query<TaskRow>(
    `INSERT INTO tasks (user_id, titulo, descripcion, completada, photo_uri, latitude, longitude, address, fecha_limite, feriado_nombre)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING ${COLUMNS}`,
    [
      userId,
      fields.titulo,
      fields.descripcion,
      fields.completada,
      fields.photoUri,
      fields.location?.latitude ?? null,
      fields.location?.longitude ?? null,
      fields.location?.address ?? null,
      fields.fechaLimite,
      fields.feriadoNombre,
    ],
  );
  return toTask(result.rows[0]);
}

export async function replace(userId: number, id: number, fields: TaskFields): Promise<Task | null> {
  const result = await pool.query<TaskRow>(
    `UPDATE tasks SET
       titulo = $3,
       descripcion = $4,
       completada = $5,
       photo_uri = $6,
       latitude = $7,
       longitude = $8,
       address = $9,
       fecha_limite = $10,
       feriado_nombre = $11,
       updated_at = now()
     WHERE id = $1 AND user_id = $2
     RETURNING ${COLUMNS}`,
    [
      id,
      userId,
      fields.titulo,
      fields.descripcion,
      fields.completada,
      fields.photoUri,
      fields.location?.latitude ?? null,
      fields.location?.longitude ?? null,
      fields.location?.address ?? null,
      fields.fechaLimite,
      fields.feriadoNombre,
    ],
  );
  const row = result.rows[0];
  return row ? toTask(row) : null;
}

export async function update(userId: number, id: number, patch: TaskPatch): Promise<Task | null> {
  const values: unknown[] = [];
  const sets: string[] = [];
  const set = (column: string, value: unknown) => {
    values.push(value);
    sets.push(`${column} = $${values.length}`);
  };

  if (patch.titulo !== undefined) set('titulo', patch.titulo);
  if (patch.descripcion !== undefined) set('descripcion', patch.descripcion);
  if (patch.completada !== undefined) set('completada', patch.completada);
  if (patch.photoUri !== undefined) set('photo_uri', patch.photoUri);
  if (patch.location !== undefined) {
    set('latitude', patch.location?.latitude ?? null);
    set('longitude', patch.location?.longitude ?? null);
    set('address', patch.location?.address ?? null);
  }
  if (patch.fechaLimite !== undefined) set('fecha_limite', patch.fechaLimite);
  if (patch.feriadoNombre !== undefined) set('feriado_nombre', patch.feriadoNombre);
  sets.push('updated_at = now()');
  values.push(id);
  values.push(userId);

  const result = await pool.query<TaskRow>(
    `UPDATE tasks SET ${sets.join(', ')} WHERE id = $${values.length - 1} AND user_id = $${values.length} RETURNING ${COLUMNS}`,
    values,
  );
  const row = result.rows[0];
  return row ? toTask(row) : null;
}

export async function remove(userId: number, id: number): Promise<boolean> {
  const result = await pool.query('DELETE FROM tasks WHERE id = $1 AND user_id = $2', [id, userId]);
  return result.rowCount === 1;
}
