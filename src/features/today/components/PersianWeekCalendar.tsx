import type { AppTheme } from "@/src/theme/types";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toJalaali } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/lib/settings/format";

const PERSIAN_DAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
/** Full day names for accessible labels (short letters are not self-explanatory to SR). */
const PERSIAN_DAY_NAMES = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

/** The middle page index — the strip always lives here at rest. */
const CENTRE_PAGE = 1;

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

function sameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

interface Props {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  onGoToToday: () => void;
}

/**
 * The day picker.
 *
 * Three weeks are laid out side by side in a native horizontal pager
 * (`pagingEnabled`), so the incoming week is visible WHILE the finger moves and
 * the snap is the platform's own — the previous hand-rolled gesture could be
 * cancelled by a few pixels of vertical drift and silently did nothing.
 *
 * At rest the pager sits on the middle page. When the reader pages, the parent
 * moves the selected date by ±7 days, the pages recompute around the new week,
 * and the pager returns to the middle with no animation: the pixels at the
 * middle are the same pixels that were just dragged in, so nothing jumps.
 *
 * The arrows page the same way for people who prefer a target to a gesture, and
 * screen readers keep `accessibilityActions`. The date caption above the strip
 * is the SELECTED day in full («۵ آبان ۱۴۰۵») — it follows every pick.
 */
export function PersianWeekCalendar({ selectedDate, onSelectDate, onGoToToday }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const isToday = sameDay(selectedDate, today);

  const weekStart = useMemo(() => startOfWeek(selectedDate), [selectedDate]);
  const pages = useMemo(
    () => [addDays(weekStart, -7), weekStart, addDays(weekStart, 7)],
    [weekStart],
  );

  const listRef = useRef<FlatList<Date>>(null);
  const [width, setWidth] = useState(0);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    setWidth((prev) => (prev === next ? prev : next));
  }, []);

  // Recentre whenever the week (and therefore the page data) changes: the
  // middle page is the truth, so the strip must rest on it again.
  useEffect(() => {
    if (width === 0) return;
    listRef.current?.scrollToOffset({ offset: width * CENTRE_PAGE, animated: false });
  }, [weekStart, width]);

  const goPrevWeek = useCallback(() => {
    onSelectDate(addDays(selectedDate, -7));
  }, [selectedDate, onSelectDate]);

  const goNextWeek = useCallback(() => {
    onSelectDate(addDays(selectedDate, 7));
  }, [selectedDate, onSelectDate]);

  const handleMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width === 0) return;
      const page = Math.round(event.nativeEvent.contentOffset.x / width);
      if (page === CENTRE_PAGE) return;
      if (page > CENTRE_PAGE) goNextWeek();
      else goPrevWeek();
    },
    [width, goNextWeek, goPrevWeek],
  );

  const jalali = toJalaali(
    selectedDate.getFullYear(),
    selectedDate.getMonth() + 1,
    selectedDate.getDate(),
  );
  // «۵ آبان ۱۴۰۵» — the selected day, not just the month it belongs to.
  const dateLabel = `${toPersianDigits(jalali.jd)} ${MONTHS[jalali.jm - 1]} ${toPersianDigits(jalali.jy)}`;

  const renderWeek = useCallback(
    ({ item }: { item: Date }) => (
      <View style={[styles.week, { width }]} testID="today-week-days">
        {Array.from({ length: 7 }).map((_, i) => {
          const date = addDays(item, i);
          const day = toJalaali(date.getFullYear(), date.getMonth() + 1, date.getDate());
          const isSelected = sameDay(date, selectedDate);
          const isDateToday = sameDay(date, today);

          return (
            <Pressable
              key={i}
              onPress={() => onSelectDate(date)}
              accessibilityRole="button"
              accessibilityLabel={`انتخاب روز ${PERSIAN_DAY_NAMES[i]} ${toPersianDigits(day.jd)} ${MONTHS[day.jm - 1]}`}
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
                {toPersianDigits(day.jd)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    ),
    [
      width,
      selectedDate,
      today,
      onSelectDate,
      styles,
      theme.colors.action.primary,
      theme.motion.pressed.opacity,
    ],
  );

  return (
    <View style={styles.container} testID="today-day-picker">
      {/* The selected date, in full — it follows every pick. */}
      <AppText
        variant="headingSm"
        weight="bold"
        align="center"
        accessibilityRole="header"
        testID="today-date-label"
      >
        {dateLabel}
      </AppText>

      <View style={styles.stripRow}>
        <Pressable
          onPress={goPrevWeek}
          style={({ pressed }) => [
            styles.arrow,
            pressed && { opacity: theme.motion.pressed.opacity },
          ]}
          accessibilityRole="button"
          accessibilityLabel="هفته قبل"
          testID="today-week-prev"
        >
          <AppIcon name="ChevronRight" size={theme.icons.md} color={theme.colors.text.secondary} />
        </Pressable>

        <View style={styles.pagerBox} onLayout={handleLayout} testID="today-week-pager">
          <FlatList
            ref={listRef}
            testID="today-week-strip"
            data={pages}
            horizontal
            pagingEnabled
            bounces={false}
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => `week-${item.getTime()}`}
            renderItem={renderWeek}
            getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
            initialScrollIndex={CENTRE_PAGE}
            onMomentumScrollEnd={handleMomentumEnd}
            // The strip pages; it never scrolls the screen it sits in.
            directionalLockEnabled
            accessibilityLabel={`هفتهٔ ${dateLabel}`}
            accessibilityActions={[
              { name: "decrement", label: "هفته قبل" },
              { name: "increment", label: "هفته بعد" },
            ]}
            onAccessibilityAction={(event) => {
              if (event.nativeEvent.actionName === "increment") goNextWeek();
              if (event.nativeEvent.actionName === "decrement") goPrevWeek();
            }}
          />
        </View>

        <Pressable
          onPress={goNextWeek}
          style={({ pressed }) => [
            styles.arrow,
            pressed && { opacity: theme.motion.pressed.opacity },
          ]}
          accessibilityRole="button"
          accessibilityLabel="هفته بعد"
          testID="today-week-next"
        >
          <AppIcon name="ChevronLeft" size={theme.icons.md} color={theme.colors.text.secondary} />
        </Pressable>
      </View>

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
      // Its own surface, so the picker reads as a distinct block against the
      // page rather than as more of the body.
      marginHorizontal: theme.spacing.lg,
      marginTop: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      gap: theme.spacing.sm,
    },
    stripRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xxs,
    },
    arrow: {
      width: theme.accessibility.touchTarget - theme.spacing.md,
      height: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
    },
    pagerBox: {
      flex: 1,
      overflow: "hidden",
    },
    week: {
      // Left → right regardless of the device's RTL flag (product decision),
      // so Saturday is always the leftmost cell.
      flexDirection: "row",
      direction: "ltr",
      alignItems: "stretch",
    },
    dayCol: {
      flex: 1,
      alignItems: "center",
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.lg,
    },
    dayName: {
      marginBottom: theme.spacing.xxs,
    },
    footer: {
      alignItems: "center",
      paddingTop: theme.spacing.xxs,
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
