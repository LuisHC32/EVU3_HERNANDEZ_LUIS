import { expect, it } from '@jest/globals';

import { mergeRemoteTasks } from '../src/services/merge';
import type { RemoteTask, Task } from '../src/types/Task';

const local = (patch: Partial<Task> = {}): Task => ({
  id: 'a',
  titulo: 'Local',
  descripcion: '',
  completada: false,
  createdAt: '2026-11-01T00:00:00.000Z',
  ...patch,
});

const remote = (patch: Partial<RemoteTask> = {}): RemoteTask => ({
  id: 5,
  titulo: 'Remota',
  descripcion: '',
  completada: false,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-02T00:00:00.000Z',
  ...patch,
});

it('una tarea local con cambios pendientes gana y no se duplica', () => {
  const pending = local({ remoteId: 5, titulo: 'Pendiente' });
  const merged = mergeRemoteTasks([pending], [remote(), remote({ id: 9, titulo: 'Nueva' })], new Set(['a']));

  expect(merged).toHaveLength(2);
  expect(merged.filter((task) => task.remoteId === 5)).toEqual([pending]);
  expect(merged.find((task) => task.remoteId === 9)?.titulo).toBe('Nueva');
});

it('sin cambios pendientes la remota reemplaza a la local y conserva el id local', () => {
  const synced = local({ remoteId: 5, titulo: 'Vieja', syncedAt: '2026-11-01T00:00:00.000Z' });
  const merged = mergeRemoteTasks([synced], [remote({ titulo: 'Nueva' })], new Set());

  expect(merged).toHaveLength(1);
  expect(merged[0]).toMatchObject({ id: 'a', remoteId: 5, titulo: 'Nueva', syncedAt: '2026-11-02T00:00:00.000Z' });
});
