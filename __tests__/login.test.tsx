import { beforeEach, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from '../src/context/AuthContext';
import { LoginScreen } from '../src/screens/LoginScreen';
import * as auth from '../src/services/auth';
import { theme } from '../src/theme/theme';
import type { AuthStackParamList } from '../src/types/navigation';

jest.mock('../src/services/auth', () => ({
  login: jest.fn(),
  register: jest.fn(),
  fetchMe: jest.fn(async () => 'offline'),
}));

jest.mock('../src/services/sync', () => ({
  pullTasks: jest.fn(async () => undefined),
  processQueue: jest.fn(async () => undefined),
}));

type LoginProps = NativeStackScreenProps<AuthStackParamList, 'Login'>;

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function renderLogin() {
  const navigation = { navigate: jest.fn(), goBack: jest.fn() } as unknown as LoginProps['navigation'];
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <PaperProvider theme={theme} settings={{ icon: () => null }}>
        <AuthProvider>
          <LoginScreen navigation={navigation} route={{ key: 'Login', name: 'Login' } as LoginProps['route']} />
        </AuthProvider>
      </PaperProvider>
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
});

it('exige email y contraseña antes de llamar a la API', async () => {
  await renderLogin();

  await fireEvent.press(screen.getByRole('button', { name: 'Iniciar sesión' }));

  expect(await screen.findByText('El email es obligatorio.')).toBeTruthy();
  expect(screen.getByText('La contraseña es obligatoria.')).toBeTruthy();
  expect(auth.login).not.toHaveBeenCalled();
});

it('muestra el error que devuelve la API', async () => {
  jest.mocked(auth.login).mockResolvedValue({ ok: false, error: 'Email o contraseña incorrectos' });
  await renderLogin();

  await fireEvent.changeText(screen.getByLabelText('Correo electrónico'), 'ana@test.com');
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'secreto12');
  await fireEvent.press(screen.getByRole('button', { name: 'Iniciar sesión' }));

  expect(await screen.findByText('Email o contraseña incorrectos')).toBeTruthy();
});
