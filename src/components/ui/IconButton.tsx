import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import type { PressableProps, StyleProp, ViewStyle } from "react-native";
import { Pressable } from "react-native";
import { AppIcon, IconName } from "./AppIcon";

export type IconButtonVariant = "ghost" | "soft" | "outline" | "solid";

type IconButtonProps = Omit<PressableProps, "style" | "children"> & {
  icon: IconName;
  variant?: IconButtonVariant;
  size?: number;
  iconSize?: number;
  color?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function IconButton({
  icon,
  variant = "ghost",
  size = 40,
  iconSize,
  color,
  disabled = false,
  style,
  ...props
}: IconButtonProps) {
  const theme = useAppTheme();

  const getVariantStyle = () => {
    switch (variant) {
      case "soft":
        return {
          backgroundColor: theme.colors.action.primarySoft,
          borderColor: "transparent",
          iconColor: theme.colors.action.primary,
        };

      case "outline":
        return {
          backgroundColor: "transparent",
          borderColor: theme.colors.border.primary,
          iconColor: theme.colors.text.primary,
        };

      case "solid":
        return {
          backgroundColor: theme.colors.action.primary,
          borderColor: theme.colors.action.primary,
          iconColor: theme.colors.text.inverse,
        };

      case "ghost":
      default:
        return {
          backgroundColor: "transparent",
          borderColor: "transparent",
          iconColor: theme.colors.text.primary,
        };
    }
  };

  const variantStyle = getVariantStyle();

  return (
    <Pressable
      {...props}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          minWidth: theme.accessibility.touchTarget,
          minHeight: theme.accessibility.touchTarget,
          borderRadius: theme.radius.pill,
          borderWidth: variant === "outline" ? 1 : 0,
          justifyContent: "center",
          alignItems: "center",
          opacity: disabled ? 0.5 : pressed ? theme.motion.pressed.opacity : 1,
          backgroundColor: variantStyle.backgroundColor,
          borderColor: variantStyle.borderColor,
        },
        style,
      ]}
    >
      <AppIcon
        name={icon}
        size={iconSize ?? theme.icons.md}
        color={color ?? variantStyle.iconColor}
      />
    </Pressable>
  );
}
