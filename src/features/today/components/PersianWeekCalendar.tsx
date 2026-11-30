import type { AppTheme } from "@/src/theme/types";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AppState,
  FlatList,
  Pressable,
  StyleSheet,
  View,
  type AppStateStatus,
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
const PERSIAN_DAY_NAMES = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
];
const MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

/** The middle page index — the strip always lives here at rest. */
const CENTRE_PAGE = 1;

/** Start of the Persian week (Saturday) containing `d`, at local midnight. */
export function startOfWeek(d: Date): Date {
  const day = d.getDay();
  const diff = (day + 1) % 7;
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - diff);
  start.setHours(0, 0, 0, 0);
  return start;
}

export function addDays(d: Date, days: number): Date {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
  next.setHours(0, 0, 0, 0);
  return next;
}

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function isDateInWeek(date: Date, weekStart: Date): boolean {
  const weekEnd = addDays(weekStart, 6);
  const time = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
  return time >= weekStart.getTime() && time <= weekEnd.getTime();
}

interface Props {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  onGoToToday: () => void;
}

export function PersianWeekCalendar({
  selectedDate,
  onSelectDate,
  onGoToToday,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  // Reactive today state: keeps today fresh across midnight and app-foreground events
  const [today, setToday] = useState<Date>(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });

  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      (nextState: AppStateStatus) => {
        if (nextState === "active") {
          const d = new Date();
          d.setHours(0, 0, 0, 0);
          setToday((prev) => (sameDay(prev, d) ? prev : d));
        }
      },
    );
    return () => {
      subscription.remove();
    };
  }, []);

  const isToday = sameDay(selectedDate, today);

  // The week currently being viewed by the user
  const [viewingWeekStart, setViewingWeekStart] = useState<Date>(() =>
    startOfWeek(selectedDate),
  );
  const lastSelectedDateRef = useRef<Date>(selectedDate);

  // Synchronize viewing week ONLY when selectedDate changes to a different week externally
  useEffect(() => {
    const prev = lastSelectedDateRef.current;
    lastSelectedDateRef.current = selectedDate;
    if (!sameDay(prev, selectedDate)) {
      if (!isDateInWeek(selectedDate, viewingWeekStart)) {
        setViewingWeekStart(startOfWeek(selectedDate));
      }
    }
  }, [selectedDate, viewingWeekStart]);

  // Three virtual pages: previous week, current viewing week, next week
  const pages = useMemo(
    () => [
      addDays(viewingWeekStart, -7),
      viewingWeekStart,
      addDays(viewingWeekStart, 7),
    ],
    [viewingWeekStart],
  );

  const listRef = useRef<FlatList<Date>>(null);
  const [width, setWidth] = useState(0);
  const isTransitioningRef = useRef(false);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next > 0) {
      setWidth((prev) => (prev === next ? prev : next));
    }
  }, []);

  // Reposition pager to centre page whenever viewing week or width changes
  useEffect(() => {
    if (width <= 0) return;
    listRef.current?.scrollToOffset({
      offset: width * CENTRE_PAGE,
      animated: false,
    });
    isTransitioningRef.current = false;
  }, [viewingWeekStart, width]);

  const goPrevWeek = useCallback(() => {
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;
    if (width > 0 && listRef.current) {
      listRef.current.scrollToOffset({
        offset: 0,
        animated: true,
      });
    } else {
      setViewingWeekStart((prev) => addDays(prev, -7));
    }
  }, [width]);

  const goNextWeek = useCallback(() => {
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;
    if (width > 0 && listRef.current) {
      listRef.current.scrollToOffset({
        offset: width * 2,
        animated: true,
      });
    } else {
      setViewingWeekStart((prev) => addDays(prev, 7));
    }
  }, [width]);

  const handleMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width <= 0) {
        isTransitioningRef.current = false;
        return;
      }
      const page = Math.round(event.nativeEvent.contentOffset.x / width);
      if (page === 2) {
        setViewingWeekStart((prev) => addDays(prev, 7));
      } else if (page === 0) {
        setViewingWeekStart((prev) => addDays(prev, -7));
      } else {
        isTransitioningRef.current = false;
      }
    },
    [width],
  );

  const dateLabel = useMemo(() => {
    const targetDate = isDateInWeek(selectedDate, viewingWeekStart)
      ? selectedDate
      : addDays(viewingWeekStart, 3);
    const jalali = toJalaali(
      targetDate.getFullYear(),
      targetDate.getMonth() + 1,
      targetDate.getDate(),
    );
    if (isDateInWeek(selectedDate, viewingWeekStart)) {
      return `${toPersianDigits(jalali.jd)} ${MONTHS[jalali.jm - 1]} ${toPersianDigits(jalali.jy)}`;
    }
    return `${MONTHS[jalali.jm - 1]} ${toPersianDigits(jalali.jy)}`;
  }, [selectedDate, viewingWeekStart]);

  const renderWeek = useCallback(
    ({ item }: { item: Date }) => (
      <View style={[styles.week, { width }]} testID="today-week-days">
        {Array.from({ length: 7 }).map((_, i) => {
          const date = addDays(item, i);
          const day = toJalaali(
            date.getFullYear(),
            date.getMonth() + 1,
            date.getDate(),
          );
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
                pressed && { opacity: 0.7 },
              ]}
            >
              <View
                style={[
                  styles.dayNameBadge,
                  isSelected && styles.dayNameBadgeSelected,
                ]}
              >
                <AppText
                  variant="captionSm"
                  weight={isSelected ? "bold" : "regular"}
                  color={isSelected ? "primary" : "tertiary"}
                  style={styles.dayName}
                >
                  {PERSIAN_DAYS[i]}
                </AppText>
              </View>
              <View
                style={[
                  styles.dayNumberBox,
                  isSelected && styles.dayNumberBoxSelected,
                  isDateToday && !isSelected && styles.dayNumberBoxToday,
                ]}
              >
                <AppText
                  variant="bodyMd"
                  weight="bold"
                  color={
                    isSelected
                      ? "inverse"
                      : isDateToday
                        ? "primary"
                        : "secondary"
                  }
                >
                  {toPersianDigits(day.jd)}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </View>
    ),
    [width, selectedDate, today, onSelectDate, styles],
  );

  return (
    <View style={styles.container} testID="today-day-picker">
      {/* Date Header */}
      <View style={styles.headerRow}>
        <AppText
          variant="headingSm"
          weight="bold"
          align="center"
          accessibilityRole="header"
          testID="today-date-label"
        >
          {dateLabel}
        </AppText>
      </View>

      {/* Week Strip with Navigation Arrows */}
      <View style={styles.stripRow}>
        {/* Next week arrow on the left in RTL */}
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
          <AppIcon
            name="ChevronLeft"
            size={22}
            color={theme.colors.text.secondary}
          />
        </Pressable>

        <View
          style={styles.pagerBox}
          onLayout={handleLayout}
          testID="today-week-pager"
        >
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
            getItemLayout={(_, index) => ({
              length: width,
              offset: width * index,
              index,
            })}
            initialScrollIndex={CENTRE_PAGE}
            onMomentumScrollEnd={handleMomentumEnd}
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

        {/* Prev week arrow on the right in RTL */}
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
          <AppIcon
            name="ChevronRight"
            size={22}
            color={theme.colors.text.secondary}
          />
        </Pressable>
      </View>

      {/* Pure Text Button for "رفتن به امروز" */}
      {!isToday ? (
        <View style={styles.footer}>
          <Pressable
            onPress={onGoToToday}
            accessibilityRole="button"
            accessibilityLabel="رفتن به امروز"
            testID="today-week-return"
            style={({ pressed }) => [
              styles.todayTextBtn,
              pressed && { opacity: 0.6 },
            ]}
          >
            <AppText
              variant="bodyMd"
              color="primary"
              weight="bold"
              style={styles.todayTextLabel}
            >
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
      width: "100%",
      marginHorizontal: 0,
      marginTop: 0,
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.sm,
      paddingHorizontal: theme.spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      gap: theme.spacing.xs,
    },
    headerRow: {
      alignItems: "center",
      justifyContent: "center",
      paddingTop: 2,
    },
    stripRow: {
      flexDirection: "row",
      alignItems: "center",
      width: "100%",
    },
    arrow: {
      width: 36,
      height: 48,
      alignItems: "center",
      justifyContent: "center",
    },
    pagerBox: {
      flex: 1,
      overflow: "hidden",
    },
    week: {
      flexDirection: "row",
      direction: "ltr",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 2,
    },
    dayCol: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 4,
      marginHorizontal: 1,
    },
    dayNameBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      marginBottom: 4,
    },
    dayNameBadgeSelected: {
      backgroundColor: "rgba(23, 74, 70, 0.08)",
    },
    dayName: {
      fontSize: 11,
    },
    dayNumberBox: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
    },
    dayNumberBoxSelected: {
      backgroundColor: theme.colors.action.primary,
      ...theme.shadows.xs,
    },
    dayNumberBoxToday: {
      borderWidth: 1.5,
      borderColor: theme.colors.action.primary,
    },
    footer: {
      alignItems: "center",
      paddingVertical: 2,
    },
    todayTextBtn: {
      paddingVertical: 4,
      paddingHorizontal: 12,
      backgroundColor: "transparent",
    },
    todayTextLabel: {
      fontSize: 14,
      color: theme.colors.action.primary,
      textDecorationLine: "underline",
    },
  });
