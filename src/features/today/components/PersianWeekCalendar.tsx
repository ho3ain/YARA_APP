import type { AppTheme } from "@/src/theme/types";
import React, { useCallback } from "react";
import { StyleSheet, View, Pressable } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { SwipePager } from "@/src/components/motion/SwipePager";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toJalaali } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/lib/settings/format";

const PERSIAN_DAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
/** Full day names for accessible labels (short letters are not self-explanatory to SR). */
const PERSIAN_DAY_NAMES = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

interface Props {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  onGoToToday: () => void;
}

/**
 * The week strip.
 *
 * The two arrow buttons are gone: the strip itself is the control. Dragging it
 * left continues the calendar (the direction reading continues in), dragging
 * right walks back, and a release that does not commit simply settles home
 * (see SwipePager). Screen-reader users keep both directions through
 * accessibility actions on the same element, so removing the arrows removed
 * clutter, not a path.
 *
 * It ends with one hairline: the day strip is the last thing that belongs to
 * today's own frame, and the reminders below it are a different list.
 */
export function PersianWeekCalendar({ selectedDate, onSelectDate, onGoToToday }: Props) {
  const theme = useAppTheme();
  const styles = createStyles(theme);

  const getStartOfWeek = (d: Date) => {
    const day = d.getDay();
    const diff = (day + 1) % 7;
    const start = new Date(d);
    start.setDate(d.getDate() - diff);
    start.setHours(0, 0, 0, 0);
    return start;
  };

  const startOfWeek = getStartOfWeek(selectedDate);
  const weekDates = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    return d;
  });

  const handlePrevWeek = useCallback(() => {
    const prev = new Date(selectedDate);
    prev.setDate(selectedDate.getDate() - 7);
    onSelectDate(prev);
  }, [selectedDate, onSelectDate]);

  const handleNextWeek = useCallback(() => {
    const next = new Date(selectedDate);
    next.setDate(selectedDate.getDate() + 7);
    onSelectDate(next);
  }, [selectedDate, onSelectDate]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isToday = selectedDate.toDateString() === today.toDateString();

  const currentJalali = toJalaali(selectedDate.getFullYear(), selectedDate.getMonth() + 1, selectedDate.getDate());
  const monthLabel = `${MONTHS[currentJalali.jm - 1]} ${toPersianDigits(currentJalali.jy)}`;

  return (
    <View style={styles.container}>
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
      >
        <AppText variant="bodyMd" weight="bold" align="center" style={styles.monthLabel}>
          {monthLabel}
        </AppText>

        <View style={styles.daysRow}>
          {weekDates.map((date, i) => {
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
                  isSelected && {
                    backgroundColor: theme.colors.action.primary,
                  },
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
      </SwipePager>

      {!isToday ? (
        <Pressable
          onPress={onGoToToday}
          accessibilityRole="button"
          accessibilityLabel="رفتن به امروز"
          style={styles.todayButton}
        >
          <AppText variant="captionMd" color="primary" weight="medium">
            رفتن به امروز
          </AppText>
        </Pressable>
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
    monthLabel: {
      marginBottom: theme.spacing.md,
    },
    daysRow: {
      flexDirection: "row-reverse",
      gap: theme.spacing.xs,
      width: "100%",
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
    todayButton: {
      alignSelf: "center",
      paddingVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.lg,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.action.primarySoft,
    },
  });
