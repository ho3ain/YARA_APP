import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

/** Shared physical-left back control and centered heading for the two steps. */
export function MedicationSelectionHeader({ title, onBack }: { title: string; onBack: () => void }) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  return (
    <View style={styles.header} testID="medication-selection-header">
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="بازگشت" style={styles.side}>
        <AppIcon name="ChevronLeft" size={theme.icons.md} color={theme.colors.text.primary} />
      </Pressable>
      <AppText variant="headingSm" align="center" style={styles.title}>{title}</AppText>
      <View style={styles.side} />
    </View>
  );
}
function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    header: { flexDirection: "row", alignItems: "center", paddingHorizontal: theme.spacing.md, minHeight: theme.layout.header.height },
    side: { width: theme.accessibility.touchTarget, minHeight: theme.accessibility.touchTarget, alignItems: "center", justifyContent: "center" },
    title: { flex: 1 },
  });
}
