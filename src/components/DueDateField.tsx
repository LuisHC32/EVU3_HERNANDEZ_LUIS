import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Button, IconButton, Text } from 'react-native-paper';

import { formatDueDate } from '../services/dates';
import { palette } from '../theme/theme';

type DueDateFieldProps = {
  value?: string;
  onChange: (value?: string) => void;
  disabled?: boolean;
};

export function DueDateField({ value, onChange, disabled = false }: DueDateFieldProps) {
  const [open, setOpen] = useState(false);

  const onPick = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS !== 'ios') setOpen(false);
    if (event.type === 'dismissed' || !date) return;
    onChange(toIso(date));
  };

  return (
    <View style={styles.wrap}>
      <Text variant="labelLarge" style={styles.label}>
        Fecha límite (opcional)
      </Text>
      <View style={styles.row}>
        <Button
          mode="outlined"
          icon="calendar"
          onPress={() => setOpen(true)}
          disabled={disabled}
          style={styles.pick}
          contentStyle={styles.pickContent}
        >
          {value ? formatDueDate(value) : 'Elegir fecha'}
        </Button>
        {value ? (
          <IconButton
            icon="delete-outline"
            onPress={() => onChange(undefined)}
            disabled={disabled}
            accessibilityLabel="Quitar fecha límite"
            iconColor={palette.onSurfaceVariant}
            size={22}
            style={styles.clear}
          />
        ) : null}
      </View>
      {open ? (
        <DateTimePicker
          value={value ? parseIso(value) : new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={onPick}
        />
      ) : null}
      {open && Platform.OS === 'ios' ? (
        <Button mode="text" onPress={() => setOpen(false)}>
          Listo
        </Button>
      ) : null}
    </View>
  );
}

function toIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseIso(value: string): Date {
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  return new Date(year, month - 1, day);
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  label: { color: palette.onSurfaceVariant },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pick: { borderRadius: 12, flexGrow: 1 },
  pickContent: { minHeight: 48, justifyContent: 'flex-start' },
  clear: { margin: 0 },
});
