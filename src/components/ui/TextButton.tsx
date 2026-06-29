import React from "react";
import {
    Pressable,
    StyleSheet,
    Text,
    TextStyle,
    ViewStyle,
} from "react-native";

import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Variant = "primary" | "secondary" | "danger";

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: Variant;
  style?: ViewStyle;
  textStyle?: TextStyle;
};

export function TextButton({
  label,
  onPress,
  disabled,
  variant = "primary",
  style,
  textStyle,
}: Props) {
  const theme = useAppTheme();

  const variantColor = getVariantColor(theme, variant, disabled);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={theme.accessibility.hitSlop}
      style={({ pressed }) => [
        styles(theme).container,
        {
          opacity: pressed ? theme.motion.pressed.opacity : 1,
        },
        style,
      ]}
    >
      <Text style={[styles(theme).text, { color: variantColor }, textStyle]}>
        {label}
      </Text>
    </Pressable>
  );
}

function getVariantColor(
  theme: AppTheme,
  variant: Variant,
  disabled?: boolean,
) {
  if (disabled) return theme.colors.text.disabled;

  switch (variant) {
    case "secondary":
      return theme.colors.text.secondary;

    case "danger":
      return theme.colors.status.error;

    case "primary":
    default:
      return theme.colors.action.primary;
  }
}

const styles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      minHeight: theme.accessibility.touchTarget,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: theme.spacing.md,
    },

    text: {
      ...theme.typography.label.lg,
      fontFamily: theme.typography.fontFamily.persian,
    },
  });
