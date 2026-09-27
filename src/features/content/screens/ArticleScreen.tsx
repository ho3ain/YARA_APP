import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { ContentCoverImage } from "../components/ContentCoverImage";
import { ContentBodyRenderer } from "../components/ContentBodyRenderer";
import { ContentFeedbackPanel } from "../components/ContentFeedbackPanel";
import { ContentReasonLine } from "../components/ContentReasonLine";
import { ContentSaveButton } from "../components/ContentSaveButton";
import { ContentSlotRenderer } from "../components/ContentSlotRenderer";
import { CONTENT_UNAVAILABLE_MESSAGE, ContentStateView } from "../components/ContentStateViews";
import { ContentWhyThisSheet } from "../components/ContentWhyThisSheet";
import { useContentArticle } from "../hooks/useContentQueries";
import { useHideContent, useLessLikeContent } from "../hooks/useContentMutations";
import { useContentSlotNavigation } from "../hooks/useContentSlotNavigation";
import { useContentInteraction } from "../hooks/useContentSignals";
import { ReadingProgressBar } from "@/src/components/motion/ReadingProgressBar";
import { ImageZoomViewer } from "@/src/components/motion/ImageZoomViewer";
import {
  setScrollProgress,
  useScrollProgressValue,
} from "@/src/lib/motion/scrollProgress";
import { formatPersianDate, formatReadingMinutes, openExternalContentUrl, scrollProgress, toContentBlocks } from "../model/contentBody";
import { isInteractionAllowed } from "../model/contentAllowed";
import { contentTypeLabel } from "../model/contentReason";
import type { ContentStackParamList } from "@/src/navigation/types";
import { SalamatError } from "@/src/lib/api/errors";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = NativeStackScreenProps<ContentStackParamList, "Content.Article">;

/**
 * Reading an article.
 *
 * The layout is a plain vertical scroll in the app's own reading type: cover, topic line,
 * title, summary, then the body, with the backend's slots at the positions the backend gave
 * them. No gradient header, no blurred backdrop, no shadow stacked on shadow, no emoji —
 * a page about medication adherence competes with nothing, and it should not look like it
 * is trying to.
 *
 * **RTL is per-text and explicit** (`textAlign: "right"` on every reader-facing string, plus
 * `writingDirection` inside the body renderer). The app never calls `I18nManager.forceRTL`:
 * that flag is a global, requires a native reload, and would restyle every other screen in
 * the product to satisfy one article.
 *
 * **Reading is measured, not asserted.** `OPEN` fires when the article mounts; `READ` fires
 * only if the reader stayed long enough and moved far enough, with the seconds actually
 * observed. Closing a tab-shaped WebView after 300ms would otherwise teach the recommender
 * that this article worked for a person who never read it.
 *
 * A 404 here has two meanings — the article is gone, or it was never in this reader's
 * audience — and the app says the same sentence for both, because the second is not
 * information this reader should receive.
 */
export function ArticleScreen({ route, navigation }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const articleId = route.params?.articleId ?? null;

  const { article: view, isPending, isError, error, refetch } = useContentArticle(articleId);
  const reading = useContentInteraction(articleId, "DETAIL");
  const hide = useHideContent();
  const lessLike = useLessLikeContent();
  const onSlotIntent = useContentSlotNavigation(articleId);
  const [whyThisOpen, setWhyThisOpen] = useState(false);

  const content = view?.content ?? null;
  const blocks = useMemo(() => toContentBlocks(content?.article.body), [content?.article.body]);
  const readerState = view?.reader_state;

  const allowed = view?.allowed_interactions;
  const canSave = isInteractionAllowed(allowed, "SAVE");
  const canUnsave = isInteractionAllowed(allowed, "UNSAVE");
  const canHide = isInteractionAllowed(allowed, "HIDE");
  const canLessLike = isInteractionAllowed(allowed, "LESS_LIKE_THIS");
  const canGiveFeedback = isInteractionAllowed(allowed, "HELPFUL");

  // OPEN once, READ on the way out — the effect ordering is deliberate: the read signal
  // must be able to fire while the article is still on screen, so it is checked on blur
  // and on unmount, and the hook itself refuses to send twice.
  const openedRef = useRef(false);
  useEffect(() => {
    if (!content || openedRef.current) return;
    openedRef.current = true;
    reading.markOpen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content?.article?.id]);

  useEffect(() => {
    return () => {
      reading.markRead();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scrollRef = useRef<ScrollView>(null);
  const contentHeight = useRef(0);
  const viewportHeight = useRef(0);

  // §44/A — the visible mirror of the same measure the READ signal uses.
  const visibleProgress = useScrollProgressValue(0);

  // B5 (§27) — the full-screen zoom viewer for the article's own cover. State
  // lives here (the screen owns its overlays); the viewer releases everything
  // on close because the Modal unmounts its subtree.
  const [zoomUri, setZoomUri] = useState<string | null>(null);

  // Plain (not useCallback) — rebuilt per render like Sheet's pan gesture;
  // the shared-value write goes through the lib/motion setter.
  const onScroll = (event: { nativeEvent: { contentOffset: { y: number } } }) => {
    const progress = scrollProgress(contentHeight.current, event.nativeEvent.contentOffset.y, viewportHeight.current);
    reading.noteProgress(progress);
    setScrollProgress(visibleProgress, progress);
  };

  const notFound = isError && error instanceof SalamatError && error.status === 404;
  const state: "loading" | "empty" | "error" | "ready" = notFound
    ? "empty"
    : isPending
      ? "loading"
      : isError
        ? "error"
        : !content
          ? "empty"
          : "ready";

  const openJourney = useCallback((journeyId: string) => {
    navigation.push("Content.Journey", { journeyId });
  }, [navigation]);

  if (state === "loading") {
    return (
      <Screen noTopInset>
        <Header title="مقاله" onBackPress={() => navigation.goBack()} showBack />
        <ContentStateView state="loading" />
      </Screen>
    );
  }

  if (state === "empty") {
    return (
      <Screen noTopInset>
        <Header title="مقاله" onBackPress={() => navigation.goBack()} showBack />
        <ContentStateView state="empty" emptyTitle="محتوا در دسترس نیست" emptyMessage={CONTENT_UNAVAILABLE_MESSAGE} />
      </Screen>
    );
  }

  if (state === "error" || !content) {
    return (
      <Screen noTopInset>
        <Header title="مقاله" onBackPress={() => navigation.goBack()} showBack />
        <ContentStateView state="error" error={error} onRetry={() => void refetch()} />
      </Screen>
    );
  }

  const { article } = content;
  const typeLabel = contentTypeLabel(article.content_type);
  const mainTopic = content.topics[0]?.name ?? null;
  const published = formatPersianDate(article.published_at);
  const readingLabel = formatReadingMinutes(article.reading_minutes);
  const isSafetyNotice = article.content_type === "SAFETY_NOTICE";
  const slots = view?.slots ?? [];

  return (
    <>
      <Screen scrollable={false} noTopInset>
        <Header
          title={typeLabel ?? "مقاله"}
          onBackPress={() => navigation.goBack()}
          showBack
        />
        <ReadingProgressBar progress={visibleProgress} />
        <ScrollView
          ref={scrollRef}
          onScroll={onScroll}
          scrollEventThrottle={200}
          onContentSizeChange={(_w, height) => {
            contentHeight.current = height;
          }}
          onLayout={(event) => {
            viewportHeight.current = event.nativeEvent.layout.height;
          }}
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {article.cover_url ? (
            <ContentCoverImage
              uri={article.cover_url}
              accessibilityLabel={`تصویر مقالهٔ ${article.title}`}
              height={200}
              onPress={() => setZoomUri(article.cover_url ?? null)}
            />
          ) : null}

          <View style={styles.headBlock}>
            <View style={styles.metaRow}>
              {mainTopic ? (
                <AppText variant="captionMd" color="tertiary" align="right">
                  {mainTopic}
                </AppText>
              ) : null}
              {readingLabel ? (
                <AppText variant="captionSm" color="tertiary" align="right">
                  {readingLabel}
                </AppText>
              ) : null}
              {published ? (
                <AppText variant="captionSm" color="tertiary" align="right">
                  {published}
                </AppText>
              ) : null}
            </View>

            <AppText variant="displayMd" color="primary" align="right" style={styles.title}>
              {article.title}
            </AppText>

            {article.summary ? (
              <AppText variant="bodyLg" color="secondary" align="right" style={styles.summary}>
                {article.summary}
              </AppText>
            ) : null}

            <ContentReasonLine
              reasonCode={view?.why_this.reason_codes[0] ?? null}
              onPressDetails={view?.why_this ? () => setWhyThisOpen(true) : undefined}
              numberOfLines={2}
            />
          </View>

          {isSafetyNotice ? (
            <Card padding="md" style={styles.safetyCard}>
              <AppText variant="labelMd" color="primary" align="right" style={styles.safetyTitle}>
                هشدار ایمنی
              </AppText>
              <AppText variant="bodySm" color="secondary" align="right" style={styles.safetyText}>
                این محتوا نوعی اطلاع‌رسانی ایمنی است. در صورت بروز علائم هشدار، با تیم درمان خود یا اورژانس تماس بگیرید.
              </AppText>
            </Card>
          ) : null}

          <ContentSlotRenderer slots={slots} position="AFTER_INTRO" onIntent={onSlotIntent} testIDPrefix="article-slot" />

          <ContentBodyRenderer blocks={blocks} />

          <ContentSlotRenderer slots={slots} position="MID_ARTICLE" onIntent={onSlotIntent} testIDPrefix="article-slot" />

          {content.sources.length > 0 ? (
            <View style={styles.sources}>
              <AppText variant="labelLg" color="primary" align="right" style={styles.sectionTitle}>
                منابع
              </AppText>
              {content.sources.map((source) => (
                <SourceRow key={source.id} title={source.title} publisher={source.publisher} url={source.url} />
              ))}
            </View>
          ) : null}

          {content.journeys.length > 0 ? (
            <View style={styles.journeys}>
              <AppText variant="labelLg" color="primary" align="right" style={styles.sectionTitle}>
                مرتبط با مسیرهای درمانی
              </AppText>
              {content.journeys.map((journey) => (
                <Button
                  key={journey.id}
                  title={journey.name}
                  variant="outline"
                  size="sm"
                  onPress={() => openJourney(journey.id)}
                  accessibilityLabel={`مشاهدهٔ مسیر ${journey.name}`}
                />
              ))}
            </View>
          ) : null}

          <ContentSlotRenderer slots={slots} position="END" onIntent={onSlotIntent} testIDPrefix="article-slot" />

          <ContentFeedbackPanel articleId={articleId} canGiveFeedback={canGiveFeedback} />

          <View style={styles.actionsRow}>
            <ContentSaveButton
              articleId={articleId}
              saved={Boolean(readerState?.saved)}
              canSave={canSave}
              canUnsave={canUnsave}
              size="inline"
            />
            {canLessLike ? (
              <Button
                title="کمتر از این ببینم"
                variant="ghost"
                size="sm"
                onPress={() =>
                  lessLike.mutate(articleId ?? "", {
                    onSuccess: () => navigation.goBack(),
                  })
                }
              />
            ) : null}
            {canHide ? (
              <Button
                title="این را نبینم"
                variant="ghost"
                size="sm"
                onPress={() =>
                  hide.mutate(articleId ?? "", {
                    onSuccess: () => navigation.goBack(),
                  })
                }
              />
            ) : null}
          </View>

          <AppText variant="captionSm" color="tertiary" align="right" style={styles.disclaimer}>
            محتوای یارا جای توصیهٔ پزشک یا داروساز را نمی‌گیرد. تصمیم‌های درمانی را با تیم درمان خود بگیرید.
          </AppText>
        </ScrollView>
        {zoomUri ? (
          <ImageZoomViewer
            uri={zoomUri}
            accessibilityLabel={`تصویر مقالهٔ ${article.title}`}
            onClose={() => setZoomUri(null)}
          />
        ) : null}
      </Screen>

      <ContentWhyThisSheet visible={whyThisOpen} onClose={() => setWhyThisOpen(false)} whyThis={view?.why_this ?? null} />
    </>
  );
}

/**
 * A citation. A source with a URL opens outside the app through the same validated
 * http(s) check as a body link; a source without one is text, because «منبع» without a
 * link is still a source and pretending otherwise would invent a destination.
 */
function SourceRow({ title, publisher, url }: { title: string; publisher: string | null; url: string | null }) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.sourceRow}>
      <View style={styles.sourceText}>
        <AppText variant="bodySm" color="primary" align="right">
          {title}
        </AppText>
        {publisher ? (
          <AppText variant="captionSm" color="tertiary" align="right">
            {publisher}
          </AppText>
        ) : null}
      </View>
      {url ? <Button title="باز کردن منبع" variant="ghost" size="sm" onPress={() => void openSourceUrl(url)} /> : null}
    </View>
  );
}

function openSourceUrl(url: string): void {
  void openExternalContentUrl(url);
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    scroll: {
      backgroundColor: theme.colors.background.primary,
    },
    content: {
      padding: theme.spacing[16],
      paddingBottom: theme.spacing[48],
      gap: theme.spacing[20],
    },
    headBlock: {
      gap: theme.spacing[12],
    },
    metaRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing[12],
      justifyContent: "flex-start",
    },
    title: {
      textAlign: "right",
      lineHeight: 40,
    },
    summary: {
      textAlign: "right",
      lineHeight: 26,
    },
    safetyCard: {
      borderRightWidth: 3,
      borderRightColor: theme.colors.status.warning,
      backgroundColor: theme.colors.status.warningSoft,
    },
    safetyTitle: {
      textAlign: "right",
    },
    safetyText: {
      textAlign: "right",
      lineHeight: 22,
    },
    sectionTitle: {
      textAlign: "right",
      marginBottom: theme.spacing[8],
    },
    sources: {
      paddingTop: theme.spacing[16],
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.primary,
      gap: theme.spacing[12],
    },
    sourceRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing[12],
    },
    sourceText: {
      flex: 1,
      gap: theme.spacing[2],
    },
    journeys: {
      gap: theme.spacing[8],
    },
    actionsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing[8],
      alignItems: "center",
      justifyContent: "flex-start",
    },
    disclaimer: {
      textAlign: "right",
      lineHeight: 20,
      paddingTop: theme.spacing[8],
    },
  });
