import React, { useMemo } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type DosePickerValueControlProps = {
  valueText: string;
  unitLabel?: string;
  disableDecrement?: boolean;
  disableIncrement?: boolean;
  onPressDecrement: () => void;
  onPressIncrement: () => void;
  onChangeText: (text: string) => void;
  onBlur: () => void;
};

export function DosePickerValueControl({
  valueText,
  unitLabel,
  disableDecrement = false,
  disableIncrement = false,
  onPressDecrement,
  onPressIncrement,
  onChangeText,
  onBlur,
}: DosePickerValueControlProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <View style={styles.controlRow}>
        <Pressable
          onPress={onPressDecrement}
          disabled={disableDecrement}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.iconButton,
            disableDecrement && styles.iconButtonDisabled,
            pressed && !disableDecrement && styles.pressed,
          ]}
        >
          <AppIcon
            name="Minus"
            size={theme.icons.md}
            color={
              disableDecrement
                ? theme.colors.text.disabled
                : theme.colors.text.primary
            }
          />
        </Pressable>

        <View style={styles.inputContainer}>
          <TextInput
            value={valueText}
            onChangeText={onChangeText}
            onBlur={onBlur}
            keyboardType="number-pad"
            maxLength={3}
            style={styles.input}
            textAlign="center"
          />

          <AppText variant="bodySm" color="tertiary" style={styles.unitText}>
            {unitLabel || "-"}
          </AppText>
        </View>

        <Pressable
          onPress={onPressIncrement}
          disabled={disableIncrement}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.iconButton,
            disableIncrement && styles.iconButtonDisabled,
            pressed && !disableIncrement && styles.pressed,
          ]}
        >
          <AppIcon
            name="Plus"
            size={theme.icons.md}
            color={
              disableIncrement
                ? theme.colors.text.disabled
                : theme.colors.text.primary
            }
          />
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      marginBottom: theme.spacing.lg,
    },

    controlRow: {
      width: "100%",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.md,
    },

    iconButton: {
      width: 52,
      height: 52,
      borderRadius: theme.radius.full,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
    },

    iconButtonDisabled: {
      opacity: 0.5,
    },

    inputContainer: {
      minWidth: 140,
      minHeight: 112,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
    },

    input: {
      minWidth: 80,
      fontSize: theme.typography.display.md.fontSize,
      color: theme.colors.text.primary,
      paddingVertical: theme.spacing.xs,
    },

    unitText: {
      marginTop: theme.spacing.sm,
      textAlign: "center",
    },

    pressed: {
      opacity: theme.motion.pressed.opacity,
      transform: [{ scale: theme.motion.pressed.scale }],
    },
  });
