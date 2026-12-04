import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import { createTask } from '../src/services/api';
import { login } from '../src/services/auth';
import { enqueue, loadQueue } from '../src/services/queue';
import {
  clearSession,
  getActiveUser,
  getToken,
  saveSession,
  setActiveUser,
  setToken,
  storageKey,
  type AuthUser,
} from '../src/services/session';
import { loadTasks, saveTasks } from '../src/services/storage';
import type { Task } from '../src/types/Task';

const sampleUser: AuthUser = { id: 7, nombre: 'Luis', email: 'luis@test.com' };

const sampleTask: Task = {
  id: 'task-u1',
  titulo: 'Privada del usuario 1',
  descripcion: 'Solo visible para el usuario 1',
  completada: false,
  createdAt: '2026-12-04T12:00:00.000Z',
};

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  setToken(null);
  setActiveUser(1);
});

afterEach(() => {
  delete process.env.EXPO_PUBLIC_API_URL;
  setToken(null);
  setActiveUser(1);
  jest.restoreAllMocks();
});

describe('Seguridad de sesión y almacenamiento local', () => {
  it('saveSession guarda el token solo en SecureStore y nunca en AsyncStorage', async () => {
    const token = 'jwt-secreto-solo-secure-store-123';
    const asyncSetSpy = jest.spyOn(AsyncStorage, 'setItem');

    await saveSession(token, sampleUser);

    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('auth-token', token);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('auth-user', JSON.stringify(sampleUser));

    for (const [key, value] of asyncSetSpy.mock.calls) {
      expect(String(key)).not.toContain(token);
      expect(String(value)).not.toContain(token);
    }

    const keys = await AsyncStorage.getAllKeys();
    const entries = keys.length > 0 ? await AsyncStorage.multiGet(keys) : [];
    for (const [key, value] of entries) {
      expect(key).not.toContain(token);
      expect(value ?? '').not.toContain(token);
    }
  });

  it('clearSession limpia memoria y SecureStore conservando tasks:{userId} y queue:{userId}', async () => {
    const token = 'jwt-activo-para-logout-456';
    await saveSession(token, sampleUser);
    await saveTasks([sampleTask]);
    await enqueue({
      type: 'create',
      taskId: sampleTask.id,
      payload: {
        titulo: sampleTask.titulo,
        descripcion: sampleTask.descripcion,
        completada: sampleTask.completada,
        photoUri: null,
        location: null,
        fechaLimite: null,
        feriado: null,
      },
    });

    await clearSession();

    expect(getToken()).toBeNull();
    expect(getActiveUser()).toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('auth-token');
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('auth-user');

    expect(await AsyncStorage.getItem('tasks:7')).not.toBeNull();
    expect(await AsyncStorage.getItem('queue:7')).not.toBeNull();
  });

  it('aísla tareas y cola por usuario mediante claves tasks:{id} y queue:{id}', async () => {
    setActiveUser(1);
    expect(storageKey('tasks')).toBe('tasks:1');
    expect(storageKey('queue')).toBe('queue:1');

    await saveTasks([sampleTask]);
    await enqueue({
      type: 'create',
      taskId: sampleTask.id,
      payload: {
        titulo: sampleTask.titulo,
        descripcion: sampleTask.descripcion,
        completada: sampleTask.completada,
        photoUri: null,
        location: null,
        fechaLimite: null,
        feriado: null,
      },
    });

    setActiveUser(2);
    expect(storageKey('tasks')).toBe('tasks:2');
    expect(storageKey('queue')).toBe('queue:2');
    expect(await loadTasks()).toEqual([]);
    expect(await loadQueue()).toEqual([]);

    setActiveUser(1);
    expect(await loadTasks()).toEqual([sampleTask]);
    expect(await loadQueue()).toHaveLength(1);
  });

  it('login, saveSession y peticiones de api.ts no registran token ni contraseña en logs', async () => {
    const secretPassword = 'MiPasswordSuperSecreta!99';
    const secretToken = 'eyJhbGciOiJIUzI1NiJ9.token-muy-secreto.firma';
    process.env.EXPO_PUBLIC_API_URL = 'http://10.0.0.2:3000';

    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const debugSpy = jest.spyOn(console, 'debug').mockImplementation(() => undefined);

    const fetchSpy = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ token: secretToken, user: sampleUser }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({ id: 42 }),
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ error: 'inválido' }),
      } as Response);

    const authResult = await login(sampleUser.email, secretPassword);
    expect(authResult.ok).toBe(true);
    if (authResult.ok) {
      await saveSession(authResult.token, authResult.user);
    }

    await createTask({ titulo: 'A', descripcion: '', completada: false });
    await createTask({ titulo: 'B', descripcion: '', completada: false });
    expect(fetchSpy).toHaveBeenCalledTimes(3);

    const allLogs = [
      ...logSpy.mock.calls,
      ...errorSpy.mock.calls,
      ...debugSpy.mock.calls,
    ]
      .flat()
      .map((entry) => (typeof entry === 'string' ? entry : JSON.stringify(entry)))
      .join(' ');

    expect(allLogs).not.toContain(secretToken);
    expect(allLogs).not.toContain(secretPassword);
  });
});
