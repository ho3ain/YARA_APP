import { useAppTheme } from "@/src/theme/useAppTheme";
import * as Icons from "lucide-react-native";
import React from "react";
import type { ColorValue, Insets, StyleProp, TextStyle } from "react-native";
import { Pressable } from "react-native";

export type IconName = keyof typeof Icons;

type AppIconProps = {
  name: IconName;
  size?: number;
  color?: ColorValue;
  strokeWidth?: number;
  style?: StyleProp<TextStyle>;

  /** When provided, icon becomes pressable. */
  onPress?: () => void;

  /** Hit slop for the pressable area. */
  hitSlop?: number | Insets;

  /** Disabled state (only applies if onPress is provided). */
  disabled?: boolean;
};

export function AppIcon({
  name,
  size,
  color,
  strokeWidth,
  style,
  onPress,
  hitSlop,
  disabled,
}: AppIconProps) {
  const theme = useAppTheme();

  const Icon = (Icons as any)[name] as React.ComponentType<{
    size?: number;
    color?: ColorValue;
    strokeWidth?: number;
    style?: StyleProp<TextStyle>;
  }>;

  if (!Icon) {
    return null;
  }

  const iconNode = (
    <Icon
      size={size ?? theme.icons.md}
      color={color ?? theme.colors.text.primary}
      strokeWidth={strokeWidth ?? 2}
      style={style}
    />
  );

  if (!onPress) {
    return iconNode;
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={hitSlop}
      style={({ pressed }) => [
        {
          opacity: pressed && !disabled ? 0.5 : 1,
        },
      ]}
    >
      {iconNode}
    </Pressable>
  );
}
