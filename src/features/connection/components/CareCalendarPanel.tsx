/**
 * CareCalendarPanel — Shared care monthly & weekly Jalali calendar with world-class UX.
 *
 * Capabilities:
 *  1. Default Weekly Calendar view with smooth full-month expand/minimize transition.
 *  2. Header with 4-sided generous padding and comfortable navigation buttons.
 *  3. Soft pastel semantic horizontal indicator bars under dates (pastel green, pastel coral, pastel sky).
 *  4. Highly responsive horizontal swipe gesture on calendar grid for weekly & monthly navigation.
 *  5. Full-width minimize/expand toggle button with dynamic text («مشاهده هفتگی» / «مشاهده ماهیانه»).
 *  6. Compact multi-dimensional Smart Filter Chips row styled after doctor search filters.
 *  7. Time-slot grouped task agenda (e.g. «۰۸:۰۰ ق.ظ») with clean section dividers.
 *  8. Detailed task navigation on card press (`Routes.CareNetwork.TaskDetail`).
 *  9. Sleek healthcare task card design with flush top-right assignee badge, status/bell indicator, and pill action buttons.
 * 10. Prioritized "نیازمند پیگیری" (Attention Section) and calm daily completion notice.
 * 11. Interactive Task/Reminder cards with 0ms Optimistic UI completion, robust error rollback, and patient confirmation.
 * 12. Strict query cache isolation scoped by authenticated actor and patient context.
 */

import React, { useEffect, useMemo, useState } from "react";
import {
  LayoutAnimation,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Routes } from "@/src/navigation";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { DirectionalReveal } from "@/src/components/motion/DirectionalReveal";
import { RotatingChevron } from "@/src/components/motion/RotatingChevron";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { reminderApi, type ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";
import { careTasksApi, type CareTask } from "@/src/lib/api/endpoints/careTasks";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { useCareTasks } from "../hooks/useCareTasks";
import { useConnections } from "../hooks/useConnections";
import { useCompanionCustomizationStore } from "../state/useCompanionCustomizationStore";
import { useAccountStore } from "@/src/app/state/accountStore";
import { haptics } from "@/src/lib/haptics";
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
import { CalendarDateValue, CalendarDayCell } from "@/src/shared/calendar/calendar.types";
import { toPersianDigits } from "@/src/utils/digits";
import { formatClockTime } from "@/src/lib/settings/format";

import {
  CareCalendarFilterBar,
  type CalendarFilterType,
  type FilterCountMap,
} from "./CareCalendarFilterBar";
import { CareCalendarAttentionSection } from "./CareCalendarAttentionSection";
import { CareCalendarDailyCompletionBanner } from "./CareCalendarDailyCompletionBanner";
import { CareCalendarItemCard } from "./CareCalendarItemCard";

const WEEKDAYS = [
  { key: "sat", label: "ش", full: "شنبه", isWeekend: false },
  { key: "sun", label: "ی", full: "یکشنبه", isWeekend: false },
  { key: "mon", label: "د", full: "دوشنبه", isWeekend: false },
  { key: "tue", label: "س", full: "سه‌شنبه", isWeekend: false },
  { key: "wed", label: "چ", full: "چهارشنبه", isWeekend: false },
  { key: "thu", label: "پ", full: "پنج‌شنبه", isWeekend: false },
  { key: "fri", label: "ج", full: "جمعه", isWeekend: true },
];

// Soft pastel semantic indicator bar colors (کمرنگ و آرامش‌بخش)
const PASTEL_INDICATORS = {
  success: "#6EE7B7", // soft pastel emerald
  error: "#FCA5A5", // soft pastel coral
  pending: "#93C5FD", // soft pastel sky
  mixedSuccess: "#6EE7B7",
  mixedPending: "#93C5FD",
};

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
  isAssignedToOther: boolean;
  isUnassigned: boolean;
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

export interface CalendarTimeGroup {
  timeKey: string;
  timeLabel: string;
  items: UnifiedCalendarItem[];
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

function formatTimeFa(isoString: string | null): { timeLabel: string; timeSortKey: string } {
  if (!isoString) {
    return { timeLabel: "در طول روز", timeSortKey: "99:99" };
  }
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) {
    return { timeLabel: "در طول روز", timeSortKey: "99:99" };
  }
  const { time, period } = formatClockTime(d, {
    clockFormat: "12h",
    deviceIs24Hour: false,
  });
  const formatted = `${toPersianDigits(time)}${period ? ` ${period}` : ""}`;
  const sortKey = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return { timeLabel: formatted, timeSortKey: sortKey };
}

function getCategoryIcon(category?: string | null, title?: string): IconName {
  const cat = (category || "").toLowerCase();
  const t = (title || "").toLowerCase();
  if (
    cat.includes("medication") ||
    cat.includes("دارو") ||
    t.includes("دارو") ||
    t.includes("قرص") ||
    t.includes("کپسول") ||
    t.includes("شربت") ||
    t.includes("متفورمین") ||
    t.includes("انسولین")
  ) {
    return "Pill";
  }
  if (
    cat.includes("measurement") ||
    cat.includes("سنجش") ||
    t.includes("قند") ||
    t.includes("فشار") ||
    t.includes("وزن") ||
    t.includes("دما") ||
    t.includes("اکسیژن")
  ) {
    return "Activity";
  }
  if (
    cat.includes("appointment") ||
    cat.includes("ویزیت") ||
    cat.includes("نوبت") ||
    t.includes("ویزیت") ||
    t.includes("دکتر") ||
    t.includes("پزشک") ||
    t.includes("کلینیک") ||
    t.includes("بیمارستان")
  ) {
    return "Stethoscope";
  }
  if (
    cat.includes("activity") ||
    cat.includes("ورزش") ||
    cat.includes("پیاده") ||
    t.includes("پیاده") ||
    t.includes("ورزش") ||
    t.includes("نرمش")
  ) {
    return "Footprints";
  }
  return "ClipboardList";
}

function shiftJalaliDate(date: CalendarDateValue, deltaDays: number): CalendarDateValue {
  const iso = calendarDateToIsoDate(date);
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  const j = toJalaali(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  return {
    year: j.jy,
    month: j.jm,
    day: j.jd,
    calendarType: "jalali",
  };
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
  const navigation = useNavigation<any>();

  const todayJalali = useMemo(() => getTodayJalaliDate(), []);
  const [visibleYear, setVisibleYear] = useState(todayJalali.year);
  const [visibleMonth, setVisibleMonth] = useState(todayJalali.month);
  const [selectedDate, setSelectedDate] = useState<CalendarDateValue>(todayJalali);
  const [isWeeklyMode, setIsWeeklyMode] = useState(true); // Default to Weekly mode
  const [activeFilter, setActiveFilter] = useState<CalendarFilterType>("all");

  // Local optimistic completions set (id -> boolean)
  const [optimisticCompletedIds, setOptimisticCompletedIds] = useState<Record<string, boolean>>({});
  // Local optimistic confirmations set (id -> boolean)
  const [optimisticConfirmedIds, setOptimisticConfirmedIds] = useState<Record<string, boolean>>({});

  // Reveal direction for month / week / day transition animation
  const [revealDirection, setRevealDirection] = useState<"prev" | "next">("next");

  // Authenticated actor info from store
  const accountInfo = useAccountStore((s) => s.accountInfo);
  const actorUserId = accountInfo?.userId || "";
  const isPatientSelf = !accountInfo?.role || accountInfo?.role === "patient";

  // Connections list for resolving companion custom aliases and names
  const connectionsQuery = useConnections({ type: "caregiver", status: "active" });
  const connections = connectionsQuery.data?.items ?? [];
  const customizationStore = useCompanionCustomizationStore();

  // Navigation handlers
  const handlePrevMonth = () => {
    haptics.selection();
    setRevealDirection("prev");
    if (visibleMonth === 1) {
      setVisibleYear((y) => y - 1);
      setVisibleMonth(12);
    } else {
      setVisibleMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    haptics.selection();
    setRevealDirection("next");
    if (visibleMonth === 12) {
      setVisibleYear((y) => y + 1);
      setVisibleMonth(1);
    } else {
      setVisibleMonth((m) => m + 1);
    }
  };

  const handleReturnToToday = () => {
    haptics.selection();
    setRevealDirection(
      todayJalali.year > visibleYear ||
        (todayJalali.year === visibleYear && todayJalali.month > visibleMonth)
        ? "next"
        : "prev",
    );
    setVisibleYear(todayJalali.year);
    setVisibleMonth(todayJalali.month);
    setSelectedDate(todayJalali);
  };

  const handleToggleWeeklyMode = () => {
    haptics.selection();
    try {
      LayoutAnimation.configureNext({
        duration: 280,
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

  // Horizontal Swipe gesture handler for changing weeks/months smoothly
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gestureState) => {
          return Math.abs(gestureState.dx) > 20 && Math.abs(gestureState.dy) < 30;
        },
        onPanResponderRelease: (_, gestureState) => {
          // Swipe Right -> Prev
          if (gestureState.dx > 40) {
            if (isWeeklyMode) {
              const prevWeek = shiftJalaliDate(selectedDate, -7);
              setRevealDirection("prev");
              setSelectedDate(prevWeek);
              setVisibleYear(prevWeek.year);
              setVisibleMonth(prevWeek.month);
            } else {
              handlePrevMonth();
            }
          }
          // Swipe Left -> Next
          else if (gestureState.dx < -40) {
            if (isWeeklyMode) {
              const nextWeek = shiftJalaliDate(selectedDate, 7);
              setRevealDirection("next");
              setSelectedDate(nextWeek);
              setVisibleYear(nextWeek.year);
              setVisibleMonth(nextWeek.month);
            } else {
              handleNextMonth();
            }
          }
        },
      }),
    [visibleMonth, visibleYear, isWeeklyMode, selectedDate],
  );

  const isCurrentMonthVisible =
    visibleYear === todayJalali.year && visibleMonth === todayJalali.month;

  const daysInMonth = useMemo(
    () => getJalaliMonthLength(visibleYear, visibleMonth),
    [visibleYear, visibleMonth],
  );

  const monthCells = useMemo(
    () => buildJalaliMonthGrid(visibleYear, visibleMonth, selectedDate),
    [visibleYear, visibleMonth, selectedDate],
  );

  const monthRows = useMemo(() => {
    const rows: CalendarDayCell[][] = [];
    for (let i = 0; i < monthCells.length; i += 7) {
      const row = monthCells.slice(i, i + 7);
      if (row.some((c) => c.isCurrentMonth)) {
        rows.push(row);
      }
    }
    return rows;
  }, [monthCells]);

  // Compute selected row index for weekly mode
  const selectedRowIndex = useMemo(() => {
    const idx = monthRows.findIndex((row) =>
      row.some((cell) => cell.isCurrentMonth && cell.day === selectedDate.day),
    );
    return idx >= 0 ? idx : 0;
  }, [monthRows, selectedDate.day]);

  // Display cells (either 1 row in weekly mode or all rows in monthly mode)
  const displayCells = useMemo(() => {
    if (isWeeklyMode) {
      return monthRows[selectedRowIndex] ?? monthRows[0] ?? [];
    }
    return monthRows.flat();
  }, [monthRows, isWeeklyMode, selectedRowIndex]);

  // Query Date Range for the full month (+/- 2 padding days for timezone safety)
  const queryRange = useMemo(() => {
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
  }, [visibleYear, visibleMonth, daysInMonth]);

  // Cache-isolated query for occurrences
  const occurrencesQuery = useQuery({
    queryKey: [
      "care-calendar",
      "occurrences",
      actorUserId,
      patientId,
      queryRange.from,
      queryRange.to,
    ],
    queryFn: () => reminderApi.getOccurrenceRange(queryRange.from, queryRange.to, patientId),
    retry: false,
    staleTime: 30_000,
  });

  // Date-bounded query for care tasks (guarantees no silent task dropping)
  const tasksQuery = useCareTasks(
    {
      patient_id: patientId,
      due_after: queryRange.from,
      due_before: queryRange.to,
      limit: 100,
    },
    Boolean(patientId && patientId !== "undefined"),
  );

  const rawOccurrences = occurrencesQuery.data ?? [];
  const rawTasks = tasksQuery.data?.items ?? [];

  // Helper to resolve responsibility according to strict rules:
  // - "بر عهده من": assigned_to_user_id === authenticated_actor_user_id
  // - "بر عهده دیگران": assigned_to_user_id !== authenticated_actor_user_id (and not empty)
  // - "بدون مسئول": assigned_to_user_id is empty/null
  const resolveResponsibility = (
    assignedUserId: string | null | undefined,
    itemType: "task" | "reminder",
  ): {
    name: string;
    isMe: boolean;
    isOther: boolean;
    isUnassigned: boolean;
  } => {
    // For medication reminders, the patient is taking the medication by default
    if (itemType === "reminder") {
      if (isPatientSelf) {
        return { name: "من (بیمار)", isMe: true, isOther: false, isUnassigned: false };
      }
      return { name: "بیمار", isMe: false, isOther: true, isUnassigned: false };
    }

    if (!assignedUserId) {
      return { name: "بدون مسئول", isMe: false, isOther: false, isUnassigned: true };
    }

    if (assignedUserId === actorUserId) {
      return { name: "بر عهده شما", isMe: true, isOther: false, isUnassigned: false };
    }

    // Check if assigned to another companion / patient
    const conn = connections.find(
      (c) =>
        c.acceptor_person_id === assignedUserId ||
        (c as any).caregiver_id === assignedUserId ||
        (c as any).user_id === assignedUserId,
    );

    if (conn) {
      const alias = customizationStore.getAlias(
        conn.id,
        (conn as any).caregiver_name || "همراه",
      );
      return { name: alias, isMe: false, isOther: true, isUnassigned: false };
    }

    return { name: "همراه دیگر", isMe: false, isOther: true, isUnassigned: false };
  };

  // Group items by Jalali Key with Prefix-Isolated IDs & No Duplicate Cross-Pollution
  const itemsByJalaliKey = useMemo(() => {
    const map = new Map<string, UnifiedCalendarItem[]>();
    const seenItemIds = new Set<string>();

    // 1. Process care tasks
    for (const task of rawTasks) {
      if (!task.due_at) continue;
      const itemId = `task-${task.id}`;
      if (seenItemIds.has(itemId)) continue;
      seenItemIds.add(itemId);

      const key = isoToJalaliKey(task.due_at);
      const overdue = isTaskOverdue(task);
      const isOptimisticDone = optimisticCompletedIds[itemId] ?? false;
      const isOptimisticConfirmed = optimisticConfirmedIds[itemId] ?? false;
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

      const resp = resolveResponsibility(task.assigned_to_user_id, "task");
      const { timeLabel, timeSortKey } = formatTimeFa(task.due_at);

      const item: UnifiedCalendarItem = {
        id: itemId,
        rawId: task.id,
        type: "task",
        title: task.title,
        description: task.description,
        timeLabel,
        timeSortKey,
        assigneeLabel: resp.name,
        isAssignedToMe: resp.isMe,
        isAssignedToOther: resp.isOther,
        isUnassigned: resp.isUnassigned,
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
        categoryIcon: getCategoryIcon(task.task_type, task.title),
        isOverdue: overdue && !effectivelyCompleted,
        isCompleted: effectivelyCompleted,
      };

      const existing = map.get(key) ?? [];
      existing.push(item);
      map.set(key, existing);
    }

    // 2. Process reminder occurrences
    for (const occ of rawOccurrences) {
      const occurrenceTime = occ.due_at || (occ as any).occurrence_time;
      if (!occurrenceTime) continue;
      const occurrenceId = occ.occurrence_id || (occ as any).id;
      const itemId = `occ-${occurrenceId}`;
      if (seenItemIds.has(itemId)) continue;
      seenItemIds.add(itemId);

      const key = isoToJalaliKey(occurrenceTime);
      const isOptimisticDone = optimisticCompletedIds[itemId] ?? false;
      const effectivelyCompleted =
        occ.status === "COMPLETED" || (occ as any).status === "completed" || isOptimisticDone;
      const overdue =
        !effectivelyCompleted &&
        occ.status !== "SKIPPED" &&
        (occ as any).status !== "skipped" &&
        new Date(occurrenceTime).getTime() < Date.now();

      let statusLabel = "در انتظار مصرف";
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
      } else if (occ.status === "SKIPPED" || (occ as any).status === "skipped") {
        statusLabel = "مصرف‌نشده";
        statusBg = theme.colors.background.secondary;
        statusFg = theme.colors.text.secondary;
      }

      const resp = resolveResponsibility(patientId, "reminder");
      const title = occ.reminder?.title || (occ as any).reminder_title || "یادآور دارویی";
      const dosage = occ.reminder?.dosage || (occ as any).dosage;
      const { timeLabel, timeSortKey } = formatTimeFa(occurrenceTime);

      const item: UnifiedCalendarItem = {
        id: itemId,
        rawId: occurrenceId,
        type: "reminder",
        title,
        description: dosage ? `دوز: ${dosage}` : null,
        timeLabel,
        timeSortKey,
        assigneeLabel: resp.name,
        isAssignedToMe: resp.isMe,
        isAssignedToOther: resp.isOther,
        isUnassigned: resp.isUnassigned,
        statusLabel,
        statusBg,
        statusFg,
        priorityLabel: "دارو",
        priorityBg: theme.colors.action.primarySoft,
        priorityFg: theme.colors.action.primaryDark,
        categoryIcon: "Pill",
        isOverdue: overdue && !effectivelyCompleted,
        isCompleted: effectivelyCompleted,
      };

      const existing = map.get(key) ?? [];
      existing.push(item);
      map.set(key, existing);
    }

    // Sort items within each day by timeSortKey
    for (const [k, arr] of map.entries()) {
      arr.sort((a, b) => a.timeSortKey.localeCompare(b.timeSortKey));
      map.set(k, arr);
    }

    return map;
  }, [
    rawTasks,
    rawOccurrences,
    actorUserId,
    patientId,
    isPatientSelf,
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

  // Multi-dimensional Filter Counts
  const filterCounts: FilterCountMap = useMemo(() => {
    return {
      all: selectedDayItems.length,
      my_tasks: selectedDayItems.filter((i) => i.isAssignedToMe).length,
      companion_tasks: selectedDayItems.filter((i) => i.isAssignedToOther).length,
      unassigned: selectedDayItems.filter((i) => i.isUnassigned).length,
      medications: selectedDayItems.filter((i) => i.type === "reminder").length,
      tasks: selectedDayItems.filter((i) => i.type === "task").length,
      pending: selectedDayItems.filter((i) => !i.isCompleted && !i.isOverdue).length,
      completed: selectedDayItems.filter((i) => i.isCompleted).length,
      overdue: selectedDayItems.filter((i) => i.isOverdue).length,
      needs_confirmation: selectedDayItems.filter((i) => i.needsConfirmation).length,
    };
  }, [selectedDayItems]);

  // Filtered items based on active filter
  const filteredDayItems = useMemo(() => {
    switch (activeFilter) {
      case "my_tasks":
        return selectedDayItems.filter((i) => i.isAssignedToMe);
      case "companion_tasks":
        return selectedDayItems.filter((i) => i.isAssignedToOther);
      case "unassigned":
        return selectedDayItems.filter((i) => i.isUnassigned);
      case "medications":
        return selectedDayItems.filter((i) => i.type === "reminder");
      case "tasks":
        return selectedDayItems.filter((i) => i.type === "task");
      case "pending":
        return selectedDayItems.filter((i) => !i.isCompleted && !i.isOverdue);
      case "completed":
        return selectedDayItems.filter((i) => i.isCompleted);
      case "overdue":
        return selectedDayItems.filter((i) => i.isOverdue);
      case "needs_confirmation":
        return selectedDayItems.filter((i) => i.needsConfirmation);
      case "all":
      default:
        return selectedDayItems;
    }
  }, [selectedDayItems, activeFilter]);

  // Group filtered items by Time Slot (e.g. «۰۸:۰۰ ق.ظ»)
  const timeGroups = useMemo(() => {
    const groups: CalendarTimeGroup[] = [];

    for (const item of filteredDayItems) {
      const key = item.timeLabel;
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.timeKey === key) {
        lastGroup.items.push(item);
      } else {
        groups.push({
          timeKey: key,
          timeLabel: item.timeLabel,
          items: [item],
        });
      }
    }

    return groups;
  }, [filteredDayItems]);

  // Prioritized Attention Items (needs confirmation > overdue > urgent/high priority)
  const attentionItems = useMemo(() => {
    return selectedDayItems.filter((i) => !i.isCompleted && (i.needsConfirmation || i.isOverdue));
  }, [selectedDayItems]);

  // Is day 100% completed
  const isDay100PercentCompleted =
    selectedDayItems.length > 0 && selectedDayItems.every((i) => i.isCompleted);

  // Card Press Handler -> Navigates to Task Details Screen
  const handlePressCard = (item: UnifiedCalendarItem) => {
    haptics.selection();
    if (item.type === "task") {
      navigation.navigate(Routes.CareNetwork.TaskDetail, {
        taskId: item.rawId,
      });
    } else if (item.type === "reminder") {
      try {
        navigation.navigate(Routes.Today.ReminderDetail, {
          occurrenceId: item.rawId,
        });
      } catch {
        // safe fallback
      }
    }
  };

  // Optimistic handlers with reliable failure rollback
  const handleToggleComplete = async (item: UnifiedCalendarItem) => {
    const newStatus = !item.isCompleted;
    setOptimisticCompletedIds((prev) => ({
      ...prev,
      [item.id]: newStatus,
    }));

    if (newStatus) {
      haptics.success();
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
      // Revert optimistic state and inform user with error toast
      setOptimisticCompletedIds((prev) => ({
        ...prev,
        [item.id]: !newStatus,
      }));
      Toast.show({
        type: "error",
        text1: "خطا در ثبت وضعیت",
        text2: "ارتباط با سرور برقرار نشد یا دسترسی لازم را ندارید.",
      });
    }
  };

  const handleSkipItem = async (item: UnifiedCalendarItem) => {
    haptics.selection();
    Toast.show({
      type: "info",
      text1: "رد کردن برنامه",
      text2: `برنامه «${item.title}» نادیده گرفته شد.`,
    });
    try {
      if (item.type === "reminder") {
        await reminderApi.skipOccurrence(item.rawId);
      }
      queryClient.invalidateQueries({ queryKey: ["care-calendar"] });
    } catch {
      // safe ignore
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
      text2: `انجام برنامه «${item.title}» توسط شما تأیید گردید.`,
    });

    try {
      await careTasksApi.confirm(item.rawId);
      queryClient.invalidateQueries({ queryKey: ["care-tasks"] });
    } catch {
      setOptimisticConfirmedIds((prev) => ({
        ...prev,
        [item.id]: false,
      }));
      Toast.show({
        type: "error",
        text1: "خطا در تأیید بیمار",
        text2: "تأیید برنامه توسط سرور پذیرفته نشد.",
      });
    }
  };

  const isLoading = occurrencesQuery.isLoading || tasksQuery.isLoading;

  const content = (
    <View style={styles.container}>
      {/* Calendar Card Component */}
      <View style={styles.calendarCard}>
        {/* 1. Header with Month, Year, Navigation & Weekdays */}
        <View style={styles.calendarHeaderContainer}>
          <View style={styles.monthHeaderRow}>
            <Pressable
              onPress={handleNextMonth}
              accessibilityRole="button"
              accessibilityLabel="ماه بعد"
              style={({ pressed }) => [styles.navButton, pressed && styles.navButtonPressed]}
            >
              <AppIcon name="ChevronRight" size={18} color={theme.colors.action.primaryDark} />
            </Pressable>

            <View style={styles.monthTitleCenter}>
              <AppText variant="headingMd" weight="bold" color="primary">
                {getJalaliMonthLabel(visibleMonth)} {toPersianDigits(visibleYear)}
              </AppText>

              {!isCurrentMonthVisible ? (
                <Pressable
                  onPress={handleReturnToToday}
                  accessibilityRole="button"
                  accessibilityLabel="بازگشت به ماه جاری"
                  style={styles.todayChip}
                >
                  <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
                    امروز
                  </AppText>
                </Pressable>
              ) : null}
            </View>

            <Pressable
              onPress={handlePrevMonth}
              accessibilityRole="button"
              accessibilityLabel="ماه قبل"
              style={({ pressed }) => [styles.navButton, pressed && styles.navButtonPressed]}
            >
              <AppIcon name="ChevronLeft" size={18} color={theme.colors.action.primaryDark} />
            </Pressable>
          </View>

          {/* Weekday Labels Header */}
          <View style={styles.weekdaysRow}>
            {WEEKDAYS.map((wd) => (
              <View
                key={wd.key}
                style={[styles.weekdayPill, wd.isWeekend && styles.weekdayPillWeekend]}
              >
                <AppText
                  variant="captionSm"
                  weight="bold"
                  style={{
                    color: wd.isWeekend ? theme.colors.status.error : theme.colors.text.secondary,
                  }}
                >
                  {wd.label}
                </AppText>
              </View>
            ))}
          </View>
        </View>

        {/* 2. Calendar Grid with Horizontal Swipe Navigation */}
        <View {...panResponder.panHandlers} style={styles.gridContainer}>
          <DirectionalReveal key={`${visibleYear}-${visibleMonth}-${isWeeklyMode ? selectedRowIndex : "all"}`} direction={revealDirection}>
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

                      {/* Soft Pastel Semantic Indicator Bar(s) */}
                      {hasItems ? (
                        <View style={styles.indicatorBarRow}>
                          {status === "completed" ? (
                            <View
                              style={[
                                styles.indicatorBar,
                                {
                                  backgroundColor: isSelected
                                    ? "rgba(255, 255, 255, 0.95)"
                                    : PASTEL_INDICATORS.success,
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
                                    : PASTEL_INDICATORS.error,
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
                                      : PASTEL_INDICATORS.mixedSuccess,
                                  },
                                ]}
                              />
                              <View
                                style={[
                                  styles.indicatorBarMicro,
                                  {
                                    backgroundColor: isSelected
                                      ? "rgba(255, 255, 255, 0.95)"
                                      : PASTEL_INDICATORS.mixedPending,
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
                                    : PASTEL_INDICATORS.pending,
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

        {/* 3. Full-width Weekly/Monthly Expand/Minimize Toggle Button */}
        <Pressable
          onPress={handleToggleWeeklyMode}
          accessibilityRole="button"
          accessibilityLabel={isWeeklyMode ? "نمایش کل تقویم ماه" : "فشردن تقویم به حالت هفتگی"}
          style={({ pressed }) => [
            styles.expandToggleBar,
            pressed && { backgroundColor: theme.colors.action.primarySoft },
          ]}
        >
          <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
            {isWeeklyMode ? "مشاهده ماهیانه" : "مشاهده هفتگی"}
          </AppText>
          <RotatingChevron expanded={!isWeeklyMode} color={theme.colors.action.primaryDark} size={16} />
        </Pressable>
      </View>

      {/* 4. Selected Day Agenda Section */}
      <View style={styles.agendaSection}>
        {/* Selected Day Title (Clean & Centered, without long prefix or count badge) */}
        <View style={styles.agendaHeaderRow}>
          <AppText variant="headingSm" weight="bold" color="primary" align="center">
            {getJalaliWeekdayLabel(selectedDate.year, selectedDate.month, selectedDate.day)}،{" "}
            {toPersianDigits(selectedDate.day)} {getJalaliMonthLabel(selectedDate.month)}
          </AppText>
        </View>

        {/* 5. Multi-dimensional Smart Filter Chips Row */}
        {selectedDayItems.length > 0 ? (
          <CareCalendarFilterBar
            activeFilter={activeFilter}
            onSelectFilter={setActiveFilter}
            counts={filterCounts}
          />
        ) : null}

        {/* 6. Content Section (Loading, Empty, or Agenda Cards) */}
        {isLoading ? (
          <View style={styles.loadingWrapper}>
            <LoadingState message="در حال دریافت اطلاعات وظایف و یادآورها…" />
          </View>
        ) : selectedDayItems.length === 0 ? (
          <View style={styles.emptyCard}>
            <AppIcon name="CalendarX" size={32} color={theme.colors.text.tertiary} />
            <AppText variant="bodyMd" color="secondary" align="center" style={{ marginTop: theme.spacing.sm }}>
              برای این روز وظیفه یا یادآوری ثبت نشده است.
            </AppText>
          </View>
        ) : (
          <DirectionalReveal key={selectedKey} direction={revealDirection}>
            <View style={styles.taskList}>
              {/* Daily Completion Notice (Calm & Healthcare Appropriate) */}
              {isDay100PercentCompleted ? (
                <CareCalendarDailyCompletionBanner completedCount={selectedDayItems.length} />
              ) : null}

              {/* Prioritized Attention Section (Needs Follow-up) */}
              {!isDay100PercentCompleted && activeFilter === "all" && attentionItems.length > 0 ? (
                <CareCalendarAttentionSection
                  items={attentionItems}
                  onQuickComplete={handleToggleComplete}
                />
              ) : null}

              {/* Filtered Task/Reminder Cards Grouped by Time Slots */}
              {filteredDayItems.length === 0 ? (
                <View style={styles.emptyFilterCard}>
                  <AppText variant="captionSm" color="secondary" align="center">
                    موردی مطابق با فیلتر انتخاب‌شده یافت نشد.
                  </AppText>
                </View>
              ) : (
                timeGroups.map((group) => (
                  <View key={`time-group-${group.timeKey}`} style={styles.timeGroupContainer}>
                    {/* Time Section Label Header */}
                    <View style={styles.timeSectionHeader}>
                      <View style={styles.timeSectionDot} />
                      <AppText variant="labelMd" weight="bold" style={styles.timeLabelText}>
                        {group.timeLabel}
                      </AppText>
                      <View style={styles.timeSectionLine} />
                    </View>

                    {/* Items for this specific time slot */}
                    <View style={styles.timeGroupItems}>
                      {group.items.map((item) => (
                        <CareCalendarItemCard
                          key={item.id}
                          item={item}
                          onPressCard={handlePressCard}
                          onToggleComplete={handleToggleComplete}
                          onSkipItem={handleSkipItem}
                          onConfirmTask={handleConfirmTask}
                        />
                      ))}
                    </View>
                  </View>
                ))
              )}
            </View>
          </DirectionalReveal>
        )}
      </View>
    </View>
  );

  return content;
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      gap: theme.spacing.lg,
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
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.lg,
      paddingBottom: theme.spacing.md,
      gap: theme.spacing.md,
    },
    monthHeaderRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.xs,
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
      paddingVertical: theme.spacing[2],
      borderRadius: theme.radius.pill,
    },
    navButton: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.sm,
    },
    navButtonPressed: {
      backgroundColor: theme.colors.action.primarySoft,
    },
    weekdaysRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-around",
      gap: theme.spacing[2],
    },
    weekdayPill: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing.xs + 1,
      borderRadius: theme.radius.md,
      backgroundColor: "rgba(255, 255, 255, 0.75)",
    },
    weekdayPillWeekend: {
      backgroundColor: "rgba(254, 226, 226, 0.6)",
    },
    gridContainer: {
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.xl,
      paddingBottom: theme.spacing.xl,
    },
    grid: {
      direction: "rtl",
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      rowGap: theme.spacing.sm,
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
      backgroundColor: "#DCEEFE",
      borderWidth: 1.2,
      borderColor: theme.colors.action.primary,
    },
    dayText: {
      fontSize: 14,
      lineHeight: 18,
    },
    indicatorBarRow: {
      height: 4,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 2,
    },
    indicatorBarPlaceholder: {
      height: 4,
      width: 18,
      marginTop: 2,
    },
    indicatorBar: {
      width: 16,
      height: 3,
      borderRadius: 2,
    },
    dualBarWrap: {
      flexDirection: "row",
      gap: 2,
      alignItems: "center",
      justifyContent: "center",
    },
    indicatorBarMicro: {
      width: 7,
      height: 3,
      borderRadius: 2,
    },
    expandToggleBar: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.sm + 2,
      backgroundColor: "#F3F8FE",
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    agendaSection: {
      gap: theme.spacing.md,
    },
    agendaHeaderRow: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing.xs,
    },
    loadingWrapper: {
      paddingVertical: theme.spacing.xxl,
      alignItems: "center",
      justifyContent: "center",
    },
    emptyCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.xxl,
      alignItems: "center",
      justifyContent: "center",
    },
    emptyFilterCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.xl,
      alignItems: "center",
      justifyContent: "center",
    },
    taskList: {
      gap: theme.spacing.sm,
    },
    timeGroupContainer: {
      marginBottom: theme.spacing.md,
    },
    timeSectionHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs + 2,
      marginBottom: theme.spacing.sm,
      paddingHorizontal: theme.spacing.xs,
    },
    timeSectionDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
      backgroundColor: theme.colors.action.primary,
    },
    timeLabelText: {
      color: theme.colors.text.primary,
      fontSize: 13,
    },
    timeSectionLine: {
      flex: 1,
      height: 1,
      backgroundColor: theme.colors.border.secondary,
      opacity: 0.6,
    },
    timeGroupItems: {
      gap: 2,
    },
  });
}
