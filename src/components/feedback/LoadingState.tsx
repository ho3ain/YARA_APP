/**
 * LoadingState — Unified, world-class centered loading state for YARA.
 *
 * Centered loading indicator with optional message, consistent brand styling
 * and unified layout across all screens.
 */

import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import { ActivityIndicator, StyleSheet, View, type ViewStyle } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";

type Props = {
  message?: string;
  size?: "small" | "large";
  style?: ViewStyle;
};

export function LoadingState({ message = "در حال بارگذاری...", size = "large", style }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={[styles.container, style]}>
      <ActivityIndicator
        size={size}
        color={theme.colors.action.primary}
      />
      {message ? (
        <>
          <Spacer size={12} />
          <AppText variant="bodyMd" weight="medium" color="secondary" align="center">
            {message}
          </AppText>
        </>
      ) : null}
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: {
      flex: 1,
      minHeight: 240,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing["4xl"],
      paddingHorizontal: theme.spacing.xxl,
    },
  });
