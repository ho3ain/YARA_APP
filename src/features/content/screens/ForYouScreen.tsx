import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useMemo, useRef } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { contentUserMessage } from "@/src/lib/api/endpoints/content";
import type { ContentFeedItem } from "@/src/lib/api/endpoints/content";
import type { ContentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { ContentCard } from "../components/ContentCard";
import { ContentCardSkeleton } from "../components/ContentCardSkeleton";
import { CONTENT_EMPTY_MESSAGE, ContentStateView } from "../components/ContentStateViews";
import { useContentFeed } from "../hooks/useContentQueries";
import { useHideContent, useLessLikeContent } from "../hooks/useContentMutations";
import { useContentImpressions } from "../hooks/useContentSignals";

type Props = NativeStackScreenProps<ContentStackParamList, "Content.ForYou">;

/**
 * «برای شما» — the reader's whole feed, as a full-screen flow.
 *
 * Three responsibilities, and one thing this screen is explicitly not in charge of.
 *
 * **Real pagination.** `useContentFeed` asks for one backend page at a time and `has_more`
 * alone decides whether «نمایش بیشتر» is offered. There is no client-side window over a
 * bigger fetch and no infinite scroll guessing at a next page the server never offered —
 * a feed that fabricates its own paging is how a health app ends up showing the same three
 * articles forever.
 *
 * **Impressions at visibility, not at render.** The list's viewability callback marks a
 * card seen once it has really been on screen (60% of it, for 400ms), and the signal is
 * deduped per reader per day inside the hook.
 *
 * **Only the mutations the contract allows.** Hide and less-like-this are offered here
 * because both are feed-level facts. Saving is *not*: a feed item carries no saved state,
 * so a heart on a card would be a button whose state the app cannot know. Saving belongs to
 * the article screen, where `reader_state.saved` is the server's own answer.
 *
 * What the feed contains, in what order, and for what reason is decided entirely by the
 * backend. This screen renders `items` as they arrived; filtering a topic out, or dropping a
 * repeat, would be mobile-side personalisation wearing a UI costume.
 */
export function ForYouScreen({ navigation }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const feed = useContentFeed();
  const impressions = useContentImpressions();
  const hide = useHideContent();
  const lessLike = useLessLikeContent();
  const seenInView = useRef<Set<string>>(new Set());

  useFocusEffect(
    useCallback(() => {
      // Coming back to the feed should show what the server would choose now. react-query
      // only spends a request when the cached page has actually gone stale.
      void feed.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const openArticle = useCallback(
    (articleId: string) => {
      navigation.push("Content.Article", { articleId });
    },
    [navigation],
  );

  const onLessLike = useCallback(
    (articleId: string) => {
      lessLike.mutate(articleId, {
        onSuccess: () => Toast.show({ type: "info", text1: "از این به بعد کمتر از این موضوع محتوا می‌بینید." }),
        onError: (error) => Toast.show({ type: "error", text1: contentUserMessage(error) }),
      });
    },
    [lessLike],
  );

  const onHide = useCallback(
    (articleId: string) => {
      hide.mutate(articleId, {
        onSuccess: () => Toast.show({ type: "info", text1: "این مقاله از فهرست شما حذف شد." }),
        onError: (error) => Toast.show({ type: "error", text1: contentUserMessage(error) }),
      });
    },
    [hide],
  );

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: { item?: ContentFeedItem }[] }) => {
      for (const entry of viewableItems) {
        const articleId = entry.item?.content?.id;
        if (!articleId || seenInView.current.has(articleId)) continue;
        seenInView.current.add(articleId);
        impressions.record(articleId);
      }
    },
  ).current;

  const state: "loading" | "empty" | "error" | "ready" = feed.isPending
    ? "loading"
    : feed.isError
      ? "error"
      : feed.items.length === 0
        ? "empty"
        : "ready";

  return (
    <Screen scrollable={false} noTopInset>
      <View style={styles.topPad}>
        <View style={{ paddingTop: insets.top + theme.spacing[4] }}>
          <Header
            title="برای شما"
            subtitle="محتوایی که بر اساس وضعیت سلامت شما انتخاب شده است"
            showBack
            onBackPress={() => navigation.goBack()}
          />
        </View>
      </View>

      {state !== "ready" ? (
        state === "loading" ? (
          <View style={styles.skeletonList}>
            <ContentCardSkeleton />
            <ContentCardSkeleton />
          </View>
        ) : (
          <View style={styles.stateWrap}>
            <ContentStateView
              state={state}
              error={feed.error}
              onRetry={() => void feed.refetch()}
              emptyMessage={CONTENT_EMPTY_MESSAGE}
            />
          </View>
        )
      ) : (
        <FlatList
          data={feed.items}
          keyExtractor={(item) => item.content.id}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <ContentCard item={item} onOpen={openArticle} onLessLike={onLessLike} showReason />
              <View style={styles.cardActions}>
                <Button
                  title="این را نبینم"
                  variant="ghost"
                  size="sm"
                  onPress={() => onHide(item.content.id)}
                  accessibilityLabel="این مقاله را نبینم"
                />
              </View>
            </View>
          )}
          contentContainerStyle={styles.listContent}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60, minimumViewTime: 400 }}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            <View style={styles.footer}>
              {feed.isFetchingNextPage ? <ContentCardSkeleton compact /> : null}
              {feed.hasNextPage && !feed.isFetchingNextPage ? (
                <Button title="نمایش بیشتر" variant="outline" onPress={() => void feed.fetchNextPage()} />
              ) : null}
              {!feed.hasNextPage && feed.items.length > 0 ? (
                <AppText variant="captionSm" color="tertiary" style={styles.endNote}>
                  فعلاً همین مقدار برای شما آماده است.
                </AppText>
              ) : null}
            </View>
          }
        />
      )}
    </Screen>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    topPad: {
      backgroundColor: theme.colors.background.primary,
    },
    listContent: {
      padding: theme.spacing[16],
      paddingBottom: theme.spacing[40],
      gap: theme.spacing[16],
    },
    row: {
      gap: theme.spacing[4],
    },
    cardActions: {
      flexDirection: "row",
      justifyContent: "flex-start",
    },
    skeletonList: {
      padding: theme.spacing[16],
      gap: theme.spacing[16],
    },
    stateWrap: {
      padding: theme.spacing[16],
    },
    footer: {
      paddingTop: theme.spacing[8],
      gap: theme.spacing[12],
      alignItems: "center",
    },
    endNote: {
      textAlign: "center",
      marginTop: theme.spacing[8],
    },
  });
