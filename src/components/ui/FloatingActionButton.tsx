import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import type { PressableProps, StyleProp, ViewStyle } from "react-native";
import { Pressable } from "react-native";
import LinearGradient from "react-native-linear-gradient";
import { AppIcon, IconName } from "./AppIcon";

type FloatingActionButtonProps = Omit<PressableProps, "style" | "children"> & {
  icon?: IconName;
  size?: number;
  bottom?: number;
  right?: number;
  style?: StyleProp<ViewStyle>;
};

export function FloatingActionButton({
  icon = "Plus",
  size = 64,
  bottom = 88,
  right = 24,
  style,
  disabled,
  ...props
}: FloatingActionButtonProps) {
  const theme = useAppTheme();

  return (
    <Pressable
      {...props}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        {
          position: "absolute",
          bottom,
          right,
          width: size,
          height: size,
          borderRadius: size / 2,
          opacity: disabled ? 0.5 : pressed ? theme.motion.pressed.opacity : 1,
          ...theme.shadows.md,
        },
        style,
      ]}
    >
      <LinearGradient
        colors={[theme.colors.action.primary, theme.colors.action.primaryDark]}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <AppIcon
          name={icon}
          size={theme.icons.lg}
          color={theme.colors.text.inverse}
        />
      </LinearGradient>
    </Pressable>
  );
}
