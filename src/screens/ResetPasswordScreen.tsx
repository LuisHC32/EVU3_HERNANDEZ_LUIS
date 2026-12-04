import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { HelperText, Snackbar, Text, TextInput } from 'react-native-paper';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Header } from '../components/Header';
import { PrimaryButton } from '../components/PrimaryButton';
import { resetPassword } from '../services/auth';
import { isOnline } from '../services/network';
import { palette } from '../theme/theme';
import type { AuthStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<AuthStackParamList, 'ResetPassword'>;

const OFFLINE = 'Necesitas conexión para recuperar tu contraseña.';

export function ResetPasswordScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [snack, setSnack] = useState<string | null>(null);

  const submit = async () => {
    const nextCode = /^\d{6}$/.test(code) ? null : 'El código debe tener 6 dígitos.';
    const nextPassword =
      password.length === 0 ? 'La contraseña es obligatoria.' : password.length < 8 ? 'La contraseña debe tener al menos 8 caracteres.' : null;
    const nextConfirm = confirm !== password ? 'Las contraseñas no coinciden.' : null;
    setCodeError(nextCode);
    setPasswordError(nextPassword);
    setConfirmError(nextConfirm);
    if (nextCode || nextPassword || nextConfirm) return;
    if (!isOnline()) {
      setSnack(OFFLINE);
      return;
    }

    setSubmitting(true);
    try {
      const result = await resetPassword(route.params.email, code, password);
      if (!result.ok) {
        setSnack(result.error);
        return;
      }
      navigation.navigate('Login', { notice: 'Contraseña actualizada. Inicia sesión.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right']}>
      <Header title="Nueva contraseña" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.scroll, { paddingBottom: 24 + insets.bottom }]}>
          {route.params.message ? (
            <Text variant="bodyMedium" style={styles.lead}>
              {route.params.message}
            </Text>
          ) : (
            <Text variant="bodyMedium" style={styles.lead}>
              Ingresa el código de 6 dígitos y elige una contraseña nueva.
            </Text>
          )}
          <TextInput
            mode="outlined"
            label="Código"
            value={code}
            onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            error={codeError !== null}
            style={styles.input}
            accessibilityLabel="Código"
          />
          <HelperText type={codeError ? 'error' : 'info'} visible>
            {codeError ?? ' '}
          </HelperText>
          <TextInput
            mode="outlined"
            label="Nueva contraseña"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            error={passwordError !== null}
            style={styles.input}
            accessibilityLabel="Nueva contraseña"
            right={
              <TextInput.Icon
                icon={showPassword ? 'eye-off' : 'eye'}
                onPress={() => setShowPassword((current) => !current)}
                accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              />
            }
          />
          <HelperText type={passwordError ? 'error' : 'info'} visible>
            {passwordError ?? ' '}
          </HelperText>
          <TextInput
            mode="outlined"
            label="Confirmar contraseña"
            value={confirm}
            onChangeText={setConfirm}
            secureTextEntry={!showPassword}
            error={confirmError !== null}
            style={styles.input}
            accessibilityLabel="Confirmar contraseña"
          />
          <HelperText type={confirmError ? 'error' : 'info'} visible>
            {confirmError ?? ' '}
          </HelperText>
          <PrimaryButton label="Restablecer contraseña" onPress={() => void submit()} disabled={submitting} />
        </ScrollView>
      </KeyboardAvoidingView>
      <Snackbar visible={snack !== null} onDismiss={() => setSnack(null)} duration={4000} wrapperStyle={{ bottom: insets.bottom }}>
        {snack ?? ''}
      </Snackbar>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.surface },
  body: { flex: 1 },
  scroll: { padding: 16 },
  lead: { color: palette.onSurfaceVariant, marginBottom: 16 },
  input: { backgroundColor: palette.surface },
});
