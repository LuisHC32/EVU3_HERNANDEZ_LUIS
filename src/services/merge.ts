import type { RemoteTask, Task, TaskLocation } from '../types/Task';

export function mergeRemoteTasks(local: Task[], remote: RemoteTask[], pendingIds: ReadonlySet<string>): Task[] {
  const byRemote = new Map<number, Task>();
  for (const task of local) {
    if (task.remoteId) byRemote.set(task.remoteId, task);
  }

  const used = new Set<string>();
  const merged: Task[] = [];
  for (const item of remote) {
    const existing = byRemote.get(item.id);
    if (existing && pendingIds.has(existing.id)) {
      merged.push(existing);
      used.add(existing.id);
      continue;
    }
    if (existing) {
      merged.push(applyRemote(existing, item));
      used.add(existing.id);
      continue;
    }
    merged.push(fromRemote(item));
  }

  for (const task of local) {
    if (used.has(task.id)) continue;
    if (task.remoteId && !pendingIds.has(task.id)) continue;
    merged.push(task);
  }
  return merged;
}

function applyRemote(local: Task, remote: RemoteTask): Task {
  const next: Task = {
    id: local.id,
    titulo: remote.titulo,
    descripcion: remote.descripcion,
    completada: remote.completada,
    createdAt: remote.createdAt || local.createdAt,
    remoteId: remote.id,
    updatedAt: remote.updatedAt,
    syncedAt: remote.updatedAt,
  };
  copyOptional(next, remote);
  return next;
}

function fromRemote(remote: RemoteTask): Task {
  const next: Task = {
    id: `remote-${remote.id}`,
    titulo: remote.titulo,
    descripcion: remote.descripcion,
    completada: remote.completada,
    createdAt: remote.createdAt,
    remoteId: remote.id,
    updatedAt: remote.updatedAt,
    syncedAt: remote.updatedAt,
  };
  copyOptional(next, remote);
  return next;
}

function copyOptional(task: Task, remote: RemoteTask): void {
  if (remote.photoUri) task.photoUris = [remote.photoUri];
  if (remote.location) task.location = remote.location;
  if (remote.fechaLimite) task.fechaLimite = remote.fechaLimite;
  if (remote.feriado) task.feriado = remote.feriado;
}

export type { TaskLocation };
