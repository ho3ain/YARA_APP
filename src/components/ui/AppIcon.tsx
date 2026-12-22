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
  fill?: ColorValue;
  strokeWidth?: number;
  style?: StyleProp<TextStyle>;

  /** When provided, icon becomes pressable. */
  onPress?: () => void;

  /** Hit slop for the pressable area. */
  hitSlop?: number | Insets;

  /** Disabled state (only applies if onPress is provided). */
  disabled?: boolean;

  /**
   * P4-25/§11 — an icon-only control MUST announce itself. Required for the
   * pressable form (role=button is set automatically); decorative icons
   * (no onPress) stay silent to screen readers.
   */
  accessibilityLabel?: string;
};

export function AppIcon({
  name,
  size,
  color,
  fill,
  strokeWidth,
  style,
  onPress,
  hitSlop,
  disabled,
  accessibilityLabel,
}: AppIconProps) {
  const theme = useAppTheme();

  const Icon = (Icons as any)[name] as React.ComponentType<{
    size?: number;
    color?: ColorValue;
    fill?: ColorValue;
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
      fill={fill ?? "none"}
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
      accessibilityRole="button"
      accessibilityState={disabled ? { disabled: true } : undefined}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        {
          opacity: pressed && !disabled ? 0.5 : 1,
          // P4 §11 — icon-only controls keep the semantic touch target
          // without enlarging the glyph (centered hit area).
          minWidth: theme.accessibility.touchTarget,
          minHeight: theme.accessibility.touchTarget,
          alignItems: "center",
          justifyContent: "center",
        },
      ]}
    >
      {iconNode}
    </Pressable>
  );
}
