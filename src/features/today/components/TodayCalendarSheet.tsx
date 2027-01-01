import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Sheet } from "@/src/components/ui/Sheet";
import {
  DirectionalReveal,
  type RevealDirection,
} from "@/src/components/motion/DirectionalReveal";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/lib/settings/format";
import {
  buildJalaliMonthGrid,
  calendarDateToIsoDate,
  getJalaliMonthLabel,
  getJalaliMonthLength,
  isoDateToCalendarDate,
  toGregorian,
  type CalendarDateValue,
} from "@/src/shared/calendar/jalaliDate";
import type { StreakState } from "./TodayHeader";

/** Saturday-first weekday letters, matching the Today week strip. */
const WEEKDAY_LETTERS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

const FLAME_ORANGE = "#FF6A00";

export interface TodayCalendarSheetProps {
  visible: boolean;
  onClose: () => void;
  selectedDate: Date;
  /** Subject-timezone today (`YYYY-MM-DD`) for today-ring styling. */
  todayDayKey?: string;
  streakState: StreakState;
  /** Successful streak days (`YYYY-MM-DD`). */
  streakDayKeys: ReadonlySet<string>;
  /** Appointment/doctor-visit days (`YYYY-MM-DD`). */
  appointmentDayKeys: ReadonlySet<string>;
  /** Medication run-out days (`YYYY-MM-DD`). */
  runoutDayKeys: ReadonlySet<string>;
  /**
   * Monthly report for the displayed month. Deferred to API-002
   * (FEAT-002 T-12/D-3): rendered only when the caller supplies it.
   */
  monthlyReport?: React.ReactNode;
  onSelectDay: (date: Date) => void;
  /** Reports the visible month's Gregorian range so the caller can fetch. */
  onMonthChange?: (fromDayKey: string, toDayKey: string) => void;
}

function monthRangeKeys(year: number, month: number): { from: string; to: string } {
  const lastDay = getJalaliMonthLength(year, month);
  return {
    from: calendarDateToIsoDate({ year, month, day: 1, calendarType: "jalali" }),
    to: calendarDateToIsoDate({ year, month, day: lastDay, calendarType: "jalali" }),
  };
}

function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const anchor = month - 1 + delta;
  return {
    year: year + Math.floor(anchor / 12),
    month: ((anchor % 12) + 12) % 12 + 1,
  };
}

/**
 * TodayCalendarSheet — T-12 (FEAT-002): the header calendar opens this
 * bottom sheet: month navigation row, month grid with streak / appointment
 * / run-out markers, tap-a-day navigation back to Today, and the T-13
 * streak block with its expandable explanation at the bottom.
 */
export function TodayCalendarSheet({
  visible,
  onClose,
  selectedDate,
  todayDayKey,
  streakState,
  streakDayKeys,
  appointmentDayKeys,
  runoutDayKeys,
  monthlyReport,
  onSelectDay,
  onMonthChange,
}: TodayCalendarSheetProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const selectedJalali = useMemo(
    () =>
      isoDateToCalendarDate(
        `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`,
      ),
    [selectedDate],
  );

  const [month, setMonth] = useState(() => ({
    year: selectedJalali.year,
    month: selectedJalali.month,
  }));
  const [streakHelpOpen, setStreakHelpOpen] = useState(false);
  // Owner direction: prev/next month transitions slide smoothly in the
  // direction of travel instead of swapping abruptly.
  const [revealDirection, setRevealDirection] =
    useState<RevealDirection>("next");

  // The month/help state intentionally initializes from the selected day
  // and the parent remounts the sheet (key change) on every open, so an
  // open always lands on the selected day's month with help collapsed.

  const lastReportedRangeRef = React.useRef<string | null>(null);
  useEffect(() => {
    if (!visible) return;
    const { from, to } = monthRangeKeys(month.year, month.month);
    const rangeKey = `${from}/${to}`;
    if (lastReportedRangeRef.current === rangeKey) return;
    lastReportedRangeRef.current = rangeKey;
    onMonthChange?.(from, to);
  }, [visible, month.year, month.month, onMonthChange]);

  const cells = useMemo(
    () =>
      buildJalaliMonthGrid(month.year, month.month, {
        year: selectedJalali.year,
        month: selectedJalali.month,
        day: selectedJalali.day,
        calendarType: "jalali",
      } satisfies CalendarDateValue),
    [month.year, month.month, selectedJalali],
  );

  const monthLabel = `${getJalaliMonthLabel(month.month)} ${toPersianDigits(month.year)}`;

  const goMonth = (delta: number) => {
    setRevealDirection(delta > 0 ? "next" : "prev");
    setMonth((prev) => shiftMonth(prev.year, prev.month, delta));
  };

  const handleSelectDay = (year: number, mon: number, day: number) => {
    const { gy, gm, gd } = toGregorian(year, mon, day);
    onSelectDay(new Date(gy, gm - 1, gd));
  };

  const streakValue =
    streakState.state === "ready" ? streakState.value : null;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      showGrabber
      maxHeight="expanded"
      scrollable
    >
      {/* Row 1: month navigation + label */}
      <View style={styles.monthRow} testID="today-calendar-month-row">
        <Pressable
          onPress={() => goMonth(1)}
          accessibilityRole="button"
          accessibilityLabel="ماه بعد"
          testID="today-calendar-next-month"
          hitSlop={8}
          style={styles.monthArrow}
        >
          <AppIcon name="ChevronRight" size={20} color={theme.colors.text.secondary} />
        </Pressable>
        <AppText
          variant="headingSm"
          weight="bold"
          align="center"
          testID="today-calendar-month-label"
          style={styles.monthLabel}
        >
          {monthLabel}
        </AppText>
        <Pressable
          onPress={() => goMonth(-1)}
          accessibilityRole="button"
          accessibilityLabel="ماه قبل"
          testID="today-calendar-prev-month"
          hitSlop={8}
          style={styles.monthArrow}
        >
          <AppIcon name="ChevronLeft" size={20} color={theme.colors.text.secondary} />
        </Pressable>
      </View>

      {/* Row 2: month grid with markers — slides in the direction of
          month travel (keyed remount replays the entrance). */}
      <DirectionalReveal
        key={`${month.year}-${month.month}`}
        direction={revealDirection}
      >
      <View style={styles.weekdayRow}>
        {WEEKDAY_LETTERS.map((letter) => (
          <AppText
            key={letter}
            variant="captionSm"
            color="tertiary"
            align="center"
            style={styles.weekdayCell}
          >
            {letter}
          </AppText>
        ))}
      </View>

      <View style={styles.grid} testID="today-calendar-grid">
        {cells.map((cell) => {
          if (!cell.isCurrentMonth || cell.day === 0) {
            return <View key={cell.key} style={styles.dayCell} />;
          }
          const dayKey = calendarDateToIsoDate({
            year: month.year,
            month: month.month,
            day: cell.day,
            calendarType: "jalali",
          });
          const hasStreak = streakDayKeys.has(dayKey);
          const hasAppointment = appointmentDayKeys.has(dayKey);
          const hasRunout = runoutDayKeys.has(dayKey);
          const isTodayCell = todayDayKey ? dayKey === todayDayKey : cell.isToday;
          return (
            <Pressable
              key={cell.key}
              onPress={() => handleSelectDay(month.year, month.month, cell.day)}
              accessibilityRole="button"
              accessibilityLabel={`انتخاب ${toPersianDigits(cell.day)} ${getJalaliMonthLabel(month.month)}`}
              accessibilityState={{ selected: cell.isSelected }}
              testID={`today-calendar-day-${dayKey}`}
              style={({ pressed }) => [
                styles.dayCell,
                pressed && styles.dayPressed,
              ]}
            >
              <View
                style={[
                  styles.dayCircle,
                  cell.isSelected && styles.dayCircleSelected,
                  isTodayCell && !cell.isSelected && styles.dayCircleToday,
                ]}
              >
                <AppText
                  variant="bodyMd"
                  weight={cell.isSelected || isTodayCell ? "bold" : "regular"}
                  color={
                    cell.isSelected
                      ? "inverse"
                      : isTodayCell
                        ? "primary"
                        : "secondary"
                  }
                >
                  {toPersianDigits(cell.day)}
                </AppText>
              </View>
              <View style={styles.markers}>
                {hasStreak ? (
                  <View
                    testID={`today-calendar-marker-streak-${dayKey}`}
                    style={[styles.marker, styles.markerStreak]}
                  />
                ) : null}
                {hasAppointment ? (
                  <View
                    testID={`today-calendar-marker-appointment-${dayKey}`}
                    style={[styles.marker, styles.markerAppointment]}
                  />
                ) : null}
                {hasRunout ? (
                  <View
                    testID={`today-calendar-marker-runout-${dayKey}`}
                    style={[styles.marker, styles.markerRunout]}
                  />
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      </DirectionalReveal>

      {/* Monthly report slot — supplied only after API-002 (T-12). */}
      {monthlyReport ?? null}

      {/* T-13: streak block with expandable explanation */}
      <View style={styles.streakBlock} testID="today-calendar-streak-block">
        <View style={styles.streakRow}>
          <Pressable
            onPress={() => setStreakHelpOpen((open) => !open)}
            accessibilityRole="button"
            accessibilityLabel="امتیاز پیوستگی چیست؟"
            accessibilityState={{ expanded: streakHelpOpen }}
            testID="today-calendar-streak-help-toggle"
            hitSlop={8}
            style={styles.helpBtn}
          >
            <AppText variant="labelMd" weight="bold" color="primary">
              ؟
            </AppText>
          </Pressable>
          <View style={styles.streakValueGroup}>
            <AppIcon name="Flame" size={20} color={FLAME_ORANGE} />
            <AppText variant="bodyMd" weight="bold" color="primary">
              {streakState.state === "loading"
                ? "پیوستگی در حال دریافت…"
                : streakValue !== null && streakValue > 0
                  ? `${toPersianDigits(streakValue)} روز پیوستگی`
                  : "پیوستگی شما هنوز شروع نشده است"}
            </AppText>
          </View>
        </View>

        {streakHelpOpen ? (
          <View style={styles.streakHelp} testID="today-calendar-streak-help">
            <AppText variant="bodySm" color="secondary" align="right">
              امتیاز پیوستگی چیست؟
            </AppText>
            <AppText variant="bodySm" color="secondary" align="right">
              همهٔ کارها را انجام‌شده یا ردشده علامت بزنید تا پیوستگی حفظ شود.
            </AppText>
            <AppText variant="bodySm" color="secondary" align="right">
              روزی که کاری برنامه‌ریزی نشده باشد، روز موفق محسوب نمی‌شود.
            </AppText>
            <AppText variant="bodySm" color="secondary" align="right">
              رد کردن یک کار، پیوستگی آن روز را می‌شکند.
            </AppText>
          </View>
        ) : null}
      </View>
    </Sheet>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    monthRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      width: "100%",
      paddingVertical: theme.spacing.xs,
    },
    monthArrow: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    monthLabel: {
      flex: 1,
    },
    weekdayRow: {
      flexDirection: "row-reverse",
      direction: "rtl",
      marginTop: theme.spacing.sm,
    },
    weekdayCell: {
      flex: 1,
      textAlign: "center",
    },
    grid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      direction: "rtl",
      marginTop: theme.spacing.xxs,
    },
    dayCell: {
      width: `${100 / 7}%`,
      aspectRatio: 0.82,
      alignItems: "center",
      justifyContent: "flex-start",
      paddingTop: theme.spacing.xxs,
    },
    dayPressed: {
      opacity: theme.motion.pressed.opacity,
    },
    dayCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
    },
    dayCircleSelected: {
      backgroundColor: theme.colors.action.primary,
    },
    dayCircleToday: {
      borderWidth: 1.5,
      borderColor: theme.colors.action.primary,
    },
    markers: {
      flexDirection: "row-reverse",
      gap: 3,
      marginTop: 2,
      minHeight: 6,
      alignItems: "center",
      justifyContent: "center",
    },
    marker: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    markerStreak: {
      backgroundColor: theme.colors.status.success,
    },
    markerAppointment: {
      backgroundColor: theme.colors.action.primary,
    },
    markerRunout: {
      backgroundColor: theme.colors.status.error,
    },
    streakBlock: {
      marginTop: theme.spacing.lg,
      // Owner direction: the adherence (پیوستگی) section is the last block
      // of this bottom sheet — keep a generous bottom margin so it never
      // slides under the Android navigation buttons.
      marginBottom: theme.spacing["4xl"],
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      paddingTop: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    streakRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    streakValueGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    helpBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    streakHelp: {
      gap: theme.spacing.xxs,
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
    },
  });

