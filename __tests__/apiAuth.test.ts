import { afterEach, expect, it, jest } from '@jest/globals';

import { createTask } from '../src/services/api';
import { notifyUnauthorized, setToken, setUnauthorizedHandler } from '../src/services/session';

afterEach(() => {
  delete process.env.EXPO_PUBLIC_API_URL;
  setUnauthorizedHandler(null);
  setToken(null);
  jest.restoreAllMocks();
});

it('envía Authorization y un 401 cierra la sesión una sola vez', async () => {
  process.env.EXPO_PUBLIC_API_URL = 'http://10.0.0.2:3000';
  setToken('abc');
  const handler = jest.fn();
  setUnauthorizedHandler(handler);
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 201,
    json: async () => ({ id: 3 }),
  } as Response);

  await createTask({ titulo: 'A', descripcion: '', completada: false });

  const init = fetchMock.mock.calls[0]?.[1];
  const headers = init && typeof init === 'object' && 'headers' in init ? init.headers : undefined;
  expect(headers).toMatchObject({ Authorization: 'Bearer abc' });

  fetchMock.mockResolvedValue({
    ok: false,
    status: 401,
    json: async () => ({ error: 'no' }),
  } as Response);
  await createTask({ titulo: 'B', descripcion: '', completada: false });
  await createTask({ titulo: 'C', descripcion: '', completada: false });
  expect(handler).toHaveBeenCalledTimes(1);
  notifyUnauthorized();
  expect(handler).toHaveBeenCalledTimes(1);
});
