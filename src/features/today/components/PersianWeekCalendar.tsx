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
  LayoutAnimation,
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
import { dateFromDayKey } from "@/src/shared/calendar/localDate";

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
const TRANSITION_WATCHDOG_TIMEOUT = 400;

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
  /**
   * The subject's timezone calendar day (`YYYY-MM-DD`). When supplied, the
   * strip's "today" matches the backend's day bucketing even if the device's
   * timezone is on the previous/next UTC day.
   */
  todayDayKey?: string;
}

type WeekPage = Date;

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

export function PersianWeekCalendar({
  selectedDate,
  onSelectDate,
  onGoToToday,
  todayDayKey,
}: Props) {
  const theme = useAppTheme();

  const styles = useMemo(
    () => createStyles(theme),
    [theme],
  );

  /* ------------------------------------------------------------------------ */
  /* Today State                                                              */
  /* ------------------------------------------------------------------------ */

  const [deviceToday, setDeviceToday] = useState<Date>(() =>
    normalizeDate(new Date()),
  );
  // The subject's timezone day takes precedence when supplied; otherwise fall
  // back to the device-local clock. Derived during render — no effect setState.
  const today = todayDayKey
    ? normalizeDate(dateFromDayKey(todayDayKey))
    : deviceToday;

  const refreshToday = useCallback(() => {
    const currentToday = normalizeDate(new Date());
    setDeviceToday((previousToday) =>
      sameDay(previousToday, currentToday)
        ? previousToday
        : currentToday,
    );
  }, []);

  useEffect(() => {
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

  // T-04: an animated "back to today" scroll is in flight. While it is, the
  // selected-date effect must not snap the strip straight to today's week —
  // the momentum commit lands the week change and only then selects today.
  const goToTodayPendingRef = useRef(false);

  useEffect(() => {
    const previousSelectedDate = lastSelectedDateRef.current;
    const currentSelectedDate = normalizeDate(selectedDate);

    lastSelectedDateRef.current = currentSelectedDate;

    if (goToTodayPendingRef.current) {
      return;
    }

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
  /* Pager State & Transitions                                                */
  /* ------------------------------------------------------------------------ */

  const listRef = useRef<FlatList<WeekPage>>(null);

  const [width, setWidth] = useState(0);

  /**
   * Transition state management:
   * - `isTransitioningRef`: Atomic lock preventing duplicate concurrent actions.
   * - `isTransitioning`: Reactive state for UI props without accessing refs during render.
   * - `isCommittingRef`: Prevents trailing/duplicate momentum events from double-advancing the week.
   */
  const [isTransitioning, setIsTransitioning] = useState(false);
  const isTransitioningRef = useRef(false);
  const isCommittingRef = useRef(false);
  const transitionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousWidthRef = useRef(0);

  const clearTransitionLock = useCallback(() => {
    if (transitionTimeoutRef.current) {
      clearTimeout(transitionTimeoutRef.current);
      transitionTimeoutRef.current = null;
    }
    isTransitioningRef.current = false;
    setIsTransitioning(false);
  }, []);

  const setTransitionLock = useCallback(() => {
    if (transitionTimeoutRef.current) {
      clearTimeout(transitionTimeoutRef.current);
    }
    isTransitioningRef.current = true;
    setIsTransitioning(true);

    // Watchdog failsafe: automatically clears transition lock if platform drops momentum
    transitionTimeoutRef.current = setTimeout(() => {
      isCommittingRef.current = false;
      goToTodayPendingRef.current = false;
      clearTransitionLock();
    }, TRANSITION_WATCHDOG_TIMEOUT);
  }, [clearTransitionLock]);

  useEffect(() => {
    return () => {
      if (transitionTimeoutRef.current) {
        clearTimeout(transitionTimeoutRef.current);
      }
    };
  }, []);

  /**
   * The pager always contains 3 virtual pages:
   * [ Previous Week (-7 days), Current Week (0), Next Week (+7 days) ]
   * At rest, the pager is always positioned at index 1 (CENTRE_PAGE).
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
  /* Layout & Center Pager Reset                                              */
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
   * When viewingWeekStart changes (after a committed page swipe or arrow tap)
   * or when width changes, reset the FlatList instantly (non-animated) to the
   * center page (offset = width * 1) and release transition lock.
   */
  useEffect(() => {
    if (width <= 0 || !listRef.current) {
      return;
    }

    previousWidthRef.current = width;

    listRef.current.scrollToOffset({
      offset: width * CENTRE_PAGE,
      animated: false,
    });

    isCommittingRef.current = false;
    clearTransitionLock();
  }, [viewingWeekStart, width, clearTransitionLock]);

  /* ------------------------------------------------------------------------ */
  /* Navigation Actions                                                       */
  /* ------------------------------------------------------------------------ */

  /**
   * Programmatic arrow navigation:
   * Scrolls to offset 0 (previous week) or width * 2 (next week) with animation.
   */
  const navigateWeek = useCallback(
    (direction: -1 | 1) => {
      if (isTransitioningRef.current || isCommittingRef.current) {
        return;
      }

      if (width <= 0 || !listRef.current) {
        setViewingWeekStart((previousWeek) =>
          addDays(
            previousWeek,
            direction * DAYS_IN_WEEK,
          ),
        );
        return;
      }

      setTransitionLock();

      const targetOffset = direction < 0 ? 0 : width * 2;

      listRef.current.scrollToOffset({
        offset: targetOffset,
        animated: true,
      });
    },
    [width, setTransitionLock],
  );

  const goPrevWeek = useCallback(() => {
    navigateWeek(-1);
  }, [navigateWeek]);

  const goNextWeek = useCallback(() => {
    navigateWeek(1);
  }, [navigateWeek]);

  /**
   * Unified momentum handler:
   * Handles both swipe gestures and programmatic arrow navigation.
   * Guarantees EXACTLY ONE week delta (±7 days) per gesture.
   */
  const handleMomentumEnd = useCallback(
    (
      event: NativeSyntheticEvent<NativeScrollEvent>,
    ) => {
      if (width <= 0) {
        clearTransitionLock();
        return;
      }

      // If already committing a week transition, drop duplicate/residual momentum events
      if (isCommittingRef.current) {
        return;
      }

      const offsetX = event.nativeEvent.contentOffset.x;
      const rawPage = offsetX / width;
      const page = Math.max(
        0,
        Math.min(
          WEEKS_IN_PAGER - 1,
          Math.round(rawPage),
        ),
      );

      // Page 0: Exactly 1 week backward (-7 days)
      if (page === 0) {
        isCommittingRef.current = true;
        setViewingWeekStart((previousWeek) =>
          addDays(previousWeek, -DAYS_IN_WEEK),
        );
        if (goToTodayPendingRef.current) {
          goToTodayPendingRef.current = false;
          onGoToToday();
        }
        return;
      }

      // Page 2: Exactly 1 week forward (+7 days)
      if (page === 2) {
        isCommittingRef.current = true;
        setViewingWeekStart((previousWeek) =>
          addDays(previousWeek, DAYS_IN_WEEK),
        );
        if (goToTodayPendingRef.current) {
          goToTodayPendingRef.current = false;
          onGoToToday();
        }
        return;
      }

      // Page 1: User settled back on the current center week without changing
      goToTodayPendingRef.current = false;
      clearTransitionLock();
    },
    [width, clearTransitionLock, onGoToToday],
  );

  const handleScrollBeginDrag = useCallback(() => {
    // No-op or lock clearing if needed
  }, []);

  /* ------------------------------------------------------------------------ */
  /* Today Navigation                                                         */
  /* ------------------------------------------------------------------------ */

  const isToday = sameDay(selectedDate, today);

  const isViewingCurrentWeek = sameWeek(
    viewingWeekStart,
    today,
  );

  const shouldShowTodayButton =
    !isToday || !isViewingCurrentWeek;

  const handleGoToToday = useCallback(() => {
    try {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    } catch {
      // fallback
    }

    const todayWeekStart = startOfWeek(today);
    const weekDiff = Math.round(
      (todayWeekStart.getTime() - viewingWeekStart.getTime()) /
        (DAYS_IN_WEEK * 24 * 60 * 60 * 1000),
    );

    // T-04: when today's week is one pager page away, ride the carousel
    // there with the same eased scroll the arrows use; the momentum commit
    // then selects today (see handleMomentumEnd). Weeks further away are not
    // on a pager page, so the strip moves directly (still LayoutAnimated).
    if (
      (weekDiff === -1 || weekDiff === 1) &&
      width > 0 &&
      listRef.current &&
      !isTransitioningRef.current &&
      !isCommittingRef.current
    ) {
      setTransitionLock();
      goToTodayPendingRef.current = true;
      listRef.current.scrollToOffset({
        offset: weekDiff < 0 ? 0 : width * 2,
        animated: true,
      });
      return;
    }

    goToTodayPendingRef.current = false;
    setViewingWeekStart(todayWeekStart);
    clearTransitionLock();
    isCommittingRef.current = false;

    onGoToToday();
  }, [
    today,
    viewingWeekStart,
    width,
    onGoToToday,
    clearTransitionLock,
    setTransitionLock,
  ]);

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
              // T-03: selection morphs with the standard easing (200–300ms
              // window) instead of snapping between day states.
              try {
                LayoutAnimation.configureNext(
                  LayoutAnimation.create(
                    250,
                    LayoutAnimation.Types.easeInEaseOut,
                    LayoutAnimation.Properties.opacity,
                  ),
                );
              } catch {
                // LayoutAnimation is best-effort (unsupported in some test envs).
              }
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
                {/* Day Name Badge: expanded to match date circle width */}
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

                {/* Day Number Box: perfect circular container */}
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
                    style={[
                      styles.dayNumberText,
                      isSelected && styles.dayNumberTextSelected,
                      isDateToday && !isSelected && styles.dayNumberTextToday,
                    ]}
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
      {/* Date Header with Chevrons */}

      <View style={styles.headerRow}>
          <Pressable
            onPress={goNextWeek}
            style={({ pressed }) => [
              styles.headerArrow,
              pressed && {
                opacity: theme.motion.pressed.opacity,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="هفته بعد"
            accessibilityState={{
              disabled: isTransitioning,
            }}
            testID="today-week-next"
            hitSlop={6}
          >
            <AppIcon
              name="ChevronRight"
              size={18}
              color={theme.colors.text.secondary}
            />
          </Pressable>

          <AppText
            variant="headingSm"
            weight="bold"
            align="center"
            accessibilityRole="header"
            testID="today-date-label"
            style={styles.headerDateText}
          >
            {dateLabel}
          </AppText>

          <Pressable
            onPress={goPrevWeek}
            style={({ pressed }) => [
              styles.headerArrow,
              pressed && {
                opacity: theme.motion.pressed.opacity,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="هفته قبل"
            accessibilityState={{
              disabled: isTransitioning,
            }}
            testID="today-week-prev"
            hitSlop={6}
          >
            <AppIcon
              name="ChevronLeft"
              size={18}
              color={theme.colors.text.secondary}
            />
          </Pressable>
      </View>

      {/* Week Strip */}

      <View style={styles.stripRow}>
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
            // T-01: first paint opens on the centre page (the week containing
            // the selected/today date), never on a neighbouring week.
            initialScrollIndex={CENTRE_PAGE}
            // T-06: exactly one week per swipe at the native level — the snap
            // interval is one page wide, so a fast flick cannot skip a week.
            snapToInterval={width > 0 ? width : undefined}
            snapToAlignment="start"
            disableIntervalMomentum={true}
            bounces={false}
            overScrollMode="never"
            showsHorizontalScrollIndicator={false}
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
      </View>

      {/* Return to Today — Styled Pill Button */}

      {shouldShowTodayButton ? (
        <View style={styles.footer}>
          <Pressable
            onPress={handleGoToToday}
            accessibilityRole="button"
            accessibilityLabel="رفتن به امروز"
            testID="today-week-return"
            style={({ pressed }) => [
              styles.todayPillBtn,
              pressed && styles.todayButtonPressed,
            ]}
          >
            <AppIcon
              name="CalendarDays"
              size={15}
              color={theme.colors.action.primary}
            />
            <AppText
              variant="bodyMd"
              weight="bold"
              numberOfLines={1}
              style={styles.todayPillLabel}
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
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.md,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius["2xl"],
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      gap: theme.spacing.sm,
      ...theme.shadows.xs,
    },

    // T-05: prev/next arrows anchored to the far left/right edges of the
    // component; the date label sits centered (flex: 1) between them.
    headerRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      width: "100%",
      paddingBottom: 2,
    },

    headerArrow: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },

    headerDateText: {
      flex: 1,
      textAlign: "center",
      color: theme.colors.text.primary,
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
      backgroundColor: "transparent",
    },

    dayPressed: {
      opacity: 0.7,
    },

    dayNameBadge: {
      width: 38,
      paddingHorizontal: 4,
      paddingVertical: 3,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 4,
    },

    dayNameBadgeSelected: {
      backgroundColor: "rgba(23, 74, 70, 0.08)",
    },

    dayName: {
      fontSize: 12,
      textAlign: "center",
    },

    dayNumberBox: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
    },

    // T-02: clean filled circle — no shadow, no square behind it. Today
    // (unselected) keeps its ring (dayNumberBoxToday), so the two states
    // stay distinct without any elevation.
    dayNumberBoxSelected: {
      backgroundColor:
        theme.colors.action.primary,
      borderRadius: 19,
    },

    dayNumberBoxToday: {
      borderWidth: 1.5,
      borderColor:
        theme.colors.action.primary,
      borderRadius: 19,
    },

    dayNumberText: {
      fontSize: 15,
      lineHeight: 20,
      textAlign: "center",
      includeFontPadding: false,
    },

    dayNumberTextSelected: {
      color: "#FFFFFF",
      fontWeight: "bold",
    },

    dayNumberTextToday: {
      color: theme.colors.action.primary,
      fontWeight: "bold",
    },

    footer: {
      alignItems: "center",
      justifyContent: "center",
      paddingTop: 6,
      paddingBottom: 4,
    },

    todayPillBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 7,
      paddingHorizontal: 18,
      borderRadius: 20,
      backgroundColor: "rgba(23, 74, 70, 0.08)",
      borderWidth: 1,
      borderColor: "rgba(23, 74, 70, 0.12)",
      alignSelf: "center",
    },

    todayButtonPressed: {
      opacity: 0.7,
      transform: [{ scale: 0.96 }],
    },

    todayPillLabel: {
      fontSize: 14,
      color: theme.colors.action.primary,
      fontWeight: "700",
      textDecorationLine: "none",
      textAlign: "center",
    },
  });
