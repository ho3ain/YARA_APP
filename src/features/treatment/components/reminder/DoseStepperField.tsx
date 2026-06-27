import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type DoseStepperFieldProps = {
  label: string;
  value?: number;
  unitLabel?: string;
  placeholder?: string;
  errorText?: string;
  hintText?: string;
  disabled?: boolean;
  onPress: () => void;
};

export function DoseStepperField({
  label,
  value,
  unitLabel,
  placeholder = "انتخاب دوز",
  errorText,
  hintText,
  disabled = false,
  onPress,
}: DoseStepperFieldProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const hasError = Boolean(errorText);
  const hasValue = value != null;

  return (
    <View style={styles.container}>
      <AppText variant="labelMd" color="secondary" style={styles.label}>
        {label}
      </AppText>

      <Pressable
        onPress={onPress}
        disabled={disabled}
        style={({ pressed }) => [
          styles.field,
          hasError && styles.fieldError,
          disabled && styles.fieldDisabled,
          pressed && !disabled && styles.pressed,
        ]}
      >
        <View style={styles.content}>
          {hasValue ? (
            <View style={styles.valueRow}>
              <AppText variant="bodyLg" color="primary">
                {value}
              </AppText>
              <AppText
                variant="bodySm"
                color="tertiary"
                style={styles.unitText}
              >
                {unitLabel || "-"}
              </AppText>
            </View>
          ) : (
            <AppText variant="bodyMd" color="tertiary">
              {placeholder}
            </AppText>
          )}
        </View>

        <AppIcon
          name="ChevronDown"
          size={theme.icons.md}
          color={theme.colors.text.secondary}
        />
      </Pressable>

      {hasError ? (
        <AppText variant="captionMd" color="danger" style={styles.metaText}>
          {errorText}
        </AppText>
      ) : hintText ? (
        <AppText variant="captionMd" color="tertiary" style={styles.metaText}>
          {hintText}
        </AppText>
      ) : null}
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      width: "100%",
    },

    label: {
      marginBottom: theme.spacing.xs,
    },

    field: {
      minHeight: 56,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
      paddingHorizontal: theme.spacing.md,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },

    fieldError: {
      borderColor: theme.colors.status.error,
    },

    fieldDisabled: {
      opacity: 0.5,
    },

    content: {
      flex: 1,
      justifyContent: "center",
    },

    valueRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
    },

    unitText: {
      marginTop: 1,
    },

    metaText: {
      marginTop: theme.spacing.xs,
    },

    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
  });
