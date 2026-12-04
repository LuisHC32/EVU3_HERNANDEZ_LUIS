import { useState } from 'react';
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

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { register } = useAuth();
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [focused, setFocused] = useState<'nombre' | 'email' | 'password' | 'confirm' | null>(null);
  const [nombreError, setNombreError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [snack, setSnack] = useState<string | null>(null);

  const submit = async () => {
    const nombreLimpio = nombre.trim();
    const emailLimpio = email.trim();
    const nextNombre = nombreLimpio ? null : 'El nombre es obligatorio.';
    const nextEmail = !emailLimpio ? 'El email es obligatorio.' : emailLimpio.includes('@') ? null : 'El email no es válido.';
    const nextPassword =
      password.length === 0 ? 'La contraseña es obligatoria.' : password.length < 8 ? 'La contraseña debe tener al menos 8 caracteres.' : null;
    const nextConfirm = confirm !== password ? 'Las contraseñas no coinciden.' : null;
    setNombreError(nextNombre);
    setEmailError(nextEmail);
    setPasswordError(nextPassword);
    setConfirmError(nextConfirm);
    if (nextNombre || nextEmail || nextPassword || nextConfirm) return;

    setSubmitting(true);
    try {
      const error = await register(nombreLimpio, emailLimpio, password);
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
          contentContainerStyle={[styles.scroll, { paddingBottom: 24 + insets.bottom }]}
        >
          <View style={styles.header}>
            <View style={styles.mark}>
              <Icon source="check-circle" size={32} color={palette.primaryContainer} />
            </View>
            <Text style={styles.title}>Crear cuenta</Text>
            <Text style={styles.subtitle}>Regístrate para gestionar tus tareas</Text>
          </View>

          <View style={styles.form}>
            <Field
              label="Nombre completo"
              value={nombre}
              onChangeText={setNombre}
              placeholder="Ej. María García"
              error={nombreError}
              focused={focused === 'nombre'}
              onFocus={() => setFocused('nombre')}
              onBlur={() => setFocused((current) => (current === 'nombre' ? null : current))}
              autoComplete="name"
              accessibilityLabel="Nombre completo"
            />
            <Field
              label="Correo electrónico"
              value={email}
              onChangeText={setEmail}
              placeholder="nombre@ejemplo.com"
              error={emailError}
              focused={focused === 'email'}
              onFocus={() => setFocused('email')}
              onBlur={() => setFocused((current) => (current === 'email' ? null : current))}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              autoComplete="email"
              accessibilityLabel="Correo electrónico"
            />
            <Field
              label="Contraseña"
              value={password}
              onChangeText={setPassword}
              placeholder="Mínimo 8 caracteres"
              error={passwordError}
              focused={focused === 'password'}
              onFocus={() => setFocused('password')}
              onBlur={() => setFocused((current) => (current === 'password' ? null : current))}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password-new"
              accessibilityLabel="Contraseña"
              onToggleVisibility={() => setShowPassword((current) => !current)}
              visibilityLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              visibilityIcon={showPassword ? 'eye-off' : 'eye'}
            />
            <Field
              label="Confirmar contraseña"
              value={confirm}
              onChangeText={setConfirm}
              placeholder="Repite tu contraseña"
              error={confirmError}
              focused={focused === 'confirm'}
              onFocus={() => setFocused('confirm')}
              onBlur={() => setFocused((current) => (current === 'confirm' ? null : current))}
              secureTextEntry={!showConfirm}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password-new"
              accessibilityLabel="Confirmar contraseña"
              onToggleVisibility={() => setShowConfirm((current) => !current)}
              visibilityLabel={showConfirm ? 'Ocultar confirmación de contraseña' : 'Mostrar confirmación de contraseña'}
              visibilityIcon={showConfirm ? 'eye-off' : 'eye'}
            />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Registrarse"
              disabled={submitting}
              onPress={() => void submit()}
              style={({ pressed }) => [styles.submit, pressed && styles.submitPressed, submitting && styles.submitDisabled]}
            >
              {submitting ? <ActivityIndicator color={palette.onPrimary} /> : <Text style={styles.submitLabel}>Registrarse</Text>}
            </Pressable>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerPrompt}>¿Ya tienes una cuenta?</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Inicia sesión"
              disabled={submitting}
              onPress={() => navigation.navigate('Login')}
              style={styles.footerLink}
            >
              <Text style={styles.footerLinkLabel}>Inicia sesión</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <Snackbar visible={snack !== null} onDismiss={() => setSnack(null)} duration={4000} wrapperStyle={{ bottom: insets.bottom }}>
        {snack ?? ''}
      </Snackbar>
    </SafeAreaView>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  error: string | null;
  focused: boolean;
  onFocus: () => void;
  onBlur: () => void;
  accessibilityLabel: string;
  autoComplete?: 'name' | 'email' | 'password-new';
  autoCapitalize?: 'none' | 'sentences';
  autoCorrect?: boolean;
  keyboardType?: 'default' | 'email-address';
  secureTextEntry?: boolean;
  onToggleVisibility?: () => void;
  visibilityLabel?: string;
  visibilityIcon?: string;
};

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  focused,
  onFocus,
  onBlur,
  accessibilityLabel,
  autoComplete,
  autoCapitalize = 'sentences',
  autoCorrect = true,
  keyboardType = 'default',
  secureTextEntry = false,
  onToggleVisibility,
  visibilityLabel,
  visibilityIcon,
}: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, focused && styles.boxFocused, error ? styles.boxError : null]}>
        <RNTextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={onFocus}
          onBlur={onBlur}
          placeholder={placeholder}
          placeholderTextColor={palette.outline}
          accessibilityLabel={accessibilityLabel}
          autoComplete={autoComplete}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          keyboardType={keyboardType}
          secureTextEntry={secureTextEntry}
          style={styles.input}
        />
        {onToggleVisibility ? (
          <Pressable accessibilityRole="button" accessibilityLabel={visibilityLabel} onPress={onToggleVisibility} style={styles.eye}>
            <Icon source={visibilityIcon ?? 'eye'} size={24} color={palette.onSurfaceVariant} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.surface },
  body: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 32, gap: 24 },
  header: { alignItems: 'center', gap: 8 },
  mark: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: palette.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
  },
  title: { fontSize: 28, lineHeight: 36, fontWeight: '500', color: palette.onSurface },
  subtitle: { fontSize: 14, lineHeight: 20, color: palette.onSurfaceVariant, textAlign: 'center' },
  form: { gap: 16 },
  field: { gap: 4 },
  label: { fontSize: 12, lineHeight: 16, color: palette.onSurfaceVariant, paddingHorizontal: 4 },
  box: {
    height: 56,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: palette.outline,
    backgroundColor: palette.surface,
    flexDirection: 'row',
    alignItems: 'center',
  },
  boxFocused: { borderWidth: 2, borderColor: palette.primaryContainer },
  boxError: { borderColor: palette.error },
  input: { flex: 1, height: 56, paddingHorizontal: 16, fontSize: 16, color: palette.onSurface },
  eye: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  error: { color: palette.error, fontSize: 12, lineHeight: 16, paddingHorizontal: 4 },
  submit: {
    marginTop: 8,
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: palette.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
  },
  submitPressed: { transform: [{ scale: 0.98 }] },
  submitDisabled: { opacity: 0.7 },
  submitLabel: { color: palette.onPrimary, fontSize: 14, lineHeight: 20, fontWeight: '500' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  footerPrompt: { fontSize: 14, lineHeight: 20, color: palette.onSurfaceVariant },
  footerLink: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  footerLinkLabel: { fontSize: 14, lineHeight: 20, fontWeight: '500', color: palette.primary },
});
