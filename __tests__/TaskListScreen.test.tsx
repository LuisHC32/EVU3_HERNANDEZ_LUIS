import { afterEach, beforeEach, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import * as SecureStore from 'expo-secure-store';
import { Pressable, Text } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SYNC_MESSAGES } from '../src/constants/messages';
import { AuthProvider } from '../src/context/AuthContext';
import { TasksProvider, useTasks } from '../src/context/TasksContext';
import { TaskListScreen } from '../src/screens/TaskListScreen';
import * as api from '../src/services/api';
import { setOnline } from '../src/services/network';
import { setActiveUser, setToken } from '../src/services/session';
import { enqueue, taskPayload } from '../src/services/queue';
import * as sync from '../src/services/sync';
import * as storage from '../src/services/storage';
import { theme } from '../src/theme/theme';
import type { RootStackParamList } from '../src/types/navigation';
import type { Task } from '../src/types/Task';

jest.mock('@react-navigation/native', () => ({
  useIsFocused: () => true,
}));

jest.mock('../src/services/api', () => ({
  apiBase: jest.fn(() => 'http://10.0.0.2:3000'),
  listTaskIds: jest.fn(),
  createTask: jest.fn(),
  updateTask: jest.fn(),
  deleteTask: jest.fn(),
}));

type ListProps = NativeStackScreenProps<RootStackParamList, 'TaskList'>;

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const sessionUser = { id: 1, nombre: 'Luis', email: 'luis@test.com' };

const pendingTask: Task = {
  id: 't1',
  titulo: 'Pendiente',
  descripcion: 'Subir luego',
  completada: false,
  createdAt: '2026-11-01T00:00:00.000Z',
};

const syncedTask: Task = {
  id: 't2',
  titulo: 'Lista',
  descripcion: 'Ya en servidor',
  completada: true,
  createdAt: '2026-11-01T00:00:00.000Z',
  remoteId: 8,
  syncedAt: '2026-11-01T00:05:00.000Z',
};

function AddTrigger() {
  const { addTask } = useTasks();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Agregar prueba"
      onPress={() => addTask({ titulo: 'Nueva local', descripcion: 'Manual' })}
    />
  );
}

async function renderList() {
  const navigation = { navigate: jest.fn() } as unknown as ListProps['navigation'];
  const route = { key: 'TaskList', name: 'TaskList' as const } as ListProps['route'];

  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <PaperProvider
        theme={theme}
        settings={{
          icon: () => <Text> </Text>,
        }}
      >
        <AuthProvider initialUser={sessionUser}>
          <TasksProvider>
            <TaskListScreen navigation={navigation} route={route} />
            <AddTrigger />
          </TasksProvider>
        </AuthProvider>
      </PaperProvider>
    </SafeAreaProvider>,
  );
}

beforeEach(async () => {
  jest.useRealTimers();
  await AsyncStorage.clear();
  jest.clearAllMocks();
  setOnline(true);
  setActiveUser(sessionUser.id);
  setToken('test');
  jest.mocked(api.listTaskIds).mockImplementation(async () => {
    const tasks = await storage.loadTasks();
    return { kind: 'ok', ids: tasks.flatMap((task) => (task.remoteId ? [task.remoteId] : [])) };
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  setOnline(true);
  setActiveUser(sessionUser.id);
  setToken('test');
});

it('sincroniza sola una tarea pendiente al abrir la lista con red', async () => {
  await storage.saveTasks([pendingTask, syncedTask]);
  await enqueue({ type: 'create', taskId: pendingTask.id, payload: taskPayload(pendingTask) });
  jest.mocked(api.createTask).mockResolvedValue({ kind: 'ok', remoteId: 21 });
  jest.mocked(api.updateTask).mockResolvedValue({ kind: 'ok' });

  await renderList();

  expect(await screen.findByText('Pendiente')).toBeTruthy();
  await waitFor(() => {
    expect(api.createTask).toHaveBeenCalled();
    expect(screen.getAllByTestId('sync-check-badge')).toHaveLength(2);
  });

  await fireEvent.press(screen.getByRole('button', { name: 'Sincronizar tarea Lista' }));

  await waitFor(() => {
    expect(api.updateTask).toHaveBeenCalledWith(8, taskPayload(syncedTask));
  });
});

it('muestra aviso de error si falla la sincronización manual de una tarea', async () => {
  await storage.saveTasks([pendingTask]);
  await enqueue({ type: 'create', taskId: pendingTask.id, payload: taskPayload(pendingTask) });
  jest.mocked(api.createTask).mockResolvedValue({ kind: 'stop' });

  await renderList();

  await fireEvent.press(await screen.findByRole('button', { name: 'Reintentar Pendiente' }));

  await waitFor(() => {
    expect(screen.getByText(SYNC_MESSAGES.SYNC_SERVER_ERROR)).toBeTruthy();
  });
  expect(screen.queryByTestId('sync-check-badge')).toBeNull();
});

it('muestra aviso claro al tocar sincronizar sin conexión y en la alerta superior', async () => {
  await storage.saveTasks([pendingTask]);
  await enqueue({ type: 'create', taskId: pendingTask.id, payload: taskPayload(pendingTask) });
  setOnline(false);
  jest.spyOn(NetInfo, 'fetch').mockResolvedValue({
    isConnected: false,
    isInternetReachable: false,
  } as Awaited<ReturnType<typeof NetInfo.fetch>>);

  await renderList();

  expect(await screen.findByText('Sin conexión · 1')).toBeTruthy();
  await fireEvent.press(
    screen.getByRole('button', {
      name: 'Sin conexión a internet. 1 cambio pendiente; sincronízalo cuando vuelva la conexión.',
    }),
  );
  expect(
    await screen.findByText(
      'Sin conexión a internet. 1 cambio pendiente; sincronízalo cuando vuelva la conexión.',
    ),
  ).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'Reintentar Pendiente' }));

  await waitFor(() => {
    expect(screen.getByText(SYNC_MESSAGES.SYNC_OFFLINE)).toBeTruthy();
  });
  expect(api.createTask).not.toHaveBeenCalled();
});

it('mantiene el mensaje cuando la API rechaza la tarea (4xx)', async () => {
  await storage.saveTasks([pendingTask]);
  await enqueue({ type: 'create', taskId: pendingTask.id, payload: taskPayload(pendingTask) });
  jest.mocked(api.createTask).mockResolvedValue({ kind: 'drop', status: 400 });

  await renderList();

  await fireEvent.press(await screen.findByRole('button', { name: 'Reintentar Pendiente' }));

  await waitFor(() => {
    expect(screen.getByText(SYNC_MESSAGES.SYNC_REJECTED)).toBeTruthy();
  });
});

it('quita el check si la tarea ya no está en la API y permite volver a sincronizarla', async () => {
  await storage.saveTasks([syncedTask]);
  jest.mocked(api.listTaskIds).mockResolvedValue({ kind: 'ok', ids: [] });
  jest.mocked(api.createTask).mockResolvedValue({ kind: 'ok', remoteId: 40 });

  await renderList();

  expect(await screen.findByText('Lista')).toBeTruthy();
  await waitFor(() => {
    expect(screen.queryByTestId('sync-check-badge')).toBeNull();
  });

  await fireEvent.press(screen.getByRole('button', { name: 'Reintentar Lista' }));

  await waitFor(() => {
    expect(screen.getByText('Tarea sincronizada')).toBeTruthy();
  });
  expect(api.createTask).toHaveBeenCalledWith(taskPayload(syncedTask));
  expect(screen.getByTestId('sync-check-badge')).toBeTruthy();
});

it('al crear una tarea con red llama a la API y queda sincronizada sin pulsar el botón', async () => {
  jest.mocked(api.createTask).mockResolvedValue({ kind: 'ok', remoteId: 55 });

  await renderList();

  await fireEvent.press(await screen.findByRole('button', { name: 'Agregar prueba' }));

  expect(await screen.findByText('Nueva local')).toBeTruthy();
  await waitFor(() => {
    expect(api.createTask).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('sync-check-badge')).toBeTruthy();
  });
});

async function openLogoutDialog() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Cuenta de Luis' }));
  await fireEvent.press(await screen.findByRole('menuitem', { name: 'Cerrar sesión' }));
}

it('pedir cerrar sesión muestra el diálogo y Cancelar no llama a logout', async () => {
  await renderList();

  await openLogoutDialog();

  expect(await screen.findByText('¿Seguro que quieres cerrar sesión?')).toBeTruthy();
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();

  const cancel = screen.getAllByRole('button', { name: 'Cancelar' });
  await fireEvent.press(cancel[cancel.length - 1]);

  await waitFor(() => {
    expect(screen.queryByText('¿Seguro que quieres cerrar sesión?')).toBeNull();
  });
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Cuenta de Luis' })).toBeTruthy();
});

it('confirmar el diálogo llama a logout', async () => {
  await renderList();

  await openLogoutDialog();
  await fireEvent.press(await screen.findByRole('button', { name: 'Cerrar sesión' }));

  await waitFor(() => {
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('auth-token');
  });
  expect(screen.getByRole('button', { name: 'Cuenta' })).toBeTruthy();
});

it('sin conexión el aviso distingue un cambio de varios', async () => {
  setOnline(false);
  await storage.saveTasks([pendingTask]);
  await enqueue({ type: 'create', taskId: pendingTask.id, payload: taskPayload(pendingTask) });

  await renderList();
  await openLogoutDialog();

  expect(
    await screen.findByText(
      'Tienes 1 cambio sin sincronizar. Si cierras sesión se mantendrán en este dispositivo hasta que vuelvas a entrar.',
    ),
  ).toBeTruthy();

  const cancel = screen.getAllByRole('button', { name: 'Cancelar' });
  await fireEvent.press(cancel[cancel.length - 1]);
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
});

it('sin conexión el aviso usa el plural cuando hay dos cambios', async () => {
  const second: Task = { ...pendingTask, id: 't3', titulo: 'Otra' };
  setOnline(false);
  await storage.saveTasks([pendingTask, second]);
  await enqueue({ type: 'create', taskId: pendingTask.id, payload: taskPayload(pendingTask) });
  await enqueue({ type: 'create', taskId: second.id, payload: taskPayload(second) });

  await renderList();
  await openLogoutDialog();

  expect(
    await screen.findByText(
      'Tienes 2 cambios sin sincronizar. Si cierras sesión se mantendrán en este dispositivo hasta que vuelvas a entrar.',
    ),
  ).toBeTruthy();
});

it('con conexión y cambios pendientes sincroniza antes de cerrar la sesión', async () => {
  await storage.saveTasks([pendingTask]);
  await enqueue({ type: 'create', taskId: pendingTask.id, payload: taskPayload(pendingTask) });
  let release: () => void = () => undefined;
  let gate = Promise.resolve();
  const process = jest.spyOn(sync, 'processQueue').mockImplementation(() => gate.then(() => ({ synced: 0, patches: [] })));

  await renderList();
  await screen.findByText('Pendiente');
  gate = new Promise((resolve) => {
    release = resolve;
  });
  await openLogoutDialog();

  expect(await screen.findByText('¿Seguro que quieres cerrar sesión?')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));

  expect(await screen.findByText('Sincronizando…')).toBeTruthy();
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();

  release();
  await waitFor(() => {
    expect(process).toHaveBeenCalled();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('auth-token');
  });
});
