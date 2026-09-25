import { useMemo } from "react";
import { StyleSheet } from "react-native";
import { Card } from "@/src/components/ui/Card";
import { Skeleton } from "@/src/components/feedback/skeleton";
import { useAppTheme } from "@/src/theme/useAppTheme";

/**
 * The loading shape of a content card.
 *
 * P1-8: composed from the canonical skeleton primitives (`feedback/skeleton`)
 * — pulse, theme surface and reduced-motion behavior live there. This file
 * keeps only the feed-card geometry: cover + one short kicker line + body
 * lines, matching what replaces it so nothing jumps.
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
      {!compact ? <Skeleton width="100%" height={150} radius={theme.radius.md} /> : null}
      <Skeleton width="40%" height={12} />
      <Skeleton width="100%" height={16} />
      <Skeleton width="100%" height={16} />
      <Skeleton width="65%" height={12} />
    </Card>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    card: {
      gap: theme.spacing[12],
    },
  });
