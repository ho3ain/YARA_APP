/**
 * CodeDisplay — Phase 2 v3.
 *
 * Displays a 6-digit code in 6 separate boxes (RTL-aware).
 */

import React from "react";
import { StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  code: string;
  size?: "sm" | "md" | "lg";
};

export function CodeDisplay({ code, size = "md" }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme, size);
  const digits = code.padEnd(6, "•").split("");

  return (
    <View style={styles.row}>
      {digits.map((digit, idx) => (
        <View key={idx} style={styles.box}>
          <AppText
            variant={size === "lg" ? "displayMd" : "headingLg"}
            align="center"
          >
            {digit}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>, size: "sm" | "md" | "lg") =>
  StyleSheet.create({
    row: {
      flexDirection: "row-reverse",
      justifyContent: "center",
      alignItems: "center",
      gap: theme.spacing[8],
    },
    box: {
      minWidth: size === "lg" ? 56 : size === "md" ? 48 : 40,
      minHeight: size === "lg" ? 72 : size === "md" ? 60 : 52,
      borderWidth: 1.5,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.background.surface,
    },
  });
