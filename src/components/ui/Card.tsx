import { useAppTheme } from "@/src/hooks/useAppTheme";
import React from "react";
import { View, ViewProps } from "react-native";

export function Card({ style, children, ...props }: ViewProps) {
  const theme = useAppTheme();

  return (
    <View
      {...props}
      style={[
        {
          backgroundColor: theme.colors.background.surface,
          borderRadius: theme.radius.lg,
          padding: theme.spacing.md,
          ...theme.shadows.sm,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
