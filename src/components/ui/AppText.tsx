import { useAppTheme } from "@/src/hooks/useAppTheme";
import React from "react";
import { StyleProp, Text, TextProps, TextStyle } from "react-native";

type Variant =
  | "display"
  | "heading"
  | "title"
  | "body"
  | "bodySm"
  | "caption"
  | "button";

type Weight = "regular" | "medium" | "semibold" | "bold";

type Color =
  | "primary"
  | "secondary"
  | "tertiary"
  | "inverse"
  | "disabled"
  | "success"
  | "warning"
  | "error"
  | "info";

interface Props extends TextProps {
  variant?: Variant;
  weight?: Weight;
  color?: Color;
  align?: TextStyle["textAlign"];
  style?: StyleProp<TextStyle>;
  children: React.ReactNode;
}

export function AppText({
  variant = "body",
  weight = "regular",
  color = "primary",
  align,
  style,
  children,
  ...props
}: Props) {
  const theme = useAppTheme();

  const sizes: Record<Variant, TextStyle> = {
    display: { fontSize: 32, lineHeight: 40 },
    heading: { fontSize: 24, lineHeight: 32 },
    title: { fontSize: 20, lineHeight: 28 },
    body: { fontSize: 16, lineHeight: 24 },
    bodySm: { fontSize: 14, lineHeight: 20 },
    caption: { fontSize: 12, lineHeight: 16 },
    button: { fontSize: 16, lineHeight: 22 },
  };

  const weights: Record<Weight, TextStyle> = {
    regular: { fontWeight: "400" },
    medium: { fontWeight: "500" },
    semibold: { fontWeight: "600" },
    bold: { fontWeight: "700" },
  };

  const getColor = () => {
    switch (color) {
      case "secondary":
        return theme.colors.text.secondary;
      case "tertiary":
        return theme.colors.text.tertiary;
      case "inverse":
        return theme.colors.text.inverse;
      case "disabled":
        return theme.colors.text.disabled;
      case "success":
        return theme.colors.status.success;
      case "warning":
        return theme.colors.status.warning;
      case "error":
        return theme.colors.status.error;
      case "info":
        return theme.colors.status.info;
      default:
        return theme.colors.text.primary;
    }
  };

  return (
    <Text
      {...props}
      style={[
        sizes[variant],
        weights[weight],
        { color: getColor(), textAlign: align },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
