import { useCallback, useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { ContentFeedItem } from "@/src/lib/api/endpoints/content";
import { ContentCard } from "./ContentCard";
import { ContentCardSkeleton } from "./ContentCardSkeleton";
import { useTodayContentModule } from "../hooks/useContentQueries";
import { useContentImpressions } from "../hooks/useContentSignals";
import { openArticle, openForYou } from "../model/contentNavigation";

/**
 * Today's «برای شما» module.
 *
 * Today is a health utility — a day of reminders and measurements — and a content module
 * must not turn it into a reading feed. Four decisions keep it that way:
 *
 *  - **Three cards, because the backend allows a feed of three to seven** and a module
 *    longer than that competes with the reader's actual day. `limit=3` is a layout
 *    choice; which three, and in what order, is entirely the recommendation engine's.
 *  - **Nothing is rendered when the backend returned nothing.** No placeholder article, no
 *    "check back later" panel taking vertical space away from reminders. The empty state is
 *    stated where content *is* the screen — in For You — not on the day view.
 *  - **A failed request is not silently empty.** The module collapses to one line and a
 *    «تلاش دوباره» action, because "we could not ask" and "there is nothing" are different
 *    facts, and only the second one is allowed to look like nothing.
 *  - **Impressions are recorded when a card is really seen** — on Today there is no list
 *    viewability callback, so the module records on mount for the cards it actually mounts,
 *    still deduped per reader per day by the signal hook.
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
          <View style={styles.errorIconWrap}>
            <AppIcon name="Pill" size={28} color={theme.colors.action.primary} />
          </View>
          <AppText variant="bodySm" color="secondary" align="center" style={styles.errorText}>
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
      <Button title="مشاهده همه" variant="ghost" size="sm" onPress={openForYou} accessibilityLabel="مشاهده همهٔ محتوای پیشنهادی" />
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    wrap: {
      gap: theme.spacing[12],
      marginTop: theme.spacing[24],
      paddingTop: theme.spacing[16],
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.primary,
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
      textAlign: "right",
    },
    titleUnderline: {
      width: 28,
      height: 3,
      borderRadius: 2,
      backgroundColor: theme.colors.action.primary,
    },
    errorCard: {
      backgroundColor: theme.colors.action.primarySoft,
      borderRadius: theme.radius["2xl"],
      padding: theme.spacing.lg,
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    errorIconWrap: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.xs,
    },
    errorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing[8],
    },
    errorText: {
      textAlign: "center",
    },
  });
