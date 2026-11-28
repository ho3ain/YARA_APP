import React from "react";
import {
  Pressable,
  StyleSheet,
  type TextStyle,
  type ViewStyle,
} from "react-native";

import { useAppTheme } from "@/src/theme/useAppTheme";
import { AppText, type AppTextColor } from "./AppText";
import { haptics } from "@/src/lib/haptics";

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

  const handlePress = () => {
    if (disabled) return;
    haptics.selection();
    onPress();
  };

  const getTextColor = (): AppTextColor => {
    if (disabled) return "disabled";
    switch (variant) {
      case "secondary":
        return "secondary";
      case "danger":
        return "error";
      case "primary":
      default:
        return "primary";
    }
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={theme.accessibility.hitSlop}
      style={({ pressed }) => [
        {
          minHeight: theme.accessibility.touchTarget,
          justifyContent: "center",
          alignItems: "center",
          paddingHorizontal: theme.spacing.md,
          opacity: disabled ? 0.5 : pressed ? theme.motion.pressed.opacity : 1,
        },
        style,
      ]}
    >
      <AppText
        variant="labelLg"
        color={getTextColor()}
        style={textStyle}
      >
        {label}
      </AppText>
    </Pressable>
  );
}
