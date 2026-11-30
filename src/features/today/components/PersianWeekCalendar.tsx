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

/* -------------------------------------------------------------------------- */
/* Constants                                                                  */
/* -------------------------------------------------------------------------- */

const PERSIAN_DAYS = [
  "ش",
  "ی",
  "د",
  "س",
  "چ",
  "پ",
  "ج",
];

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

const CENTRE_PAGE = 1;
const DAYS_IN_WEEK = 7;
const WEEKS_IN_PAGER = 3;
const TODAY_REFRESH_INTERVAL = 60_000;

/* -------------------------------------------------------------------------- */
/* Date Utilities                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Returns a new Date representing local midnight.
 */
function startOfDay(date: Date): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
}

/**
 * Returns the Saturday at the beginning of the Persian week.
 */
export function startOfWeek(date: Date): Date {
  const day = date.getDay();
  const difference = (day + 1) % DAYS_IN_WEEK;

  return startOfDay(
    new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() - difference,
    ),
  );
}

/**
 * Adds calendar days without relying on fixed millisecond durations.
 * This avoids DST-related problems.
 */
export function addDays(date: Date, days: number): Date {
  return startOfDay(
    new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + days,
    ),
  );
}

/**
 * Compares two local calendar dates.
 */
export function sameDay(a: Date, b: Date): boolean {
  if (
    Number.isNaN(a.getTime()) ||
    Number.isNaN(b.getTime())
  ) {
    return false;
  }

  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Checks whether a date belongs to the given Saturday-based week.
 *
 * The upper boundary is exclusive to avoid midnight comparison bugs.
 */
export function isDateInWeek(
  date: Date,
  weekStart: Date,
): boolean {
  if (
    Number.isNaN(date.getTime()) ||
    Number.isNaN(weekStart.getTime())
  ) {
    return false;
  }

  const normalizedDate = startOfDay(date).getTime();
  const normalizedWeekStart = startOfDay(weekStart).getTime();
  const nextWeekStart = addDays(weekStart, DAYS_IN_WEEK).getTime();

  return (
    normalizedDate >= normalizedWeekStart &&
    normalizedDate < nextWeekStart
  );
}

/**
 * Returns whether two dates belong to the same Persian week.
 */
function sameWeek(a: Date, b: Date): boolean {
  return sameDay(startOfWeek(a), startOfWeek(b));
}

/**
 * Always returns a fresh local-midnight date.
 */
function normalizeDate(date: Date): Date {
  return startOfDay(date);
}

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

interface Props {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  onGoToToday: () => void;
}

type WeekPage = Date;

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

export function PersianWeekCalendar({
  selectedDate,
  onSelectDate,
  onGoToToday,
}: Props) {
  const theme = useAppTheme();

  const styles = useMemo(
    () => createStyles(theme),
    [theme],
  );

  /* ------------------------------------------------------------------------ */
  /* Today State                                                              */
  /* ------------------------------------------------------------------------ */

  const [today, setToday] = useState<Date>(() =>
    normalizeDate(new Date()),
  );

  /**
   * Refreshes today without unnecessary state updates.
   */
  const refreshToday = useCallback(() => {
    const currentToday = normalizeDate(new Date());

    setToday((previousToday) =>
      sameDay(previousToday, currentToday)
        ? previousToday
        : currentToday,
    );
  }, []);

  /**
   * Keeps today's date fresh:
   * - When the app becomes active.
   * - Periodically while the app remains active.
   */
  useEffect(() => {
    refreshToday();

    const appStateSubscription = AppState.addEventListener(
      "change",
      (nextState: AppStateStatus) => {
        if (nextState === "active") {
          refreshToday();
        }
      },
    );

    const interval = setInterval(
      refreshToday,
      TODAY_REFRESH_INTERVAL,
    );

    return () => {
      appStateSubscription.remove();
      clearInterval(interval);
    };
  }, [refreshToday]);

  /* ------------------------------------------------------------------------ */
  /* Calendar State                                                           */
  /* ------------------------------------------------------------------------ */

  const [viewingWeekStart, setViewingWeekStart] = useState<Date>(
    () => startOfWeek(selectedDate),
  );

  const lastSelectedDateRef = useRef<Date>(
    normalizeDate(selectedDate),
  );

  /**
   * External selectedDate changes should update the displayed week
   * only when the new date belongs to another week.
   *
   * Selecting another day inside the current week must not reset
   * the user's current week navigation.
   */
  useEffect(() => {
    const previousSelectedDate = lastSelectedDateRef.current;
    const currentSelectedDate = normalizeDate(selectedDate);

    lastSelectedDateRef.current = currentSelectedDate;

    if (
      !sameDay(
        previousSelectedDate,
        currentSelectedDate,
      )
    ) {
      setViewingWeekStart((currentWeekStart) => {
        if (
          isDateInWeek(
            currentSelectedDate,
            currentWeekStart,
          )
        ) {
          return currentWeekStart;
        }

        return startOfWeek(currentSelectedDate);
      });
    }
  }, [selectedDate]);

  /* ------------------------------------------------------------------------ */
  /* Pager State                                                              */
  /* ------------------------------------------------------------------------ */

  const listRef = useRef<FlatList<WeekPage>>(null);

  const [width, setWidth] = useState(0);

  /**
   * Prevents multiple navigation requests from running simultaneously.
   */
  const isTransitioningRef = useRef(false);

  /**
   * Prevents duplicate drag handling.
   */
  const isDraggingRef = useRef(false);

  /**
   * Used to avoid applying an old layout operation after a width change.
   */
  const previousWidthRef = useRef(0);

  /**
   * The pager always contains:
   *
   * [ Previous Week, Current Week, Next Week ]
   *
   * At rest, the current week is always at index 1.
   */
  const pages = useMemo<WeekPage[]>(
    () => [
      addDays(viewingWeekStart, -DAYS_IN_WEEK),
      viewingWeekStart,
      addDays(viewingWeekStart, DAYS_IN_WEEK),
    ],
    [viewingWeekStart],
  );

  /* ------------------------------------------------------------------------ */
  /* Layout                                                                   */
  /* ------------------------------------------------------------------------ */

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextWidth = event.nativeEvent.layout.width;

      if (
        !Number.isFinite(nextWidth) ||
        nextWidth <= 0
      ) {
        return;
      }

      setWidth((previousWidth) => {
        if (
          Math.abs(previousWidth - nextWidth) < 0.5
        ) {
          return previousWidth;
        }

        return nextWidth;
      });
    },
    [],
  );

  /**
   * Reset the pager to the center page after:
   * - Initial measurement.
   * - Week changes.
   * - Screen width changes.
   *
   * The list itself is forced to LTR so its physical offsets are
   * consistently ordered from previous to current to next week.
   */
  useEffect(() => {
    if (width <= 0 || !listRef.current) {
      return;
    }

    const widthChanged =
      previousWidthRef.current !== width;

    previousWidthRef.current = width;

    isDraggingRef.current = false;

    listRef.current.scrollToOffset({
      offset: width * CENTRE_PAGE,
      animated: false,
    });

    isTransitioningRef.current = false;

    // Width changes interrupt any active pager animation.
    if (widthChanged) {
      isDraggingRef.current = false;
    }
  }, [viewingWeekStart, width]);

  /* ------------------------------------------------------------------------ */
  /* Navigation                                                               */
  /* ------------------------------------------------------------------------ */

  /**
   * Moves the calendar to the requested adjacent page.
   *
   * All navigation paths use this function to keep behavior consistent.
   */
  const navigateWeek = useCallback(
    (direction: -1 | 1) => {
      if (isTransitioningRef.current) {
        return;
      }

      /**
       * If the pager is not measured or available yet,
       * update the week directly.
       */
      if (width <= 0 || !listRef.current) {
        setViewingWeekStart((previousWeek) =>
          addDays(
            previousWeek,
            direction * DAYS_IN_WEEK,
          ),
        );

        return;
      }

      isTransitioningRef.current = true;

      const targetOffset =
        direction < 0 ? 0 : width * 2;

      listRef.current.scrollToOffset({
        offset: targetOffset,
        animated: true,
      });
    },
    [width],
  );

  const goPrevWeek = useCallback(() => {
    navigateWeek(-1);
  }, [navigateWeek]);

  const goNextWeek = useCallback(() => {
    navigateWeek(1);
  }, [navigateWeek]);

  /**
   * Handles both swipe navigation and arrow navigation.
   *
   * Once the user reaches a neighboring page, the logical week changes.
   * The effect above then silently returns the pager to the center page.
   */
  const handleMomentumEnd = useCallback(
    (
      event: NativeSyntheticEvent<NativeScrollEvent>,
    ) => {
      if (width <= 0) {
        isTransitioningRef.current = false;
        isDraggingRef.current = false;
        return;
      }

      const offsetX =
        event.nativeEvent.contentOffset.x;

      const rawPage = offsetX / width;

      const page = Math.max(
        0,
        Math.min(
          WEEKS_IN_PAGER - 1,
          Math.round(rawPage),
        ),
      );

      isDraggingRef.current = false;

      if (page === 0) {
        setViewingWeekStart((previousWeek) =>
          addDays(previousWeek, -DAYS_IN_WEEK),
        );

        return;
      }

      if (page === 2) {
        setViewingWeekStart((previousWeek) =>
          addDays(previousWeek, DAYS_IN_WEEK),
        );

        return;
      }

      // The user returned to the center page.
      isTransitioningRef.current = false;
    },
    [width],
  );

  /**
   * Marks the beginning of a user-driven swipe.
   */
  const handleScrollBeginDrag = useCallback(() => {
    if (!isTransitioningRef.current) {
      isDraggingRef.current = true;
    }
  }, []);

  /* ------------------------------------------------------------------------ */
  /* Today Navigation                                                         */
  /* ------------------------------------------------------------------------ */

  const isToday = sameDay(selectedDate, today);

  const isViewingCurrentWeek = sameWeek(
    viewingWeekStart,
    today,
  );

  /**
   * The Today button should also be visible when the user has navigated
   * away from the current week, even if selectedDate is still today.
   */
  const shouldShowTodayButton =
    !isToday || !isViewingCurrentWeek;

  const handleGoToToday = useCallback(() => {
    setViewingWeekStart(startOfWeek(today));
    isTransitioningRef.current = false;
    isDraggingRef.current = false;

    onGoToToday();
  }, [today, onGoToToday]);

  /* ------------------------------------------------------------------------ */
  /* Date Header                                                              */
  /* ------------------------------------------------------------------------ */

  const dateLabel = useMemo(() => {
    const selectedDateIsVisible = isDateInWeek(
      selectedDate,
      viewingWeekStart,
    );

    const targetDate = selectedDateIsVisible
      ? selectedDate
      : addDays(viewingWeekStart, 3);

    const jalali = toJalaali(
      targetDate.getFullYear(),
      targetDate.getMonth() + 1,
      targetDate.getDate(),
    );

    const monthName =
      MONTHS[jalali.jm - 1] ?? "";

    const year = toPersianDigits(jalali.jy);

    if (selectedDateIsVisible) {
      return [
        toPersianDigits(jalali.jd),
        monthName,
        year,
      ].join(" ");
    }

    return `${monthName} ${year}`;
  }, [selectedDate, viewingWeekStart]);

  /* ------------------------------------------------------------------------ */
  /* Week Rendering                                                           */
  /* ------------------------------------------------------------------------ */

  const renderWeek = useCallback(
    ({ item }: { item: WeekPage }) => {
      return (
        <View
          style={[
            styles.week,
            { width },
          ]}
          testID="today-week-days"
        >
          {PERSIAN_DAYS.map((dayLabel, index) => {
            const date = addDays(item, index);

            const jalali = toJalaali(
              date.getFullYear(),
              date.getMonth() + 1,
              date.getDate(),
            );

            const isSelected = sameDay(
              date,
              selectedDate,
            );

            const isDateToday = sameDay(
              date,
              today,
            );

            const monthName =
              MONTHS[jalali.jm - 1] ?? "";

            const handleSelect = () => {
              onSelectDate(normalizeDate(date));
            };

            return (
              <Pressable
                key={`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`}
                onPress={handleSelect}
                accessibilityRole="button"
                accessibilityLabel={
                  `انتخاب روز ${PERSIAN_DAY_NAMES[index]} ` +
                  `${toPersianDigits(jalali.jd)} ${monthName}`
                }
                accessibilityState={{
                  selected: isSelected,
                }}
                hitSlop={2}
                style={({ pressed }) => [
                  styles.dayCol,
                  pressed && styles.dayPressed,
                ]}
              >
                <View
                  style={[
                    styles.dayNameBadge,
                    isSelected &&
                      styles.dayNameBadgeSelected,
                  ]}
                >
                  <AppText
                    variant="captionSm"
                    weight={
                      isSelected ? "bold" : "regular"
                    }
                    color={
                      isSelected ? "primary" : "tertiary"
                    }
                    style={styles.dayName}
                  >
                    {dayLabel}
                  </AppText>
                </View>

                <View
                  style={[
                    styles.dayNumberBox,
                    isSelected &&
                      styles.dayNumberBoxSelected,
                    isDateToday &&
                      !isSelected &&
                      styles.dayNumberBoxToday,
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
                    {toPersianDigits(jalali.jd)}
                  </AppText>
                </View>
              </Pressable>
            );
          })}
        </View>
      );
    },
    [
      width,
      selectedDate,
      today,
      onSelectDate,
      styles,
    ],
  );

  /* ------------------------------------------------------------------------ */
  /* Accessibility                                                            */
  /* ------------------------------------------------------------------------ */

  const handleAccessibilityAction = useCallback(
    (event: {
      nativeEvent: {
        actionName: string;
      };
    }) => {
      switch (event.nativeEvent.actionName) {
        case "increment":
          goNextWeek();
          break;

        case "decrement":
          goPrevWeek();
          break;

        default:
          break;
      }
    },
    [goNextWeek, goPrevWeek],
  );

  /* ------------------------------------------------------------------------ */
  /* Render                                                                   */
  /* ------------------------------------------------------------------------ */

  return (
    <View
      style={styles.container}
      testID="today-day-picker"
    >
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

      {/* Week Strip */}

      <View style={styles.stripRow}>
        {/* Next Week */}

        <Pressable
          onPress={goNextWeek}
          style={({ pressed }) => [
            styles.arrow,
            pressed && {
              opacity: theme.motion.pressed.opacity,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="هفته بعد"
          accessibilityState={{
            disabled: isTransitioningRef.current,
          }}
          disabled={isTransitioningRef.current}
          testID="today-week-next"
          hitSlop={4}
        >
          <AppIcon
            name="ChevronLeft"
            size={22}
            color={theme.colors.text.secondary}
          />
        </Pressable>

        {/* Pager */}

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
            overScrollMode="never"
            showsHorizontalScrollIndicator={false}
            scrollEnabled={!isTransitioningRef.current}
            keyExtractor={(item) =>
              `week-${item.getTime()}`
            }
            renderItem={renderWeek}
            getItemLayout={(_, index) => ({
              length: width,
              offset: width * index,
              index,
            })}
            onScrollBeginDrag={handleScrollBeginDrag}
            onMomentumScrollEnd={handleMomentumEnd}
            directionalLockEnabled
            decelerationRate="fast"
            scrollEventThrottle={16}
            style={styles.pagerList}
            accessibilityLabel={`هفته ${dateLabel}`}
            accessibilityActions={[
              {
                name: "decrement",
                label: "هفته قبل",
              },
              {
                name: "increment",
                label: "هفته بعد",
              },
            ]}
            onAccessibilityAction={
              handleAccessibilityAction
            }
          />
        </View>

        {/* Previous Week */}

        <Pressable
          onPress={goPrevWeek}
          style={({ pressed }) => [
            styles.arrow,
            pressed && {
              opacity: theme.motion.pressed.opacity,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="هفته قبل"
          accessibilityState={{
            disabled: isTransitioningRef.current,
          }}
          disabled={isTransitioningRef.current}
          testID="today-week-prev"
          hitSlop={4}
        >
          <AppIcon
            name="ChevronRight"
            size={22}
            color={theme.colors.text.secondary}
          />
        </Pressable>
      </View>

      {/* Return to Today */}

      {shouldShowTodayButton ? (
        <View style={styles.footer}>
          <Pressable
            onPress={handleGoToToday}
            accessibilityRole="button"
            accessibilityLabel="رفتن به امروز"
            testID="today-week-return"
            style={({ pressed }) => [
              styles.todayTextBtn,
              pressed && styles.todayButtonPressed,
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

/* -------------------------------------------------------------------------- */
/* Styles                                                                     */
/* -------------------------------------------------------------------------- */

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
      borderBottomColor:
        theme.colors.border.secondary,
      backgroundColor:
        theme.colors.background.surface,
      gap: theme.spacing.xs,
    },

    headerRow: {
      alignItems: "center",
      justifyContent: "center",
      paddingTop: 2,
    },

    stripRow: {
      flexDirection: "row",
      direction: "rtl",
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

    pagerList: {
      direction: "ltr",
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

    dayPressed: {
      opacity: 0.7,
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
      backgroundColor:
        theme.colors.action.primary,
      ...theme.shadows.xs,
    },

    dayNumberBoxToday: {
      borderWidth: 1.5,
      borderColor:
        theme.colors.action.primary,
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

    todayButtonPressed: {
      opacity: 0.6,
    },

    todayTextLabel: {
      fontSize: 14,
      color: theme.colors.action.primary,
      textDecorationLine: "underline",
    },
  });
