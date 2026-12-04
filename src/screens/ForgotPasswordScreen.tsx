import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { HelperText, Snackbar, Text, TextInput } from 'react-native-paper';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Header } from '../components/Header';
import { PrimaryButton } from '../components/PrimaryButton';
import { forgotPassword } from '../services/auth';
import { isOnline } from '../services/network';
import { palette } from '../theme/theme';
import type { AuthStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

const OFFLINE = 'Necesitas conexión para recuperar tu contraseña.';

export function ForgotPasswordScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [snack, setSnack] = useState<string | null>(null);

  const submit = async () => {
    const emailLimpio = email.trim();
    const nextEmail = !emailLimpio ? 'El email es obligatorio.' : emailLimpio.includes('@') ? null : 'El email no es válido.';
    setEmailError(nextEmail);
    if (nextEmail) return;
    if (!isOnline()) {
      setSnack(OFFLINE);
      return;
    }

    setSubmitting(true);
    try {
      const result = await forgotPassword(emailLimpio);
      if (!result.ok) {
        setSnack(result.error);
        return;
      }
      navigation.navigate('ResetPassword', { email: emailLimpio, message: result.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right']}>
      <Header title="Recuperar contraseña" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.scroll, { paddingBottom: 24 + insets.bottom }]}>
          <Text variant="bodyMedium" style={styles.lead}>
            Te enviaremos un código de 6 dígitos si el correo está registrado.
          </Text>
          <TextInput
            mode="outlined"
            label="Correo electrónico"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            error={emailError !== null}
            style={styles.input}
            accessibilityLabel="Correo electrónico"
          />
          <HelperText type={emailError ? 'error' : 'info'} visible>
            {emailError ?? ' '}
          </HelperText>
          <PrimaryButton label="Enviar código" onPress={() => void submit()} disabled={submitting} />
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
