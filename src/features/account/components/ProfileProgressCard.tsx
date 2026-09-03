import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { TextButton } from "@/src/components/ui/TextButton";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { formatPersianNumber } from "@/src/utils/digits";

import type { ProfileProgressState } from "../hooks/useProfileProgressSummary";
import type { ProfileProgressSummary } from "../utils/profileProgressSummary";
import { ProfileSummarySkeleton } from "./ProfileSkeleton";

type Props = {
  state: ProfileProgressState;
  summary: ProfileProgressSummary | null;
  /** Set when the numbers belong to someone the account cares for, not the owner. */
  subjectName: string | null;
  errorCopy: string | null;
  /** Why there is nothing to summarize, when the answer is a 404 or a 403. */
  unavailableReason?: "no_profile" | "no_access" | null;
  onOpen: () => void;
  onRetry: () => void;
  /** Empty state: where a first entry is actually recorded (the Today tab). */
  onRecord: () => void;
};

/**
 * Section B — the state of the treatment, not a second dashboard.
 *
 * One number carries the line: the adherence percentage, exactly as the backend
 * summarised it, with its own label. The window is printed next to it because an
 * unattributed percentage is a claim — «۸۶ ٪» over «۳۰ روز اخیر» is a measurement.
 *
 * Failures stay inside this card. While the request is loading, erroring or
 * unavailable, the rest of the hub renders and stays tappable, and the one
 * action offered is the one that can fix *this* section.
 */
export function ProfileProgressCard({
  state,
  summary,
  subjectName,
  errorCopy,
  unavailableReason,
  onOpen,
  onRetry,
  onRecord,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const headline = subjectName
    ? `وضعیت پیشرفتِ ${subjectName}`
    : "وضعیت پیشرفت سلامت";

  const eyebrow = (
    <View style={styles.headRow}>
      <AppText variant="labelSm" color="tertiary">
        {headline}
      </AppText>
      {summary?.windowLabel ? (
        <AppText variant="captionMd" color="tertiary">
          {summary.windowLabel}
        </AppText>
      ) : null}
    </View>
  );

  if (state === "loading" || (state === "ready" && !summary)) {
    return (
      <Card style={styles.card}>
        {eyebrow}
        <ProfileSummarySkeleton />
      </Card>
    );
  }

  if (state === "error") {
    return (
      <Card style={styles.card}>
        {eyebrow}
        <AppText variant="bodyMd" color="secondary">
          {errorCopy ?? "دریافت اطلاعات پیشرفت ناموفق بود."}
        </AppText>
        <TextButton label="تلاش دوباره" onPress={onRetry} />
      </Card>
    );
  }

  if (state === "unavailable") {
    // Nothing to summarize yet. The two causes are one tap apart in different
    // directions, so the line names the right one; no button here, because the
    // identity card already offers «تکمیل پروفایل» and a second CTA in the same
    // screen would only compete with it.
    return (
      <Card style={styles.card}>
        {eyebrow}
        <AppText variant="bodySm" color="secondary">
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
        <AppText variant="bodyMd">هنوز داده‌ای برای نمایش نیست</AppText>
        <AppText variant="bodySm" color="secondary">
          با اولین ثبت دارو یا اندازه‌گیری، وضعیت درمان همین‌جا پر می‌شود.
        </AppText>
        <Button
          title="ثبت در امروز"
          variant="outline"
          size="sm"
          onPress={onRecord}
        />
      </Card>
    );
  }

  const lines: { label: string; value: string }[] = [];
  if (summary.doses) {
    lines.push({ label: summary.doses.label, value: summary.doses.value });
  }
  if (summary.lastEntry) {
    lines.push({
      label: "آخرین ورودی",
      value: `${summary.lastEntry.title} · ${summary.lastEntry.when}`,
    });
  }
  if (summary.activity) {
    lines.push({
      label: `ثبت‌ها در ${summary.activity.monthLabel}`,
      value: formatPersianNumber(summary.activity.entries),
    });
  }

  return (
    <Card style={styles.card}>
      {eyebrow}

      {summary.adherence ? (
        <View style={styles.metricRow}>
          <AppText variant="displayMd">{summary.adherence.value}</AppText>
          <AppText variant="bodySm" color="secondary">
            {summary.adherence.label}
          </AppText>
        </View>
      ) : null}

      {summary.activity?.comparison ? (
        <AppText
          variant="captionMd"
          color={
            summary.activity.tone === "success"
              ? "success"
              : summary.activity.tone === "warning"
                ? "warning"
                : "secondary"
          }
        >
          {summary.activity.comparison}
        </AppText>
      ) : null}

      {lines.length ? (
        <View style={styles.lines}>
          {lines.map((line) => (
            <View key={line.label} style={styles.lineRow}>
              <AppText variant="captionMd" color="tertiary" numberOfLines={1}>
                {line.label}
              </AppText>
              <AppText variant="captionMd" numberOfLines={1}>
                {line.value}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}

      <Button
        title="مشاهدهٔ وضعیت کامل درمان"
        variant="outline"
        size="sm"
        rightIcon="ChevronLeft"
        onPress={onOpen}
      />
    </Card>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: { gap: theme.spacing.sm },
    headRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    metricRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-end",
      gap: theme.spacing.sm,
    },
    lines: { gap: theme.spacing.xxs },
    lineRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },
  });
}
