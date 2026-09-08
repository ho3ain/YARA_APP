import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";

/**
 * The loading shape of a content card.
 *
 * `features/account/components/ProfileSkeleton.tsx` established this pattern for the app —
 * grey blocks at the real measurements, no shimmer animation and no fake text — so content
 * follows it instead of inventing a second idiom. There is no shared `Skeleton` component
 * (the zero-byte `components/feedback/Skeletion.tsx` orphan was removed in the Phase 1
 * stabilization pass), which is exactly why the per-feature version is the convention here.
 *
 * It exists because a feed that pops into place makes a reader think the list changed; the
 * blocks say "the same three cards are arriving", and they are removed the moment real data
 * is present. Nothing about the *content* is pretended: no lorem title, no placeholder cover.
 */
export function ContentCardSkeleton({ compact = false }: { compact?: boolean }) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Card padding="md" style={styles.card} accessibilityLabel="در حال بارگذاری">
      <View style={[styles.cover, compact ? { height: 0, marginBottom: 0 } : null]} />
      <View style={styles.lineShort} />
      <View style={styles.lineLong} />
      <View style={styles.lineLong} />
      <View style={styles.lineMedium} />
    </Card>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    card: {
      gap: theme.spacing[12],
    },
    cover: {
      height: 150,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.secondary,
    },
    lineShort: {
      height: 12,
      width: "40%",
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.background.secondary,
    },
    lineLong: {
      height: 16,
      width: "100%",
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.background.secondary,
    },
    lineMedium: {
      height: 12,
      width: "65%",
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.background.secondary,
    },
  });
