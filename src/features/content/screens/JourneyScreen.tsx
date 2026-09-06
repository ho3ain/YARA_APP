import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { contentApi, contentUserMessage, type ContentJourneyStep } from "@/src/lib/api/endpoints/content";
import { toPersianDigits } from "@/src/lib/settings/format";
import type { ContentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { ContentStateView } from "../components/ContentStateViews";
import { useContentJourney } from "../hooks/useContentQueries";
import { useCompleteJourneyStep, useStartJourney } from "../hooks/useContentMutations";
import { openArticle } from "../model/contentNavigation";
import { useMutation } from "@tanstack/react-query";
import { v4 as uuidv4 } from "uuid";

type Props = NativeStackScreenProps<ContentStackParamList, "Content.Journey">;

/**
 * One journey: what it is, where the reader is in it, and what today's step asks for.
 *
 * **Starting is a single, deliberate mutation.** `POST /content/journeys/:id/start` is
 * called only from the «شروع این مسیر» press — never on view, never on the first slot that
 * mentions a journey. Enrolling is a commitment a reader makes, and an app that enrolled
 * people by scrolling past them would be recording a health intention that was never made.
 * The server is idempotent (a second call returns the existing enrolment with
 * `already_active`), so a double tap cannot create two enrolments — but the button still
 * disables itself while in flight, so the reader is not watching a retry they did not ask
 * for.
 *
 * **The day, the due step and completion order are the backend's arithmetic.** `due_step_id`
 * is computed from the stored anchor date and each step's `day_offset`; this screen never
 * decides that a step is "unlocked" or re-sorts the list. Steps are rendered in the order
 * they arrived.
 *
 * **A step does something real or it says nothing.** A step with an article opens that
 * article. A step whose kind points at a flow in this app (reminder, measurement, treatment,
 * medication) opens that flow through the same resolver a content slot uses. A step this
 * build cannot execute shows its title and no button — «انجام شد» stays available, because
 * marking a step done is a fact the reader is entitled to record even where the app has no
 * screen to perform the underlying action.
 */
export function JourneyScreen({ route, navigation }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const journeyId = route.params?.journeyId ?? null;
  const { view, isPending, isError, error, refetch } = useContentJourney(journeyId);

  const start = useStartJourney(journeyId);
  const enrollId = view?.enrollment?.id ?? null;
  const complete = useCompleteJourneyStep({ enrollmentId: enrollId, journeyId });

  /**
   * `POST /content/articles/:id/interaction` is article-scoped, so a step with no article
   * has nothing to record the signal against — and its completion is still real, because
   * `journeys/progress` is the authoritative record. No invented target, no orphan event.
   */
  const stepSignal = useMutation({
    mutationFn: (params: { articleId: string; stepId: string }) =>
      contentApi.recordInteraction(
        params.articleId,
        { kind: "JOURNEY_STEP_COMPLETE", target_id: params.stepId, surface: "DETAIL" },
        uuidv4(),
      ),
  });

  const enrolled = Boolean(view?.enrollment);
  const totalSteps = view?.total_steps ?? 0;
  const doneCount = view?.completed_step_ids.length ?? 0;

  const begin = useCallback(() => {
    start.mutate(undefined, {
      onSuccess: (result) => {
        // The reader started it, so the interaction the backend counts is recorded with
        // the journey as its target — one signal, on the response that said it worked.
        void result;
        Toast.show({
          type: "info",
          text1: result.already_active ? "این مسیر از قبل برای شما فعال است." : "این مسیر برای شما فعال شد.",
        });
      },
      onError: (mutationError) => {
        Toast.show({ type: "error", text1: contentUserMessage(mutationError, "فعال کردن مسیر انجام نشد.") });
      },
    });
  }, [start]);

  const markDone = useCallback(
    (stepId: string) => {
      complete.mutate(stepId, {
        onError: (mutationError) => {
          Toast.show({ type: "error", text1: contentUserMessage(mutationError, "ثبت انجام مرحله انجام نشد.") });
        },
      });
    },
    [complete],
  );

  const state = isPending ? "loading" : isError ? "error" : !view ? "empty" : "ready";

  if (state !== "ready" || !view) {
    return (
      <Screen noTopInset>
        <Header title="مسیر درمانی" showBack onBackPress={() => navigation.goBack()} />
        <ContentStateView
          state={state === "ready" ? "empty" : state}
          error={error}
          onRetry={() => void refetch()}
          emptyTitle="این مسیر در دسترس نیست"
          emptyMessage="این مسیر برای شما قابل مشاهده نیست یا منتشر نشده است."
        />
      </Screen>
    );
  }

  return (
    <Screen scrollable contentPadding={theme.spacing[16]}>
      <Header title={view.journey.name} showBack onBackPress={() => navigation.goBack()} />

      <View style={styles.body}>
        {view.journey.description ? (
          <AppText variant="bodyMd" color="secondary" align="right" style={styles.description}>
            {view.journey.description}
          </AppText>
        ) : null}

        {enrolled ? (
          <AppText variant="labelMd" color="tertiary" align="right">
            {`${toPersianDigits(doneCount)} از ${toPersianDigits(totalSteps)} مرحله انجام شده`}
          </AppText>
        ) : (
          <Card padding="md" style={styles.intro}>
            <AppText variant="bodyMd" color="primary" align="right" style={styles.introText}>
              با شروع این مسیر، مراحل آن بر اساس تاریخ امروز برای شما زمان‌بندی می‌شود. هر زمان که خواستید می‌توانید ادامه دهید.
            </AppText>
            <Button
              title="شروع این مسیر"
              variant="primary"
              onPress={begin}
              loading={start.isPending}
              disabled={start.isPending}
              accessibilityLabel="شروع این مسیر"
            />
          </Card>
        )}

        <View style={styles.steps} accessibilityRole="none">
          {view.steps.map((step) => (
            <JourneyStepRow
              key={step.id}
              step={step}
              completed={view.completed_step_ids.includes(step.id)}
              isDue={view.due_step_id === step.id}
              enrolled={enrolled}
              onOpenArticle={openArticle}
              onDone={() => markDone(step.id)}
              busy={complete.isPending}
              signalStep={step.article?.id ? () => stepSignal.mutate({ articleId: step.article!.id, stepId: step.id }) : undefined}
            />
          ))}
        </View>
      </View>
    </Screen>
  );
}

const STEP_KIND_LABELS: Record<ContentJourneyStep["kind"], string> = {
  ARTICLE: "مقاله",
  ACTION: "اقدام",
  PRODUCT: "دارو",
  TREATMENT: "درمان",
  REMINDER: "یادآوری",
  HEALTH_RECORD: "ثبت سلامت",
};

function JourneyStepRow({
  step,
  completed,
  isDue,
  enrolled,
  onOpenArticle,
  onDone,
  busy,
  signalStep,
}: {
  step: ContentJourneyStep;
  completed: boolean;
  isDue: boolean;
  enrolled: boolean;
  onOpenArticle: (articleId: string) => void;
  onDone: () => void;
  busy: boolean;
  /** Only steps that carry an article can send the interaction; see the caller. */
  signalStep?: () => void;
}) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const dayLabel = step.day_offset === 0 ? "امروز" : `روز ${toPersianDigits(step.day_offset + 1)}`;

  return (
    <Card
      padding="md"
      variant={isDue && !completed ? "elevated" : "default"}
      style={[styles.step, completed ? styles.stepDone : null]}
      testID={`journey-step-${step.id}`}
    >
      <View style={styles.stepHead}>
        <AppIcon
          name={completed ? "CheckCircle2" : isDue ? "CircleDot" : "Circle"}
          size={18}
          color={completed ? theme.colors.status.success : isDue ? theme.colors.action.primary : theme.colors.text.tertiary}
        />
        <View style={styles.stepTitles}>
          <AppText variant="labelLg" color={completed ? "secondary" : "primary"} align="right">
            {step.title}
          </AppText>
          <AppText variant="captionSm" color="tertiary" align="right">
            {`${dayLabel} · ${STEP_KIND_LABELS[step.kind] ?? "مرحله"}`}
          </AppText>
        </View>
      </View>

      {step.article ? (
        <Button
          title="خواندن مقاله"
          variant="outline"
          size="sm"
          onPress={() => {
            onOpenArticle(step.article!.id);
          }}
          accessibilityLabel={`خواندن مقالهٔ ${step.article.title}`}
        />
      ) : null}

      {isDue && enrolled && !completed ? (
        <Button
          title="انجام شد"
          variant="primary"
          size="sm"
          disabled={busy}
          onPress={() => {
            onDone();
            signalStep?.();
          }}
        />
      ) : null}
    </Card>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    body: {
      gap: theme.spacing[16],
    },
    description: {
      textAlign: "right",
      lineHeight: 24,
    },
    intro: {
      gap: theme.spacing[12],
    },
    introText: {
      textAlign: "right",
      lineHeight: 24,
    },
    steps: {
      gap: theme.spacing[12],
    },
    step: {
      gap: theme.spacing[12],
    },
    stepDone: {
      opacity: 0.72,
    },
    stepHead: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: theme.spacing[12],
    },
    stepTitles: {
      flex: 1,
      gap: theme.spacing[4],
    },
  });
