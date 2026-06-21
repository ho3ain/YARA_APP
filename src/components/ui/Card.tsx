import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import type { StyleProp, ViewProps, ViewStyle } from "react-native";
import { View } from "react-native";

export type CardVariant = "default" | "outlined" | "elevated";
export type CardPadding = "none" | "sm" | "md" | "lg";

type CardProps = ViewProps & {
  variant?: CardVariant;
  padding?: CardPadding;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

export function Card({
  variant = "default",
  padding = "md",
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

      case "default":
      default:
        return {
          ...theme.shadows.sm,
        };
    }
  };

  return (
    <View
      {...props}
      style={[
        {
          backgroundColor: theme.colors.background.surface,
          borderRadius: theme.radius.xl,
          padding: paddingMap[padding],
        },
        getVariantStyle(),
        style,
      ]}
    >
      {children}
    </View>
  );
}
