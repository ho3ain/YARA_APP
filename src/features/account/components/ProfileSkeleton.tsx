import React from "react";
import { StyleSheet, View } from "react-native";

import { useAppTheme } from "@/src/theme/useAppTheme";

/**
 * Static placeholder with the same rhythm as the real summary, so loading never
 * shifts the layout underneath. No animation, no shimmer: the hub has a lot to
 * read and must not move while it is being read.
 */
export function ProfileSummarySkeleton() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  return (
    <View
      style={styles.container}
      accessibilityLabel="در حال بارگذاری وضعیت پیشرفت"
    >
      <View style={[styles.bar, { width: "38%" }]} />
      <View style={[styles.bar, styles.barStrong, { width: "24%" }]} />
      <View style={[styles.bar, { width: "62%", opacity: 0.6 }]} />
      <View style={[styles.bar, { width: "46%", opacity: 0.4 }]} />
    </View>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: { gap: theme.spacing.sm },
    bar: {
      height: 12,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.background.secondary,
    },
    barStrong: { height: 26, opacity: 0.75 },
  });
