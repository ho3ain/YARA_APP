import React, { useMemo } from "react";
import { View, StyleSheet } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toPersianDigits } from "@/src/lib/settings/format";
import type { StreakState } from "./TodayHeader";

export interface DailyHealthOverviewCardProps {
  totalTasks: number;
  completedTasks: number;
  remainingTasks: number;
  progressPercent: number;
  streakState: StreakState;
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
  selectedDate: Date;
  isLoading?: boolean;
}

const FLAME_ORANGE = "#FF6A00";

/**
 * Deterministic rule-based motivational messages (non-AI, no medical claims).
 */
export function getMotivationalMessage({
  totalTasks,
  completedTasks,
  progressPercent,
  isToday,
  isPast,
  isFuture,
}: {
  totalTasks: number;
  completedTasks: number;
  progressPercent: number;
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
}): { text: string; icon: "Sparkles" | "CircleCheck" | "Heart" | "Calendar" | "Smile" } {
  if (isFuture) {
    return {
      text: "برنامه روزهای آینده برای آمادگی بهتر شما نمایش داده شده است.",
      icon: "Calendar",
    };
  }

  if (isPast) {
    if (totalTasks === 0) {
      return {
        text: "برای این تاریخ برنامه‌ای ثبت نشده بود.",
        icon: "Calendar",
      };
    }
    if (completedTasks === totalTasks) {
      return {
        text: "تمام برنامه‌های این روز با موفقیت تکمیل شده بودند.",
        icon: "CircleCheck",
      };
    }
    return {
      text: `گزارش ثبت‌شده: ${toPersianDigits(completedTasks)} از ${toPersianDigits(totalTasks)} مورد انجام شده است.`,
      icon: "Calendar",
    };
  }

  // Today context
  if (totalTasks === 0) {
    return {
      text: "هر روز فرصتی تازه برای مراقبت از خودتان است.",
      icon: "Smile",
    };
  }

  if (completedTasks === 0) {
    return {
      text: "روز خود را با مراقبت از سلامت آغاز کنید.",
      icon: "Heart",
    };
  }

  if (completedTasks === totalTasks) {
    return {
      text: "امروز برنامه خود را کامل کردید. خسته نباشید!",
      icon: "CircleCheck",
    };
  }

  if (progressPercent >= 50) {
    return {
      text: "عالی پیش می‌روید؛ چند قدم دیگر باقی مانده است.",
      icon: "Sparkles",
    };
  }

  return {
    text: "شروع خوبی برای امروز داشتید.",
    icon: "Sparkles",
  };
}

export function DailyHealthOverviewCard({
  totalTasks,
  completedTasks,
  remainingTasks,
  progressPercent,
  streakState,
  isToday,
  isPast,
  isFuture,
  isLoading = false,
}: DailyHealthOverviewCardProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const hasStreak = streakState.state === "ready" && streakState.value > 0;
  const streakValue = streakState.state === "ready" ? streakState.value : 0;

  const cardTitle = useMemo(() => {
    if (isFuture) return "برنامه روز پیش‌رو";
    if (isPast) return "عملکرد روز گذشته";
    return "وضعیت سلامت امروز";
  }, [isFuture, isPast]);

  const motivational = useMemo(
    () =>
      getMotivationalMessage({
        totalTasks,
        completedTasks,
        progressPercent,
        isToday,
        isPast,
        isFuture,
      }),
    [totalTasks, completedTasks, progressPercent, isToday, isPast, isFuture],
  );

  const clampedProgress = Math.max(0, Math.min(100, progressPercent));

  if (isLoading) {
    return (
      <View
        style={styles.container}
        testID="daily-health-overview-card-loading"
        accessibilityRole="summary"
        accessibilityLabel="در حال بارگذاری وضعیت سلامت"
      >
        <View style={styles.headerRow}>
          <View style={styles.skeletonTitle} />
          <View style={styles.skeletonBadge} />
        </View>
        <View style={styles.skeletonProgressBar} />
        <View style={styles.skeletonFooter} />
      </View>
    );
  }

  return (
    <View
      style={styles.container}
      testID="daily-health-overview-card"
      accessible
      accessibilityRole="summary"
      accessibilityLabel={`${cardTitle}، ${
        totalTasks > 0
          ? `${toPersianDigits(completedTasks)} از ${toPersianDigits(totalTasks)} مورد تکمیل شده`
          : "برنامه‌ای ثبت نشده است"
      }`}
    >
      {/* Top Header: Title & Streak Badge */}
      <View style={styles.headerRow}>
        <View style={styles.titleSection}>
          <AppText variant="headingSm" weight="bold" color="primary">
            {cardTitle}
          </AppText>
        </View>

        {/* Streak Badge */}
        <View
          style={styles.streakBadge}
          testID="overview-streak-badge"
          accessible
          accessibilityLabel={
            hasStreak
              ? `پیوستگی سلامت: ${toPersianDigits(streakValue)} روز`
              : "پیوستگی سلامت"
          }
        >
          <AppIcon name="Flame" size={16} color={FLAME_ORANGE} />
          <AppText
            variant="captionSm"
            weight="bold"
            style={styles.streakText}
          >
            {streakState.state === "loading"
              ? "..."
              : hasStreak
                ? `${toPersianDigits(streakValue)} روز پیوستگی`
                : "شروع پیوستگی"}
          </AppText>
        </View>
      </View>

      {/* Progress Metric & Visual Bar */}
      <View style={styles.progressSection}>
        <View style={styles.progressLabelRow}>
          <AppText variant="bodySm" weight="medium" color="secondary">
            {totalTasks === 0
              ? "هیچ برنامه فعالی وجود ندارد"
              : `${toPersianDigits(completedTasks)} از ${toPersianDigits(totalTasks)} مورد انجام شده`}
          </AppText>

          {totalTasks > 0 && (
            <View style={styles.percentBadge}>
              <AppText variant="captionSm" weight="bold" color="primary">
                {`${toPersianDigits(clampedProgress)}٪`}
              </AppText>
            </View>
          )}
        </View>

        {/* Progress Track */}
        <View
          style={styles.progressBarTrack}
          testID="overview-progress-bar"
        >
          {totalTasks > 0 && clampedProgress > 0 && (
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${clampedProgress}%`,
                  backgroundColor:
                    clampedProgress === 100
                      ? theme.colors.status.success
                      : theme.colors.action.primary,
                },
              ]}
            />
          )}
        </View>

        {/* Remaining info */}
        {totalTasks > 0 && remainingTasks > 0 && (
          <View style={styles.remainingRow}>
            <AppIcon
              name="Clock"
              size={13}
              color={theme.colors.text.tertiary}
            />
            <AppText variant="captionSm" color="tertiary">
              {isToday
                ? `${toPersianDigits(remainingTasks)} کار باقی‌مانده برای امروز`
                : isPast
                  ? `${toPersianDigits(remainingTasks)} کار تکمیل‌نشده در این روز`
                  : `${toPersianDigits(remainingTasks)} کار برنامه‌ریزی‌شده`}
            </AppText>
          </View>
        )}
      </View>

      {/* Motivational / Contextual Message */}
      <View style={styles.messageBox}>
        <AppIcon
          name={motivational.icon}
          size={15}
          color={
            clampedProgress === 100 && totalTasks > 0
              ? theme.colors.status.success
              : theme.colors.action.primary
          }
        />
        <AppText
          variant="captionMd"
          weight="medium"
          style={styles.messageText}
        >
          {motivational.text}
        </AppText>
      </View>

      {/* م۳: the flame measures reminder-occurrence adherence, while the
          daily progress bar counts every health plan (medication,
          measurement, activity, symptoms). State both scopes plainly. */}
      {isToday && (
        <AppText
          variant="captionSm"
          color="tertiary"
          align="right"
          style={styles.streakNote}
          testID="today-streak-definition-note"
        >
          پیوستگی (شعله) بر اساس تکمیل یادآورها محاسبه می‌شود؛ درصد بالا همهٔ برنامه‌های سلامت را شامل می‌شود.
        </AppText>
      )}
    </View>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      marginHorizontal: theme.spacing.lg,
      marginTop: theme.spacing.xs,
      marginBottom: theme.spacing.sm,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 3,
      elevation: 1,
    },
    headerRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: theme.spacing.sm,
    },
    titleSection: {
      flex: 1,
    },
    streakBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.isDark ? "#28170D" : "#FFF4ED",
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 4,
      borderRadius: theme.radius.full,
      gap: 4,
      borderWidth: 1,
      borderColor: theme.isDark ? "#482613" : "#FFE0CC",
    },
    streakText: {
      color: theme.isDark ? "#FFB074" : "#D45400",
    },
    progressSection: {
      marginBottom: theme.spacing.sm,
    },
    progressLabelRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 6,
    },
    percentBadge: {
      backgroundColor: theme.colors.action.primarySoft,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: theme.radius.sm,
    },
    progressBarTrack: {
      height: 8,
      backgroundColor: theme.colors.background.tinted,
      borderRadius: theme.radius.full,
      overflow: "hidden",
      width: "100%",
    },
    progressBarFill: {
      height: "100%",
      borderRadius: theme.radius.full,
    },
    remainingRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      marginTop: 6,
    },
    messageBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      backgroundColor: theme.colors.background.tinted,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 6,
      borderRadius: theme.radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border.secondary,
    },
    messageText: {
      flex: 1,
      textAlign: "right",
      color: theme.colors.text.secondary,
    },
    streakNote: {
      marginTop: theme.spacing.xs,
      // Owner direction: the adherence section is the last content in this
      // box — generous bottom margin keeps it clear of the Android
      // navigation buttons.
      marginBottom: theme.spacing.xxl,
      textAlign: "right",
    },
    // Skeletons
    skeletonTitle: {
      width: 120,
      height: 18,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.border.secondary,
    },
    skeletonBadge: {
      width: 80,
      height: 22,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.border.secondary,
    },
    skeletonProgressBar: {
      width: "100%",
      height: 8,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.border.secondary,
      marginVertical: theme.spacing.sm,
    },
    skeletonFooter: {
      width: "100%",
      height: 26,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.border.secondary,
    },
  });
}
