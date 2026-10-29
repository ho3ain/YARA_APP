import type { AppTheme } from "@/src/theme/types";
import React, { useCallback, useMemo } from "react";
import { StyleSheet, View, Pressable } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { SwipePager } from "@/src/components/motion/SwipePager";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toJalaali } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/lib/settings/format";

const PERSIAN_DAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
/** Full day names for accessible labels (short letters are not self-explanatory to SR). */
const PERSIAN_DAY_NAMES = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

/** Start of the Persian week (Saturday) containing `d`, at local midnight. */
function startOfWeek(d: Date): Date {
  const day = d.getDay();
  const diff = (day + 1) % 7;
  const start = new Date(d);
  start.setDate(d.getDate() - diff);
  start.setHours(0, 0, 0, 0);
  return start;
}

function addDays(d: Date, days: number): Date {
  const next = new Date(d);
  next.setDate(next.getDate() + days);
  return next;
}

interface Props {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  onGoToToday: () => void;
}

/**
 * The week strip.
 *
 * The two arrow buttons are gone: the strip itself is the control. Three weeks
 * are laid out side by side — the previous, the current and the next — so a
 * drag literally shows the incoming week arriving instead of the data swapping
 * under a snapped-back card (see SwipePager). Screen-reader users keep both
 * directions through accessibility actions on the same element, so removing
 * the arrows removed clutter, not a path.
 *
 * The month label sits OUTSIDE the pager on purpose: it is a caption for the
 * strip, not part of the sliding content, so it never travels with the finger.
 *
 * Day cells run left → right (Saturday leftmost) as an explicit product choice,
 * set with an LTR direction override so the device's global RTL flag cannot
 * mirror the row.
 *
 * It ends with one hairline: the day strip is the last thing that belongs to
 * today's own frame, and the reminders below it are a different list.
 */
export function PersianWeekCalendar({ selectedDate, onSelectDate, onGoToToday }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const isToday = selectedDate.toDateString() === today.toDateString();

  const weekStart = startOfWeek(selectedDate);
  const currentJalali = toJalaali(selectedDate.getFullYear(), selectedDate.getMonth() + 1, selectedDate.getDate());
  const monthLabel = `${MONTHS[currentJalali.jm - 1]} ${toPersianDigits(currentJalali.jy)}`;

  const handlePrevWeek = useCallback(() => {
    onSelectDate(addDays(selectedDate, -7));
  }, [selectedDate, onSelectDate]);

  const handleNextWeek = useCallback(() => {
    onSelectDate(addDays(selectedDate, 7));
  }, [selectedDate, onSelectDate]);

  const renderWeek = useCallback(
    (weekOffset: -1 | 0 | 1) => {
      const first = addDays(weekStart, weekOffset * 7);
      return (
        <View style={styles.week} testID="today-week-days">
          {Array.from({ length: 7 }).map((_, i) => {
            const date = addDays(first, i);
            const jalali = toJalaali(date.getFullYear(), date.getMonth() + 1, date.getDate());
            const isSelected = date.toDateString() === selectedDate.toDateString();
            const isDateToday = date.toDateString() === today.toDateString();

            return (
              <Pressable
                key={i}
                onPress={() => onSelectDate(date)}
                accessibilityRole="button"
                accessibilityLabel={`انتخاب روز ${PERSIAN_DAY_NAMES[i]} ${toPersianDigits(jalali.jd)} ${MONTHS[jalali.jm - 1]}`}
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [
                  styles.dayCol,
                  isSelected && { backgroundColor: theme.colors.action.primary },
                  pressed && !isSelected && { opacity: theme.motion.pressed.opacity },
                ]}
              >
                <AppText
                  variant="captionSm"
                  color={isSelected ? "inverse" : "tertiary"}
                  style={styles.dayName}
                >
                  {PERSIAN_DAYS[i]}
                </AppText>
                <AppText
                  variant="bodyMd"
                  weight="bold"
                  color={isSelected ? "inverse" : isDateToday ? "primary" : "secondary"}
                >
                  {toPersianDigits(jalali.jd)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      );
    },
    [
      weekStart,
      selectedDate,
      today,
      onSelectDate,
      styles,
      theme.colors.action.primary,
      theme.motion.pressed.opacity,
    ],
  );

  return (
    <View style={styles.container}>
      {/* Fixed caption — never travels with the swipe. */}
      <View style={styles.monthHeader}>
        <AppText variant="bodyMd" weight="bold" align="center">
          {monthLabel}
        </AppText>
      </View>

      <SwipePager
        onNext={handleNextWeek}
        onPrev={handlePrevWeek}
        testID="today-week-strip"
        accessibilityLabel={`هفتهٔ ${monthLabel}`}
        accessibilityActions={[
          { name: "decrement", label: "هفته قبل" },
          { name: "increment", label: "هفته بعد" },
        ]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === "increment") handleNextWeek();
          if (event.nativeEvent.actionName === "decrement") handlePrevWeek();
        }}
        previous={renderWeek(-1)}
        current={renderWeek(0)}
        next={renderWeek(1)}
      />

      {/*
        BELOW the strip, never above it: the shortcut is a footer of the day
        picker (a way back to the strip's own default), so it follows the days.
      */}
      {!isToday ? (
        <View style={styles.footer}>
          <Pressable
            onPress={onGoToToday}
            accessibilityRole="button"
            accessibilityLabel="رفتن به امروز"
            testID="today-week-return"
            style={({ pressed }) => [
              styles.todayButton,
              pressed && { opacity: theme.motion.pressed.opacity },
            ]}
          >
            <AppIcon
              name="CalendarCheck"
              size={theme.icons.sm}
              color={theme.colors.action.primary}
            />
            <AppText variant="captionMd" color="primary" weight="medium">
              رفتن به امروز
            </AppText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.lg,
      paddingHorizontal: theme.spacing.lg,
      // One very soft hairline: today's frame ends here, the reminder list
      // below is its own surface.
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
      gap: theme.spacing.md,
    },
    monthHeader: {
      minHeight: theme.spacing.xxl,
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
    },
    week: {
      // Left → right regardless of the device's RTL flag (product decision).
      flexDirection: "row",
      direction: "ltr",
      gap: theme.spacing.xs,
    },
    dayCol: {
      flex: 1,
      alignItems: "center",
      paddingVertical: theme.spacing.sm,
      // Rounder than the rest of the app on purpose: the strip is the one row
      // of small, repeated targets on the screen, and soft corners keep it from
      // reading as a table of numbers.
      borderRadius: theme.radius.lg,
    },
    dayName: {
      marginBottom: theme.spacing.xs,
    },
    footer: {
      alignItems: "center",
      paddingTop: theme.spacing.xs,
    },
    todayButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.xxs,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.action.primarySoft,
    },
  });
