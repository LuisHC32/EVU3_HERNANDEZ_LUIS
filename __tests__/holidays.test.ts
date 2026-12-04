import { beforeEach, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { getHoliday } from '../src/services/holidays';

const navidad = { date: '2026-12-25', localName: 'Navidad', name: 'Christmas Day' };

beforeEach(async () => {
  jest.useRealTimers();
  await AsyncStorage.clear();
  jest.restoreAllMocks();
});

it('devuelve el feriado, null si la fecha es normal, y la segunda consulta usa caché', async () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => [navidad],
  } as Response);

  await expect(getHoliday('2026-12-25')).resolves.toEqual({ fecha: '2026-12-25', nombre: 'Navidad' });
  await expect(getHoliday('2026-12-24')).resolves.toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('un error o un timeout no lanza', async () => {
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('falló'));
  await expect(getHoliday('2026-01-01')).resolves.toBeNull();

  const hang: typeof fetch = (_url, init) => {
    const { promise, reject } = Promise.withResolvers<Response>();
    init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
    return promise;
  };
  jest.spyOn(globalThis, 'fetch').mockImplementation(hang);
  jest.useFakeTimers();
  try {
    const pending = getHoliday('2026-05-21');
    await jest.advanceTimersByTimeAsync(5000);
    await expect(pending).resolves.toBeNull();
  } finally {
    jest.useRealTimers();
  }
});
