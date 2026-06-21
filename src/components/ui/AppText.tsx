import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import type { StyleProp, TextProps, TextStyle } from "react-native";
import { Text } from "react-native";

export type AppTextVariant =
  | "displayLg"
  | "displayMd"
  | "headingXl"
  | "headingLg"
  | "headingMd"
  | "headingSm"
  | "bodyLg"
  | "bodyMd"
  | "bodySm"
  | "labelLg"
  | "labelMd"
  | "labelSm"
  | "captionMd"
  | "captionSm";

export type AppTextColor =
  | "primary"
  | "secondary"
  | "tertiary"
  | "inverse"
  | "disabled"
  | "success"
  | "warning"
  | "error"
  | "info";

type AppTextProps = TextProps & {
  variant?: AppTextVariant;
  color?: AppTextColor;
  align?: TextStyle["textAlign"];
  style?: StyleProp<TextStyle>;
  children?: React.ReactNode;
};

export function AppText({
  variant = "bodyMd",
  color = "primary",
  align,
  style,
  children,
  ...props
}: AppTextProps) {
  const theme = useAppTheme();

  const variantStyleMap: Record<AppTextVariant, TextStyle> = {
    displayLg: theme.typography.display.lg,
    displayMd: theme.typography.display.md,

    headingXl: theme.typography.heading.xl,
    headingLg: theme.typography.heading.lg,
    headingMd: theme.typography.heading.md,
    headingSm: theme.typography.heading.sm,

    bodyLg: theme.typography.body.lg,
    bodyMd: theme.typography.body.md,
    bodySm: theme.typography.body.sm,

    labelLg: theme.typography.label.lg,
    labelMd: theme.typography.label.md,
    labelSm: theme.typography.label.sm,

    captionMd: theme.typography.caption.md,
    captionSm: theme.typography.caption.sm,
  };

  const colorMap: Record<AppTextColor, string> = {
    primary: theme.colors.text.primary,
    secondary: theme.colors.text.secondary,
    tertiary: theme.colors.text.tertiary,
    inverse: theme.colors.text.inverse,
    disabled: theme.colors.text.disabled,
    success: theme.colors.status.success,
    warning: theme.colors.status.warning,
    error: theme.colors.status.error,
    info: theme.colors.status.info,
  };

  return (
    <Text
      {...props}
      style={[
        variantStyleMap[variant],
        {
          color: colorMap[color],
          textAlign: align,
          fontFamily: theme.typography.fontFamily.persian,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
