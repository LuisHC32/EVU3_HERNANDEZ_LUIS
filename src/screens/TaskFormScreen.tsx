import { type ComponentRef, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useHeaderHeight } from '@react-navigation/elements';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ActivityIndicator, Button, HelperText, Snackbar, Text, TextInput } from 'react-native-paper';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { DueDateField } from '../components/DueDateField';
import { Header } from '../components/Header';
import { PhotoPicker } from '../components/PhotoPicker';
import { PrimaryButton } from '../components/PrimaryButton';
import { useTasks } from '../context/TasksContext';
import { getHoliday } from '../services/holidays';
import { getCurrentLocation } from '../services/location';
import { palette } from '../theme/theme';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'TaskForm'>;

const TITLE_MAX_LENGTH = 120;
const SAVED_NO_PERMISSION = 'Tarea guardada sin ubicación: permiso denegado.';
const SAVED_NO_LOCATION = 'Tarea guardada sin ubicación.';

export function TaskFormScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const { tasks, addTask, updateTask } = useTasks();
  const taskId = route.params?.taskId;
  const existing = taskId ? tasks.find((task) => task.id === taskId) : undefined;
  const isEditing = Boolean(existing);

  const [titulo, setTitulo] = useState(existing?.titulo ?? '');
  const [descripcion, setDescripcion] = useState(existing?.descripcion ?? '');
  const [photoUris, setPhotoUris] = useState(existing?.photoUris ?? []);
  const [address, setAddress] = useState(existing?.location?.address ?? '');
  const [fechaLimite, setFechaLimite] = useState(existing?.fechaLimite);
  const [tituloError, setTituloError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const goBack = () => navigation.goBack();

  const handleTitleChange = (value: string) => {
    setTitulo(value);
    if (value.length > 0) {
      setTituloError(false);
    }
  };

  const handleSave = async () => {
    const tituloLimpio = titulo.trim();
    const descripcionLimpia = descripcion.trim();

    if (!tituloLimpio || locating || saving) {
      if (!tituloLimpio) setTituloError(true);
      return;
    }

    const baseInput = {
      titulo: tituloLimpio,
      descripcion: descripcionLimpia,
      photoUris,
    };
    const typedAddress = address.trim();

    setSaving(true);
    if (!existing) setLocating(true);
    try {
      const [feriado, capture] = await Promise.all([
        fechaLimite ? getHoliday(fechaLimite) : Promise.resolve(null),
        existing ? Promise.resolve(null) : getCurrentLocation(),
      ]);
      const dated = {
        ...baseInput,
        ...(fechaLimite ? { fechaLimite } : {}),
        ...(feriado ? { feriado } : {}),
      };
      const holidayNote = feriado ? `La fecha límite es día feriado (${feriado.nombre})` : undefined;

      if (existing) {
        const location = existing.location
          ? {
              latitude: existing.location.latitude,
              longitude: existing.location.longitude,
              ...(typedAddress ? { address: typedAddress } : {}),
            }
          : undefined;
        updateTask(existing.id, location ? { ...dated, location } : dated, holidayNote);
        goBack();
        return;
      }

      const location = capture?.location
        ? {
            latitude: capture.location.latitude,
            longitude: capture.location.longitude,
            ...(typedAddress || capture.location.address
              ? { address: typedAddress || capture.location.address }
              : {}),
          }
        : undefined;
      const base = location ? 'Tarea guardada' : capture?.denied ? SAVED_NO_PERMISSION : SAVED_NO_LOCATION;
      addTask(location ? { ...dated, location } : dated, holidayNote ?? base);
      goBack();
    } catch {
      setLocating(false);
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right']}>
      <Header title={isEditing ? 'Editar tarea' : 'Nueva Tarea'} onBack={goBack} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={headerHeight}
      >
      <ScrollView
        ref={scrollRef}
        style={styles.body}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scroll, { paddingBottom: 120 }]}
      >
          {taskId && !existing ? (
            <View style={styles.missing}>
              <Text variant="bodyLarge" style={styles.missingText}>
                No se encontró la tarea.
              </Text>
              <Button mode="text" onPress={goBack} contentStyle={styles.textButton}>
                Volver
              </Button>
            </View>
          ) : (
            <View style={styles.form}>
              <View>
                <TextInput
                  mode="outlined"
                  label="Título *"
                  value={titulo}
                  onChangeText={handleTitleChange}
                  placeholder="Ej. Comprar leche"
                  maxLength={TITLE_MAX_LENGTH}
                  error={tituloError}
                  right={
                    tituloError ? (
                      <TextInput.Icon icon="alert-circle" color={palette.error} />
                    ) : undefined
                  }
                  style={styles.input}
                  accessibilityLabel="Título"
                  accessibilityHint="Campo obligatorio"
                />
                <View style={styles.supportRow}>
                  <HelperText
                    type={tituloError ? 'error' : 'info'}
                    visible
                    style={styles.helperFlex}
                  >
                    {tituloError ? 'El título es obligatorio.' : 'Sé específico y conciso.'}
                  </HelperText>
                  <HelperText type="info" visible style={styles.counter}>
                    {`${titulo.length} / ${TITLE_MAX_LENGTH}`}
                  </HelperText>
                </View>
              </View>

              <View>
                <TextInput
                  mode="outlined"
                  label="Descripción (opcional)"
                  value={descripcion}
                  onChangeText={setDescripcion}
                  placeholder="Agrega notas o detalles sobre la tarea..."
                  multiline
                  style={[styles.input, styles.area]}
                  accessibilityLabel="Descripción"
                />
                <HelperText type="info" visible>
                  Formatos sugeridos: enlaces, pasos o recordatorios.
                </HelperText>
              </View>

              <PhotoPicker
                uris={photoUris}
                onChange={setPhotoUris}
                onNotice={setNotice}
                disabled={locating}
              />

              <DueDateField value={fechaLimite} onChange={setFechaLimite} disabled={locating || saving} />

              <TextInput
                mode="outlined"
                label="Ubicación (opcional)"
                value={address}
                onChangeText={setAddress}
                placeholder="Ej. Supermercado Central, Av. Principal 123"
                maxLength={100}
                left={<TextInput.Icon icon="map-marker" />}
                style={styles.input}
                disabled={locating}
                accessibilityLabel="Ubicación"
                onFocus={() => {
                  setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
                }}
              />

              {locating ? (
                <View style={styles.locating} accessibilityLabel="Obteniendo ubicación">
                  <ActivityIndicator />
                  <Text variant="bodyMedium" style={styles.locatingText}>
                    Obteniendo ubicación…
                  </Text>
                </View>
              ) : null}

              <View style={styles.actions}>
                <PrimaryButton
                  icon="content-save"
                  label={isEditing ? 'Actualizar tarea' : 'Guardar tarea'}
                  onPress={() => {
                    void handleSave();
                  }}
                  disabled={locating || saving}
                />
                <Button mode="text" onPress={goBack} contentStyle={styles.textButton}>
                  Descartar cambios
                </Button>
              </View>
            </View>
          )}
      </ScrollView>
      </KeyboardAvoidingView>

      <Snackbar
        visible={notice !== null}
        onDismiss={() => setNotice(null)}
        duration={4000}
        wrapperStyle={{ bottom: insets.bottom }}
      >
        {notice ?? ''}
      </Snackbar>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: palette.surface,
  },
  body: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
  },
  form: {
    padding: 16,
    gap: 24,
  },
  input: {
    backgroundColor: palette.surface,
  },
  area: {
    minHeight: 120,
  },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  helperFlex: {
    flex: 1,
  },
  counter: {
    textAlign: 'right',
  },
  locating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
  },
  locatingText: {
    color: palette.onSurfaceVariant,
  },
  actions: {
    gap: 8,
    marginTop: 16,
  },
  textButton: {
    minHeight: 48,
  },
  missing: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  missingText: {
    color: palette.onSurface,
    textAlign: 'center',
  },
});
