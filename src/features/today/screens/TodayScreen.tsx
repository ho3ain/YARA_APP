import { ErrorState } from "@/src/components/feedback/ErrorState";
import { OfflineBanner } from "@/src/components/feedback/OfflineBanner";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Skeleton } from "@/src/components/feedback/skeleton";
import type { AppTheme } from "@/src/theme/types";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { celebrate } from "@/src/lib/celebration";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  StyleSheet,
  View,
  ScrollView,
  RefreshControl,
  Pressable,
  LayoutAnimation,
  ActivityIndicator,
} from "react-native";

import { useNavigation, useFocusEffect } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { TodayStackParamList } from "@/src/navigation/types";
import { navigationRef } from "@/src/navigation/navigationRef";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { FloatingAddButton } from "@/src/components/ui/FloatingAddButton";
import { SECTION_ADD_ROUTES } from "@/src/features/treatment/constants/treatmentSections";
import { TreatmentAddSheet } from "@/src/features/treatment/components/TreatmentAddSheet";
import type { TreatmentSectionId } from "@/src/features/treatment/types/treatment.types";
import { TodayHeader, type StreakState } from "../components/TodayHeader";
import { DailyHealthOverviewModal } from "../components/DailyHealthOverviewModal";
import { TodayCareTasks } from "../components/TodayCareTasks";
import { PersianWeekCalendar } from "../components/PersianWeekCalendar";
import {
  LOW_STOCK_THRESHOLD,
  ReminderTimelineItem,
  type RowSyncState,
} from "../components/ReminderTimelineItem";
import {
  DirectionalReveal,
  type RevealDirection,
} from "@/src/components/motion/DirectionalReveal";
import { TodayContentSection } from "@/src/features/content/components/TodayContentSection";
import { TodayAppointmentsSection } from "../components/TodayAppointmentsSection";
import { useLocalMedicationReminderStore } from "@/src/features/reminder/local/localMedicationReminderStore";
import { useTreatmentPlanStore } from "@/src/features/treatment/state/treatmentPlanStore";
import { useCustomMeasurementStore } from "@/src/features/treatment/state/customMeasurementStore";
import { parseDoseQuantity } from "@/src/features/reminder/local/localMedicationManagement";
import {
  buildLocalMedicationPresentationMap,
  localPresentationForOccurrence,
  resolveOccurrenceAppearance,
  resolveOccurrenceDosageForm,
  resolveOccurrenceTitle,
  type LocalMedicationByKey,
} from "../medicationPresentation";
import { MedicationAppearanceGlyph } from "@/src/features/treatment/components/MedicationAppearanceGlyph";
import {
  medicationAppearanceFallbackInk,
  medicationAppearanceFill,
  medicationAppearanceInk,
} from "@/src/features/treatment/utils/medicationAppearance";
import { formatPersianDoseFa } from "@/src/features/progress/utils/progressFormat";
import { parseLocalOccurrenceId } from "@/src/features/reminder/local/localMedicationReminder.types";
import {
  activityCategoryIcon,
  measurementCategoryIcon,
} from "@/src/features/treatment/utils/catalogSearchPresentation";
import Toast from "react-native-toast-message";

import { useIsOffline } from "@/src/lib/net/useIsOffline";
import { useOfflineSync } from "@/src/app/offline/useOfflineSync";
import {
  selectOfflineOperationsForOwner,
  useOfflineQueue,
} from "@/src/app/offline/offlineQueue";
import { useAuthStore } from "@/src/app/state/authStore";

import {
  ReminderOccurrence,
  useNotificationWindowSync,
  useTodayReminders,
  useReminderStreak,
  useReminderPerformance,
  useCompleteOccurrence,
  useSkipOccurrence,
  type OccurrenceActionFailure,
} from "../hooks/useReminders";
import { useMedicationInventories } from "@/src/features/treatment/hooks/useMedications";
import { bookingApi } from "@/src/lib/api/endpoints/booking";
import { TodayCalendarSheet } from "../components/TodayCalendarSheet";
import {
  appointmentDayKeys,
  runoutDayKeyFor,
  successfulDayKeys,
} from "../components/todayCalendarData";
import { resolveDayStatus } from "../components/dayStatus";
import { Routes } from "@/src/navigation";
import {
  deviceIs24Hour,
  formatClockTime,
  selectRecordedAt,
  toPersianDigits,
} from "@/src/lib/settings/format";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import {
  dateFromDayKey,
  formatLocalDateKey,
  todayKeyInZone,
} from "@/src/shared/calendar/localDate";
import { useAccountStore } from "@/src/app/state/accountStore";

/**
 * Truthful streak states (UX-015): a real 0 from the server renders as ۰;
 * loading and unavailable never render as a fabricated zero.
 */
function useStreakState(): StreakState {
  const { data, isPending, isError, hasPatientContext } = useReminderStreak();
  // A disabled query is technically pending, but "no patient profile yet"
  // is a known unavailable state—not work still in flight.
  if (hasPatientContext === false) return { state: "unavailable" };
  if (isPending) return { state: "loading" };
  if (isError || data == null) return { state: "unavailable" };
  return { state: "ready", value: data.currentStreak };
}

/** م۶: a dose within 30 minutes of its slot is "سررسید", older is "تأخیر". */
const DUE_WINDOW_MS = 30 * 60 * 1000;

const COMPLETION_CELEBRATION_DURATION_MS =
  process.env.NODE_ENV === "test" ? 0 : 2000;

// R-07 (FEAT-002): the server patient-medication id a row belongs to, from
// the hydration paths the backend populates on today/history rows.
function patientMedicationIdOf(r: ReminderOccurrence): string | undefined {
  const reminder = r.reminder as
    | {
        patient_medication?: { patient_medication_id?: unknown };
        entity?: {
          patient_medication_id?: unknown;
          patient_medication?: { patient_medication_id?: unknown };
        };
        metadata?: { patient_medication_id?: unknown };
      }
    | undefined;
  const candidates = [
    reminder?.patient_medication?.patient_medication_id,
    reminder?.metadata?.patient_medication_id,
    reminder?.entity?.patient_medication_id,
    reminder?.entity?.patient_medication?.patient_medication_id,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.length > 0) {
      return candidate;
    }
  }
  return undefined;
}

function getOccurrenceTitle(
  r: ReminderOccurrence,
  localByKey?: LocalMedicationByKey,
): string {
  return resolveOccurrenceTitle(
    r,
    localPresentationForOccurrence(r, localByKey),
  );
}

export function TodayScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation =
    useNavigation<
      NativeStackNavigationProp<TodayStackParamList, "Today.Home">
    >();

  const { processQueue, isSyncing } = useOfflineSync();
  const isConnected = !useIsOffline();
  const { queue: storedQueue } = useOfflineQueue();
  const ownerUserId = useAuthStore((state) => state.user?.user_id);
  const queue = useMemo(
    () => selectOfflineOperationsForOwner(storedQueue, ownerUserId),
    [storedQueue, ownerUserId],
  );

  // User-registered medication names/appearances from local records, so
  // completed and unresolved rows resolve exactly like pending rows.
  const localMedicationRecords = useLocalMedicationReminderStore(
    (state) => state.records,
  );
  const localMedicationByKey = useMemo(
    () => buildLocalMedicationPresentationMap(localMedicationRecords ?? []),
    [localMedicationRecords],
  );

  const selfPatient = useAccountStore((state) => state.selfPatient);
  const subjectTimezone = selfPatient?.timezone;
  const initialTodayKey = todayKeyInZone(subjectTimezone);
  const [selectedDate, setSelectedDate] = useState(() =>
    dateFromDayKey(initialTodayKey),
  );
  // A single render-pure clock sample, refreshed periodically for due styling;
  // `Date.now()` inside render/map makes the component impure.
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const [showCompleted, setShowCompleted] = useState(false);

  const toggleCompleted = useCallback(() => {
    const nextState = !showCompleted;
    try {
      LayoutAnimation.configureNext(
        LayoutAnimation.create(
          420,
          LayoutAnimation.Types.easeInEaseOut,
          LayoutAnimation.Properties.opacity,
        ),
      );
    } catch {
      // LayoutAnimation fallback
    }
    setShowCompleted(nextState);
  }, [showCompleted]);

  const clockFormat = useSettingsStore((state) => state.server.clock_format);
  const timePolicy = useSettingsStore(
    (state) => state.server.recorded_time_policy,
  );
  // UX-008: a failed optimistic action becomes a visible, recoverable state —
  // never a silent rollback.
  const [actionFailure, setActionFailure] =
    useState<OccurrenceActionFailure | null>(null);
  const [addSheetVisible, setAddSheetVisible] = useState(false);
  const [overviewModalVisible, setOverviewModalVisible] = useState(false);
  // T-12 (FEAT-002): header calendar sheet + the visible-month range its
  // streak markers are fetched for.
  const [calendarSheetVisible, setCalendarSheetVisible] = useState(false);
  const [calendarRange, setCalendarRange] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const [calendarAppointmentKeys, setCalendarAppointmentKeys] = useState<
    ReadonlySet<string>
  >(new Set());

  /**
   * Which way the day changed. The body enters from that side, so a swap reads
   * as movement through the calendar instead of a silent content replace.
   */
  const [revealDirection, setRevealDirection] =
    useState<RevealDirection>("next");

  const selectDate = useCallback((next: Date) => {
    setSelectedDate((prev) => {
      const prevStart = new Date(prev);
      prevStart.setHours(0, 0, 0, 0);
      const nextStart = new Date(next);
      nextStart.setHours(0, 0, 0, 0);
      setRevealDirection(
        nextStart.getTime() >= prevStart.getTime() ? "next" : "prev",
      );
      return next;
    });
  }, []);

  /**
   * The floating add action opens the same category chooser Treatment uses and
   * lands on the same real creation routes — reached through the Treatment tab
   * because that is where those flows live. No second creation system.
   */
  // Stable identity + same-range bail-out: the sheet reports its visible
  // month on mount and on every month change; without this, a fresh range
  // object per render would retrigger its effect forever.
  const handleCalendarMonthChange = useCallback((from: string, to: string) => {
    setCalendarRange((prev) =>
      prev?.from === from && prev?.to === to ? prev : { from, to },
    );
  }, []);

  const openAddFlow = useCallback((sectionId: TreatmentSectionId) => {
    setAddSheetVisible(false);
    navigationRef.navigate(Routes.Tabs.Treatment, {
      screen: SECTION_ADD_ROUTES[sectionId],
    } as never);
  }, []);

  // Track occurrence IDs actively undergoing completion to prevent duplicate dose logging / re-clicks
  const [completingIds, setCompletingIds] = useState<Record<string, boolean>>({});
  const completingIdsRef = useRef<Set<string>>(new Set());

  const onActionError = useCallback((failure: OccurrenceActionFailure) => {
    // The optimistic success toast must not remain visible next to the error.
    Toast.hide();
    completingIdsRef.current.delete(failure.occurrenceId);
    setCompletingIds((prev) => {
      const next = { ...prev };
      delete next[failure.occurrenceId];
      return next;
    });
    setActionFailure(failure);
  }, []);

  const todayDayKey = todayKeyInZone(subjectTimezone);

  const selectedStart = new Date(selectedDate);
  selectedStart.setHours(0, 0, 0, 0);

  // Compare ISO calendar day keys from the subject's timezone: the backend
  // interprets `date` in `patient.timezone`, so a device in another timezone
  // must not disagree about which day is "today".
  const dateParam = formatLocalDateKey(selectedStart);
  const isToday = dateParam === todayDayKey;
  const isFuture = dateParam > todayDayKey;
  const isPast = dateParam < todayDayKey;

  const {
    data: reminders = [],
    isLoading,
    isError,
    refetch,
    isRefetching,
    hasPatientContext,
  } = useTodayReminders(undefined, dateParam);

  // R-07 (FEAT-002): current server inventory per distinct medication on
  // this day — one bounded read per medication through the shared cache;
  // a 404 (no inventory record) settles to `null` and hides the label.
  const dayPatientMedicationIds = useMemo(() => {
    const ids: string[] = [];
    for (const r of reminders) {
      const pmId = patientMedicationIdOf(r);
      if (pmId && !ids.includes(pmId)) ids.push(pmId);
    }
    return ids;
  }, [reminders]);

  const dayInventories = useMedicationInventories(
    undefined,
    dayPatientMedicationIds,
    { enabled: dayPatientMedicationIds.length > 0 },
  );

  const serverInventoryByPmId = useMemo(() => {
    const map = new Map<string, number | null>();
    dayPatientMedicationIds.forEach((pmId, index) => {
      const result = dayInventories[index];
      if (result?.isSuccess) {
        map.set(pmId, result.data?.remaining_count ?? null);
      }
    });
    return map;
  }, [dayInventories, dayPatientMedicationIds]);

  // T-12 (FEAT-002): streak markers for the calendar sheet's visible month,
  // fetched only while the sheet is open.
  const calendarPerformance = useReminderPerformance(
    undefined,
    calendarRange?.from,
    calendarRange?.to,
    { enabled: calendarSheetVisible && Boolean(calendarRange) },
  );
  const calendarStreakKeys = useMemo(
    () => successfulDayKeys(calendarPerformance.data ?? []),
    [calendarPerformance.data],
  );

  // T-12: appointment markers from the same `/booking/mine` read the
  // appointments section uses.
  useEffect(() => {
    if (!calendarSheetVisible) return;
    let cancelled = false;
    bookingApi
      .listMine()
      .then((bookings) => {
        if (!cancelled) setCalendarAppointmentKeys(appointmentDayKeys(bookings));
      })
      .catch(() => {
        // Markers are decoration over the calendar; a failed read simply
        // leaves the month without appointment dots.
      });
    return () => {
      cancelled = true;
    };
  }, [calendarSheetVisible]);

  // T-12: run-out markers from today's server inventories and the day's
  // dose frequency per medication.
  const calendarRunoutKeys = useMemo(() => {
    const keys = new Set<string>();
    const from = dateFromDayKey(todayDayKey);
    for (const pmId of dayPatientMedicationIds) {
      const remaining = serverInventoryByPmId.get(pmId);
      if (typeof remaining !== "number") continue;
      const dosesPerDay = reminders.filter(
        (r) => patientMedicationIdOf(r) === pmId,
      ).length;
      keys.add(runoutDayKeyFor(remaining, dosesPerDay, from));
    }
    return keys;
  }, [dayPatientMedicationIds, reminders, serverInventoryByPmId, todayDayKey]);

  // T-11 (FEAT-002): the day-status vocabulary for the full-screen popup,
  // from the real occurrence statuses (missed counts included).
  const dayStatus = useMemo(
    () =>
      resolveDayStatus({
        total: reminders.length,
        completed: reminders.filter(
          (r) => r.status?.toUpperCase() === "COMPLETED",
        ).length,
        missed: reminders.filter(
          (r) => r.status?.toUpperCase() === "MISSED",
        ).length,
      }),
    [reminders],
  );

  // Auto-sync local store when Today screen regains focus
  useFocusEffect(
    useCallback(() => {
      void useLocalMedicationReminderStore.getState().hydrate();
      void useTreatmentPlanStore.getState().hydrate();
      void useCustomMeasurementStore.getState().hydrate();
    }, []),
  );
  // The 60-minute MISSED cutoff runs on the server; refresh while this screen
  // is focused so an expired dose does not remain falsely "due" until a manual
  // pull-to-refresh.
  useFocusEffect(
    useCallback(() => {
      if (!isConnected || isPast || isFuture) return undefined;
      const timer = setInterval(() => {
        void refetch();
      }, 60_000);
      void refetch();
      return () => clearInterval(timer);
    }, [isConnected, isPast, isFuture, refetch]),
  );

  // The +7d scheduling window: tomorrow's reminders get their device-local
  // notifications today, and foreground edges (permission flips, timezone
  // moves) re-reconcile. Mounted here — Today is the authenticated surface
  // whose data the notifications mirror.
  useNotificationWindowSync(undefined);
  const streakState = useStreakState();

  const completeMutation = useCompleteOccurrence({ onActionError });
  const skipMutation = useSkipOccurrence({ onActionError });

  const retryAction = useCallback(() => {
    if (!actionFailure) return;
    const failed = actionFailure;
    setActionFailure(null);
    if (failed.action === "COMPLETE") {
      completeMutation.mutate({ id: failed.occurrenceId });
    } else {
      skipMutation.mutate({ id: failed.occurrenceId });
    }
  }, [actionFailure, completeMutation, skipMutation]);

  const isOccurrenceDone = useCallback(
    (status?: string | null) => status?.toUpperCase() === "COMPLETED",
    [],
  );

  const eligibleReminders = useMemo(
    () => reminders.filter((r) => r.status?.toUpperCase() !== "CANCELLED"),
    [reminders],
  );
  const totalEligibleTasks = eligibleReminders.length;

  const completedEligibleTasks = useMemo(
    () =>
      eligibleReminders.filter(
        (r) =>
          isOccurrenceDone(r.status) ||
          r.status?.toUpperCase() === "TAKEN" ||
          Boolean(completingIds[r.occurrence_id]),
      ).length,
    [eligibleReminders, isOccurrenceDone, completingIds],
  );

  const remainingEligibleTasks = Math.max(
    0,
    totalEligibleTasks - completedEligibleTasks,
  );

  const dailyProgressPercent = useMemo(
    () =>
      totalEligibleTasks > 0
        ? Math.round((completedEligibleTasks / totalEligibleTasks) * 100)
        : 0,
    [totalEligibleTasks, completedEligibleTasks],
  );

  const handleNavigateToOccurrenceDetail = useCallback(
    (r: ReminderOccurrence) => {
      if (isFuture) return;
      if (
        r.reminder?.entity_type === "measurement_plan" ||
        r.reminder?.entity_type === "measurement"
      ) {
        navigation.navigate(Routes.Today.MeasurementEntry, {
          occurrenceId: r.occurrence_id,
          metadata:
            r.reminder?.metadata ?? r.reminder?.schedule_config?.metadata,
          patientId: r.patient_id,
          localDate: dateParam,
        });
        return;
      }
      if (
        r.reminder?.entity_type === "activity_plan" ||
        r.reminder?.entity_type === "activity"
      ) {
        navigation.navigate(Routes.Today.ActivityEntry, {
          occurrenceId: r.occurrence_id,
          metadata:
            r.reminder?.metadata ?? r.reminder?.schedule_config?.metadata,
          patientId: r.patient_id,
          planId: r.reminder?.entity_id,
          localDate: dateParam,
        });
        return;
      }
      if (
        r.reminder?.entity_type === "symptom_plan" ||
        r.reminder?.entity_type === "symptom"
      ) {
        navigation.navigate(Routes.Today.SymptomEntry, {
          occurrenceId: r.occurrence_id,
          metadata:
            r.reminder?.metadata ?? r.reminder?.schedule_config?.metadata,
          patientId: r.patient_id,
          planId: r.reminder?.entity_id,
        });
        return;
      }
      navigation.navigate(Routes.Today.ReminderDetail, {
        occurrenceId: r.occurrence_id,
        patientId: r.patient_id,
        localDate: dateParam,
      });
    },
    [isFuture, navigation, dateParam],
  );

  const handleComplete = useCallback(
    (id: string) => {
      // Guard: already in progress or locked
      if (completingIdsRef.current.has(id)) return;

      const item = reminders.find((r) => r.occurrence_id === id);
      if (!item || isOccurrenceDone(item.status)) return;

      if (
        item.reminder?.entity_type === "measurement_plan" ||
        item.reminder?.entity_type === "measurement"
      ) {
        navigation.navigate(Routes.Today.MeasurementEntry, {
          occurrenceId: id,
          metadata:
            item.reminder?.metadata ?? item.reminder?.schedule_config?.metadata,
          patientId: item.patient_id,
          localDate: dateParam,
        });
        return;
      }
      if (
        item.reminder?.entity_type === "activity_plan" ||
        item.reminder?.entity_type === "activity"
      ) {
        if (item.reminder.metadata?.metric_type === "completion") {
          completingIdsRef.current.add(id);
          setCompletingIds((prev) => ({ ...prev, [id]: true }));
          setActionFailure(null);
          celebrate("occurrenceCompleted");

          const executeCompletion = () => {
            try {
              LayoutAnimation.configureNext(
                LayoutAnimation.Presets.easeInEaseOut,
              );
            } catch {
              // LayoutAnimation fallback
            }
            completeMutation.mutate(
              { id },
              {
                onSuccess: () => {
                  Toast.show({
                    type: "success",
                    position: "bottom",
                    text1: "فعالیت با موفقیت ثبت شد 🎉",
                    visibilityTime: 3500,
                    bottomOffset: 85,
                  });
                },
                onSettled: () => {
                  completingIdsRef.current.delete(id);
                  setCompletingIds((prev) => {
                    const next = { ...prev };
                    delete next[id];
                    return next;
                  });
                },
              },
            );
            setShowCompleted(true);
          };

          if (COMPLETION_CELEBRATION_DURATION_MS === 0) {
            executeCompletion();
          } else {
            setTimeout(executeCompletion, COMPLETION_CELEBRATION_DURATION_MS);
          }
        } else {
          navigation.navigate(Routes.Today.ActivityEntry, {
            occurrenceId: id,
            metadata:
              item.reminder.metadata ??
              item.reminder.schedule_config?.metadata,
            patientId: item.patient_id,
            planId: item.reminder.entity_id,
            localDate: dateParam,
          });
        }
        return;
      }
      if (
        item.reminder?.entity_type === "symptom_plan" ||
        item.reminder?.entity_type === "symptom"
      ) {
        navigation.navigate(Routes.Today.SymptomEntry, {
          occurrenceId: id,
          metadata:
            item.reminder.metadata ?? item.reminder.schedule_config?.metadata,
          patientId: item.patient_id,
          planId: item.reminder.entity_id,
        });
        return;
      }

      // Medication dose — direct completion with celebration
      completingIdsRef.current.add(id);
      setCompletingIds((prev) => ({ ...prev, [id]: true }));
      setActionFailure(null);
      celebrate("occurrenceCompleted");

      // Calculate remaining inventory for bottom alert
      const localStore = useLocalMedicationReminderStore.getState();
      const entityId = item.reminder?.entity_id ?? item.reminder_id;
      const matchingRecord = localStore.records.find(
        (rec) => rec.localId === entityId || rec.server?.planId === entityId,
      );
      let remainingText = "";
      if (matchingRecord?.submission?.inventory?.remaining_count !== undefined) {
        const doseQty = parseDoseQuantity(
          item.override_dose ??
            matchingRecord.submission?.schedule?.quantity_per_dose ??
            "1",
        );
        const rem = Math.max(
          0,
          matchingRecord.submission.inventory.remaining_count - doseQty,
        );
        const unit =
          (matchingRecord?.draft as any)?.unitLabel ||
          (matchingRecord?.draft as any)?.customUnit ||
          "عدد";
        remainingText = `موجودی باقیمانده: ${toPersianDigits(rem)} ${unit}`;
      }

      const showSuccessToast = () => {
        const isLowStock =
          matchingRecord?.submission?.inventory?.remaining_count !== undefined &&
          matchingRecord.submission.inventory.remaining_count -
            parseDoseQuantity(
              item.override_dose ??
                matchingRecord.submission?.schedule?.quantity_per_dose ??
                "1",
            ) <=
            LOW_STOCK_THRESHOLD;
        Toast.show({
          type: "success",
          position: "bottom",
          text1: "تبریک! مصرف دارو با موفقیت ثبت شد 🎉",
          text2: isLowStock
            ? `${remainingText ? `${remainingText} • ` : ""}موجودی رو به اتمام است؛ نسبت به شارژ مجدد اقدام کنید.`
            : remainingText || "همراه در مسیر سلامت و تندرستی",
          visibilityTime: 3500,
          bottomOffset: 85,
        });
      };

      const executeDoseCompletion = () => {
        try {
          LayoutAnimation.configureNext(
            LayoutAnimation.Presets.easeInEaseOut,
          );
        } catch {
          // LayoutAnimation fallback
        }
        completeMutation.mutate(
          { id },
          {
            onSuccess: showSuccessToast,
            onSettled: () => {
              completingIdsRef.current.delete(id);
              setCompletingIds((prev) => {
                const next = { ...prev };
                delete next[id];
                return next;
              });
            },
          },
        );
        setShowCompleted(true);
      };

      if (COMPLETION_CELEBRATION_DURATION_MS === 0) {
        executeDoseCompletion();
      } else {
        setTimeout(executeDoseCompletion, COMPLETION_CELEBRATION_DURATION_MS);
      }
    },
    [reminders, navigation, completeMutation, dateParam, isOccurrenceDone],
  );

  // SKIPPED and MISSED are resolved outcomes, not actionable pending doses.
  // Leaving them in `pendingReminders` exposed an active quick-complete circle
  // for statuses the backend CAS rejects with 409.
  const unresolvedOutcomeReminders = reminders.filter(
    (r) => r.status === "SKIPPED" || r.status === "MISSED",
  );
  const unresolvedIds = new Set(
    unresolvedOutcomeReminders.map((r) => r.occurrence_id),
  );
  const pendingReminders = reminders.filter(
    (r) => !isOccurrenceDone(r.status) && !unresolvedIds.has(r.occurrence_id),
  );
  const completedReminders = reminders.filter((r) => isOccurrenceDone(r.status));

  const groupedPendingReminders = useMemo(() => {
    const sorted = [...pendingReminders].sort((a, b) => {
      const timeA = new Date(a.override_time ?? a.due_at).getTime();
      const timeB = new Date(b.override_time ?? b.due_at).getTime();
      return timeA - timeB;
    });

    const groups: {
      timeKey: string;
      timeLabel: string;
      items: typeof pendingReminders;
    }[] = [];

    for (const item of sorted) {
      const recordTime =
        selectRecordedAt(
          {
            scheduled_at: item.override_time ?? item.due_at,
            taken_at: item.actioned_at ?? undefined,
          },
          timePolicy,
        ) ?? item.due_at;

      const { time, period } = formatClockTime(recordTime, {
        clockFormat,
        deviceIs24Hour: deviceIs24Hour(),
      });
      const formatted = `${toPersianDigits(time)}${period ? ` ${period}` : ""}`;
      const key = formatted;

      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.timeKey === key) {
        lastGroup.items.push(item);
      } else {
        groups.push({
          timeKey: key,
          timeLabel: formatted,
          items: [item],
        });
      }
    }

    return groups;
  }, [pendingReminders, timePolicy, clockFormat]);

  const groupedCompletedReminders = useMemo(() => {
    const groups: {
      timeKey: string;
      timeLabel: string;
      items: ReminderOccurrence[];
    }[] = [];

    const sorted = [...completedReminders].sort((a, b) => {
      const aTime =
        selectRecordedAt(
          {
            scheduled_at: a.override_time ?? a.due_at,
            taken_at: a.actioned_at ?? undefined,
          },
          timePolicy,
        ) ?? a.due_at;
      const bTime =
        selectRecordedAt(
          {
            scheduled_at: b.override_time ?? b.due_at,
            taken_at: b.actioned_at ?? undefined,
          },
          timePolicy,
        ) ?? b.due_at;
      return new Date(aTime).getTime() - new Date(bTime).getTime();
    });

    for (const item of sorted) {
      const recordTime =
        selectRecordedAt(
          {
            scheduled_at: item.override_time ?? item.due_at,
            taken_at: item.actioned_at ?? undefined,
          },
          timePolicy,
        ) ?? item.due_at;

      const { time, period } = formatClockTime(recordTime, {
        clockFormat,
        deviceIs24Hour: deviceIs24Hour(),
      });
      const formatted = `${toPersianDigits(time)}${period ? ` ${period}` : ""}`;
      const key = formatted;

      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.timeKey === key) {
        lastGroup.items.push(item);
      } else {
        groups.push({
          timeKey: key,
          timeLabel: formatted,
          items: [item],
        });
      }
    }

    return groups;
  }, [completedReminders, timePolicy, clockFormat]);

  /**
   * Row sync state derived from the real queue (TS-TODAY-STATE-001): an
   * occurrence waiting in the offline queue reads as «ثبت شد؛ در انتظار
   * همگام‌سازی»; one the queue already retried without success reads as
   * «همگام‌سازی نشد». Nothing is shown for rows the queue knows nothing about.
   */
  const syncStateFor = useCallback(
    (occurrenceId: string): RowSyncState | undefined => {
      const ops = queue.filter((op) => op.occurrenceId === occurrenceId);
      if (ops.length === 0) return undefined;
      return ops.some((op) => op.retryCount > 0) ? "failed" : "queued";
    },
    [queue],
  );

  // The queue keeps an op whose server answer stayed 5xx/network; the banner
  // press runs the real sync engine — a recovery action, not decoration.
  const failedSyncCount = queue.filter((op) => op.retryCount > 0).length;

  const renderLoadingSkeleton = () => {
    return (
      <View style={styles.loadingSkeletonWrap} testID="today-loading-skeleton">
        {/* Skeleton Group 1 */}
        <View style={styles.timeGroup}>
          <View style={styles.timeSectionHeader}>
            <Skeleton width={72} height={16} radius={theme.radius.sm} />
          </View>
          <View style={styles.medicationRowContainer}>
            <View style={styles.medicationCardWrapper}>
              <View style={styles.skeletonCardBox}>
                <View style={styles.skeletonCardInner}>
                  <Skeleton width={38} height={38} round />
                  <View style={{ flex: 1, gap: 6 }}>
                    <Skeleton width="60%" height={16} radius={theme.radius.sm} />
                    <Skeleton width="40%" height={12} radius={theme.radius.sm} />
                  </View>
                </View>
              </View>
            </View>
            <View style={[styles.quickCircleBtn, styles.skeletonQuickCircle]} />
          </View>
        </View>

        {/* Skeleton Group 2 */}
        <View style={styles.timeGroup}>
          <View style={styles.timeSectionHeader}>
            <Skeleton width={72} height={16} radius={theme.radius.sm} />
          </View>
          <View style={styles.medicationRowContainer}>
            <View style={styles.medicationCardWrapper}>
              <View style={styles.skeletonCardBox}>
                <View style={styles.skeletonCardInner}>
                  <Skeleton width={38} height={38} round />
                  <View style={{ flex: 1, gap: 6 }}>
                    <Skeleton width="50%" height={16} radius={theme.radius.sm} />
                    <Skeleton width="30%" height={12} radius={theme.radius.sm} />
                  </View>
                </View>
              </View>
            </View>
            <View style={[styles.quickCircleBtn, styles.skeletonQuickCircle]} />
          </View>
        </View>
      </View>
    );
  };

  const renderEmptyState = () => {
    // Local-first rows are real data. A pending/failed server query may
    // replace an empty screen, but must never hide doses already durable
    // on this device.
    if (isLoading && reminders.length === 0) {
      return renderLoadingSkeleton();
    }
    if (isError && hasPatientContext !== false && reminders.length === 0) {
      return (
        <ErrorState
          message="خطا در دریافت اطلاعات"
          onRetry={() => refetch()}
          retryLabel="تلاش مجدد"
        />
      );
    }
    if (reminders.length === 0) {
      if (isFuture) {
        return (
          <EmptyState
            illustration="planEmpty"
            title="برای این روز یادآوری ثبت نشده است"
            message="از بخش درمان می‌توانید برنامه‌های خود را اضافه کنید."
            actionLabel="رفتن به برنامه‌های درمان"
            onAction={() =>
              navigationRef.navigate(Routes.Tabs.Treatment, {
                screen: Routes.Treatment.Home,
              })
            }
            secondaryActionLabel="بازگشت به امروز"
            onSecondaryAction={() => setSelectedDate(dateFromDayKey(todayDayKey))}
          />
        );
      }
      if (isPast) {
        return (
          <EmptyState
            illustration="history"
            title="در این روز یادآوری ثبت نشده بود"
          />
        );
      }
      // UX-027: «nothing scheduled» must not claim «everything is done» —
      // an empty day is simply an empty day. م۴/ب۷: invite the first health
      // action without equating "health plan" with "prescription medication".
      return (
        <EmptyState
          illustration="welcome"
          title="برنامه‌ای برای امروز ندارید"
          message="روز شما آرام و بدون یادآوری ثبت‌شده است ✨"
          actionLabel="رفتن به برنامه‌های درمان"
          onAction={() =>
            navigationRef.navigate(Routes.Tabs.Treatment, {
              screen: Routes.Treatment.Home,
            })
          }
          secondaryActionLabel="ثبت علائم"
          onSecondaryAction={() =>
            navigation.navigate(Routes.Today.SymptomEntry, {
              patientId: selfPatient?.patient_id,
            })
          }
        />
      );
    }
    return null;
  };

  return (
    <Screen
      contentPadding={0}
      edges={["top"]}
      topInsetColor={theme.colors.header.secondary.from}
    >
      <View style={styles.root}>
        <TodayHeader
          streak={streakState}
          onPressCalendar={() => setCalendarSheetVisible(true)}
          onPressMessages={() => navigation.navigate(Routes.Today.Messages)}
          onPressWallet={() =>
            navigationRef.navigate(Routes.Root.Consultation, {
              screen: Routes.Consultation.Wallet,
            })
          }
        />

        <OfflineBanner
          visible={!isConnected}
          queuedCount={isConnected ? undefined : queue.length}
        />

        {/* Sync status banner: solid status colour with pure-white text and
            icon. Three truthful states: active sync, queued-and-waiting, and
            retryable failures — never silent when work is pending. */}
        {isConnected && queue.length > 0 && failedSyncCount === 0 && (
          <View
            testID={
              isSyncing ? "today-syncing-banner" : "today-pending-sync-banner"
            }
            accessibilityLiveRegion="polite"
            accessibilityLabel={
              isSyncing
                ? `در حال همگام‌سازی ${toPersianDigits(queue.length)} مورد`
                : `${toPersianDigits(queue.length)} مورد در انتظار همگام‌سازی`
            }
            style={[styles.offlineBanner, styles.syncBanner]}
          >
            {isSyncing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <AppIcon name="RefreshCw" size={theme.icons.sm} color="#FFFFFF" />
            )}
            <AppText
              variant="captionMd"
              style={styles.syncBannerText}
              weight="medium"
            >
              {isSyncing
                ? `در حال همگام‌سازی ${toPersianDigits(queue.length)} مورد...`
                : `${toPersianDigits(queue.length)} مورد در انتظار همگام‌سازی`}
            </AppText>
          </View>
        )}

        {isConnected && failedSyncCount > 0 && (
          <Pressable
            testID="today-failed-sync-banner"
            accessibilityRole="button"
            accessibilityLabel={`همگام‌سازی ${toPersianDigits(failedSyncCount)} مورد ناموفق بود؛ برای تلاش دوباره فعال کنید`}
            onPress={() => void processQueue({ retryBlocked: true })}
            style={[
              styles.offlineBanner,
              styles.failedSyncBanner,
              styles.syncBanner,
            ]}
          >
            <AppIcon name="RefreshCw" size={theme.icons.sm} color="#FFFFFF" />
            <AppText
              variant="captionMd"
              style={styles.syncBannerText}
              weight="medium"
            >
              {`همگام‌سازی ${toPersianDigits(failedSyncCount)} مورد ناموفق بود؛ برای تلاش دوباره انتخاب کنید.`}
            </AppText>
          </Pressable>
        )}

        {actionFailure ? (
          <View style={styles.failureWrap}>
            <ErrorBanner
              message={
                actionFailure.action === "COMPLETE"
                  ? "ثبت «انجام شد» ناموفق بود. دوباره تلاش کنید."
                  : "ثبت «رد کردن» ناموفق بود. دوباره تلاش کنید."
              }
              actionLabel="تلاش دوباره"
              onAction={retryAction}
              onDismiss={() => setActionFailure(null)}
            />
          </View>
        ) : null}

        {/* Persian Week Calendar placed at top below header */}
        <View style={styles.calendarWrapper}>
          <PersianWeekCalendar
            selectedDate={selectedDate}
            todayDayKey={todayDayKey}
            onSelectDate={selectDate}
            onGoToToday={() => selectDate(new Date())}
          />
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
        >
          <DirectionalReveal
            key={dateParam}
            direction={revealDirection}
            style={styles.reveal}
          >
            {/* Overview Circular Trigger Button beneath calendar on the right.
                T-11 (FEAT-002): shown ONLY when Today is the selected day. */}
            {isToday ? (
            <View style={styles.overviewTriggerRow}>
              <Pressable
                testID="today-overview-trigger"
                accessibilityRole="button"
                accessibilityLabel="مشاهده وضعیت سلامت"
                onPress={() => setOverviewModalVisible(true)}
                style={({ pressed }) => [
                  styles.overviewTriggerBtn,
                  pressed && { opacity: 0.8, transform: [{ scale: 0.96 }] },
                ]}
              >
                <AppIcon
                  name="Sparkles"
                  size={20}
                  color={theme.colors.action.primary}
                />
              </Pressable>
            </View>
            ) : null}

            {/* Direct Confirmed Appointments on Today Tab */}
            <TodayAppointmentsSection
              selectedDate={selectedDate}
              onNavigateToBooking={(providerUserId) =>
                navigationRef.navigate(Routes.Root.Consultation, {
                  screen: Routes.Consultation.Booking,
                  params: { provider_user_id: providerUserId },
                })
              }
              onNavigateToWallet={() =>
                navigationRef.navigate(Routes.Root.Consultation, {
                  screen: Routes.Consultation.Wallet,
                })
              }
            />

            {reminders.length === 0 ? (
              renderEmptyState()
            ) : (
              <>
                {/* 1. Upcoming / Pending Task Groups */}
                {groupedPendingReminders.map((group) => {
                  const firstDueMs = new Date(
                    group.items[0]?.override_time ?? group.items[0]?.due_at,
                  ).getTime();
                  const hasDueTime = !Number.isNaN(firstDueMs);
                  // م۶: separate "not yet due" / "just due" / "overdue" so a
                  // near-future dose is not painted with an overdue alarm.
                  const isOverdue =
                    hasDueTime && firstDueMs <= nowMs - DUE_WINDOW_MS;
                  const isJustDue =
                    hasDueTime &&
                    firstDueMs <= nowMs &&
                    firstDueMs > nowMs - DUE_WINDOW_MS;
                  const timeStatus = isOverdue
                    ? "overdue"
                    : isJustDue
                      ? "due"
                      : "upcoming";
                  // Overdue groups carry NO "تأخیر" label and NO red text:
                  // only the time label's BACKGROUND and the quick-action
                  // circle beside each card turn red (owner direction).
                  const timeStatusLabel =
                    timeStatus === "due"
                      ? "سررسید"
                      : timeStatus === "upcoming"
                        ? "پیش از سررسید"
                        : null;
                  const timeStatusColor =
                    timeStatus === "due"
                      ? theme.colors.status.warningText
                      : theme.colors.text.tertiary;

                  return (
                    <View
                      key={`time-group-${group.timeKey}`}
                      style={styles.timeGroup}
                    >
                      {/* Time Section Label + explicit due-state pill (م۶) */}
                      <View
                        style={styles.timeSectionHeader}
                        testID={`time-section-${group.timeKey}`}
                      >
                        {isOverdue ? (
                          <View
                            style={[
                              styles.timeLabelPill,
                              {
                                backgroundColor:
                                  theme.colors.status.errorSoft,
                              },
                            ]}
                            testID={`time-label-${group.timeKey}`}
                          >
                            <AppText
                              variant="labelMd"
                              weight="bold"
                              style={styles.timeLabelTextOnSoftError}
                            >
                              {group.timeLabel}
                            </AppText>
                          </View>
                        ) : (
                          <AppText
                            variant="labelMd"
                            weight="bold"
                            style={[
                              styles.timeLabelText,
                              isJustDue && {
                                color: timeStatusColor,
                              },
                            ]}
                          >
                            {group.timeLabel}
                          </AppText>
                        )}
                        {timeStatusLabel ? (
                          <AppText
                            variant="captionSm"
                            weight="medium"
                            style={{ color: timeStatusColor }}
                            testID={`time-status-${group.timeKey}`}
                          >
                            {timeStatusLabel}
                          </AppText>
                        ) : null}
                      </View>

                      {group.items.map((r) => {
                        const isCompleted = isOccurrenceDone(r.status);
                        const isCompleting = Boolean(
                          completingIds[r.occurrence_id],
                        );
                        const isRowDone = isCompleted || isCompleting;

                        const rowPmId = patientMedicationIdOf(r);
                        const row = (
                          <ReminderTimelineItem
                            item={r}
                            serverRemainingCount={
                              rowPmId
                                ? (serverInventoryByPmId.get(rowPmId) ?? undefined)
                                : undefined
                            }
                            hideTime={true}
                            onPress={() => handleNavigateToOccurrenceDetail(r)}
                            syncState={syncStateFor(r.occurrence_id)}
                            isCompleting={isCompleting}
                            isLoadingAction={
                              isCompleting ||
                              completeMutation.isPending ||
                              skipMutation.isPending
                            }
                            hideActions={isPast || isFuture} // Past and future days are read-only
                          />
                        );

                        return (
                          <View
                            key={`row-${r.occurrence_id}`}
                            style={styles.medicationRowContainer}
                          >
                            {/* 90% Card Box */}
                            <View style={styles.medicationCardWrapper}>
                              {row}
                            </View>

                            {/* 10% Circular Action Button OUTSIDE the Card Box */}
                            {!isPast && !isFuture && (
                              <Pressable
                                testID={`quick-action-circle-${r.occurrence_id}`}
                                accessibilityRole="button"
                                accessibilityLabel={
                                  isRowDone
                                    ? "مصرف دارو تأیید شده"
                                    : "تأیید مصرف سریع دارو"
                                }
                                disabled={
                                  isRowDone || completeMutation.isPending
                                }
                                onPress={() => handleComplete(r.occurrence_id)}
                                style={({ pressed }) => [
                                  styles.quickCircleBtn,
                                  isRowDone
                                    ? styles.quickCircleCompleted
                                    : styles.quickCirclePending,
                                  !isRowDone &&
                                    isOverdue &&
                                    styles.quickCircleOverdue,
                                  pressed &&
                                    !isRowDone && {
                                      opacity: 0.7,
                                      transform: [{ scale: 0.94 }],
                                    },
                                ]}
                              >
                                {isRowDone ? (
                                  <AppIcon
                                    name="Check"
                                    size={20}
                                    color="#FFFFFF"
                                  />
                                ) : null}
                              </Pressable>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  );
                })}

                {/* 1b. Skipped / missed outcomes — visible with their real
                    status, never offered a quick-complete button. */}
                {unresolvedOutcomeReminders.length > 0 && (
                  <View
                    style={styles.unresolvedSection}
                    testID="today-unresolved-outcomes-section"
                  >
                    <AppText
                      variant="labelMd"
                      weight="bold"
                      color="secondary"
                      style={styles.unresolvedTitle}
                    >
                      {`رد یا فراموش‌شده (${toPersianDigits(unresolvedOutcomeReminders.length)})`}
                    </AppText>
                    {unresolvedOutcomeReminders.map((r) => {
                      const isMissed = r.status?.toUpperCase() === "MISSED";
                      return (
                        <Pressable
                          key={`unresolved-${r.occurrence_id}`}
                          onPress={() => handleNavigateToOccurrenceDetail(r)}
                          accessibilityRole="button"
                          accessibilityLabel={`مشاهده جزئیات ${getOccurrenceTitle(r, localMedicationByKey)}، ${isMissed ? "فراموش شد" : "رد شد"}`}
                          style={styles.unresolvedRow}
                        >
                          <AppText
                            variant="bodyMd"
                            color="secondary"
                            numberOfLines={1}
                            style={styles.unresolvedRowText}
                          >
                            {getOccurrenceTitle(r, localMedicationByKey)}
                          </AppText>
                          <AppIcon
                            name={isMissed ? "TriangleAlert" : "CircleSlash"}
                            size={theme.icons.sm}
                            color={
                              isMissed
                                ? theme.colors.status.error
                                : theme.colors.text.tertiary
                            }
                          />
                          <AppText
                            variant="captionMd"
                            color={isMissed ? "error" : "tertiary"}
                            weight="bold"
                          >
                            {isMissed ? "فراموش شد" : "رد شد"}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                {/* 2. Resolved Tasks Accordion (Positioned beneath all upcoming task groups, or directly under date picker when all tasks are resolved) */}
                {completedReminders.length > 0 && (
                  <View style={styles.completedSection} testID="today-resolved-tasks-section">
                    <Pressable
                      style={({ pressed }) => [
                        styles.completedHeader,
                        pressed && styles.completedHeaderPressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={
                        showCompleted
                          ? "بستن فهرست کارهای انجام‌شده"
                          : "نمایش فهرست کارهای انجام‌شده"
                      }
                      onPress={toggleCompleted}
                    >
                      <View style={styles.resolvedHeaderTitleRow}>
                        <AppText variant="bodyMd" weight="bold" color="primary">
                          کارهای انجام‌شده
                        </AppText>
                        <View style={styles.resolvedCountBadge}>
                          <AppText variant="captionSm" weight="bold" style={styles.resolvedCountText}>
                            {toPersianDigits(completedReminders.length)}
                          </AppText>
                        </View>
                      </View>
                      <View
                        style={{
                          transform: [
                            { rotate: showCompleted ? "180deg" : "0deg" },
                          ],
                        }}
                      >
                        <AppIcon
                          name="ChevronDown"
                          size={20}
                          color={theme.colors.text.secondary}
                        />
                      </View>
                    </Pressable>

                    {showCompleted && (
                      <View style={styles.completedGroupsContainer}>
                        {groupedCompletedReminders.map((group) => (
                          <View
                            key={`completed-group-${group.timeKey}`}
                            style={styles.completedGroupCard}
                          >
                            {/* Time of completion */}
                            <View style={styles.completedGroupHeader}>
                              <AppIcon
                                name="Clock"
                                size={14}
                                color={theme.colors.text.tertiary}
                              />
                              <AppText
                                variant="captionMd"
                                weight="bold"
                                color="tertiary"
                              >
                                {group.timeLabel}
                              </AppText>
                            </View>

                            {/* Completed items inside this time slot */}
                            {group.items.map((r, idx) => {
                              const title = getOccurrenceTitle(r, localMedicationByKey);
                              const completedAppearance =
                                resolveOccurrenceAppearance(
                                  r,
                                  localPresentationForOccurrence(
                                    r,
                                    localMedicationByKey,
                                  ),
                                );
                              const category =
                                (r.reminder?.metadata?.category as
                                  | string
                                  | undefined) ||
                                (r.reminder?.schedule_config?.metadata
                                  ?.category as string | undefined) ||
                                (
                                  r.reminder?.entity as
                                    | { category?: string }
                                    | undefined
                                )?.category;

                              const isMeasurement =
                                r.reminder?.entity_type ===
                                  "measurement_plan" ||
                                r.reminder?.entity_type === "measurement";
                              const isActivity =
                                r.reminder?.entity_type === "activity_plan" ||
                                r.reminder?.entity_type === "activity";
                              const isSymptom =
                                r.reminder?.entity_type === "symptom_plan" ||
                                r.reminder?.entity_type === "symptom";

                              const entityIcon = isMeasurement
                                ? measurementCategoryIcon(category || title)
                                : isActivity
                                  ? activityCategoryIcon(category || title)
                                  : isSymptom
                                    ? "Smile"
                                    : "Pill";

                              // Same amount rule as pending rows — override,
                              // else scheduled quantity, else the quantity
                              // on the local medication record; else nothing
                              // (never a placeholder dose), formatted by the
                              // shared dose formatter exactly like pending rows.
                              const completedLocalOccurrence =
                                parseLocalOccurrenceId(r.occurrence_id);
                              const completedLocalRecord = (
                                localMedicationRecords ?? []
                              ).find((record) => {
                                if (
                                  completedLocalOccurrence &&
                                  record.localId ===
                                    completedLocalOccurrence.localId
                                ) {
                                  return true;
                                }
                                const entityId = r.reminder?.entity_id;
                                if (
                                  entityId &&
                                  (record.localId === entityId ||
                                    record.server?.planId === entityId)
                                ) {
                                  return true;
                                }
                                const pmId =
                                  r.reminder?.patient_medication_id ??
                                  r.reminder?.entity
                                    ?.patient_medication_id ??
                                  r.reminder?.metadata
                                    ?.patient_medication_id;
                                return (
                                  !!pmId &&
                                  record.server?.patientMedicationId === pmId
                                );
                              });
                              const doseRaw =
                                r.override_dose ||
                                r.reminder?.schedule_config
                                  ?.quantity_per_dose ||
                                completedLocalRecord?.submission?.schedule
                                  ?.quantity_per_dose ||
                                "";
                              const dose = doseRaw
                                ? (formatPersianDoseFa(
                                    String(doseRaw),
                                    resolveOccurrenceDosageForm(r) ||
                                      completedLocalRecord?.draft
                                        ?.medication?.dosageForm,
                                  ) ?? "")
                                : "";

                              return (
                                <Pressable
                                  key={`completed-item-${r.occurrence_id}`}
                                  style={[
                                    styles.completedItemRow,
                                    idx < group.items.length - 1 &&
                                      styles.completedItemDivider,
                                  ]}
                                  onPress={() =>
                                    handleNavigateToOccurrenceDetail(r)
                                  }
                                  accessibilityRole="button"
                                  accessibilityLabel={`مشاهده جزئیات ${title}`}
                                >
                                  {/* Right side: Icon + Title + Prescribed label + Dose */}
                                  <View style={styles.completedItemRight}>
                                    {/* Icon shown only when the treatment record carries a
                                        chosen appearance (icon and/or color);
                                        a null icon/color renders nothing —
                                        no dosage-form fallback glyph. */}
                                    {isMeasurement ||
                                    isActivity ||
                                    isSymptom ? (
                                      <View style={styles.completedIconCircle}>
                                        <AppIcon
                                          name={entityIcon}
                                          size={18}
                                          color={theme.colors.text.tertiary}
                                        />
                                      </View>
                                    ) : completedAppearance.icon ||
                                      completedAppearance.color ? (
                                      <View style={styles.completedIconCircle}>
                                        <MedicationAppearanceGlyph
                                          icon={completedAppearance.icon}
                                          dosageForm={resolveOccurrenceDosageForm(r)}
                                          size={18}
                                          color={
                                            completedAppearance.color
                                              ? medicationAppearanceInk(
                                                  theme,
                                                  completedAppearance.color,
                                                )
                                              : theme.colors.text.tertiary
                                          }
                                          fill={
                                            completedAppearance.color
                                              ? medicationAppearanceFill(
                                                  theme,
                                                  completedAppearance.color,
                                                )
                                              : undefined
                                          }
                                          fallbackColor={
                                            completedAppearance.color
                                              ? medicationAppearanceFallbackInk(
                                                  theme,
                                                  completedAppearance.color,
                                                )
                                              : theme.colors.text.tertiary
                                          }
                                        />
                                      </View>
                                    ) : null}
                                    <View style={styles.completedTextContainer}>
                                      <AppText
                                        variant="bodyMd"
                                        weight="bold"
                                        numberOfLines={1}
                                        style={styles.completedTitleText}
                                      >
                                        {title}
                                      </AppText>
                                      {dose ? (
                                        <AppText
                                          variant="captionSm"
                                          color="secondary"
                                          style={styles.completedDoseText}
                                        >
                                          {dose}
                                        </AppText>
                                      ) : null}
                                    </View>
                                  </View>

                                  {/* Left side: Completed Checkmark Icon badge */}
                                  <View style={styles.completedStatusBadge}>
                                    <AppIcon
                                      name="CircleCheck"
                                      size={22}
                                      strokeWidth={2.5}
                                      color={theme.colors.status.success}
                                    />
                                  </View>
                                </Pressable>
                              );
                            })}
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                )}
              </>
            )}

            {/*
          Personalised content, and only on today's own view: the feed endpoint has no date
          parameter, so showing it under another day would imply the backend chose articles
          for a date it was never asked about. It sits below the day's reminders, and it
          disappears by itself when the backend has nothing — Today stays a utility first.
        */}
            <TodayCareTasks selectedDate={selectedDate} />

            {isToday ? <TodayContentSection /> : null}
          </DirectionalReveal>
        </ScrollView>

        <FloatingAddButton
          onPress={() => setAddSheetVisible(true)}
          label="افزودن"
          accessibilityLabel="افزودن مورد جدید به برنامهٔ درمان"
          testID="today-add-fab"
        />
      </View>

      <DailyHealthOverviewModal
        visible={overviewModalVisible}
        dayStatus={dayStatus}
        onClose={() => setOverviewModalVisible(false)}
        totalTasks={totalEligibleTasks}
        completedTasks={completedEligibleTasks}
        remainingTasks={remainingEligibleTasks}
        progressPercent={dailyProgressPercent}
        streakState={streakState}
        isToday={isToday}
        isPast={isPast}
        isFuture={isFuture}
        selectedDate={selectedDate}
        isLoading={isLoading}
      />

      <TodayCalendarSheet
        key={`today-calendar-${calendarSheetVisible}-${dateParam}`}
        visible={calendarSheetVisible}
        onClose={() => setCalendarSheetVisible(false)}
        selectedDate={selectedDate}
        todayDayKey={todayDayKey}
        streakState={streakState}
        streakDayKeys={calendarStreakKeys}
        appointmentDayKeys={calendarAppointmentKeys}
        runoutDayKeys={calendarRunoutKeys}
        onSelectDay={(date) => {
          selectDate(date);
          setCalendarSheetVisible(false);
        }}
        onMonthChange={handleCalendarMonthChange}
      />

      <TreatmentAddSheet
        visible={addSheetVisible}
        onClose={() => setAddSheetVisible(false)}
        onSelectSection={openAddFlow}
      />

    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    root: { flex: 1 },
    reveal: { flexGrow: 1 },
    calendarWrapper: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.xs,
      paddingBottom: theme.spacing.xs,
    },
    overviewTriggerRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "flex-start",
      marginBottom: theme.spacing.sm,
      marginTop: 2,
    },
    overviewTriggerBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      ...theme.shadows.xs,
    },
    scroll: { flex: 1 },
    scrollContent: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: 4,
      paddingBottom: theme.spacing["6xl"] + theme.spacing.lg,
      flexGrow: 1,
    },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    completedSection: {
      marginTop: 4,
      marginBottom: theme.spacing.xl,
    },
    completedHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.lg,
      marginBottom: theme.spacing.xs,
    },
    completedHeaderPressed: {
      backgroundColor: theme.colors.border.secondary,
      opacity: 0.85,
      transform: [{ scale: 0.99 }],
    },
    resolvedHeaderTitleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    resolvedCountBadge: {
      backgroundColor: theme.colors.status.success + "20",
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
      borderRadius: theme.radius.full,
    },
    resolvedCountText: {
      color: theme.colors.status.success,
    },
    completedGroupsContainer: {
      gap: theme.spacing.sm,
      width: "100%",
    },
    completedGroupCard: {
      width: "100%",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      marginBottom: theme.spacing.xs,
    },
    completedGroupHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      marginBottom: theme.spacing.sm,
    },
    completedItemRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 4,
      width: "100%",
    },
    completedItemDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
      paddingBottom: theme.spacing.sm,
      marginBottom: theme.spacing.sm,
    },
    completedItemRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      flex: 1,
    },
    completedIconCircle: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    completedTextContainer: {
      flex: 1,
      justifyContent: "center",
    },
    completedTitleText: {
      color: theme.colors.text.primary,
      textAlign: "right",
      // Owner direction: the completed task's NAME carries a strikethrough
      // line — nothing else in this section changes.
      textDecorationLine: "line-through",
    },
    completedDoseText: {
      textAlign: "right",
      marginTop: 2,
    },
    completedStatusBadge: {
      paddingLeft: 10,
      marginLeft: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    offlineBanner: {
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.lg,
    },
    failureWrap: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
    },
    allDoneBox: {
      alignItems: "center",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.xl,
      marginBottom: theme.spacing.lg,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
    },
    failedSyncBanner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.status.warning,
    },
    syncBanner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.status.info,
    },
    syncBannerText: {
      color: "#FFFFFF",
      textAlign: "right",
      flexShrink: 1,
    },
    unresolvedSection: {
      marginBottom: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    unresolvedTitle: { marginBottom: 2 },
    unresolvedRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.lg,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
    },
    unresolvedRowText: { flex: 1 },
    timeGroup: {
      marginBottom: theme.spacing.md,
    },
    timeSectionHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      marginBottom: theme.spacing.xs,
      marginTop: theme.spacing.sm,
      paddingHorizontal: 2,
    },
    timeLabelText: {
      fontSize: 13,
      color: theme.colors.text.secondary,
      fontWeight: "bold",
    },
    // Overdue only: the time label's background turns red (owner
    // direction) — the text itself stays readable in white on red.
    timeLabelPill: {
      borderRadius: theme.radius.full,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
    },
    timeLabelTextOnSoftError: {
      fontSize: 13,
      color: theme.colors.status.errorText,
      fontWeight: "bold",
    },
    medicationRowContainer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.sm,
      width: "100%",
    },
    medicationCardWrapper: {
      flex: 1,
    },
    quickCircleBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1.5,
    },
    quickCirclePending: {
      borderColor: theme.colors.border.strong,
      backgroundColor: theme.colors.background.surface,
    },
    // Overdue pending rows: soft red fill; the passed time is signalled
    // by the stronger (darker) border, not a stronger fill. The card box
    // itself is never painted red.
    quickCircleOverdue: {
      borderColor: theme.colors.status.error,
      backgroundColor: theme.colors.status.errorSoft,
    },
    quickCircleCompleted: {
      borderColor: theme.colors.status.success,
      backgroundColor: theme.colors.status.success,
      shadowColor: theme.colors.status.success,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.25,
      shadowRadius: 4,
      elevation: 2,
    },
    loadingSkeletonWrap: {
      gap: theme.spacing.sm,
      width: "100%",
    },
    skeletonGroup: {
      marginBottom: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    skeletonHeaderRow: {
      flexDirection: "row-reverse",
      paddingHorizontal: 2,
      marginBottom: 2,
    },
    skeletonCardBox: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      minHeight: 68,
      justifyContent: "center",
    },
    skeletonCardInner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    skeletonQuickCircle: {
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.disabled,
    },
  });
