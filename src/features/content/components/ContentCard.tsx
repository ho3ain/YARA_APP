import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import type { ContentFeedItem } from "@/src/lib/api/endpoints/content";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { contentReasonLabel } from "../model/contentReason";
import { formatPersianDate, formatReadingMinutes } from "../model/contentBody";
import { ContentCoverImage } from "./ContentCoverImage";
import { ContentReasonLine } from "./ContentReasonLine";

/**
 * One recommendation, as the backend described it.
 *
 * What a card may show is decided here once, so Today and For You cannot drift: the
 * title, summary and cover come from `item.content`; the topic line is the backend's
 * `topic`, not a hashtag the app assembled; the reason line is the backend's
 * `reason_code`, dropped silently when this build has no label for it. The card never
 * computes a match score, a relevance bar, or "87% for you" — there is no such field in
 * the contract, and an invented number on a health article is a fabricated claim.
 *
 * Saved/hidden markers are shown from the payload only (`metadata` and the detail
 * route's `reader_state` are the server's), never from local memory: a heart that lies
 * about whether something was saved is worse than no heart.
 *
 * The whole card is one tap target that opens the article — with a label that names the
 * action, not the title twice — and the two secondary actions (save, less-like) sit
 * outside it as separate targets, each at least 44pt, because a control a reader cannot
 * hit without also navigating is not a control.
 */
export type ContentCardProps = {
  item: ContentFeedItem;
  onOpen: (articleId: string) => void;
  onSave?: (articleId: string) => void;
  onLessLike?: (articleId: string) => void;
  saved?: boolean;
  /** Today renders three without a reason line on each; For You shows them. */
  showReason?: boolean;
  testID?: string;
};

export function ContentCard({
  item,
  onOpen,
  onSave,
  onLessLike,
  saved = false,
  showReason = true,
  testID,
}: ContentCardProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const { content } = item;
  const reading = formatReadingMinutes(content.reading_minutes);
  const published = formatPersianDate(content.published_at);
  const reasonLabel = showReason ? contentReasonLabel(item.reason_code) : null;
  const topicName = content.topic?.name ?? null;

  return (
    <Card padding="none" style={styles.card} testID={testID}>
      <Pressable
        onPress={() => onOpen(content.id)}
        accessibilityRole="button"
        accessibilityLabel={`باز کردن مقالهٔ ${content.title}`}
        style={({ pressed }) => [styles.tap, pressed ? { opacity: theme.motion.pressed.opacity } : null]}
      >
        {content.cover_url ? (
          <View style={styles.cover}>
            <ContentCoverImage
              uri={content.cover_url}
              accessibilityLabel={`تصویر مقالهٔ ${content.title}`}
              height={150}
            />
          </View>
        ) : null}

        <View style={styles.body}>
          {topicName ? (
            <AppText variant="captionMd" color="tertiary" align="right" style={styles.topic}>
              {topicName}
            </AppText>
          ) : null}

          <AppText variant="headingSm" color="primary" align="right" numberOfLines={3}>
            {content.title}
          </AppText>

          {content.summary ? (
            <AppText variant="bodySm" color="secondary" align="right" numberOfLines={3} style={styles.summary}>
              {content.summary}
            </AppText>
          ) : null}

          <View style={styles.metaRow}>
            {reading ? (
              <AppText variant="captionSm" color="tertiary" style={styles.meta}>
                {reading}
              </AppText>
            ) : null}
            {published ? (
              <AppText variant="captionSm" color="tertiary" style={styles.meta}>
                {published}
              </AppText>
            ) : null}
          </View>

          {reasonLabel ? <ContentReasonLine reasonCode={item.reason_code} /> : null}
        </View>
      </Pressable>

      {onSave || onLessLike ? (
        <View style={styles.actions} accessibilityRole="toolbar">
          {onSave ? (
            <Pressable
              onPress={() => onSave(content.id)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={saved ? "حذف از ذخیره‌شده‌ها" : "ذخیرهٔ این مقاله"}
              style={styles.actionButton}
            >
              <AppIcon
                name={saved ? "BookmarkCheck" : "Bookmark"}
                size={20}
                color={saved ? theme.colors.action.primary : theme.colors.text.tertiary}
              />
            </Pressable>
          ) : null}
          {onLessLike ? (
            <Pressable
              onPress={() => onLessLike(content.id)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="کمتر از این نوع محتوا ببینم"
              style={styles.actionButton}
            >
              <AppIcon name="ThumbsDown" size={20} color={theme.colors.text.tertiary} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    card: {
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border.primary,
    },
    tap: {
      padding: 0,
    },
    cover: {
      paddingHorizontal: theme.spacing[12],
      paddingTop: theme.spacing[12],
    },
    body: {
      padding: theme.spacing[16],
      gap: theme.spacing[8],
    },
    topic: {
      textAlign: "right",
    },
    summary: {
      textAlign: "right",
      lineHeight: 22,
    },
    metaRow: {
      flexDirection: "row",
      justifyContent: "flex-start",
      gap: theme.spacing[12],
    },
    meta: {
      color: theme.colors.text.tertiary,
    },
    actions: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: theme.spacing[4],
      paddingHorizontal: theme.spacing[12],
      paddingBottom: theme.spacing[12],
    },
    // 44pt is the minimum the platform guidance treats as comfortably tappable; the
    // icon itself is smaller, so the padding is what carries the target size.
    actionButton: {
      minWidth: 44,
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.md,
    },
  });
