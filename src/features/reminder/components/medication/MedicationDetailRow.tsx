import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

export function MedicationDetailRow({ label, value, onPress, disabled = false, compact = false }: { label: string; value: string; onPress: () => void; disabled?: boolean; compact?: boolean }) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  return <View style={[styles.row, compact && styles.compact]}>
    <AppText variant="bodyMd" weight="medium" style={styles.label}>{label}</AppText>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.valueButton, pressed && styles.pressed]}>
      <AppText variant="bodyMd" weight="bold" style={[styles.value, disabled && styles.disabled]}>{value}</AppText>
      {!disabled ? <AppIcon name="ChevronDown" size={theme.icons.sm} color={theme.colors.action.primary} /> : null}
    </Pressable>
  </View>;
}
function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    row: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.sm, minHeight: theme.spacing[64], paddingHorizontal: theme.spacing.xs },
    compact: { minHeight: theme.accessibility.touchTarget },
    label: { flex: 1, textAlign: "right" },
    valueButton: { minHeight: theme.accessibility.touchTarget, flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.xxs, paddingHorizontal: theme.spacing.xs, flexShrink: 1 },
    value: { color: theme.colors.action.primary, textAlign: "left", flexShrink: 1 },
    disabled: { color: theme.colors.text.secondary },
    pressed: { opacity: theme.motion.pressed.opacity },
  });
}
