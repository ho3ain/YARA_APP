import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useMemo, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { contentApi, contentUserMessage, type ContentSavedRow } from "@/src/lib/api/endpoints/content";
import type { ContentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { v4 as uuidv4 } from "uuid";
import { ContentCoverImage } from "../components/ContentCoverImage";
import { ContentCardSkeleton } from "../components/ContentCardSkeleton";
import { ContentStateView } from "../components/ContentStateViews";
import { useSavedContent } from "../hooks/useContentQueries";
import { AnimatedView } from "@/src/components/motion/AnimatedView";
import { useMotion } from "@/src/lib/motion/accessibility";
import { useRef } from "react";
import { TOAST_VISIBILITY_MS } from "@/src/components/feedback/toastConfig";
import { formatPersianDate, formatReadingMinutes } from "../model/contentBody";
import { openArticle } from "../model/contentNavigation";

type Props = NativeStackScreenProps<ContentStackParamList, "Content.Saved">;

/**
 * The reader's saved list.
 *
 * This is the one content screen where «I kept this to read later» has to survive contact
 * with reality, so the shape is the backend's own: each row carries the article card the
 * server hydrated, and `article: null` when the content was archived or deleted after the
 * reader saved it. In that case the row is still shown, still unsavable, and marked
 * unavailable — silently dropping it would look like the app lost the reader's library,
 * which is a different claim than the truth.
 *
 * Saving is not a download. Nothing here is readable offline, and the copy does not say
 * it is: «ذخیره‌شده‌ها» is a list of pointers the app re-fetches.
 */
export function SavedScreen({ navigation }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const saved = useSavedContent();
  // §14/A — the row plays its exit (fade) BEFORE the delete lands, so the
  // list never shows a row that is already gone on the server. The wait is
  // the motion TOKEN, never a bare number.
  const [removingId, setRemovingId] = useState<string | null>(null);
  const exitMs = useMotion().duration("normal");

  // B1 — Undo, server-first and guarded. The delete is REAL (the server has
  // removed the row before the toast appears); «بازگردانی» restores it through
  // the save endpoint and re-reads the server's truth. Guards: a generation
  // counter blocks STALE undo closures (a toast from a previous delete), and a
  // single-flight ref blocks double-restore. Nothing here fakes success: a
  // failed restore says so and re-reads the server state.
  const undoGeneration = useRef(0);
  const restoreInFlight = useRef(false);

  const restoreSaved = useCallback(
    async (row: ContentSavedRow, generation: number) => {
      if (generation !== undoGeneration.current) return; // stale undo toast
      if (restoreInFlight.current) return; // double-restore guard
      restoreInFlight.current = true;
      try {
        await contentApi.save(row.target_id, uuidv4());
        await saved.refetch();
        Toast.show({ type: "success", text1: "بازگردانی شد." });
      } catch (error) {
        // Honest failure: name it, then show the SERVER's state, not a guess.
        Toast.show({ type: "error", text1: contentUserMessage(error, "بازگردانی انجام نشد.") });
        await saved.refetch();
      } finally {
        restoreInFlight.current = false;
      }
    },
    [saved],
  );

  const unsave = useCallback(
    async (row: ContentSavedRow) => {
      const generation = ++undoGeneration.current;
      try {
        await contentApi.unsave(row.target_id, uuidv4());
        await saved.refetch();
        Toast.show({
          type: "info",
          text1: "از فهرست ذخیره‌شده‌ها حذف شد.",
          visibilityTime: TOAST_VISIBILITY_MS.undo,
          props: {
            actionLabel: "بازگردانی",
            onActionPress: () => void restoreSaved(row, generation),
          },
        });
      } catch (error) {
        Toast.show({ type: "error", text1: contentUserMessage(error, "حذف از فهرست انجام نشد.") });
      }
    },
    [saved, restoreSaved],
  );

  const requestUnsave = useCallback(
    (row: ContentSavedRow) => {
      if (removingId) return; // double-delete guard
      setRemovingId(row.id);
      // One exit duration of graceful removal, then the real delete.
      setTimeout(() => {
        void unsave(row);
        setRemovingId(null);
      }, exitMs);
    },
    [removingId, unsave, exitMs],
  );

  const state: "loading" | "empty" | "error" | "ready" = saved.isPending
    ? "loading"
    : saved.isError
      ? "error"
      : saved.rows.length === 0
        ? "empty"
        : "ready";

  return (
    <Screen scrollable={false} noTopInset>
      <Header title="ذخیره‌شده‌ها" subtitle="مقالاتی که خودتان نگه داشته‌اید" showBack onBackPress={() => navigation.goBack()} />

      {state !== "ready" ? (
        state === "loading" ? (
          <View style={styles.skeletons}>
            <ContentCardSkeleton />
          </View>
        ) : (
          <View style={styles.stateWrap}>
            <ContentStateView
              state={state}
              error={saved.error}
              onRetry={() => void saved.refetch()}
              emptyTitle="فهرست خالی است"
              emptyMessage="هنوز مقاله‌ای ذخیره نکرده‌اید. از مقاله‌ها روی نشانهٔ ذخیره بزنید."
            />
          </View>
        )
      ) : (
        <FlatList
          data={saved.rows}
          keyExtractor={(row) => row.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) =>
            // Conditional unmount (not `visible={false}`): Reanimated plays
            // `exiting` on the removed view's snapshot — the row fades OUT
            // before the refetch drops it from data.
            removingId !== item.id ? (
              <AnimatedView enter="none" exit="fade" duration="normal">
                <SavedRow row={item} onUnsave={() => requestUnsave(item)} />
              </AnimatedView>
            ) : null
          }
        />
      )}
    </Screen>
  );
}

function SavedRow({ row, onUnsave }: { row: ContentSavedRow; onUnsave: () => void }) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const article = row.article;
  const published = formatPersianDate(article?.published_at);
  const reading = formatReadingMinutes(article?.reading_minutes ?? null);

  if (!article) {
    return (
      <Card padding="md" style={styles.row}>
        <View style={styles.unavailableRow}>
          <AppIcon name="FileQuestion" size={18} color={theme.colors.text.tertiary} />
          <AppText variant="bodySm" color="secondary" align="right" style={styles.flex}>
            این محتوا دیگر در دسترس نیست، اما در فهرست شما باقی مانده است.
          </AppText>
        </View>
        <Button title="حذف از فهرست" variant="ghost" size="sm" onPress={onUnsave} />
      </Card>
    );
  }

  return (
    <Card padding="md" style={styles.row} testID={`saved-row-${article.id}`}>
      <ContentCoverImage uri={article.cover_url} accessibilityLabel={`تصویر ${article.title}`} height={132} />
      <AppText variant="headingSm" color="primary" align="right">
        {article.title}
      </AppText>
      <AppText variant="bodySm" color="secondary" align="right" numberOfLines={3} style={styles.summary}>
        {article.summary}
      </AppText>
      <View style={styles.metaRow}>
        {reading ? (
          <AppText variant="captionSm" color="tertiary">
            {reading}
          </AppText>
        ) : null}
        {published ? (
          <AppText variant="captionSm" color="tertiary">
            {published}
          </AppText>
        ) : null}
      </View>
      <View style={styles.actions}>
        <Button title="خواندن" variant="outline" size="sm" onPress={() => openArticle(article.id)} />
        <Button title="حذف" variant="ghost" size="sm" onPress={onUnsave} accessibilityLabel="حذف از ذخیره‌شده‌ها" />
      </View>
    </Card>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    list: {
      padding: theme.spacing[16],
      gap: theme.spacing[12],
      paddingBottom: theme.spacing[40],
    },
    skeletons: {
      padding: theme.spacing[16],
    },
    stateWrap: {
      padding: theme.spacing[16],
    },
    row: {
      gap: theme.spacing[12],
    },
    summary: {
      textAlign: "right",
      lineHeight: 22,
    },
    metaRow: {
      flexDirection: "row",
      gap: theme.spacing[12],
    },
    actions: {
      flexDirection: "row",
      gap: theme.spacing[8],
      justifyContent: "flex-start",
    },
    unavailableRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing[8],
    },
    flex: {
      flex: 1,
    },
  });
