import { fontWeights } from "@/src/constants/typography";
import {
  resolveFontFamily,
  type FontFamilySlot,
} from "@/src/constants/fonts";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import type { StyleProp, TextProps, TextStyle } from "react-native";
import { Text, useWindowDimensions } from "react-native";

/** Weight names supported by the design tokens (see `constants/typography`). */
export type AppTextWeight = keyof typeof fontWeights;

export type AppTextVariant =
  | "displayLg" // Display XL  40/52 · 600
  | "displayMd" // Display     32/42 · 600
  | "headingXl" // H1          28/38 · 600
  | "headingLg" // H2          24/34 · 600
  | "headingMd" // H3          20/30 · 600
  | "headingSm" // H4          18/28 · 600
  | "bodyLg" // Body XL      18/28 · 400
  | "bodyMd" // Body         16/26 · 400
  | "bodySm" // Body Small   14/22 · 400
  | "labelLg" // Label        14/22 · 500
  | "labelMd" // Label Small  13/20 · 500
  | "labelSm" // Label/Caption Strong (12/18 · 500)
  | "captionMd" // Caption     12/18 · 400
  | "captionSm" // (11/16 · 400)
  | "metricXl" // Metric XL   32/42 · 600
  | "metricLg" // Metric      28/38 · 600
  | "metricMd"; // Metric Small 22/32 · 600

export type AppTextColor =
  | "primary"
  | "secondary"
  | "tertiary"
  | "inverse"
  | "disabled"
  | "action"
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
  /**
   * Script family. Default `persian` (Vazirmatn — it also carries the app's
   * Latin fallback glyphs). Use `english` (Inter) for explicitly Latin
   * technical contexts; `system` skips the custom families entirely.
   * (P0 §27/§28: explicit semantics over per-render script detection.)
   */
  family?: FontFamilySlot | "system";
  /**
   * `tabular` keeps digit columns steady for rapidly changing values —
   * health metrics, timers, charts (P0 §29). Default proportional.
   */
  numeric?: "tabular" | "proportional";
  style?: StyleProp<TextStyle>;
  children?: React.ReactNode;
};

export function AppText({
  variant = "bodyMd",
  color = "primary",
  weight,
  align,
  family,
  numeric,
  style,
  children,
  ...props
}: AppTextProps) {
  const theme = useAppTheme();
  // P4-24 — Dynamic Type: RN already scales `fontSize` with the OS text size
  // (allowFontScaling defaults to true), but the tokens' absolute lineHeight
  // did not follow — at 150–200% Persian text collided with its own line
  // boxes. The token lineHeight therefore scales with the SAME fontScale
  // (uncapped — §4.2: no arbitrary global caps); a caller-supplied explicit
  // lineHeight in `style` still wins (style array order below).
  const { fontScale } = useWindowDimensions();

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

    metricXl: theme.typography.metric.xl,
    metricLg: theme.typography.metric.lg,
    metricMd: theme.typography.metric.md,
  };

  const colorMap: Record<AppTextColor, string> = {
    primary: theme.colors.text.primary,
    secondary: theme.colors.text.secondary,
    tertiary: theme.colors.text.tertiary,
    inverse: theme.colors.text.inverse,
    disabled: theme.colors.text.disabled,
    action: theme.colors.action.primaryDark,
    // Text renders use the text-safe semantic pairs (AA on surfaces); the
    // 500-scale tokens remain for icons/fills/borders.
    success: theme.colors.status.successText,
    warning: theme.colors.status.warningText,
    error: theme.colors.status.errorText,
    info: theme.colors.status.infoText,
  };

  const variantStyle = variantStyleMap[variant];

  // Explicit weight prop wins; otherwise the variant's own token weight
  // decides which registered weight family is used (Vazirmatn-SemiBold…).
  const effectiveWeight =
    weight ??
    (typeof variantStyle.fontWeight === "string"
      ? variantStyle.fontWeight
      : undefined);

  const resolvedFamily = resolveFontFamily(family ?? "persian", effectiveWeight);

  const scaledLineHeight =
    typeof variantStyle.lineHeight === "number" && fontScale > 1
      ? Math.round(variantStyle.lineHeight * fontScale)
      : undefined;
  const dynamicTypeStyle: TextStyle | null =
    scaledLineHeight !== undefined
      ? { lineHeight: scaledLineHeight }
      : null;

  // Explicit weight prop still overrides the variant weight in the style —
  // both paths read token values, never raw literals.
  const weightStyle: TextStyle | null = weight
    ? { fontWeight: fontWeights[weight] }
    : null;

  return (
    <Text
      {...props}
      style={[
        variantStyle,
        weightStyle,
        dynamicTypeStyle,
        {
          color: colorMap[color],
          textAlign: align,
          fontFamily: resolvedFamily,
          fontVariant: numeric === "tabular" ? ["tabular-nums"] : undefined,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
