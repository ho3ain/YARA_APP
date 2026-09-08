import { fontWeights } from "@/src/constants/typography";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import type { StyleProp, TextProps, TextStyle } from "react-native";
import { Text } from "react-native";

/** Weight names supported by the design tokens (see `constants/typography`). */
export type AppTextWeight = keyof typeof fontWeights;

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
  | "captionSm"
  | "metricLg"
  | "metricMd";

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
  /**
   * Optional emphasis override on top of the variant's own weight.
   * Values come from the existing `typography.fontWeights` tokens
   * ("400" / "500" / "600" / "700") — no new weight scale is introduced.
   */
  weight?: AppTextWeight;
  align?: TextStyle["textAlign"];
  style?: StyleProp<TextStyle>;
  children?: React.ReactNode;
};

export function AppText({
  variant = "bodyMd",
  color = "primary",
  weight,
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

    metricLg: theme.typography.metric.lg,
    metricMd: theme.typography.metric.md,
  };

  const colorMap: Record<AppTextColor, string> = {
    primary: theme.colors.text.primary,
    secondary: theme.colors.text.secondary,
    tertiary: theme.colors.text.tertiary,
    inverse: theme.colors.text.inverse,
    disabled: theme.colors.text.disabled,
    // Text renders use the text-safe semantic pairs (AA on surfaces); the
    // 500-scale tokens remain for icons/fills/borders.
    success: theme.colors.status.successText,
    warning: theme.colors.status.warningText,
    error: theme.colors.status.errorText,
    info: theme.colors.status.infoText,
  };

  // Weights are mode-independent token values ("400"…"700"), read from the
  // constants module rather than the (mode-mutable) theme typography ramp.
  const weightStyle: TextStyle | null = weight
    ? { fontWeight: fontWeights[weight] }
    : null;

  return (
    <Text
      {...props}
      style={[
        variantStyleMap[variant],
        weightStyle,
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
