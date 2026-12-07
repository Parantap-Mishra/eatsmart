/** Small shared building blocks in the Warm style: buttons, fields, choice chips, cards. */
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type KeyboardTypeOptions, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function Button({
  label,
  onPress,
  variant = 'primary',
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  style?: ViewStyle;
}) {
  const theme = useTheme();
  const bg = variant === 'primary' ? theme.primary : variant === 'secondary' ? theme.backgroundElement : 'transparent';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, { backgroundColor: bg }, pressed && styles.pressed, style]}>
      <ThemedText type="smallBold" themeColor={variant === 'primary' ? 'onPrimary' : variant === 'ghost' ? 'primary' : 'text'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return (
    <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
      {children}
    </ThemedText>
  );
}

export function ErrorText({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <ThemedText type="small" themeColor="danger">
      {children}
    </ThemedText>
  );
}

export function Field({
  value,
  onChangeText,
  suffix,
  placeholder,
  keyboardType = 'decimal-pad',
  accessibilityLabel,
}: {
  value: string;
  onChangeText: (v: string) => void;
  suffix?: string;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  accessibilityLabel: string;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.field, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.textSecondary}
        keyboardType={keyboardType}
        accessibilityLabel={accessibilityLabel}
        style={[styles.input, { color: theme.text }]}
      />
      {suffix && (
        <ThemedText type="small" themeColor="textSecondary">
          {suffix}
        </ThemedText>
      )}
    </View>
  );
}

/** Pill choices. Single-select by default; pass multiple to toggle several. */
export function Chips<T extends string>({
  options,
  selected,
  onToggle,
}: {
  options: { value: T; label: string }[];
  selected: T[];
  onToggle: (value: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const active = selected.includes(o.value);
        return (
          <Pressable
            key={o.value}
            onPress={() => onToggle(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [
              styles.chip,
              { backgroundColor: active ? theme.primary : theme.backgroundElement },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="small" themeColor={active ? 'onPrimary' : 'text'}>
              {o.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A tappable card for one of a few options with a description (activity level, goal). */
export function OptionCard({
  title,
  detail,
  selected,
  onPress,
}: {
  title: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.option,
        { backgroundColor: theme.card, borderColor: selected ? theme.primary : theme.cardBorder },
        selected && styles.optionSelected,
        pressed && styles.pressed,
      ]}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {detail && (
        <ThemedText type="small" themeColor="textSecondary">
          {detail}
        </ThemedText>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const theme = useTheme();
  return <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }, style]}>{children}</View>;
}

export function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

const styles = StyleSheet.create({
  button: { borderRadius: Radius.card, paddingVertical: 14, alignItems: 'center' },
  pressed: { opacity: 0.8 },
  label: { marginBottom: Spacing.one },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { paddingHorizontal: 14, paddingVertical: Spacing.two, borderRadius: Radius.pill },
  option: { borderWidth: StyleSheet.hairlineWidth * 2, borderRadius: Radius.card, padding: Spacing.three, gap: 2 },
  optionSelected: { borderWidth: 2 },
  card: { borderWidth: StyleSheet.hairlineWidth * 2, borderRadius: Radius.card, padding: Spacing.three, gap: Spacing.two },
});
