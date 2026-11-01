import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

/** Fixed settings navigation, using the same quiet bordered control as profile. */
export function SettingsHeader({ title, onBack }: { title: string; onBack: () => void }) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.header} testID="settings-header">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="بازگشت"
        onPress={onBack}
        style={({ pressed }) => [styles.back, pressed && { opacity: theme.motion.pressed.opacity }]}
      >
        <AppIcon name="ChevronLeft" size={theme.icons.md} color={theme.colors.text.primary} />
      </Pressable>
      <AppText variant="headingSm" align="center" accessibilityRole="header" numberOfLines={1} style={styles.title}>{title}</AppText>
      <View style={styles.side} />
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    header: { flexDirection: "row", alignItems: "center", minHeight: theme.layout.header.height, paddingHorizontal: theme.spacing.lg, gap: theme.spacing.sm },
    side: { width: theme.accessibility.touchTarget },
    back: { width: theme.accessibility.touchTarget, height: theme.accessibility.touchTarget, borderRadius: theme.radius.pill, borderWidth: theme.borders.thin, borderColor: theme.colors.border.secondary, backgroundColor: theme.colors.background.surface, alignItems: "center", justifyContent: "center" },
    title: { flex: 1 },
  });
}
