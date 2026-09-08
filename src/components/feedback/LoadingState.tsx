/**
 * LoadingState — Phase 1.
 *
 * Centered loading indicator with optional message.
 */

import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";

type Props = {
  message?: string;
  size?: "small" | "large";
};

export function LoadingState({ message = "در حال بارگذاری...", size = "large" }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <ActivityIndicator
        size={size}
        color={theme.colors.action.primary}
      />
      {message ? (
        <>
          <Spacer size={12} />
          <AppText variant="bodyMd" color="secondary" align="center">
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
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing["5xl"],
      paddingHorizontal: theme.spacing.xxl,
    },
  });
