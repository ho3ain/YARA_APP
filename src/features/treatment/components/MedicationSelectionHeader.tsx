import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

/** Shared physical-left back control, centered heading, and optional right/skip action. */
export function MedicationSelectionHeader({
  title,
  onBack,
  onSkip,
  showBack = true,
  rightAction,
}: {
  title: string;
  onBack: () => void;
  onSkip?: () => void;
  showBack?: boolean;
  rightAction?: React.ReactNode;
}) {
  const theme = useAppTheme();
  const styles = createStyles(theme);

  return (
    <View style={styles.header} testID="medication-selection-header">
      {showBack ? (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="بازگشت"
          style={[styles.side, onSkip && styles.sideWide]}
        >
          <AppIcon name="ChevronLeft" size={theme.icons.md} color={theme.colors.text.primary} />
        </Pressable>
      ) : (
        <View style={[styles.side, onSkip && styles.sideWide]} />
      )}

      <AppText variant="headingSm" align="center" accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>

      {rightAction ? (
        <View style={styles.side}>{rightAction}</View>
      ) : onSkip ? (
        <Pressable
          onPress={onSkip}
          accessibilityRole="button"
          accessibilityLabel="رد کردن"
          style={[styles.side, styles.sideWide]}
        >
          <AppText variant="bodySm" weight="bold" style={{ color: theme.colors.action.primary }}>
            رد کردن
          </AppText>
        </Pressable>
      ) : (
        <View style={styles.side} />
      )}
    </View>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    header: {
      direction: "ltr",
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: theme.spacing.md,
      minHeight: theme.layout.header.height,
    },
    side: {
      width: theme.accessibility.touchTarget,
      minHeight: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
    },
    sideWide: {
      width: theme.spacing[64],
    },
    title: {
      flex: 1,
    },
  });
}
