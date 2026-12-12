/**
 * CareCalendarPanel — Shared care monthly & weekly Jalali calendar with fluid animations.
 *
 * Features:
 *  1. Header with distinct light-blue tint («رنگ هدر متمایز و متمایل به آبی کمرنگ»).
 *  2. Refined spacing and borderRadius on weekdays and day cells.
 *  3. Full-width minimize/expand toggle button for switching between Weekly and Monthly views.
 *  4. Smooth directional slide-and-fade animations when selecting days and changing months/weeks.
 *  5. Time-grouped tasks and reminder occurrences for the selected day.
 *  6. Clear performer / assignee attribution labels («انجام‌دهنده: ...»).
 *  7. Explicit task & reminder status badges.
 */

import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { DirectionalReveal } from "@/src/components/motion/DirectionalReveal";
import { RotatingChevron } from "@/src/components/motion/RotatingChevron";
import { useQuery } from "@tanstack/react-query";
import { reminderApi } from "@/src/lib/api/endpoints/reminder";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { useCareTasks } from "../hooks/useCareTasks";
import { useConnections } from "../hooks/useConnections";
import { useCompanionCustomizationStore } from "../state/useCompanionCustomizationStore";
import { useAccountStore } from "@/src/app/state/accountStore";
import type { CareTask } from "@/src/lib/api/endpoints/careTasks";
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
  type: "task" | "reminder";
  title: string;
  description?: string | null;
  timeLabel: string;
  timeSortKey: string;
  assigneeLabel: string;
  statusLabel: string;
  statusBg: string;
  statusFg: string;
  priorityLabel?: string;
  priorityBg?: string;
  priorityFg?: string;
  needsConfirmation?: boolean;
  categoryIcon: IconName;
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

  const todayJalali = useMemo(() => getTodayJalaliDate(), []);
  const [visibleYear, setVisibleYear] = useState(todayJalali.year);
  const [visibleMonth, setVisibleMonth] = useState(todayJalali.month);
  const [selectedDate, setSelectedDate] = useState<CalendarDateValue>(todayJalali);
  const [isWeeklyMode, setIsWeeklyMode] = useState(false);

  // Animation directional states
  const [revealDirection, setRevealDirection] = useState<"next" | "prev">("next");
  const [monthDirection, setMonthDirection] = useState<"next" | "prev">("next");

  const selfPatient = useAccountStore((s) => s.selfPatient);
  const connectionsQuery = useConnections();
  const connections = connectionsQuery.data?.items ?? [];
  const customizationStore = useCompanionCustomizationStore();

  // Navigation handlers
  const handlePrev = () => {
    setMonthDirection("prev");
    if (visibleMonth === 1) {
      setVisibleYear((y) => y - 1);
      setVisibleMonth(12);
    } else {
      setVisibleMonth((m) => m - 1);
    }
  };

  const handleNext = () => {
    setMonthDirection("next");
    if (visibleMonth === 12) {
      setVisibleYear((y) => y + 1);
      setVisibleMonth(1);
    } else {
      setVisibleMonth((m) => m + 1);
    }
  };

  const handleGoToToday = () => {
    setMonthDirection("prev");
    setVisibleYear(todayJalali.year);
    setVisibleMonth(todayJalali.month);
    setSelectedDate(todayJalali);
  };

  const handleSelectDate = (cellDate: CalendarDateValue) => {
    const curKey = jalaliKey(selectedDate.year, selectedDate.month, selectedDate.day);
    const newKey = jalaliKey(cellDate.year, cellDate.month, cellDate.day);
    if (curKey !== newKey) {
      setRevealDirection(newKey > curKey ? "next" : "prev");
      setSelectedDate(cellDate);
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
    // Filter out trailing rows if completely empty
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
  const resolveAssigneeName = (userId: string | undefined): string => {
    if (!userId || userId === patientId || userId === selfPatient?.patient_id) {
      return selfPatient?.first_name ? `${selfPatient.first_name} (من)` : "من (بیمار)";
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
      return `${alias} (همراه)`;
    }
    return "همراه مراقبت";
  };

  // Map occurrences and tasks by Jalali date key
  const itemsByJalaliKey = useMemo(() => {
    const map = new Map<string, UnifiedCalendarItem[]>();

    // 1. Process tasks
    for (const task of rawTasks) {
      if (!task.due_at) continue;
      const key = isoToJalaliKey(task.due_at);
      const overdue = isTaskOverdue(task);

      let statusLabel = "در انتظار";
      let statusBg = theme.colors.status.warningSoft;
      let statusFg = theme.colors.status.warning;

      if (overdue) {
        statusLabel = "گذشته از موعد";
        statusBg = theme.colors.status.errorSoft;
        statusFg = theme.colors.status.error;
      } else if (task.status === "completed") {
        statusLabel = "انجام‌شده";
        statusBg = theme.colors.status.successSoft;
        statusFg = theme.colors.status.success;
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

      const item: UnifiedCalendarItem = {
        id: `task-${task.id}`,
        type: "task",
        title: task.title,
        description: task.description,
        timeLabel: formatTimeFa(task.due_at),
        timeSortKey: new Date(task.due_at).toTimeString().slice(0, 5),
        assigneeLabel: resolveAssigneeName(task.assigned_to_user_id || task.created_by_user_id),
        statusLabel,
        statusBg,
        statusFg,
        priorityLabel,
        priorityBg,
        priorityFg,
        needsConfirmation:
          task.patient_confirmation_required &&
          task.patient_confirmation_status === "requested",
        categoryIcon: "ClipboardList",
      };

      const existing = map.get(key) ?? [];
      existing.push(item);
      map.set(key, existing);
    }

    // 2. Process reminder occurrences
    for (const occ of rawOccurrences) {
      if (!occ.due_at) continue;
      const key = isoToJalaliKey(occ.due_at);

      let statusLabel = "در پیش";
      let statusBg = theme.colors.status.warningSoft;
      let statusFg = theme.colors.status.warning;

      if (occ.status === "COMPLETED") {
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
        type: "reminder",
        title:
          occ.reminder?.title ||
          occ.reminder?.medication_name ||
          (occ.override_dose ? `مصرف دارو (${occ.override_dose})` : "یادآور مصرف دارو"),
        description: occ.note || undefined,
        timeLabel: formatTimeFa(occ.due_at),
        timeSortKey: new Date(occ.due_at).toTimeString().slice(0, 5),
        assigneeLabel: selfPatient?.first_name ? `${selfPatient.first_name} (من)` : "من (بیمار)",
        statusLabel,
        statusBg,
        statusFg,
        categoryIcon: "Pill",
      };

      const existing = map.get(key) ?? [];
      existing.push(item);
      map.set(key, existing);
    }

    // Sort items for each day chronologically by time
    for (const [k, list] of map.entries()) {
      list.sort((a, b) => a.timeSortKey.localeCompare(b.timeSortKey));
    }

    return map;
  }, [rawTasks, rawOccurrences, patientId, selfPatient, connections, customizationStore, theme]);

  // Selected day items
  const selectedKey = jalaliKey(selectedDate.year, selectedDate.month, selectedDate.day);
  const selectedDayItems = itemsByJalaliKey.get(selectedKey) ?? [];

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
      {/* Calendar Card Container */}
      <View style={styles.calendarCard}>
        {/* 1. Header with Soft Light-Blue Tint */}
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
                  style={({ pressed }) => [styles.todayChip, pressed && { opacity: 0.7 }]}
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

          {/* 2. Weekdays Header with rounded pills and compact spacing */}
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

        {/* 3. Days Grid with Smooth Transitions */}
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
                const cellItems = itemsByJalaliKey.get(cellKey) ?? [];
                const hasItems = cellItems.length > 0;

                return (
                  <Pressable
                    key={cell.key}
                    onPress={() => handleSelectDate(cellDate)}
                    accessibilityRole="button"
                    accessibilityLabel={`${cell.day} ${getJalaliMonthLabel(visibleMonth)}، ${cellItems.length} وظیفه`}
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

                      {/* Task Indicator Dot */}
                      {hasItems ? (
                        <View
                          style={[
                            styles.taskDot,
                            isSelected
                              ? { backgroundColor: theme.colors.text.inverse }
                              : { backgroundColor: theme.colors.action.primary },
                          ]}
                        />
                      ) : (
                        <View style={styles.taskDotPlaceholder} />
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </DirectionalReveal>
        </View>

        {/* 4. Full-Width 100% Minimize / Expand Toggle Button */}
        <Pressable
          onPress={() => setIsWeeklyMode((prev) => !prev)}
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
          <RotatingChevron expanded={!isWeeklyMode} size={15} color={theme.colors.text.secondary} />
        </Pressable>
      </View>

      {/* 5. Selected Day Tasks Section with Directional Slide Transition */}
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
              {toPersianDigits(selectedDayItems.length)} وظیفه
            </AppText>
          </View>
        </View>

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
              {selectedDayItems.map((item) => (
                <View key={item.id} style={styles.taskCard}>
                  {/* Time & Status Row */}
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.timeChip}>
                      <AppIcon name="Clock" size={13} color={theme.colors.text.secondary} />
                      <AppText variant="captionSm" weight="bold" color="secondary">
                        {item.timeLabel}
                      </AppText>
                    </View>

                    <View style={[styles.statusChip, { backgroundColor: item.statusBg }]}>
                      <AppText variant="captionSm" weight="bold" style={{ color: item.statusFg }}>
                        {item.statusLabel}
                      </AppText>
                    </View>
                  </View>

                  {/* Title & Icon Row */}
                  <View style={styles.cardTitleRow}>
                    <View style={styles.taskIconWrapper}>
                      <AppIcon
                        name={item.categoryIcon}
                        size={18}
                        color={theme.colors.action.primaryDark}
                      />
                    </View>
                    <View style={styles.titleTextCol}>
                      <AppText variant="bodyMd" weight="bold" style={styles.taskTitle}>
                        {item.title}
                      </AppText>
                      {item.description ? (
                        <AppText variant="captionSm" color="secondary" numberOfLines={2}>
                          {item.description}
                        </AppText>
                      ) : null}
                    </View>
                  </View>

                  {/* Assignee & Meta Row */}
                  <View style={styles.cardMetaRow}>
                    <View style={styles.assigneeBox}>
                      <AppIcon name="User" size={12} color={theme.colors.text.secondary} />
                      <AppText variant="captionSm" color="secondary">
                        انجام‌دهنده: <AppText variant="captionSm" weight="bold" color="primary">{item.assigneeLabel}</AppText>
                      </AppText>
                    </View>

                    <View style={styles.metaEndTags}>
                      {item.priorityLabel ? (
                        <View style={[styles.tagChip, { backgroundColor: item.priorityBg }]}>
                          <AppText variant="captionSm" weight="bold" style={{ color: item.priorityFg }}>
                            {item.priorityLabel}
                          </AppText>
                        </View>
                      ) : null}

                      {item.needsConfirmation ? (
                        <View style={[styles.tagChip, { backgroundColor: theme.colors.status.warningSoft }]}>
                          <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.status.warning }}>
                            تأیید بیمار
                          </AppText>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </View>
              ))}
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
      paddingHorizontal: theme.spacing[10],
      paddingVertical: theme.spacing[10],
    },
    grid: {
      direction: "rtl",
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      rowGap: 4,
    },
    emptyCell: {
      width: "14.28%",
      height: 44,
    },
    dayCellContainer: {
      width: "14.28%",
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    dayPill: {
      width: 38,
      height: 40,
      borderRadius: theme.radius.lg,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 2,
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
    taskDot: {
      width: 4,
      height: 4,
      borderRadius: 2,
      marginTop: 2,
    },
    taskDotPlaceholder: {
      width: 4,
      height: 4,
      marginTop: 2,
    },
    minimizeToggleRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing[10],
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
    taskList: {
      gap: theme.spacing[10],
    },
    taskCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing[14],
      gap: theme.spacing[10],
      ...theme.shadows.sm,
    },
    cardHeaderRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    timeChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: theme.colors.background.primary,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
      borderRadius: theme.radius.pill,
    },
    statusChip: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
    },
    cardTitleRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "flex-start",
      gap: theme.spacing.sm,
    },
    taskIconWrapper: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 2,
    },
    titleTextCol: {
      flex: 1,
      gap: 2,
    },
    taskTitle: {
      textAlign: "right",
      color: theme.colors.text.primary,
    },
    cardMetaRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
      paddingTop: theme.spacing.xs,
    },
    assigneeBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    metaEndTags: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    tagChip: {
      paddingHorizontal: theme.spacing.xs,
      paddingVertical: 2,
      borderRadius: theme.radius.sm,
    },
  });
}
