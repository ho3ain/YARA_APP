import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useMemo } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import {
  contentUserMessage,
  type ContentActiveJourney,
  type ContentJourneyShelfRow,
} from "@/src/lib/api/endpoints/content";
import type { ContentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/lib/settings/format";
import { ContentStateView } from "../components/ContentStateViews";
import { useActiveJourneys, useJourneyShelf } from "../hooks/useContentQueries";
import { useStartJourney } from "../hooks/useContentMutations";
import { openJourney } from "../model/contentNavigation";

type Props = NativeStackScreenProps<ContentStackParamList, "Content.Journeys">;

/**
 * The reader's journeys, in the two states a journey can be in for them: started, or
 * available to start.
 *
 * Both halves come from the backend and nothing else — «مسیرهای من» is
 * `GET /content/journeys/active` (the reader's own enrolments) and «مسیرهای موجود» is
 * `GET /content/journeys` (every published journey, with the reader's place in each).
 * The second one is why this screen can honestly offer "start": before that route
 * existed the app only ever saw journeys the reader was already in, so starting one
 * from a device was impossible except by arriving through an article slot.
 *
 * No ordering, filtering or eligibility is applied here. The shelf is returned in the
 * order the editorial side published, and which journeys exist at all is decided by
 * publication status in the backend. Starting is one real mutation
 * (`POST /content/journeys/:id/start`, idempotent server-side, one `Idempotency-Key`
 * per press); a failure says so in Persian and leaves the button there to try again.
 */
export function JourneysScreen({ navigation }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const mine = useActiveJourneys();
  const shelf = useJourneyShelf();

  const open = useCallback((journeyId: string) => openJourney(journeyId), []);

  const loading = mine.isPending || shelf.isPending;
  const failed = (mine.isError || shelf.isError) && mine.journeys.length === 0 && shelf.rows.length === 0;
  const nothing = !loading && !failed && mine.journeys.length === 0 && shelf.available.length === 0 && shelf.started.length === 0;

  const state = loading ? "loading" : failed ? "error" : nothing ? "empty" : "ready";

  return (
    <Screen scrollable={false} noTopInset>
      <Header
        title="مسیرهای درمانی"
        subtitle="مراحلی که شروع کرده‌اید و مسیرهای آماده برای شما"
        showBack
        onBackPress={() => navigation.goBack()}
      />

      {state !== "ready" ? (
        <View style={styles.stateWrap}>
          <ContentStateView
            state={state}
            error={shelf.error ?? mine.error}
            onRetry={() => {
              void shelf.refetch();
              void mine.refetch();
            }}
            emptyTitle="مسیری در جریان نیست"
            emptyMessage="وقتی مسیری برایتان منتشر شود، اینجا با مراحل و مرحلهٔ امروز شما نمایش داده می‌شود."
          />
        </View>
      ) : (
        <FlatList
          data={shelf.available}
          keyExtractor={(row) => row.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            mine.journeys.length > 0 ? (
              <View style={styles.mineBlock}>
                <SectionHeading title="مسیرهای من" hint="پیشرفت شما از روی تاریخ ثبت‌شدهٔ سرور" />
                {mine.journeys.map((item) => (
                  <JourneyRow key={item.enrollment.id} item={item} onOpen={open} />
                ))}
              </View>
            ) : null
          }
          ListFooterComponent={
            shelf.started.length > 0 ? (
              <View style={styles.footnote}>
                <AppText variant="captionSm" color="tertiary" align="right">
                  {`(${toPersianDigits(shelf.started.length)} مسیر دیگر برای شما تکمیل یا متوقف شده است.)`}
                </AppText>
              </View>
            ) : null
          }
          renderItem={({ item }) => <ShelfRow row={item} onOpen={open} />}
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

function SectionHeading({ title, hint }: { title: string; hint?: string }) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={styles.sectionHead}>
      <AppText variant="headingSm" color="primary" align="right">
        {title}
      </AppText>
      {hint ? (
        <AppText variant="captionSm" color="tertiary" align="right">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

/** A journey the reader is in: the server's own progress numbers, opened into its detail. */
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

/**
 * A published journey the reader has not started. The step count is the backend's, and
 * "start" is a real enrolment: the row moves out of this list because the shelf is
 * refetched after the mutation, not because the screen flipped a local flag.
 */
function ShelfRow({ row, onOpen }: { row: ContentJourneyShelfRow; onOpen: (journeyId: string) => void }) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const start = useStartJourney(row.id);

  return (
    <Card padding="md" style={styles.card} testID={`shelf-row-${row.id}`}>
      <AppText variant="headingSm" color="primary" align="right">
        {row.name}
      </AppText>

      {row.description ? (
        <AppText variant="bodySm" color="secondary" align="right" numberOfLines={3} style={styles.description}>
          {row.description}
        </AppText>
      ) : null}

      <AppText variant="labelMd" color="secondary" align="right">
        {row.step_count > 0
          ? `${toPersianDigits(row.step_count)} مرحله`
          : "بدون مرحلهٔ منتشرشده"}
      </AppText>

      {start.isError ? (
        <AppText variant="captionMd" color="error" align="right" style={styles.errorText}>
          {contentUserMessage(start.error, "شروع مسیر انجام نشد. دوباره تلاش کنید.")}
        </AppText>
      ) : null}

      <View style={styles.shelfActions}>
        <Button
          title="شروع مسیر"
          variant="primary"
          size="sm"
          loading={start.isPending}
          onPress={() => start.mutate()}
          style={styles.startButton}
          accessibilityLabel={`شروع مسیر ${row.name}`}
        />
        <AppText
          variant="labelMd"
          color="primary"
          align="right"
          onPress={() => onOpen(row.id)}
          accessibilityRole="button"
          accessibilityLabel={`دیدن مراحل مسیر ${row.name}`}
          style={styles.link}
        >
          دیدن مراحل
        </AppText>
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
    stateWrap: {
      padding: theme.spacing[16],
    },
    mineBlock: {
      gap: theme.spacing[12],
    },
    sectionHead: {
      gap: theme.spacing[2],
      paddingTop: theme.spacing[4],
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
    shelfActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing[12],
    },
    startButton: {
      minWidth: 120,
    },
    errorText: {
      textAlign: "right",
      lineHeight: 20,
    },
    footnote: {
      paddingTop: theme.spacing[4],
    },
    link: {
      textAlign: "right",
      color: theme.colors.action.primary,
      paddingTop: theme.spacing[4],
      minHeight: 44,
    },
  });
