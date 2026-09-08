import { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { contentUserMessage, type ContentFeedbackChoice } from "@/src/lib/api/endpoints/content";
import { useContentFeedback } from "../hooks/useContentMutations";

/**
 * The feedback row under an article.
 *
 * Five answers, and they are exactly the five the backend accepts as `feedback` values.
 * No stars, no percentage, no free-text box: the DTO on that route takes a short reason
 * *code* at most, so a text field here would either be dropped or turn into prose the
 * service was never designed to read. One tap records one signal, and once it is recorded
 * the row says so in the same words, because "thanks for your feedback" after a signal the
 * server rejected would be a lie.
 *
 * Failure is reported with the real message (`contentUserMessage`), and the choice returns
 * to unselected rather than staying highlighted — the reader must never be told something
 * was recorded when it was not.
 */
const CHOICES: { value: ContentFeedbackChoice; label: string }[] = [
  { value: "HELPFUL", label: "مفید بود" },
  { value: "NOT_HELPFUL", label: "مفید نبود" },
  { value: "TOO_LONG", label: "خیلی طولانی بود" },
  { value: "TOO_SIMPLE", label: "خیلی ساده بود" },
  { value: "NOT_INTERESTED", label: "برای من جالب نبود" },
];

export type ContentFeedbackPanelProps = {
  articleId: string | null;
  /** The article's `allowed_interactions`; the panel is inert without HELPFUL. */
  canGiveFeedback: boolean;
};

export function ContentFeedbackPanel({ articleId, canGiveFeedback }: ContentFeedbackPanelProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const feedback = useContentFeedback(articleId);
  const [sentChoice, setSentChoice] = useState<ContentFeedbackChoice | null>(null);

  const choose = useCallback(
    (value: ContentFeedbackChoice) => {
      if (!canGiveFeedback || !articleId || sentChoice) return;
      feedback.mutate(value, {
        onSuccess: () => setSentChoice(value),
        onError: (error) => {
          Toast.show({ type: "error", text1: contentUserMessage(error, "ثبت بازخورد انجام نشد.") });
        },
      });
    },
    [articleId, canGiveFeedback, feedback, sentChoice],
  );

  if (!canGiveFeedback) return null;

  return (
    <View style={styles.wrap} accessibilityLabel="بازخورد دربارهٔ این مقاله">
      <AppText variant="labelMd" color="secondary" align="right" style={styles.question}>
        آیا این مقاله برای شما مفید بود؟
      </AppText>
      <View style={styles.row}>
        {CHOICES.map((choice) => {
          const isSent = sentChoice === choice.value;
          const anySent = sentChoice !== null;
          return (
            <Pressable
              key={choice.value}
              onPress={() => choose(choice.value)}
              disabled={anySent || feedback.isPending}
              accessibilityRole="button"
              accessibilityState={{ selected: isSent, disabled: anySent }}
              style={({ pressed }) => [
                styles.pill,
                isSent ? styles.pillSelected : null,
                pressed ? { opacity: theme.motion.pressed.opacity } : null,
                anySent && !isSent ? { opacity: 0.5 } : null,
              ]}
            >
              <AppText variant="labelSm" color={isSent ? "inverse" : "primary"}>
                {choice.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {sentChoice ? (
        <AppText variant="captionSm" color="tertiary" align="right" style={styles.thanks}>
          بازخورد شما ثبت شد. این بازخورد در انتخاب‌های بعدی شما اثر می‌گذارد.
        </AppText>
      ) : null}
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    wrap: {
      gap: theme.spacing[12],
    },
    question: {
      textAlign: "right",
    },
    row: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing[8],
    },
    pill: {
      paddingHorizontal: theme.spacing[12],
      minHeight: 44,
      borderRadius: theme.radius.pill,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border.primary,
      alignItems: "center",
      justifyContent: "center",
      // A pill that wraps to a new line must not stretch across the row.
      flexGrow: 0,
    },
    pillSelected: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    thanks: {
      textAlign: "right",
    },
  });
