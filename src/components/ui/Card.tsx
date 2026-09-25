import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import type { StyleProp, ViewProps, ViewStyle } from "react-native";
import { Pressable, View } from "react-native";

export type CardVariant = "default" | "outlined" | "elevated" | "flat";
export type CardPadding = "none" | "sm" | "md" | "lg";

type CardProps = ViewProps & {
  variant?: CardVariant;
  padding?: CardPadding;
  /** Pressable card: token press feedback + L2 elevation hint. */
  interactive?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  /** Selection language: primary edge + soft wash (pair with a check slot). */
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

export function Card({
  variant = "default",
  padding = "md",
  interactive = false,
  onPress,
  disabled = false,
  selected = false,
  style,
  children,
  ...props
}: CardProps) {
  const theme = useAppTheme();

  const paddingMap: Record<CardPadding, number> = {
    none: 0,
    sm: theme.spacing[12],
    md: theme.spacing[16],
    lg: theme.spacing[24],
  };

  const getVariantStyle = (): ViewStyle => {
    switch (variant) {
      case "outlined":
        return {
          borderWidth: 1,
          borderColor: theme.colors.border.primary,
          shadowOpacity: 0,
          elevation: 0,
        };

      case "elevated":
        return {
          ...theme.shadows.md,
        };

      case "flat":
        // The zero-elevation idiom used across lists/sections: a tinted
        // secondary surface with a hairline border (no shadow).
        return {
          backgroundColor: theme.colors.background.secondary,
          borderWidth: 1,
          borderColor: theme.colors.border.secondary,
          shadowOpacity: 0,
          elevation: 0,
        };

      case "default":
      default:
        // §15 — the default card separates from the page by surface
        // contrast FIRST, a subtle hairline SECOND, and only a very soft
        // shadow on top. No heavy elevation.
        return {
          borderWidth: theme.borders.thin,
          borderColor: theme.colors.border.secondary,
          ...theme.shadows.xs,
        };
    }
  };

  const baseStyle: ViewStyle = {
    backgroundColor: theme.colors.background.surface,
    borderRadius: theme.radius.xl,
    padding: paddingMap[padding],
  };

  if (interactive && onPress) {
    return (
      <Pressable
        {...(props as object)}
        onPress={onPress}
        disabled={disabled}
        // P1-6 §5: an actionable card IS a button to the platform; a static
        // card must never pretend to be one (the non-interactive branch
        // renders a plain View with no button role).
        accessibilityRole="button"
        accessibilityState={{ disabled, selected }}
        style={({ pressed }) => [
          baseStyle,
          getVariantStyle(),
          {
            opacity: disabled
              ? 0.5
              : pressed
                ? theme.motion.pressed.opacity
                : 1,
          },
          selected && {
            borderWidth: theme.borders.medium,
            borderColor: theme.colors.action.primary,
            backgroundColor: theme.colors.action.primaryFaint,
          },
          style,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View
      {...props}
      style={[
        baseStyle,
        getVariantStyle(),
        selected && {
          borderWidth: theme.borders.medium,
          borderColor: theme.colors.action.primary,
          backgroundColor: theme.colors.action.primaryFaint,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
