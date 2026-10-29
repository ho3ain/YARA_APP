import { Spinner } from "@/src/components/ui/Spinner";
import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import {
  buildChartViewModel,
  resolveChartRenderer,
} from "@/src/features/progress/utils/progressChartModel";
import { GaugeRenderer } from "@/src/features/progress/components/charts/renderers";
import { useChartDirection } from "@/src/features/progress/hooks/useChartDirection";
import {
  formatSummaryValue,
  toneToStatusKey,
} from "@/src/features/progress/utils/progressFormat";
import { toneColor } from "@/src/features/progress/utils/progressPalette";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { formatPersianNumber } from "@/src/utils/digits";

import type { TreatmentProgressState } from "../hooks/useTreatmentProgressSummary";
import type { TreatmentProgressSummary } from "../utils/treatmentProgressSummary";
// The skeleton and the footer actions are the account hub's card primitives;
// this card keeps their look so a summary reads the same wherever it is drawn.
import {
  ProfileCardAction,
  ProfileCardFooter,
} from "@/src/features/account/components/ProfileCardParts";
import { ProfileProgressSkeleton } from "@/src/features/account/components/ProfileSkeleton";

type Props = {
  state: TreatmentProgressState;
  summary: TreatmentProgressSummary | null;
  /** Set when the numbers belong to someone the account cares for, not the owner. */
  subjectName: string | null;
  errorCopy: string | null;
  /** Why there is nothing to summarize, when the answer is a 404 or a 403. */
  unavailableReason?: "no_profile" | "no_access" | null;
  isRefreshing?: boolean;
  onOpen: () => void;
  onRetry: () => void;
  /** Empty state: where a first entry is actually recorded (the Today tab). */
  onRecord: () => void;
};

/**
 * Section B — the state of the treatment, not a second dashboard.
 *
 * Three bands, in this order:
 *   1. what the window is (a label and the range the read model answered for)
 *   2. the one number that matters — the app's own gauge, fed by the published
 *      `progress` card, with the two short counts that explain it beside it
 *   3. the last thing that happened, full width, where a long medication name has
 *      room to wrap instead of being cut
 *
 * Width discipline is deliberate: the gauge is `flexShrink: 0`, the stats column
 * takes what is left, a label may wrap to two lines, and only the *time* next to a
 * record is allowed to be short-form. Nothing important is ellipsised at 390dp,
 * because every long string sits in a full-width band and every narrow band only
 * carries a number or a one-word label.
 *
 * The percentage is never recomputed here. `resolveChartRenderer` decides whether
 * the card can be drawn as a ring; if it cannot, the same published summary is
 * printed as its summary — and if the server sent no value, there is nothing to
 * print and no zero is invented.
 */
export function TreatmentProgressCard({
  state,
  summary,
  subjectName,
  errorCopy,
  unavailableReason,
  isRefreshing,
  onOpen,
  onRetry,
  onRecord,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const direction = useChartDirection();

  const chart = summary?.adherenceChart ?? null;
  // No `display` conversion here: this card draws the adherence percentage, and
  // a percent has no unit to translate. Keeping the settings store out of this
  // component also keeps the profile screen free of a preference it cannot use.
  const model = useMemo(
    () => (chart ? buildChartViewModel(chart, { direction }) : null),
    [chart, direction],
  );
  const renderer = model ? resolveChartRenderer(model) : "none";

  const eyebrow = (
    <View style={styles.headRow}>
      <AppText
        variant="labelSm"
        color="tertiary"
        align="right"
        numberOfLines={1}
        style={styles.eyebrow}
      >
        {subjectName ? `وضعیت درمانِ ${subjectName}` : "وضعیت درمان"}
      </AppText>
      <View style={styles.headRight}>
        {isRefreshing ? (
          <Spinner />
        ) : null}
        {summary?.windowLabel ? (
          <AppText variant="captionMd" color="tertiary" numberOfLines={1}>
            {summary.windowLabel}
          </AppText>
        ) : null}
      </View>
    </View>
  );

  if (state === "loading" || (state === "ready" && !summary)) {
    // Announced as loading (the dashboard's own skeleton does the same), so a
    // reader hears the state instead of meeting an empty card.
    return (
      <Card style={styles.card} accessibilityLabel="در حال بارگذاری وضعیت درمان">
        {eyebrow}
        <ProfileProgressSkeleton />
      </Card>
    );
  }

  if (state === "error") {
    return (
      <Card style={styles.card}>
        {eyebrow}
        <AppText variant="bodySm" color="error" align="right">
          {errorCopy ?? "دریافت اطلاعات ناموفق بود."}
        </AppText>
        <ProfileCardFooter>
          <ProfileCardAction label="تلاش دوباره" icon="RefreshCw" onPress={onRetry} />
        </ProfileCardFooter>
      </Card>
    );
  }

  if (state === "unavailable") {
    // Nothing to summarize yet. The two causes are a tap apart in different
    // directions, so the line names the right one — and no button repeats the
    // action the identity card above already offers.
    return (
      <Card style={styles.card}>
        {eyebrow}
        <AppText variant="bodySm" color="secondary" align="right">
          {unavailableReason === "no_access"
            ? "برای دیدن وضعیت درمان، اول به یک بیمار متصل شوید."
            : "برای دیدن وضعیت درمان، اول پروفایل سلامت را کامل کنید."}
        </AppText>
      </Card>
    );
  }

  if (state === "empty" || !summary) {
    return (
      <Card style={styles.card}>
        {eyebrow}
        <AppText variant="bodyMd" align="right">هنوز داده‌ای برای نمایش نیست</AppText>
        <AppText variant="bodySm" color="secondary" align="right">
          با اولین ثبت دارو یا اندازه‌گیری، وضعیت درمان همین‌جا پر می‌شود.
        </AppText>
        <ProfileCardFooter>
          <ProfileCardAction label="ثبت در امروز" icon="Plus" onPress={onRecord} />
        </ProfileCardFooter>
      </Card>
    );
  }

  const stats: { label: string; value: string }[] = [];
  if (summary.doses) stats.push({ label: summary.doses.label, value: summary.doses.value });
  if (summary.activity) {
    stats.push({
      label: `ثبت‌های ${summary.activity.monthLabel}`,
      value: formatPersianNumber(summary.activity.entries),
    });
  }

  return (
    <Card style={styles.card}>
      {eyebrow}

      <View style={styles.heroRow}>
        {chart && renderer === "gauge" && model ? (
          <GaugeRenderer model={model} chart={chart} width={120} direction={direction} />
        ) : summary.adherence ? (
          // A percentage that cannot be drawn as a ring still shows as its
          // summary — the same rule the dashboard cards follow.
          <View style={styles.summaryFallback}>
            <AppText variant="displayMd" align="right">
              {formatSummaryValue(
                chart?.summary?.value ?? null,
                chart?.summary?.unit ?? "٪",
              )}
            </AppText>
            <AppText variant="captionMd" color="tertiary" align="right" numberOfLines={1}>
              {summary.adherence.label}
            </AppText>
          </View>
        ) : null}

        <View style={styles.stats}>
          {stats.map((stat) => (
            <View key={stat.label} style={styles.statRow}>
              <AppText
                variant="captionMd"
                color="tertiary"
                align="right"
                numberOfLines={1}
                style={styles.statLabel}
              >
                {stat.label}
              </AppText>
              <AppText variant="labelLg" numberOfLines={1}>
                {stat.value}
              </AppText>
            </View>
          ))}

          {summary.activity?.comparison ? (
            <View style={styles.trend}>
              <AppIcon
                name={
                  summary.activity.tone === "success"
                    ? "TrendingUp"
                    : summary.activity.tone === "warning"
                      ? "TrendingDown"
                      : "Minus"
                }
                size={theme.icons.sm}
                color={
                  summary.activity.tone === "success"
                    ? theme.colors.status.success
                    : summary.activity.tone === "warning"
                      ? theme.colors.status.warning
                      : theme.colors.text.tertiary
                }
              />
              {/* Two lines rather than an ellipsis: the comparison is the sentence
                  a reader needs, and a cut one would say something false. */}
              <AppText variant="captionMd" align="right" style={styles.trendText}>
                {summary.activity.comparison}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>

      {summary.lastEntry ? (
        <View style={styles.lastEntry}>
          {/* The record itself on the strong line, the when/what-happened as a
              caption under it. The dot is the server's tone, and the status word
              sits with the title because that is the pair a reader checks. */}
          <View style={styles.lastEntryRow}>
            {summary.lastEntry.status ? (
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: toneColor(
                      theme,
                      toneToStatusKey(summary.lastEntry.status.tone),
                    ),
                  },
                ]}
              />
            ) : null}
            <AppText
              variant="bodyMd"
              align="right"
              numberOfLines={2}
              style={styles.lastEntryTitle}
            >
              {summary.lastEntry.title}
            </AppText>
            {summary.lastEntry.status ? (
              <AppText
                variant="bodySm"
                numberOfLines={1}
                style={[
                  styles.lastEntryStatus,
                  {
                    color: toneColor(
                      theme,
                      toneToStatusKey(summary.lastEntry.status.tone),
                    ),
                  },
                ]}
              >
                {summary.lastEntry.status.label}
              </AppText>
            ) : null}
          </View>

          <AppText variant="captionMd" color="tertiary" align="right">
            {`آخرین ورودی · ${summary.lastEntry.when}`}
          </AppText>
        </View>
      ) : null}

      <ProfileCardFooter>
        <ProfileCardAction label="مشاهده وضعیت کامل درمان" onPress={onOpen} />
      </ProfileCardFooter>
    </Card>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: { gap: theme.spacing.md },
    headRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    // The label takes the free space, the window caption its own: at 390dp both
    // fit with room to spare, and on a narrow screen the range — which is the
    // piece that would be meaningless if cut — is the one that never shrinks.
    eyebrow: { flex: 1, minWidth: 0 },
    headRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      flexShrink: 0,
    },
    heroRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    summaryFallback: {
      minWidth: 96,
      alignItems: "center",
      gap: theme.spacing.xxs,
    },
    stats: { flex: 1, gap: theme.spacing.sm, minWidth: 0 },
    statRow: {
      flexDirection: "row-reverse",
      alignItems: "baseline",
      gap: theme.spacing.sm,
    },
    statLabel: { flexShrink: 1, flex: 1 },
    trend: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: theme.spacing.xs,
      marginTop: theme.spacing.xxs,
    },
    trendText: { flex: 1, minWidth: 0 },
    lastEntry: {
      gap: theme.spacing.xxs,
      paddingTop: theme.spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    lastEntryRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    statusDot: {
      width: 8,
      height: 8,
      borderRadius: theme.radius.pill,
      flexShrink: 0,
    },
    lastEntryTitle: { flex: 1, minWidth: 0 },
    lastEntryStatus: { flexShrink: 0 },
  });
}
