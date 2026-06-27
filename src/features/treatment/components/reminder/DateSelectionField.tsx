import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type DateSelectionFieldProps = {
  label?: string;
  value?: string;
  placeholder?: string;
  onPress: () => void;
  hint?: string;
  error?: string;
  disabled?: boolean;
};

export function DateSelectionField({
  label = "تاریخ شروع",
  value,
  placeholder = "امروز",
  onPress,
  hint,
  error,
  disabled = false,
}: DateSelectionFieldProps) {
  const theme = useAppTheme();
  const styles = useMemo(
    () => createStyles(theme, !!error, disabled),
    [theme, error, disabled],
  );

  const today = new Date();
  const todayFormatted = `${today.getDate()}/${today.getMonth() + 1}/${today.getFullYear()}`;

  const displayValue =
    value === todayFormatted ? "امروز" : value || placeholder;

  return (
    <View style={styles.wrapper}>
      <AppText
        variant="labelMd"
        color={disabled ? "disabled" : "primary"}
        style={styles.label}
      >
        {label}
      </AppText>

      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        hitSlop={theme.accessibility.hitSlop}
        style={({ pressed }) => [
          styles.field,
          pressed && !disabled && styles.fieldPressed,
        ]}
      >
        <View style={styles.valueContainer}>
          <AppText
            variant="bodyMd"
            style={[styles.value, { color: theme.colors.action.primary }]}
          >
            {displayValue}
          </AppText>
        </View>

        <AppIcon
          name="CalendarDays"
          size={theme.icons.md}
          color={
            disabled ? theme.colors.text.disabled : theme.colors.action.primary
          }
        />
      </Pressable>

      {error ? (
        <AppText variant="captionMd" color="error" style={styles.metaText}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="captionMd" color="tertiary" style={styles.metaText}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const createStyles = (theme: AppTheme, hasError: boolean, disabled: boolean) =>
  StyleSheet.create({
    wrapper: {},

    label: {
      marginBottom: theme.spacing.sm,
    },

    field: {
      minHeight: 56,
      paddingHorizontal: theme.spacing.lg,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      ...theme.shadows.xs,
    },

    fieldPressed: {
      opacity: theme.motion.pressed.opacity,
    },

    valueContainer: {
      flex: 1,
      marginRight: theme.spacing.md,
    },

    value: {
      textAlign: "left",
    },

    metaText: {
      marginTop: theme.spacing.xs,
    },
  });
