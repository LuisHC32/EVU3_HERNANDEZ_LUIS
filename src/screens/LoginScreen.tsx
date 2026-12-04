import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput as RNTextInput,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ActivityIndicator, Icon, Snackbar, Text } from 'react-native-paper';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../context/AuthContext';
import { palette } from '../theme/theme';
import type { AuthStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { login, notice, clearNotice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState<'email' | 'password' | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [snack, setSnack] = useState<string | null>(null);

  useEffect(() => {
    if (notice) setSnack(notice);
  }, [notice]);

  useEffect(() => {
    if (route.params?.notice) setSnack(route.params.notice);
  }, [route.params?.notice]);

  const submit = async () => {
    const emailLimpio = email.trim();
    const nextEmail = !emailLimpio ? 'El email es obligatorio.' : emailLimpio.includes('@') ? null : 'El email no es válido.';
    const nextPassword = password.length === 0 ? 'La contraseña es obligatoria.' : null;
    setEmailError(nextEmail);
    setPasswordError(nextPassword);
    if (nextEmail || nextPassword) return;

    setSubmitting(true);
    try {
      const error = await login(emailLimpio, password);
      if (error) setSnack(error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.scroll, { paddingBottom: 8 + insets.bottom }]}
        >
          <View style={styles.main}>
            <View style={styles.header}>
              <View style={styles.mark}>
                <Icon source="check-circle-outline" size={32} color={palette.primaryContainer} />
              </View>
              <Text style={styles.title}>Bienvenido</Text>
              <Text style={styles.subtitle}>Inicia sesión para gestionar tus tareas</Text>
            </View>

            <View style={styles.form}>
              <View style={styles.field}>
                <Text style={styles.label}>Correo electrónico</Text>
                <View style={[styles.box, focused === 'email' && styles.boxFocused, emailError ? styles.boxError : null]}>
                  <Icon source="email-outline" size={24} color={palette.onSurfaceVariant} />
                  <RNTextInput
                    value={email}
                    onChangeText={setEmail}
                    onFocus={() => setFocused('email')}
                    onBlur={() => setFocused((current) => (current === 'email' ? null : current))}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    autoComplete="email"
                    placeholder="nombre@ejemplo.com"
                    placeholderTextColor={palette.outline}
                    accessibilityLabel="Correo electrónico"
                    style={styles.input}
                  />
                </View>
                {emailError ? <Text style={styles.error}>{emailError}</Text> : null}
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Contraseña</Text>
                <View style={[styles.box, focused === 'password' && styles.boxFocused, passwordError ? styles.boxError : null]}>
                  <Icon source="lock-outline" size={24} color={palette.onSurfaceVariant} />
                  <RNTextInput
                    value={password}
                    onChangeText={setPassword}
                    onFocus={() => setFocused('password')}
                    onBlur={() => setFocused((current) => (current === 'password' ? null : current))}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="password"
                    placeholder="••••••••"
                    placeholderTextColor={palette.outline}
                    accessibilityLabel="Contraseña"
                    style={styles.input}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    onPress={() => setShowPassword((current) => !current)}
                    style={styles.eye}
                  >
                    <Icon source={showPassword ? 'eye-off' : 'eye'} size={24} color={palette.onSurfaceVariant} />
                  </Pressable>
                </View>
                {passwordError ? <Text style={styles.error}>{passwordError}</Text> : null}
              </View>

              <View style={styles.forgotRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="¿Olvidaste tu contraseña?"
                  onPress={() => navigation.navigate('ForgotPassword')}
                  style={styles.forgot}
                >
                  <Text style={styles.forgotLabel}>¿Olvidaste tu contraseña?</Text>
                </Pressable>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Iniciar sesión"
                disabled={submitting}
                onPress={() => void submit()}
                style={({ pressed }) => [styles.submit, pressed && styles.submitPressed, submitting && styles.submitDisabled]}
              >
                {submitting ? <ActivityIndicator color={palette.onPrimary} /> : <Text style={styles.submitLabel}>Iniciar sesión</Text>}
              </Pressable>
            </View>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerPrompt}>¿No tienes una cuenta?</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Regístrate"
              disabled={submitting}
              onPress={() => navigation.navigate('Register')}
              style={styles.footerLink}
            >
              <Text style={styles.footerLinkLabel}>Regístrate</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <Snackbar
        visible={snack !== null}
        onDismiss={() => {
          setSnack(null);
          clearNotice();
        }}
        duration={4000}
        wrapperStyle={{ bottom: insets.bottom }}
      >
        {snack ?? ''}
      </Snackbar>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.surface },
  body: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'space-between', paddingHorizontal: 16 },
  main: { flexGrow: 1, justifyContent: 'center', paddingVertical: 32, gap: 32 },
  header: { alignItems: 'center' },
  mark: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: palette.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
  },
  title: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '500',
    color: palette.onSurface,
    marginBottom: 4,
  },
  subtitle: { fontSize: 14, lineHeight: 20, color: palette.onSurfaceVariant, textAlign: 'center' },
  form: { gap: 16 },
  field: { gap: 4 },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '500', color: palette.onSurfaceVariant, paddingHorizontal: 4 },
  box: {
    height: 56,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: palette.outline,
    backgroundColor: palette.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
  },
  boxFocused: { borderWidth: 2, borderColor: palette.primaryContainer },
  boxError: { borderColor: palette.error },
  input: { flex: 1, height: 56, paddingHorizontal: 12, fontSize: 16, color: palette.onSurface },
  eye: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  error: { color: palette.error, fontSize: 12, lineHeight: 16, paddingHorizontal: 4 },
  forgotRow: { alignItems: 'flex-end' },
  forgot: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  forgotLabel: { fontSize: 14, lineHeight: 20, fontWeight: '500', color: palette.primaryContainer },
  submit: {
    height: 48,
    borderRadius: 999,
    backgroundColor: palette.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
  },
  submitPressed: { transform: [{ scale: 0.98 }] },
  submitDisabled: { opacity: 0.7 },
  submitLabel: { color: palette.onPrimary, fontSize: 14, lineHeight: 20, fontWeight: '500' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingBottom: 8 },
  footerPrompt: { fontSize: 14, lineHeight: 20, color: palette.onSurfaceVariant },
  footerLink: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  footerLinkLabel: { fontSize: 14, lineHeight: 20, fontWeight: '500', color: palette.primaryContainer },
});
