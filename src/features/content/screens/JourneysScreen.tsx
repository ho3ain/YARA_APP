import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useMemo } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import type { ContentActiveJourney } from "@/src/lib/api/endpoints/content";
import type { ContentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/lib/settings/format";
import { ContentStateView } from "../components/ContentStateViews";
import { useActiveJourneys } from "../hooks/useContentQueries";
import { openJourney } from "../model/contentNavigation";

type Props = NativeStackScreenProps<ContentStackParamList, "Content.Journeys">;

/**
 * The journeys this reader is actually in.
 *
 * Only enrolments exist here, because that is what the backend offers a reader:
 * `GET /content/journeys/active`. There is no "browse all journeys" screen in this phase
 * for one concrete reason — no reader-facing journey *list* route exists, and inventing one
 * (or scraping the admin catalogue into the app) would be exactly the kind of endpoint the
 * mobile side has no business asking for. A journey becomes reachable in two real ways:
 * the backend puts it in a feed slot, or an article names it. Both land here.
 *
 * The row content is the server's own: the enrolment status, how many steps are done, and
 * the step that is due today (`due_step`, computed from the anchor date and the day offsets
 * — not from a client-side clock the app would have to trust).
 */
export function JourneysScreen({ navigation }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const journeys = useActiveJourneys();

  const open = useCallback((journeyId: string) => openJourney(journeyId), []);

  const state = journeys.isPending ? "loading" : journeys.isError ? "error" : journeys.journeys.length === 0 ? "empty" : "ready";

  return (
    <Screen scrollable={false} noTopInset>
      <Header title="مسیرهای درمانی من" subtitle="مراحلی که برایشان ثبت‌نام کرده‌اید" showBack onBackPress={() => navigation.goBack()} />

      {state !== "ready" ? (
        <View style={styles.stateWrap}>
          <ContentStateView
            state={state}
            error={journeys.error}
            onRetry={() => void journeys.refetch()}
            emptyTitle="مسیری در جریان نیست"
            emptyMessage="وقتی مسیری برایتان فعال شود، اینجا با مراحل و مرحلهٔ امروز شما نمایش داده می‌شود."
          />
        </View>
      ) : (
        <FlatList
          data={journeys.journeys}
          keyExtractor={(row) => row.enrollment.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => <JourneyRow item={item} onOpen={open} />}
        />
      )}
    </Screen>
  );
}

const STATUS_LABELS: Record<ContentActiveJourney["enrollment"]["status"], string> = {
  ACTIVE: "در جریان",
  COMPLETED: "تکمیل شده",
  ABANDONED: "متوقف شده",
};

function JourneyRow({ item, onOpen }: { item: ContentActiveJourney; onOpen: (journeyId: string) => void }) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const total = item.completed_steps.length + (item.due_step ? 1 : 0);
  const completed = item.completed_steps.length;
  const journeyName = item.journey?.name ?? "مسیر حذف‌شده";
  const statusLabel = STATUS_LABELS[item.enrollment.status] ?? "در جریان";

  return (
    <Card padding="md" style={styles.card} testID={`journey-row-${item.enrollment.id}`}>
      <View style={styles.headRow}>
        <AppText variant="headingSm" color="primary" align="right" style={styles.flex}>
          {journeyName}
        </AppText>
        <AppText variant="captionMd" color="tertiary">
          {statusLabel}
        </AppText>
      </View>

      {item.journey?.description ? (
        <AppText variant="bodySm" color="secondary" align="right" numberOfLines={2} style={styles.description}>
          {item.journey.description}
        </AppText>
      ) : null}

      <AppText variant="labelMd" color="secondary" align="right">
        {`${toPersianDigits(completed)} از ${toPersianDigits(Math.max(total, completed))} مرحله انجام شده`}
      </AppText>

      {item.due_step ? (
        <View style={styles.due}>
          <AppText variant="captionMd" color="primary" align="right" style={styles.dueLabel}>
            مرحلهٔ امروز
          </AppText>
          <AppText variant="bodyMd" color="primary" align="right" style={styles.dueTitle}>
            {item.due_step.title}
          </AppText>
        </View>
      ) : (
        <AppText variant="captionSm" color="tertiary" align="right">
          {item.enrollment.status === "COMPLETED" ? "همهٔ مراحل این مسیر انجام شده است." : "در حال حاضر مرحلهٔ باز شدنی ندارید."}
        </AppText>
      )}

      <AppText
        variant="labelMd"
        color="primary"
        align="right"
        onPress={() => onOpen(item.enrollment.journey_id)}
        accessibilityRole="button"
        accessibilityLabel={`مشاهدهٔ مسیر ${journeyName}`}
        style={styles.link}
      >
        مشاهدهٔ مسیر
      </AppText>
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
    stateWrap: {
      padding: theme.spacing[16],
    },
    card: {
      gap: theme.spacing[8],
    },
    headRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: theme.spacing[8],
    },
    flex: {
      flex: 1,
    },
    description: {
      textAlign: "right",
      lineHeight: 22,
    },
    due: {
      gap: theme.spacing[4],
      paddingTop: theme.spacing[8],
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.primary,
    },
    dueLabel: {
      textAlign: "right",
    },
    dueTitle: {
      textAlign: "right",
      lineHeight: 24,
    },
    link: {
      textAlign: "right",
      color: theme.colors.action.primary,
      paddingTop: theme.spacing[4],
      minHeight: 44,
    },
  });
