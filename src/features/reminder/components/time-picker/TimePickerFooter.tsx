import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { TimePickerMode } from "@/src/features/treatment/types/timePicker";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type TimePickerFooterProps = {
  mode: TimePickerMode;
  onToggleMode: () => void;
  onCancel: () => void;
  onConfirm: () => void;
};

export function TimePickerFooter({
  mode,
  onToggleMode,
  onCancel,
  onConfirm,
}: TimePickerFooterProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const iconName = mode === "clock" ? "Keyboard" : "Clock3";

  return (
    <View style={styles.container}>
      <Pressable
        onPress={onToggleMode}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.modeButton,
          pressed && styles.modeButtonPressed,
        ]}
      >
        <AppIcon
          name={iconName}
          size={theme.icons.md}
          color={theme.colors.text.primary}
        />
      </Pressable>

      <View style={styles.actions}>
        <Pressable
          onPress={onCancel}
          hitSlop={theme.accessibility.hitSlop}
          style={({ pressed }) => pressed && styles.textButtonPressed}
        >
          <AppText style={styles.cancelText}>لغو</AppText>
        </Pressable>

        <Pressable
          onPress={onConfirm}
          hitSlop={theme.accessibility.hitSlop}
          style={({ pressed }) => pressed && styles.textButtonPressed}
        >
          <AppText style={styles.confirmText}>تأیید</AppText>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: theme.spacing.md,
      gap: theme.spacing.md,
    },

    modeButton: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.full,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
    },

    modeButtonPressed: {
      opacity: theme.motion.pressed.opacity,
      transform: [{ scale: theme.motion.pressed.scale }],
    },

    actions: {
      flex: 1,
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: theme.spacing.lg,
    },

    textButtonPressed: {
      opacity: theme.motion.pressed.opacity,
    },

    cancelText: {
      color: theme.colors.status.error,
    },

    confirmText: {
      color: theme.colors.action.primary,
      fontWeight: "600",
    },
  });
