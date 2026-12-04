import { beforeEach, expect, it, jest } from '@jest/globals';
import { fireEvent, render } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from '../src/context/AuthContext';
import { LoginScreen } from '../src/screens/LoginScreen';
import { ResetPasswordScreen } from '../src/screens/ResetPasswordScreen';
import * as auth from '../src/services/auth';
import { setOnline } from '../src/services/network';
import { theme } from '../src/theme/theme';
import type { AuthStackParamList } from '../src/types/navigation';

jest.mock('../src/services/auth', () => ({
  login: jest.fn(),
  register: jest.fn(),
  fetchMe: jest.fn(async () => 'offline'),
  forgotPassword: jest.fn(),
  resetPassword: jest.fn(),
}));

jest.mock('../src/services/sync', () => ({
  pullTasks: jest.fn(async () => undefined),
  processQueue: jest.fn(async () => undefined),
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function renderReset() {
  const navigation = { navigate: jest.fn(), goBack: jest.fn() } as unknown as NativeStackScreenProps<
    AuthStackParamList,
    'ResetPassword'
  >['navigation'];
  const view = await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <PaperProvider theme={theme} settings={{ icon: () => null }}>
        <ResetPasswordScreen
          navigation={navigation}
          route={{ key: 'Reset', name: 'ResetPassword', params: { email: 'ana@test.com' } }}
        />
      </PaperProvider>
    </SafeAreaProvider>,
  );
  return { navigation, ...view };
}

async function renderLogin() {
  const navigation = { navigate: jest.fn(), goBack: jest.fn() } as unknown as NativeStackScreenProps<
    AuthStackParamList,
    'Login'
  >['navigation'];
  const view = await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <PaperProvider theme={theme} settings={{ icon: () => null }}>
        <AuthProvider>
          <LoginScreen navigation={navigation} route={{ key: 'Login', name: 'Login' }} />
        </AuthProvider>
      </PaperProvider>
    </SafeAreaProvider>,
  );
  return { navigation, ...view };
}

beforeEach(() => {
  jest.clearAllMocks();
  setOnline(true);
});

it('no envía el cambio si el código o las contraseñas no son válidos', async () => {
  const view = await renderReset();

  await fireEvent.press(view.getByRole('button', { name: 'Restablecer contraseña' }));

  expect(await view.findByText('El código debe tener 6 dígitos.')).toBeTruthy();
  expect(view.getByText('La contraseña es obligatoria.')).toBeTruthy();
  expect(auth.resetPassword).not.toHaveBeenCalled();
  expect(view.navigation.navigate).not.toHaveBeenCalled();

  await fireEvent.changeText(view.getByLabelText('Código'), '123456');
  await fireEvent.changeText(view.getByLabelText('Nueva contraseña'), 'secreto12');
  await fireEvent.changeText(view.getByLabelText('Confirmar contraseña'), 'otra12345');
  await fireEvent.press(view.getByRole('button', { name: 'Restablecer contraseña' }));

  expect(await view.findByText('Las contraseñas no coinciden.')).toBeTruthy();
  expect(auth.resetPassword).not.toHaveBeenCalled();
});

it('desde el login abre la recuperación de contraseña', async () => {
  const view = await renderLogin();

  await fireEvent.press(view.getByRole('button', { name: '¿Olvidaste tu contraseña?' }));

  expect(view.navigation.navigate).toHaveBeenCalledWith('ForgotPassword');
});

it('sin conexión no llama a la API y avisa', async () => {
  setOnline(false);
  const view = await renderReset();

  await fireEvent.changeText(view.getByLabelText('Código'), '123456');
  await fireEvent.changeText(view.getByLabelText('Nueva contraseña'), 'secreto12');
  await fireEvent.changeText(view.getByLabelText('Confirmar contraseña'), 'secreto12');
  await fireEvent.press(view.getByRole('button', { name: 'Restablecer contraseña' }));

  expect(await view.findByText('Necesitas conexión para recuperar tu contraseña.')).toBeTruthy();
  expect(auth.resetPassword).not.toHaveBeenCalled();
});
