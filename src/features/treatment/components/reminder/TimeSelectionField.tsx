import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type TimeSelectionFieldProps = {
  label?: string;
  value?: string;
  placeholder?: string;
  onPress: () => void;
  hint?: string;
  error?: string;
  disabled?: boolean;
};

export function TimeSelectionField({
  label = "زمان",
  value,
  placeholder = "انتخاب ساعت",
  onPress,
  hint,
  error,
  disabled = false,
}: TimeSelectionFieldProps) {
  const theme = useAppTheme();
  const styles = useMemo(
    () => createStyles(theme, !!error, disabled),
    [theme, error, disabled],
  );

  const displayValue = value || placeholder;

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
            color={value ? "primary" : "tertiary"}
            style={styles.value}
          >
            {displayValue}
          </AppText>
        </View>

        <AppIcon
          name="Clock3"
          size={theme.icons.md}
          color={
            disabled ? theme.colors.text.disabled : theme.colors.text.tertiary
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
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: hasError
        ? theme.colors.border.error
        : theme.colors.border.primary,
      backgroundColor: disabled
        ? theme.colors.background.disabled
        : theme.colors.background.surface,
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
