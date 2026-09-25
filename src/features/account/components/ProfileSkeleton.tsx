import React from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { Skeleton, SkeletonAvatar } from "@/src/components/feedback/skeleton";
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
 *
 * P1-8: the placeholder blocks are now the canonical skeleton primitives
 * (`feedback/skeleton`) — geometry and pulse live there; this file keeps only
 * the profile-specific geometry.
 */
export function ProfileIdentitySkeleton() {
  const styles = makeStyles(useAppTheme());
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <SkeletonAvatar size={64} />
        <View style={styles.lines}>
          <Skeleton width="80%" height={12} />
          <Skeleton width="35%" height={12} />
        </View>
      </View>
    </Card>
  );
}

export function ProfileProgressSkeleton() {
  const styles = makeStyles(useAppTheme());
  return (
    <View style={styles.progressBody}>
      {/* Same shape as the gauge it stands in for, so the ring does not arrive
          as a jump in the layout. The ring border stays custom geometry. */}
      <Skeleton width={120} height={120} round style={styles.gaugeGhost} />
      <View style={styles.lines}>
        <Skeleton width="60%" height={12} />
        <Skeleton width="80%" height={12} />
        <Skeleton width="35%" height={12} />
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
    // The gauge ghost keeps its 12dp ring on top of the placeholder block.
    gaugeGhost: {
      borderWidth: 12,
      borderColor: theme.colors.background.surface,
    },
    lines: { flex: 1, gap: theme.spacing.sm },
  });
}
