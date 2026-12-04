import { afterEach, expect, it, jest } from '@jest/globals';
import * as SecureStore from 'expo-secure-store';
import { Text, View } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { AuthProvider, useAuth } from '../src/context/AuthContext';
import * as auth from '../src/services/auth';
import { setActiveUser, setToken } from '../src/services/session';

jest.mock('../src/services/auth', () => ({
  login: jest.fn(),
  register: jest.fn(),
  fetchMe: jest.fn(async () => 'offline'),
}));

jest.mock('../src/services/sync', () => ({
  pullTasks: jest.fn(async () => undefined),
  processQueue: jest.fn(async () => undefined),
}));

function Harness() {
  const { login, logout, user } = useAuth();
  return (
    <View>
      <Text>{user ? user.nombre : 'nadie'}</Text>
      <Text accessibilityRole="button" onPress={() => void login('luis@test.com', 'secreto12')}>
        entrar
      </Text>
      <Text accessibilityRole="button" onPress={() => void logout(true)}>
        salir
      </Text>
    </View>
  );
}

afterEach(() => {
  setToken(null);
  setActiveUser(1);
});

it('login guarda el token y logout lo borra', async () => {
  jest.mocked(auth.login).mockResolvedValue({
    ok: true,
    token: 'tok',
    user: { id: 7, nombre: 'Luis', email: 'luis@test.com' },
  });

  await render(
    <AuthProvider>
      <Harness />
    </AuthProvider>,
  );

  await waitFor(() => {
    expect(screen.getByText('nadie')).toBeTruthy();
  });
  await fireEvent.press(screen.getByRole('button', { name: 'entrar' }));

  await waitFor(() => {
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('auth-token', 'tok');
    expect(screen.getByText('Luis')).toBeTruthy();
  });

  await fireEvent.press(screen.getByRole('button', { name: 'salir' }));

  await waitFor(() => {
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('auth-token');
    expect(screen.getByText('nadie')).toBeTruthy();
  });
});
