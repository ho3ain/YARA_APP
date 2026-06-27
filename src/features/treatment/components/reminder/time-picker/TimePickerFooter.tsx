import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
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
        <Button
          title="لغو"
          variant="outline"
          onPress={onCancel}
          style={styles.actionButton}
        />
        <Button title="تأیید" onPress={onConfirm} style={styles.actionButton} />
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
      gap: theme.spacing.md,
    },

    actionButton: {
      flex: 1,
    },
  });
