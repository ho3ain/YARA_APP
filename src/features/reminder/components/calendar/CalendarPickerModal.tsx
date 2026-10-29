import React, { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import DateTimePicker from "react-native-ui-datepicker";
import type {
  CalendarComponents,
  CalendarMonthSelectorProps,
  CalendarYearSelectorProps,
  DatePickerBaseProps,
  DateType,
} from "react-native-ui-datepicker";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Dialog } from "@/src/components/ui/Dialog";
import { resolveFontFamily } from "@/src/constants/fonts";
import { fontWeights } from "@/src/constants/typography";
import type { CalendarDateValue } from "@/src/shared/calendar/calendar.types";
import {
  getTodayJalaliDate,
  isSameJalaliDate,
} from "@/src/shared/calendar/jalaliDate";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import {
  calendarDateValueToPickerDate,
  getInitialCalendarPickerDraft,
  isValidCalendarDateValue,
  pickerDateToCalendarDateValue,
} from "./calendarPickerAdapter";
import { ensureDatepickerMidnightRepair } from "./datepickerPolyfillRepair";

// The library import above installs its `Date.prototype.toLocaleString`
// polyfill, which emits a corrupt same-day "24:00:00" at local midnight on
// h24 ICU engines and would shift every selection one day late outside
// UTC. Repair it once, before the picker can run (see
// `datepickerPolyfillRepair` for the full diagnosis and probe gating).
ensureDatepickerMidnightRepair();

type Props = {
  visible: boolean;
  value?: CalendarDateValue;
  onCancel: () => void;
  onConfirm: (date: CalendarDateValue) => void;
};

type PickerStyles = NonNullable<DatePickerBaseProps["styles"]>;

// Preferred size: (324 - 36) / 6 rows = 48pt per day row — above the 44pt
// touch-target token. On short screens the container shrinks (see the
// session) so the today/confirm rows never leave the dialog.
const PICKER_CONTAINER_HEIGHT = 324;
const PICKER_CONTAINER_MIN_HEIGHT = 252;
const PICKER_WEEKDAYS_HEIGHT = 36;
// Approximate fixed chrome around the library container: Dialog backdrop and
// padding, this body's padding, the library header, today button and footer.
const PICKER_CHROME_HEIGHT = 260;
// Dayjs weekday numbers: 0 = Sunday … 6 = Saturday. The app's Jalali week
// starts on Saturday (same convention as `shared/calendar` and the Today
// week strip).
const SATURDAY = 6;

/**
 * The app's single Jalali date picker — a project-owned wrapper around
 * `react-native-ui-datepicker` (the former hand-built grid lives in
 * `./legacy/` for rollback and is not imported anywhere).
 *
 * The public contract is unchanged from the custom implementation: callers
 * pass `visible` / `value` and receive a Jalali `CalendarDateValue` from
 * `onConfirm`; cancelling (button, backdrop or Android back, via `Dialog`)
 * emits nothing. All library configuration and all date conversion live in
 * this file and `calendarPickerAdapter` — screens never import the library.
 * A one-time repair for the library's broken midnight polyfill (which would
 * shift selections +1 day outside UTC) is applied on module load; see
 * `datepickerPolyfillRepair`.
 *
 * Jalali is selected explicitly with `calendar="jalali"`; `locale="fa"` only
 * localizes labels and `numerals="arabext"` renders Persian digits. The
 * library's time picker stays off: dates and times are separate fields with
 * separate pickers in this app, and no time-of-day crosses the adapter.
 *
 * Session semantics (mirroring `ReminderTimePickerModal`): each open mounts
 * a fresh session seeded from `value`; parent re-renders while the dialog is
 * open never reset the draft, and closing + reopening re-seeds — including
 * the range sheet's from→to flow, where the dialog stays open and the draft
 * deliberately carries over, exactly as the legacy picker behaved.
 */
export function CalendarPickerModal({ visible, value, onCancel, onConfirm }: Props) {
  return (
    <Dialog visible={visible} onClose={onCancel}>
      {visible ? (
        <CalendarPickerSession
          value={value}
          onCancel={onCancel}
          onConfirm={onConfirm}
        />
      ) : null}
    </Dialog>
  );
}

function CalendarPickerSession({
  value,
  onCancel,
  onConfirm,
}: Omit<Props, "visible">) {
  const theme = useAppTheme();
  const { height: windowHeight } = useWindowDimensions();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const pickerStyles = useMemo(() => createPickerStyles(theme), [theme]);

  const pickerContainerHeight = Math.round(
    Math.min(
      PICKER_CONTAINER_HEIGHT,
      Math.max(PICKER_CONTAINER_MIN_HEIGHT, windowHeight - PICKER_CHROME_HEIGHT),
    ),
  );

  const [draft, setDraft] = useState<CalendarDateValue | null>(() =>
    getInitialCalendarPickerDraft(value),
  );

  // Identity matters with this library: a *new* `Date` object (or a new
  // `onChange` closure) re-runs its sync effect and snaps the visible month
  // back to the selected day. The picker date is therefore memoized on the
  // draft value and the handler is stable, so month navigation survives
  // re-renders and only an actual selection moves the calendar.
  const pickerDate = useMemo(
    () => calendarDateValueToPickerDate(draft),
    [draft],
  );

  const handlePickerChange = useCallback(({ date }: { date: DateType }) => {
    const next = pickerDateToCalendarDateValue(date);
    if (!next) return;
    setDraft((prev) => (isSameJalaliDate(prev ?? undefined, next) ? prev : next));
  }, []);

  const handleToday = useCallback(() => {
    setDraft(getTodayJalaliDate());
  }, []);

  const components = useMemo<CalendarComponents>(
    () => ({
      // In the RTL Jalali layout the previous-month button sits on the right
      // and points right — the same convention as `PersianWeekCalendar`.
      IconPrev: (
        <AppIcon
          name="ChevronRight"
          size={theme.icons.md}
          color={theme.colors.text.primary}
        />
      ),
      IconNext: (
        <AppIcon
          name="ChevronLeft"
          size={theme.icons.md}
          color={theme.colors.text.primary}
        />
      ),
      MonthSelector: ({ text, isOpen, onPress }: CalendarMonthSelectorProps) => (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`انتخاب ماه — ماه فعلی ${text}`}
          accessibilityState={{ expanded: isOpen }}
          hitSlop={theme.accessibility.hitSlop}
          style={styles.selectorButton}
        >
          <AppText variant="bodyMd" weight="semibold">
            {text}
          </AppText>
        </Pressable>
      ),
      YearSelector: ({ year, yearRange, isOpen, onPress }: CalendarYearSelectorProps) => (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`انتخاب سال — سال فعلی ${year}`}
          accessibilityState={{ expanded: isOpen }}
          hitSlop={theme.accessibility.hitSlop}
          style={styles.selectorButton}
        >
          <AppText variant="bodyMd" weight="semibold">
            {isOpen ? yearRange : year}
          </AppText>
        </Pressable>
      ),
    }),
    [styles.selectorButton, theme.accessibility.hitSlop, theme.colors.text.primary, theme.icons.md],
  );

  const canConfirm = isValidCalendarDateValue(draft);

  const handleConfirm = useCallback(() => {
    if (isValidCalendarDateValue(draft)) onConfirm(draft);
  }, [draft, onConfirm]);

  return (
    <View style={styles.dialogBody}>
      <DateTimePicker
        mode="single"
        calendar="jalali"
        locale="fa"
        numerals="arabext"
        firstDayOfWeek={SATURDAY}
        timePicker={false}
        showOutsideDays={false}
        initialView="day"
        date={pickerDate}
        onChange={handlePickerChange}
        containerHeight={pickerContainerHeight}
        weekdaysHeight={PICKER_WEEKDAYS_HEIGHT}
        weekdaysFormat="min"
        monthsFormat="full"
        monthCaptionFormat="full"
        navigationPosition="around"
        styles={pickerStyles}
        components={components}
      />

      <Pressable
        style={styles.todayButton}
        onPress={handleToday}
        accessibilityRole="button"
        accessibilityLabel="بازگشت به امروز"
        hitSlop={theme.accessibility.hitSlop}
      >
        <AppText style={styles.todayText}>بازگشت به امروز</AppText>
      </Pressable>

      <View style={styles.footer}>
        <Pressable
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel="لغو"
          hitSlop={theme.accessibility.hitSlop}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <AppText color="error" style={styles.footerText}>
            لغو
          </AppText>
        </Pressable>

        <Pressable
          onPress={handleConfirm}
          disabled={!canConfirm}
          accessibilityRole="button"
          accessibilityLabel="تأیید تاریخ"
          accessibilityState={{ disabled: !canConfirm }}
          hitSlop={theme.accessibility.hitSlop}
          style={({ pressed }) => pressed && canConfirm && styles.pressed}
        >
          <AppText
            color={canConfirm ? "primary" : "disabled"}
            style={[styles.footerText, canConfirm && styles.confirmText]}
          >
            تأیید
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    dialogBody: {
      padding: theme.spacing.sm,
    },

    selectorButton: {
      minHeight: theme.accessibility.touchTarget,
      paddingHorizontal: theme.spacing.sm,
      alignItems: "center",
      justifyContent: "center",
    },

    todayButton: {
      alignSelf: "center",
      marginTop: theme.spacing.xs,
      marginBottom: theme.spacing.md,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      backgroundColor: theme.colors.background.disabled,
      borderRadius: theme.radius.md,
    },

    todayText: {
      color: theme.colors.action.primary,
      fontWeight: fontWeights.medium,
    },

    footer: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: theme.spacing.lg,
      marginTop: theme.spacing.sm,
      padding: theme.spacing.md,
    },

    footerText: {
      marginHorizontal: theme.spacing.sm,
    },

    confirmText: {
      color: theme.colors.action.primary,
      fontWeight: fontWeights.semibold,
    },

    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
  });

/**
 * Library styling, expressed only with app theme tokens (semantic colors for
 * the *app's* light/dark theme — never the library's own OS-scheme palette)
 * and the registered Vazirmatn families, so the calendar reads as part of the
 * design system in both appearances.
 */
const createPickerStyles = (theme: AppTheme): PickerStyles => {
  const label = {
    fontSize: theme.typography.label.md.fontSize,
    fontWeight: theme.typography.label.md.fontWeight,
    fontFamily: resolveFontFamily(
      "persian",
      theme.typography.label.md.fontWeight,
    ),
  };
  const labelStrong = {
    fontSize: theme.typography.label.md.fontSize,
    fontWeight: fontWeights.semibold,
    fontFamily: resolveFontFamily("persian", fontWeights.semibold),
  };
  const selectorLabel = {
    fontSize: theme.typography.body.md.fontSize,
    fontWeight: fontWeights.semibold,
    fontFamily: resolveFontFamily("persian", fontWeights.semibold),
    color: theme.colors.text.primary,
  };
  const cell = {
    borderColor: theme.colors.border.secondary,
    borderWidth: theme.borders.thin,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.background.surface,
  };

  return {
    header: { marginBottom: theme.spacing.xs },
    month_selector_label: selectorLabel,
    year_selector_label: selectorLabel,
    button_prev: {
      minWidth: theme.accessibility.touchTarget,
      minHeight: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
    },
    button_next: {
      minWidth: theme.accessibility.touchTarget,
      minHeight: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
    },

    weekday_label: {
      ...label,
      fontSize: theme.typography.label.sm.fontSize,
      color: theme.colors.text.secondary,
      textAlign: "center",
    },

    day_cell: { padding: theme.spacing.xxs },
    day: { borderRadius: theme.radius.sm },
    day_label: { ...label, color: theme.colors.text.primary },
    today: { backgroundColor: theme.colors.action.primarySoft },
    today_label: { ...labelStrong, color: theme.colors.action.primary },
    selected: { backgroundColor: theme.colors.action.primary },
    selected_label: { ...labelStrong, color: theme.colors.text.inverse },
    outside_label: { ...label, color: theme.colors.text.tertiary },
    disabled_label: { ...label, color: theme.colors.text.disabled, opacity: 0.5 },
    range_fill: { backgroundColor: theme.colors.action.primarySoft },

    month: cell,
    month_label: { ...label, color: theme.colors.text.primary },
    selected_month: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    selected_month_label: { ...labelStrong, color: theme.colors.text.inverse },

    year: cell,
    year_label: { ...label, color: theme.colors.text.primary },
    active_year: {
      backgroundColor: theme.colors.background.disabled,
      borderColor: theme.colors.action.primary,
    },
    active_year_label: { ...labelStrong, color: theme.colors.action.primary },
    selected_year: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    selected_year_label: { ...labelStrong, color: theme.colors.text.inverse },
  };
};
