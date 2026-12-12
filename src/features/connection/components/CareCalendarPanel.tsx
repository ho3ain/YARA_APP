/**
 * CareCalendarPanel — Shared care monthly & weekly Jalali calendar with world-class UX.
 *
 * Refinements:
 *  1. Top Export Button with primary design system color and white text on the right side (outside calendar header).
 *  2. Semantic horizontal indicator bars (خطوط رنگی معنایی) under each day's date (green = 100% complete, red = overdue, blue = pending, dual-bar = mixed).
 *  3. Increased top and bottom margins on the calendar grid first and last rows.
 *  4. Taller, more comfortable minimize/expand toggle button with minHeight: 48 and increased padding.
 *  5. Ultra-smooth delayed eased transition when toggling between weekly and monthly view.
 *  6. Generous spacing (gap) between task cards.
 */

import React, { useMemo, useState } from "react";
import {
  LayoutAnimation,
  Platform,
  Pressable,
  StyleSheet,
  UIManager,
  View,
} from "react-native";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { DirectionalReveal } from "@/src/components/motion/DirectionalReveal";
import { RotatingChevron } from "@/src/components/motion/RotatingChevron";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { reminderApi } from "@/src/lib/api/endpoints/reminder";
import { careTasksApi, type CareTask } from "@/src/lib/api/endpoints/careTasks";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { useCareTasks } from "../hooks/useCareTasks";
import { useConnections } from "../hooks/useConnections";
import { useCompanionCustomizationStore } from "../state/useCompanionCustomizationStore";
import { useAccountStore } from "@/src/app/state/accountStore";
import { haptics } from "@/src/lib/haptics";
import { celebrate } from "@/src/lib/celebration";
import Toast from "react-native-toast-message";
import {
  buildJalaliMonthGrid,
  calendarDateToIsoDate,
  getJalaliMonthLabel,
  getJalaliMonthLength,
  getJalaliWeekdayLabel,
  getTodayJalaliDate,
  isSameJalaliDate,
  toJalaali,
} from "@/src/shared/calendar/jalaliDate";
import { CalendarDateValue } from "@/src/shared/calendar/calendar.types";
import { toPersianDigits } from "@/src/utils/digits";

import {
  CareCalendarFilterBar,
  type CalendarFilterType,
  type FilterCountMap,
} from "./CareCalendarFilterBar";
import { CareCalendarNextUpCard } from "./CareCalendarNextUpCard";
import { CareCalendarDailyCelebrationCard } from "./CareCalendarDailyCelebrationCard";
import { CareCalendarItemCard } from "./CareCalendarItemCard";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const WEEKDAYS = [
  { key: "sat", label: "ش", full: "شنبه", isWeekend: false },
  { key: "sun", label: "ی", full: "یکشنبه", isWeekend: false },
  { key: "mon", label: "د", full: "دوشنبه", isWeekend: false },
  { key: "tue", label: "س", full: "سه‌شنبه", isWeekend: false },
  { key: "wed", label: "چ", full: "چهارشنبه", isWeekend: false },
  { key: "thu", label: "پ", full: "پنج‌شنبه", isWeekend: false },
  { key: "fri", label: "ج", full: "جمعه", isWeekend: true },
];

export interface UnifiedCalendarItem {
  id: string;
  rawId: string;
  type: "task" | "reminder";
  title: string;
  description?: string | null;
  timeLabel: string;
  timeSortKey: string;
  assigneeLabel: string;
  isAssignedToMe: boolean;
  statusLabel: string;
  statusBg: string;
  statusFg: string;
  priorityLabel?: string;
  priorityBg?: string;
  priorityFg?: string;
  needsConfirmation?: boolean;
  categoryIcon: IconName;
  isOverdue?: boolean;
  isCompleted?: boolean;
}

export type DayAdherenceStatus = "none" | "completed" | "overdue" | "pending" | "mixed";

export interface DayHeatmapInfo {
  total: number;
  completed: number;
  overdue: number;
  pending: number;
  status: DayAdherenceStatus;
}

function jalaliKey(jy: number, jm: number, jd: number): string {
  return `${jy}-${String(jm).padStart(2, "0")}-${String(jd).padStart(2, "0")}`;
}

function isoToJalaliKey(isoString: string): string {
  const d = new Date(isoString);
  const j = toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return jalaliKey(j.jy, j.jm, j.jd);
}

function formatTimeFa(isoString: string | null): string {
  if (!isoString) return "در طول روز";
  const d = new Date(isoString);
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return toPersianDigits(`${hours}:${minutes}`);
}

function isTaskOverdue(task: CareTask): boolean {
  return (
    !!task.due_at &&
    task.status !== "completed" &&
    task.status !== "cancelled" &&
    new Date(task.due_at).getTime() < Date.now()
  );
}

export function CareCalendarPanel({ patientId }: { patientId: string }) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const queryClient = useQueryClient();

  const todayJalali = useMemo(() => getTodayJalaliDate(), []);
  const [visibleYear, setVisibleYear] = useState(todayJalali.year);
  const [visibleMonth, setVisibleMonth] = useState(todayJalali.month);
  const [selectedDate, setSelectedDate] = useState<CalendarDateValue>(todayJalali);
  const [isWeeklyMode, setIsWeeklyMode] = useState(false);
  const [activeFilter, setActiveFilter] = useState<CalendarFilterType>("all");

  // Local optimistic completions set (id -> boolean)
  const [optimisticCompletedIds, setOptimisticCompletedIds] = useState<Record<string, boolean>>({});
  const [optimisticConfirmedIds, setOptimisticConfirmedIds] = useState<Record<string, boolean>>({});

  // Animation directional states
  const [revealDirection, setRevealDirection] = useState<"next" | "prev">("next");
  const [monthDirection, setMonthDirection] = useState<"next" | "prev">("next");

  const selfPatient = useAccountStore((s) => s.selfPatient);
  const connectionsQuery = useConnections();
  const connections = connectionsQuery.data?.items ?? [];
  const customizationStore = useCompanionCustomizationStore();

  // Navigation handlers
  const handlePrev = () => {
    haptics.selection();
    setMonthDirection("prev");
    if (visibleMonth === 1) {
      setVisibleYear((y) => y - 1);
      setVisibleMonth(12);
    } else {
      setVisibleMonth((m) => m - 1);
    }
  };

  const handleNext = () => {
    haptics.selection();
    setMonthDirection("next");
    if (visibleMonth === 12) {
      setVisibleYear((y) => y + 1);
      setVisibleMonth(1);
    } else {
      setVisibleMonth((m) => m + 1);
    }
  };

  const handleGoToToday = () => {
    haptics.selection();
    setMonthDirection("prev");
    setVisibleYear(todayJalali.year);
    setVisibleMonth(todayJalali.month);
    setSelectedDate(todayJalali);
  };

  const handleExportDoctorReport = () => {
    haptics.selection();
    Toast.show({
      type: "info",
      text1: "گزارش پزشک",
      text2: "قابلیت دریافت گزارش استاندارد و خروجی PDF پزشک در گام بعدی فعال می‌شود.",
    });
  };

  const handleToggleWeeklyMode = () => {
    haptics.selection();
    try {
      LayoutAnimation.configureNext({
        duration: 320,
        create: {
          type: LayoutAnimation.Types.easeInEaseOut,
          property: LayoutAnimation.Properties.opacity,
        },
        update: {
          type: LayoutAnimation.Types.easeInEaseOut,
        },
        delete: {
          type: LayoutAnimation.Types.easeInEaseOut,
          property: LayoutAnimation.Properties.opacity,
        },
      });
    } catch {
      // safe fallback
    }
    setIsWeeklyMode((prev) => !prev);
  };

  const handleSelectDate = (cellDate: CalendarDateValue) => {
    const curKey = jalaliKey(selectedDate.year, selectedDate.month, selectedDate.day);
    const newKey = jalaliKey(cellDate.year, cellDate.month, cellDate.day);
    if (curKey !== newKey) {
      haptics.selection();
      setRevealDirection(newKey > curKey ? "next" : "prev");
      setSelectedDate(cellDate);
      setActiveFilter("all");
    }
  };

  const isCurrentMonthVisible =
    visibleYear === todayJalali.year && visibleMonth === todayJalali.month;

  // Full Month grid (42 cells)
  const allMonthCells = useMemo(() => {
    return buildJalaliMonthGrid(visibleYear, visibleMonth, selectedDate);
  }, [visibleYear, visibleMonth, selectedDate]);

  // Selected row index for weekly mode
  const selectedCellIndex = useMemo(() => {
    return allMonthCells.findIndex(
      (c) => c.isCurrentMonth && c.day === selectedDate.day,
    );
  }, [allMonthCells, selectedDate.day]);

  const selectedRowIndex = useMemo(() => {
    if (selectedCellIndex < 0) return 0;
    return Math.floor(selectedCellIndex / 7);
  }, [selectedCellIndex]);

  // Cells to display based on weekly vs monthly mode
  const displayCells = useMemo(() => {
    if (isWeeklyMode) {
      const start = selectedRowIndex * 7;
      return allMonthCells.slice(start, start + 7);
    }
    const trimmed = [...allMonthCells];
    while (trimmed.length > 28 && trimmed.slice(-7).every((c) => !c.isCurrentMonth || c.day === 0)) {
      trimmed.splice(-7, 7);
    }
    return trimmed;
  }, [isWeeklyMode, selectedRowIndex, allMonthCells]);

  // Compute date range for server occurrences query
  const queryRange = useMemo(() => {
    const daysInMonth = getJalaliMonthLength(visibleYear, visibleMonth);
    const startIso = calendarDateToIsoDate({
      year: visibleYear,
      month: visibleMonth,
      day: 1,
      calendarType: "jalali",
    });
    const endIso = calendarDateToIsoDate({
      year: visibleYear,
      month: visibleMonth,
      day: daysInMonth,
      calendarType: "jalali",
    });

    const fromDate = new Date(`${startIso}T00:00:00Z`);
    fromDate.setDate(fromDate.getDate() - 2);

    const toDate = new Date(`${endIso}T23:59:59Z`);
    toDate.setDate(toDate.getDate() + 2);

    return {
      from: fromDate.toISOString(),
      to: toDate.toISOString(),
    };
  }, [visibleYear, visibleMonth]);

  const occurrencesQuery = useQuery({
    queryKey: ["care-calendar", "occurrences", patientId, queryRange.from, queryRange.to],
    queryFn: () => reminderApi.getOccurrenceRange(queryRange.from, queryRange.to, patientId),
    retry: false,
    staleTime: 30_000,
  });

  const tasksQuery = useCareTasks(
    { patient_id: patientId, limit: 150 },
    Boolean(patientId && patientId !== "undefined"),
  );

  const rawOccurrences = occurrencesQuery.data ?? [];
  const rawTasks = tasksQuery.data?.items ?? [];

  // Helper to resolve friendly performer/assignee name
  const resolveAssignee = (userId: string | undefined): { name: string; isMe: boolean } => {
    if (!userId || userId === patientId || userId === selfPatient?.patient_id) {
      const name = selfPatient?.first_name ? `${selfPatient.first_name} (من)` : "من (بیمار)";
      return { name, isMe: true };
    }
    const conn = connections.find(
      (c) =>
        c.id === userId ||
        c.target_person_id === userId ||
        c.requester_person_id === userId ||
        c.acceptor_person_id === userId,
    );
    if (conn) {
      const alias = customizationStore.getAlias(
        conn.id,
        conn.counterparty_display_name?.trim() || "همراه",
      );
      return { name: `${alias} (همراه)`, isMe: false };
    }
    return { name: "همراه مراقبت", isMe: false };
  };

  // Map occurrences and tasks by Jalali date key
  const itemsByJalaliKey = useMemo(() => {
    const map = new Map<string, UnifiedCalendarItem[]>();

    // 1. Process tasks
    for (const task of rawTasks) {
      if (!task.due_at) continue;
      const key = isoToJalaliKey(task.due_at);
      const overdue = isTaskOverdue(task);
      const isOptimisticDone = optimisticCompletedIds[`task-${task.id}`] ?? false;
      const isOptimisticConfirmed = optimisticConfirmedIds[`task-${task.id}`] ?? false;
      const effectivelyCompleted = task.status === "completed" || isOptimisticDone;

      let statusLabel = "در انتظار";
      let statusBg = theme.colors.status.warningSoft;
      let statusFg = theme.colors.status.warning;

      if (effectivelyCompleted) {
        statusLabel = "انجام‌شده";
        statusBg = theme.colors.status.successSoft;
        statusFg = theme.colors.status.success;
      } else if (overdue) {
        statusLabel = "گذشته از موعد";
        statusBg = theme.colors.status.errorSoft;
        statusFg = theme.colors.status.error;
      } else if (task.status === "in_progress") {
        statusLabel = "در حال انجام";
        statusBg = theme.colors.status.infoSoft;
        statusFg = theme.colors.status.infoText;
      } else if (task.status === "cancelled") {
        statusLabel = "لغوشده";
        statusBg = theme.colors.background.secondary;
        statusFg = theme.colors.text.secondary;
      }

      let priorityLabel: string | undefined;
      let priorityBg: string | undefined;
      let priorityFg: string | undefined;

      if (task.priority === "urgent") {
        priorityLabel = "فوری";
        priorityBg = theme.colors.status.errorSoft;
        priorityFg = theme.colors.status.error;
      } else if (task.priority === "high") {
        priorityLabel = "مهم";
        priorityBg = theme.colors.status.warningSoft;
        priorityFg = theme.colors.status.warning;
      }

      const assigneeInfo = resolveAssignee(task.assigned_to_user_id || task.created_by_user_id);

      const item: UnifiedCalendarItem = {
        id: `task-${task.id}`,
        rawId: task.id,
        type: "task",
        title: task.title,
        description: task.description,
        timeLabel: formatTimeFa(task.due_at),
        timeSortKey: new Date(task.due_at).toTimeString().slice(0, 5),
        assigneeLabel: assigneeInfo.name,
        isAssignedToMe: assigneeInfo.isMe,
        statusLabel,
        statusBg,
        statusFg,
        priorityLabel,
        priorityBg,
        priorityFg,
        needsConfirmation:
          task.patient_confirmation_required &&
          task.patient_confirmation_status === "requested" &&
          !isOptimisticConfirmed,
        categoryIcon: "ClipboardList",
        isOverdue: overdue && !effectivelyCompleted,
        isCompleted: effectivelyCompleted,
      };

      const existing = map.get(key) ?? [];
      existing.push(item);
      map.set(key, existing);
    }

    // 2. Process reminder occurrences
    for (const occ of rawOccurrences) {
      if (!occ.due_at) continue;
      const key = isoToJalaliKey(occ.due_at);
      const isOptimisticDone = optimisticCompletedIds[`occ-${occ.occurrence_id}`] ?? false;
      const effectivelyCompleted = occ.status === "COMPLETED" || isOptimisticDone;

      let statusLabel = "در پیش";
      let statusBg = theme.colors.status.warningSoft;
      let statusFg = theme.colors.status.warning;

      if (effectivelyCompleted) {
        statusLabel = "انجام‌شده";
        statusBg = theme.colors.status.successSoft;
        statusFg = theme.colors.status.success;
      } else if (occ.status === "SKIPPED") {
        statusLabel = "ردشده";
        statusBg = theme.colors.background.secondary;
        statusFg = theme.colors.text.secondary;
      } else if (occ.status === "MISSED") {
        statusLabel = "از دست رفته";
        statusBg = theme.colors.status.errorSoft;
        statusFg = theme.colors.status.error;
      }

      const item: UnifiedCalendarItem = {
        id: `occ-${occ.occurrence_id}`,
        rawId: occ.occurrence_id,
        type: "reminder",
        title:
          occ.reminder?.title ||
          occ.reminder?.medication_name ||
          (occ.override_dose ? `مصرف دارو (${occ.override_dose})` : "یادآور مصرف دارو"),
        description: occ.note || undefined,
        timeLabel: formatTimeFa(occ.due_at),
        timeSortKey: new Date(occ.due_at).toTimeString().slice(0, 5),
        assigneeLabel: selfPatient?.first_name ? `${selfPatient.first_name} (من)` : "من (بیمار)",
        isAssignedToMe: true,
        statusLabel,
        statusBg,
        statusFg,
        categoryIcon: "Pill",
        isOverdue: occ.status === "MISSED",
        isCompleted: effectivelyCompleted,
      };

      const existing = map.get(key) ?? [];
      existing.push(item);
      map.set(key, existing);
    }

    // Sort items for each day chronologically by time
    for (const [, list] of map.entries()) {
      list.sort((a, b) => a.timeSortKey.localeCompare(b.timeSortKey));
    }

    return map;
  }, [
    rawTasks,
    rawOccurrences,
    patientId,
    selfPatient,
    connections,
    customizationStore,
    theme,
    optimisticCompletedIds,
    optimisticConfirmedIds,
  ]);

  // Compute Heatmap and Adherence status per day
  const heatmapByJalaliKey = useMemo(() => {
    const map = new Map<string, DayHeatmapInfo>();

    for (const [k, items] of itemsByJalaliKey.entries()) {
      const total = items.length;
      const completed = items.filter((i) => i.isCompleted).length;
      const overdue = items.filter((i) => i.isOverdue).length;
      const pending = total - completed - overdue;

      let status: DayAdherenceStatus = "pending";
      if (total === 0) {
        status = "none";
      } else if (completed === total) {
        status = "completed";
      } else if (overdue > 0) {
        status = "overdue";
      } else if (completed > 0 && completed < total) {
        status = "mixed";
      }

      map.set(k, { total, completed, overdue, pending, status });
    }

    return map;
  }, [itemsByJalaliKey]);

  // Selected day items
  const selectedKey = jalaliKey(selectedDate.year, selectedDate.month, selectedDate.day);
  const selectedDayItems = useMemo(
    () => itemsByJalaliKey.get(selectedKey) ?? [],
    [itemsByJalaliKey, selectedKey],
  );

  // Filter counts
  const filterCounts: FilterCountMap = useMemo(() => {
    return {
      all: selectedDayItems.length,
      medications: selectedDayItems.filter((i) => i.type === "reminder").length,
      tasks: selectedDayItems.filter((i) => i.type === "task").length,
      my_tasks: selectedDayItems.filter((i) => i.isAssignedToMe).length,
      companion_tasks: selectedDayItems.filter((i) => !i.isAssignedToMe).length,
      overdue: selectedDayItems.filter((i) => i.isOverdue).length,
      completed: selectedDayItems.filter((i) => i.isCompleted).length,
    };
  }, [selectedDayItems]);

  // Filtered items based on active chip
  const filteredDayItems = useMemo(() => {
    switch (activeFilter) {
      case "medications":
        return selectedDayItems.filter((i) => i.type === "reminder");
      case "tasks":
        return selectedDayItems.filter((i) => i.type === "task");
      case "my_tasks":
        return selectedDayItems.filter((i) => i.isAssignedToMe);
      case "companion_tasks":
        return selectedDayItems.filter((i) => !i.isAssignedToMe);
      case "overdue":
        return selectedDayItems.filter((i) => i.isOverdue);
      case "completed":
        return selectedDayItems.filter((i) => i.isCompleted);
      case "all":
      default:
        return selectedDayItems;
    }
  }, [selectedDayItems, activeFilter]);

  // Nearest upcoming item for "Next Up" Banner
  const nextUpItem = useMemo(() => {
    return selectedDayItems.find((i) => !i.isCompleted);
  }, [selectedDayItems]);

  // Is day 100% completed
  const isDay100PercentCompleted =
    selectedDayItems.length > 0 && selectedDayItems.every((i) => i.isCompleted);

  // Optimistic handlers
  const handleToggleComplete = async (item: UnifiedCalendarItem) => {
    const newStatus = !item.isCompleted;
    setOptimisticCompletedIds((prev) => ({
      ...prev,
      [item.id]: newStatus,
    }));

    if (newStatus) {
      celebrate("occurrenceCompleted");
      Toast.show({
        type: "success",
        text1: "ثبت با موفقیت انجام شد",
        text2: `«${item.title}» به عنوان انجام‌شده علامت خورد.`,
      });
    } else {
      haptics.selection();
    }

    try {
      if (item.type === "task") {
        if (newStatus) {
          await careTasksApi.complete(item.rawId);
        }
      } else if (item.type === "reminder") {
        if (newStatus) {
          await reminderApi.completeOccurrence(item.rawId);
        }
      }
      queryClient.invalidateQueries({ queryKey: ["care-calendar"] });
      queryClient.invalidateQueries({ queryKey: ["care-tasks"] });
    } catch {
      // Revert on failure
      setOptimisticCompletedIds((prev) => ({
        ...prev,
        [item.id]: !newStatus,
      }));
    }
  };

  const handleConfirmTask = async (item: UnifiedCalendarItem) => {
    haptics.success();
    setOptimisticConfirmedIds((prev) => ({
      ...prev,
      [item.id]: true,
    }));
    Toast.show({
      type: "success",
      text1: "تأیید بیمار ثبت شد",
      text2: `انجام وظیفه «${item.title}» توسط شما تأیید گردید.`,
    });

    try {
      await careTasksApi.confirm(item.rawId);
      queryClient.invalidateQueries({ queryKey: ["care-tasks"] });
    } catch {
      setOptimisticConfirmedIds((prev) => ({
        ...prev,
        [item.id]: false,
      }));
    }
  };

  const selectedDateLabel = useMemo(() => {
    const weekday = getJalaliWeekdayLabel(
      selectedDate.year,
      selectedDate.month,
      selectedDate.day,
    );
    const month = getJalaliMonthLabel(selectedDate.month);
    return `${weekday} ${toPersianDigits(selectedDate.day)} ${month} ${toPersianDigits(selectedDate.year)}`;
  }, [selectedDate]);

  const isLoading = occurrencesQuery.isPending || tasksQuery.isPending;

  return (
    <View style={styles.container}>
      {/* 1. Top Export Button in Screen Header (Outside Calendar, on Right Side in RTL) */}
      <View style={styles.topActionsRow}>
        <Pressable
          onPress={handleExportDoctorReport}
          accessibilityRole="button"
          accessibilityLabel="دریافت گزارش خروجی"
          style={({ pressed }) => [
            styles.topExportButton,
            pressed && styles.topExportButtonPressed,
          ]}
        >
          <AppIcon name="FileSpreadsheet" size={16} color={theme.colors.text.inverse} />
          <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.text.inverse }}>
            دریافت گزارش خروجی
          </AppText>
        </Pressable>
      </View>

      {/* Calendar Card Container */}
      <View style={styles.calendarCard}>
        {/* 2. Header with Soft Light-Blue Tint (Clean symmetric month navigation) */}
        <View style={styles.calendarHeaderContainer}>
          <View style={styles.monthHeaderRow}>
            <Pressable
              onPress={handlePrev}
              accessibilityRole="button"
              accessibilityLabel="ماه قبلی"
              style={({ pressed }) => [styles.navButton, pressed && styles.navButtonPressed]}
            >
              <AppIcon name="ChevronRight" size={18} color={theme.colors.action.primaryDark} />
            </Pressable>

            <View style={styles.monthTitleCenter}>
              <AppText variant="headingSm" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
                {getJalaliMonthLabel(visibleMonth)} {toPersianDigits(visibleYear)}
              </AppText>
              {!isCurrentMonthVisible ? (
                <Pressable
                  onPress={handleGoToToday}
                  accessibilityRole="button"
                  accessibilityLabel="رفتن به امروز"
                  style={({ pressed }) => [
                    styles.todayChip,
                    pressed && { opacity: theme.motion.pressed.opacity },
                  ]}
                >
                  <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
                    امروز
                  </AppText>
                </Pressable>
              ) : null}
            </View>

            <Pressable
              onPress={handleNext}
              accessibilityRole="button"
              accessibilityLabel="ماه بعدی"
              style={({ pressed }) => [styles.navButton, pressed && styles.navButtonPressed]}
            >
              <AppIcon name="ChevronLeft" size={18} color={theme.colors.action.primaryDark} />
            </Pressable>
          </View>

          {/* Weekdays Header with rounded pills and compact spacing */}
          <View style={styles.weekdaysRow}>
            {WEEKDAYS.map((wd) => (
              <View
                key={wd.key}
                style={[
                  styles.weekdayPill,
                  wd.isWeekend && styles.weekdayPillWeekend,
                ]}
              >
                <AppText
                  variant="captionSm"
                  weight="bold"
                  style={{
                    color: wd.isWeekend
                      ? theme.colors.status.error
                      : theme.colors.action.primaryDark,
                  }}
                >
                  {wd.label}
                </AppText>
              </View>
            ))}
          </View>
        </View>

        {/* 3. Days Grid with Semantic Indicator Bars & Generous Top/Bottom Margins */}
        <View style={styles.gridContainer}>
          <DirectionalReveal
            key={`${visibleYear}-${visibleMonth}-${isWeeklyMode ? selectedRowIndex : "full"}`}
            direction={monthDirection}
          >
            <View style={styles.grid}>
              {displayCells.map((cell) => {
                if (!cell.isCurrentMonth || cell.day === 0) {
                  return <View key={cell.key} style={styles.emptyCell} />;
                }

                const cellDate: CalendarDateValue = {
                  year: visibleYear,
                  month: visibleMonth,
                  day: cell.day,
                  calendarType: "jalali",
                };
                const isSelected = isSameJalaliDate(cellDate, selectedDate);
                const isToday = isSameJalaliDate(cellDate, todayJalali);
                const cellKey = jalaliKey(visibleYear, visibleMonth, cell.day);
                const cellHeatmap = heatmapByJalaliKey.get(cellKey);
                const hasItems = (cellHeatmap?.total ?? 0) > 0;
                const status = cellHeatmap?.status ?? "none";

                return (
                  <Pressable
                    key={cell.key}
                    onPress={() => handleSelectDate(cellDate)}
                    accessibilityRole="button"
                    accessibilityLabel={`${cell.day} ${getJalaliMonthLabel(visibleMonth)}، ${cellHeatmap?.total ?? 0} وظیفه`}
                    accessibilityState={{ selected: isSelected }}
                    style={styles.dayCellContainer}
                  >
                    <View
                      style={[
                        styles.dayPill,
                        isSelected && styles.dayPillSelected,
                        isToday && !isSelected && styles.dayPillToday,
                      ]}
                    >
                      <AppText
                        variant="bodyMd"
                        weight={isSelected || isToday ? "bold" : "medium"}
                        style={[
                          styles.dayText,
                          isSelected && { color: theme.colors.text.inverse },
                          isToday && !isSelected && { color: theme.colors.action.primaryDark },
                        ]}
                      >
                        {toPersianDigits(cell.day)}
                      </AppText>

                      {/* Semantic Horizontal Indicator Bar(s) */}
                      {hasItems ? (
                        <View style={styles.indicatorBarRow}>
                          {status === "completed" ? (
                            <View
                              style={[
                                styles.indicatorBar,
                                {
                                  backgroundColor: isSelected
                                    ? "rgba(255, 255, 255, 0.95)"
                                    : theme.colors.status.success,
                                },
                              ]}
                            />
                          ) : status === "overdue" ? (
                            <View
                              style={[
                                styles.indicatorBar,
                                {
                                  backgroundColor: isSelected
                                    ? "rgba(255, 255, 255, 0.95)"
                                    : theme.colors.status.error,
                                },
                              ]}
                            />
                          ) : status === "mixed" ? (
                            <View style={styles.dualBarWrap}>
                              <View
                                style={[
                                  styles.indicatorBarMicro,
                                  {
                                    backgroundColor: isSelected
                                      ? "rgba(255, 255, 255, 0.95)"
                                      : theme.colors.status.success,
                                  },
                                ]}
                              />
                              <View
                                style={[
                                  styles.indicatorBarMicro,
                                  {
                                    backgroundColor: isSelected
                                      ? "rgba(255, 255, 255, 0.95)"
                                      : theme.colors.action.primary,
                                  },
                                ]}
                              />
                            </View>
                          ) : (
                            <View
                              style={[
                                styles.indicatorBar,
                                {
                                  backgroundColor: isSelected
                                    ? "rgba(255, 255, 255, 0.95)"
                                    : theme.colors.action.primary,
                                },
                              ]}
                            />
                          )}
                        </View>
                      ) : (
                        <View style={styles.indicatorBarPlaceholder} />
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </DirectionalReveal>
        </View>

        {/* 4. Full-Width 100% Minimize / Expand Toggle Button with Increased Height */}
        <Pressable
          onPress={handleToggleWeeklyMode}
          accessibilityRole="button"
          accessibilityLabel={isWeeklyMode ? "نمایش تقویم ماهانه" : "نمایش تقویم هفتگی"}
          style={({ pressed }) => [
            styles.minimizeToggleRow,
            pressed && styles.minimizeTogglePressed,
          ]}
        >
          <AppText variant="captionSm" weight="bold" color="secondary">
            {isWeeklyMode ? "مشاهده کامل ماه (تقویم ماهانه)" : "خلاصه‌سازی (تقویم هفتگی)"}
          </AppText>
          <RotatingChevron expanded={!isWeeklyMode} size={16} color={theme.colors.text.secondary} />
        </Pressable>
      </View>

      {/* 5. Selected Day Section */}
      <View style={styles.tasksSection}>
        <View style={styles.selectedDayHeader}>
          <View style={styles.selectedDayTitleRow}>
            <AppIcon name="CalendarDays" size={18} color={theme.colors.action.primaryDark} />
            <AppText variant="bodyMd" weight="bold">
              {selectedDateLabel}
            </AppText>
          </View>
          <View style={styles.countBadge}>
            <AppText variant="captionSm" weight="bold" color="primary">
              {toPersianDigits(selectedDayItems.length)} برنامه
            </AppText>
          </View>
        </View>

        {/* Smart Filter Chips Bar */}
        {selectedDayItems.length > 0 ? (
          <CareCalendarFilterBar
            activeFilter={activeFilter}
            onSelectFilter={setActiveFilter}
            counts={filterCounts}
          />
        ) : null}

        {isLoading ? (
          <View style={styles.loadingWrapper}>
            <LoadingState message="در حال دریافت اطلاعات وظایف و یادآورها…" />
          </View>
        ) : selectedDayItems.length === 0 ? (
          <View style={styles.emptyCard}>
            <AppIcon name="CalendarX" size={32} color={theme.colors.text.tertiary} />
            <AppText variant="bodyMd" color="secondary" align="center" style={{ marginTop: 8 }}>
              برای این روز وظیفه یا یادآوری ثبت نشده است.
            </AppText>
          </View>
        ) : (
          <DirectionalReveal key={selectedKey} direction={revealDirection}>
            <View style={styles.taskList}>
              {/* Daily 100% Celebration Banner */}
              {isDay100PercentCompleted ? (
                <CareCalendarDailyCelebrationCard completedCount={selectedDayItems.length} />
              ) : null}

              {/* Next Up Hero Card (if applicable and filter is all) */}
              {!isDay100PercentCompleted && nextUpItem && activeFilter === "all" ? (
                <CareCalendarNextUpCard
                  item={nextUpItem}
                  onQuickComplete={handleToggleComplete}
                />
              ) : null}

              {/* Filtered Task/Reminder Cards with Generous Spacing */}
              {filteredDayItems.length === 0 ? (
                <View style={styles.emptyFilterCard}>
                  <AppText variant="captionSm" color="secondary" align="center">
                    موردی مطابق با فیلتر انتخاب‌شده یافت نشد.
                  </AppText>
                </View>
              ) : (
                filteredDayItems.map((item) => (
                  <CareCalendarItemCard
                    key={item.id}
                    item={item}
                    onToggleComplete={handleToggleComplete}
                    onConfirmTask={handleConfirmTask}
                  />
                ))
              )}
            </View>
          </DirectionalReveal>
        )}
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      gap: theme.spacing[16],
    },
    topActionsRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-start",
      paddingHorizontal: 2,
    },
    topExportButton: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
      backgroundColor: theme.colors.action.primary,
      paddingHorizontal: theme.spacing[14],
      paddingVertical: theme.spacing[8],
      borderRadius: theme.radius.pill,
      ...theme.shadows.sm,
    },
    topExportButtonPressed: {
      opacity: theme.motion.pressed.opacity,
    },
    calendarCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      overflow: "hidden",
      ...theme.shadows.sm,
    },
    calendarHeaderContainer: {
      backgroundColor: "#EEF6FF",
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
      paddingHorizontal: theme.spacing[14],
      paddingTop: theme.spacing[14],
      paddingBottom: theme.spacing[10],
      gap: theme.spacing[10],
    },
    monthHeaderRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    monthTitleCenter: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    todayChip: {
      backgroundColor: "#DCEEFE",
      borderWidth: 1,
      borderColor: "#BAE0FD",
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
      borderRadius: theme.radius.pill,
    },
    navButton: {
      width: 34,
      height: 34,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    navButtonPressed: {
      backgroundColor: theme.colors.action.primarySoft,
    },
    weekdaysRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-around",
      gap: 2,
    },
    weekdayPill: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 5,
      borderRadius: theme.radius.md,
      backgroundColor: "rgba(255, 255, 255, 0.75)",
    },
    weekdayPillWeekend: {
      backgroundColor: "rgba(254, 226, 226, 0.6)",
    },
    gridContainer: {
      paddingHorizontal: theme.spacing[12],
      paddingTop: theme.spacing[18],
      paddingBottom: theme.spacing[18],
    },
    grid: {
      direction: "rtl",
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      rowGap: theme.spacing[8],
    },
    emptyCell: {
      width: "14.28%",
      height: 46,
    },
    dayCellContainer: {
      width: "14.28%",
      height: 46,
      alignItems: "center",
      justifyContent: "center",
    },
    dayPill: {
      width: 40,
      height: 44,
      borderRadius: theme.radius.lg,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 3,
    },
    dayPillSelected: {
      backgroundColor: theme.colors.action.primary,
      ...theme.shadows.sm,
    },
    dayPillToday: {
      borderWidth: 1.5,
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primarySoft,
    },
    dayText: {
      fontSize: 14,
      lineHeight: 18,
      textAlign: "center",
    },
    indicatorBarRow: {
      alignItems: "center",
      justifyContent: "center",
      marginTop: 3,
      height: 3,
    },
    indicatorBar: {
      width: 18,
      height: 3,
      borderRadius: theme.radius.pill,
    },
    dualBarWrap: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
    },
    indicatorBarMicro: {
      width: 8,
      height: 3,
      borderRadius: theme.radius.pill,
    },
    indicatorBarPlaceholder: {
      width: 18,
      height: 3,
      marginTop: 3,
    },
    minimizeToggleRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing[14],
      minHeight: 48,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
    },
    minimizeTogglePressed: {
      backgroundColor: theme.colors.action.primarySoft,
    },
    tasksSection: {
      gap: theme.spacing[12],
    },
    selectedDayHeader: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.xs,
    },
    selectedDayTitleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    countBadge: {
      backgroundColor: theme.colors.action.primarySoft,
      paddingHorizontal: theme.spacing[10],
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
    },
    loadingWrapper: {
      paddingVertical: theme.spacing.xl,
    },
    emptyCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing[24],
      alignItems: "center",
      justifyContent: "center",
    },
    emptyFilterCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing[16],
      alignItems: "center",
      justifyContent: "center",
    },
    taskList: {
      gap: theme.spacing[14],
    },
  });
}
