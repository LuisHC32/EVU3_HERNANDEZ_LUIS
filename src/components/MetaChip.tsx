import type { StyleProp, ViewStyle } from 'react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { palette } from '../theme/theme';

type MetaChipProps = {
  icon: string;
  label: string;
  warning?: boolean;
  numberOfLines?: number;
  ellipsizeMode?: 'head' | 'middle' | 'tail' | 'clip';
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function MetaChip({
  icon,
  label,
  warning = false,
  numberOfLines,
  ellipsizeMode,
  onPress,
  accessibilityLabel,
  style,
}: MetaChipProps) {
  const color = warning ? palette.onErrorContainer : palette.primary;
  const body = (
    <>
      <Icon source={icon} size={16} color={color} />
      <Text
        numberOfLines={numberOfLines}
        ellipsizeMode={ellipsizeMode}
        style={[styles.label, warning && styles.warningLabel]}
      >
        {label}
      </Text>
    </>
  );
  const chipStyle = [styles.chip, warning && styles.warning, style];
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        onPress={onPress}
        style={chipStyle}
      >
        {body}
      </Pressable>
    );
  }
  return (
    <View accessibilityLabel={accessibilityLabel} style={chipStyle}>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    maxWidth: '100%',
    paddingHorizontal: 8,
    minHeight: 28,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.outlineVariant,
    backgroundColor: palette.secondaryContainer,
  },
  warning: {
    backgroundColor: palette.errorContainer,
    borderColor: palette.errorContainer,
  },
  label: {
    flexShrink: 1,
    color: palette.onSecondaryFixed,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
  },
  warningLabel: {
    color: palette.onErrorContainer,
  },
});
