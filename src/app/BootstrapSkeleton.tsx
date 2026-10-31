import React from "react";
import { View } from "react-native";
import { Screen } from "@/src/components/layout/Screen";
import { WaveHeader } from "@/src/components/ui/WaveHeader";
import { Skeleton, SkeletonText } from "@/src/components/feedback/skeleton";
import { useAppTheme } from "@/src/theme/useAppTheme";

/** Neutral placeholders only: no user data or interactive controls before auth. */
export function BootstrapSkeleton() {
  const theme = useAppTheme();
  return (
    <Screen edges={["top"]}>
      <View accessibilityRole="progressbar" accessibilityLabel="در حال بارگذاری" style={{ flex: 1 }} testID="bootstrap-skeleton">
        <WaveHeader tone="secondary" variant="flat" corners="flare">
          <View style={{ alignItems: "center", paddingVertical: theme.spacing.xl }}><Skeleton width="35%" height={theme.spacing.xl} /></View>
        </WaveHeader>
        <View style={{ padding: theme.spacing.lg, gap: theme.spacing.xl }}>
          <Skeleton width="45%" height={theme.spacing.xl} />
          <Skeleton height={theme.spacing["5xl"]} radius={theme.radius.lg} />
          <Skeleton width="35%" height={theme.spacing.lg} />
          <SkeletonText lines={3} lineHeight={theme.spacing.xl} gap={theme.spacing.md} />
        </View>
      </View>
    </Screen>
  );
}
