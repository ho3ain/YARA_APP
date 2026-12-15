/**
 * CodeDisplay — Phase 2 v3.
 *
 * Displays a 6-digit code in 6 separate, perfectly responsive boxes (RTL-aware).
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
            variant={size === "lg" ? "headingLg" : "headingMd"}
            weight="bold"
            align="center"
            style={styles.digitText}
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
      gap: size === "lg" ? 6 : 4,
      width: "100%",
      maxWidth: 320,
    },
    box: {
      flex: 1,
      maxWidth: size === "lg" ? 46 : size === "md" ? 40 : 34,
      height: size === "lg" ? 58 : size === "md" ? 50 : 44,
      borderWidth: 1.5,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.background.surface,
    },
    digitText: {
      fontSize: size === "lg" ? 22 : size === "md" ? 18 : 16,
      textAlign: "center",
    },
  });
