import { useCallback, useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path, Rect, Circle, Line, G } from "react-native-svg";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { ContentFeedItem } from "@/src/lib/api/endpoints/content";
import { ContentCard } from "./ContentCard";
import { ContentCardSkeleton } from "./ContentCardSkeleton";
import { useTodayContentModule } from "../hooks/useContentQueries";
import { useContentImpressions } from "../hooks/useContentSignals";
import { openArticle, openForYou } from "../model/contentNavigation";

function PillIllustration() {
  return (
    <Svg width={90} height={70} viewBox="0 0 90 70" fill="none">
      {/* Sparkle rays */}
      <Path d="M48 10L48 5" stroke="#2D4B46" strokeWidth={2} strokeLinecap="round" />
      <Path d="M57 14L62 10" stroke="#2D4B46" strokeWidth={2} strokeLinecap="round" />
      <Path d="M60 22L65 24" stroke="#2D4B46" strokeWidth={2} strokeLinecap="round" />

      {/* Capsule */}
      <G transform="rotate(-35 38 35)">
        <Rect x="20" y="24" width="36" height="18" rx="9" fill="#2E9E8F" stroke="#2D4B46" strokeWidth={2} />
        <Path d="M38 24h9a9 9 0 0 1 9 9v0a9 9 0 0 1-9 9h-9V24z" fill="#FFFFFF" />
        <Line x1="38" y1="24" x2="38" y2="42" stroke="#2D4B46" strokeWidth={2} />
      </G>

      {/* Round Tablet */}
      <Circle cx="50" cy="46" r="11" fill="#FFFFFF" stroke="#2D4B46" strokeWidth={2} />
      <Line x1="43" y1="41" x2="57" y2="51" stroke="#2D4B46" strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

/**
 * Today's «برای شما» module.
 */
export function TodayContentSection() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const feed = useTodayContentModule();
  const impressions = useContentImpressions();
  const recorded = useRef<Set<string>>(new Set());

  const open = useCallback((articleId: string) => openArticle(articleId), []);

  useEffect(() => {
    if (feed.isPending || feed.isError) return;
    for (const item of feed.items) {
      const id = item.content.id;
      if (recorded.current.has(id)) continue;
      recorded.current.add(id);
      impressions.record(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feed.items, feed.isPending, feed.isError]);

  if (feed.isPending) {
    return (
      <View style={styles.wrap}>
        <SectionHead />
        <ContentCardSkeleton compact />
      </View>
    );
  }

  if (feed.isError) {
    return (
      <View style={styles.wrap}>
        <SectionHead />
        <View style={styles.errorCard}>
          <PillIllustration />
          <AppText variant="bodyMd" color="primary" align="center" style={styles.errorText}>
            دریافت محتوای پیشنهادی با مشکل مواجه شد.
          </AppText>
          <Button title="تلاش دوباره" variant="ghost" size="sm" onPress={() => void feed.refetch()} />
        </View>
      </View>
    );
  }

  if (feed.items.length === 0) return null;

  return (
    <View style={styles.wrap} testID="today-content-module">
      <SectionHead />
      {feed.items.map((item: ContentFeedItem) => (
        <ContentCard key={item.content.id} item={item} onOpen={open} showReason testID={`today-content-${item.content.id}`} />
      ))}
    </View>
  );
}

function SectionHead() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.headRow}>
      <View style={styles.titleWrap}>
        <AppText variant="headingSm" weight="bold" color="primary" align="right" style={styles.title}>
          برای شما
        </AppText>
        <View style={styles.titleUnderline} />
      </View>
      <Button
        title="مشاهده همه"
        variant="ghost"
        size="sm"
        onPress={openForYou}
        accessibilityLabel="مشاهده همهٔ محتوای پیشنهادی"
      />
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    wrap: {
      gap: theme.spacing[12],
      marginTop: theme.spacing[24],
      paddingTop: theme.spacing[16],
    },
    headRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing[8],
      marginBottom: theme.spacing.xs,
    },
    titleWrap: {
      alignItems: "flex-start",
      gap: 4,
    },
    title: {
      fontSize: 20,
      fontWeight: "bold",
      color: theme.colors.action.primary,
      textAlign: "right",
    },
    titleUnderline: {
      width: 32,
      height: 4,
      borderRadius: 2,
      backgroundColor: theme.colors.action.primary,
    },
    errorCard: {
      backgroundColor: "#E6F4EF",
      borderRadius: 24,
      paddingVertical: theme.spacing.xl,
      paddingHorizontal: theme.spacing.lg,
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
      borderWidth: 1,
      borderColor: "rgba(0, 0, 0, 0.04)",
      ...theme.shadows.xs,
    },
    errorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing[8],
    },
    errorText: {
      fontSize: 14,
      fontWeight: "500",
      color: theme.colors.text.primary,
      textAlign: "center",
      marginTop: 4,
    },
  });
