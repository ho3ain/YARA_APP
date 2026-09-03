import React from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

/**
 * Static ghosts of the hub's two data-bearing cards, shaped like what replaces
 * them (an avatar, a line of type; a ring, a column of rows).
 *
 * Skeletons carry no numbers on purpose — a `0٪` or a «۳۰ از ۱۲۰» shown while the
 * request is in flight is a fake reading that someone will remember. The layout
 * mirrors the final cards so nothing jumps when the data lands, which is the same
 * reason `ProgressFlowSkeleton` exists in the dashboard.
 */
export function ProfileIdentitySkeleton() {
  const styles = makeStyles(useAppTheme());
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={styles.avatarGhost} />
        <View style={styles.lines}>
          <View style={[styles.bar, styles.barWide]} />
          <View style={[styles.bar, styles.barShort]} />
        </View>
      </View>
    </Card>
  );
}

export function ProfileProgressSkeleton() {
  const styles = makeStyles(useAppTheme());
  return (
    <View style={styles.progressBody}>
      <View style={styles.gaugeGhost} />
      <View style={styles.lines}>
        <View style={[styles.bar, styles.barMid]} />
        <View style={[styles.bar, styles.barWide]} />
        <View style={[styles.bar, styles.barShort]} />
      </View>
    </View>
  );
}

/** The one state where a card is shown as *nothing*: the account itself is still loading. */
export function ProfileHubSkeleton({ loadingLabel }: { loadingLabel?: string }) {
  const styles = makeStyles(useAppTheme());
  return (
    <View style={styles.stack}>
      <ProfileIdentitySkeleton />
      <Card style={styles.card}>
        <AppText variant="labelSm" color="tertiary">
          {loadingLabel ?? "وضعیت درمان"}
        </AppText>
        <ProfileProgressSkeleton />
      </Card>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    stack: { gap: theme.spacing.md },
    card: { gap: theme.spacing.md },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    progressBody: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    avatarGhost: {
      width: 64,
      height: 64,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.border.primary,
    },
    // Same shape as the gauge it stands in for, so the ring does not arrive as a
    // jump in the layout.
    gaugeGhost: {
      width: 120,
      height: 120,
      borderRadius: theme.radius.pill,
      borderWidth: 12,
      borderColor: theme.colors.border.primary,
      opacity: 0.65,
    },
    lines: { flex: 1, gap: theme.spacing.sm },
    bar: {
      height: 12,
      borderRadius: theme.radius.sm,
      // `background.secondary` equals `surface` in dark mode, which would make the
      // ghost invisible; the border step is off the surface in both themes.
      backgroundColor: theme.colors.border.primary,
    },
    barWide: { width: "80%" },
    barMid: { width: "60%", opacity: 0.65 },
    barShort: { width: "35%", opacity: 0.45 },
  });
}
