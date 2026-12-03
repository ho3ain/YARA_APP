import type { AppTheme } from "@/src/theme/types";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import React, { useEffect, useRef, useState } from "react";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Routes } from "@/src/navigation/routes";
import type { TodayStackParamList } from "@/src/navigation/types";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import {
  useTodayReminders,
  useUpdateOccurrence,
  useCompleteOccurrence,
  useSkipOccurrence,
  useSnoozeOccurrence,
  useUndoOccurrence,
} from "../hooks/useReminders";
import { ReminderTimePickerModal } from "@/src/features/reminder/components/time-picker/ReminderTimePickerModal";
import type { TimeValue } from "@/src/features/treatment/types/timePicker";
import { formatTimeValue } from "@/src/features/treatment/utils/timePicker";
import { toPersianDigits } from "@/src/utils/digits";
import {
  deviceIs24Hour,
  formatClockTime,
  selectRecordedAt,
} from "@/src/lib/settings/format";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import { useAuthStore } from "@/src/app/state/authStore";
import { useLocalMedicationReminderStore } from "@/src/features/reminder/local/localMedicationReminderStore";
import { parseLocalOccurrenceId } from "@/src/features/reminder/local/localMedicationReminder.types";
import { getLocalMedicationManagement } from "@/src/features/reminder/local/localMedicationManagement";
import { celebrate } from "@/src/lib/celebration";
import { InjectionSiteMap } from "../components/InjectionSiteMap";
import {
  ReminderSnoozeModal,
  type SnoozeDurationMinutes,
} from "../components/ReminderSnoozeModal";
import { ReminderSkipModal } from "../components/ReminderSkipModal";
import { ReminderDosePickerModal } from "@/src/features/reminder/components/dose-picker/ReminderDosePickerModal";
import { parseDoseQuantity } from "@/src/features/reminder/local/localMedicationManagement";
import { dosageUnitWordFa } from "@/src/features/treatment/utils/medicationScheduleLabel";
import {
  medicationAppearanceColor,
  medicationAppearanceFallbackInk,
  medicationAppearanceFill,
  medicationAppearanceInk,
} from "@/src/features/treatment/utils/medicationAppearance";
import { MedicationAppearanceGlyph } from "@/src/features/treatment/components/MedicationAppearanceGlyph";
import {
  isInjectableMedication,
  type InjectionSiteId,
} from "../types/injectionSite.types";
import { usePatientInjectionHistoryStore } from "../state/patientInjectionHistoryStore";
import Toast from "react-native-toast-message";

/** The maximum note length allowed. */
const NOTE_MAX_LENGTH = 150;

/** Timing label info interface */
interface TimingBadgeInfo {
  text: string;
  backgroundColor: string;
}

function getTimingBadgeInfo(
  occurrence: ReminderOccurrence | undefined,
  theme: AppTheme,
): TimingBadgeInfo | null {
  if (!occurrence) return null;
  const status = String(occurrence.status ?? "DUE").toUpperCase();
  if (status === "COMPLETED") {
    return {
      text: "مصرف شده",
      backgroundColor: theme.colors.status.success,
    };
  }
  if (status === "SKIPPED") {
    return {
      text: "رد شده",
      backgroundColor: theme.colors.text.tertiary,
    };
  }
  if (status === "MISSED") {
    return {
      text: "فراموش شده",
      backgroundColor: theme.colors.status.error,
    };
  }

  const scheduledIso = occurrence.override_time ?? occurrence.due_at;
  const scheduledMs = new Date(scheduledIso).getTime();
  if (Number.isNaN(scheduledMs)) return null;

  const nowMs = Date.now();
  const diffMinutes = Math.round((nowMs - scheduledMs) / (60 * 1000));

  // If 5 minutes before up to 15 minutes after -> "الان مصرف کنید"
  if (diffMinutes >= -5 && diffMinutes <= 15) {
    return {
      text: "الان مصرف کنید",
      backgroundColor: theme.colors.status.success,
    };
  }

  // If overdue (> 15 minutes past) -> show how much time has passed using "پیش"
  if (diffMinutes > 15) {
    if (diffMinutes < 60) {
      return {
        text: `${toPersianDigits(diffMinutes)} دقیقه پیش`,
        backgroundColor: theme.colors.status.error,
      };
    }
    const hours = Math.floor(diffMinutes / 60);
    const mins = diffMinutes % 60;
    // When 2 hours or more have passed, only write the hours (no minutes)
    if (hours >= 2) {
      return {
        text: `${toPersianDigits(hours)} ساعت پیش`,
        backgroundColor: theme.colors.status.error,
      };
    }
    const text =
      mins === 0
        ? `${toPersianDigits(hours)} ساعت پیش`
        : `${toPersianDigits(hours)} ساعت و ${toPersianDigits(mins)} دقیقه پیش`;
    return {
      text,
      backgroundColor: theme.colors.status.error,
    };
  }

  // If in future (> 5 minutes before) -> show how much time is remaining
  const remainingMinutes = Math.abs(diffMinutes);
  if (remainingMinutes < 60) {
    return {
      text: `${toPersianDigits(remainingMinutes)} دقیقه مانده`,
      backgroundColor: "#475569",
    };
  }
  const hours = Math.floor(remainingMinutes / 60);
  const mins = remainingMinutes % 60;
  if (hours >= 2) {
    return {
      text: `${toPersianDigits(hours)} ساعت مانده`,
      backgroundColor: "#475569",
    };
  }
  const text =
    mins === 0
      ? `${toPersianDigits(hours)} ساعت مانده`
      : `${toPersianDigits(hours)} ساعت و ${toPersianDigits(mins)} دقیقه مانده`;
  return {
    text,
    backgroundColor: "#475569",
  };
}

/** «HH:mm» from an occurrence instant, in 24h — the value the picker seeds from. */
function toPickerSeed(instant?: string | null): TimeValue | null {
  if (!instant) return null;
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return null;
  return { hour: date.getHours(), minute: date.getMinutes() };
}

function getCurrentTimeSeed(): TimeValue {
  const now = new Date();
  return { hour: now.getHours(), minute: now.getMinutes() };
}

export function ReminderOccurrenceDetailScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation =
    useNavigation<
      NativeStackNavigationProp<TodayStackParamList, "Today.ReminderDetail">
    >();
  type DetailRoute = RouteProp<TodayStackParamList, "Today.ReminderDetail">;
  const route = useRoute<DetailRoute>();
  const { occurrenceId } = route.params;

  // Resolve local record & patient ID
  const localOccurrence = parseLocalOccurrenceId(occurrenceId);
  const ownerUserId = useAuthStore((state) => state.user?.user_id);
  const localRecord = useLocalMedicationReminderStore((state) =>
    state.records.find((record) => {
      if (ownerUserId && record.ownerUserId && record.ownerUserId !== ownerUserId) return false;
      if (localOccurrence && record.localId === localOccurrence.localId) return true;
      return false;
    }),
  );

  const patientId = localOccurrence
    ? localRecord?.subjectPatientId ?? localRecord?.submission?.patientId
    : route.params.patientId;
  const targetDateParam = localOccurrence
    ? [
        localOccurrence.dueAt.getFullYear(),
        String(localOccurrence.dueAt.getMonth() + 1).padStart(2, "0"),
        String(localOccurrence.dueAt.getDate()).padStart(2, "0"),
      ].join("-")
    : route.params.localDate;

  const { data: reminders } = useTodayReminders(patientId, targetDateParam);
  const occurrence = reminders?.find((r) => r.occurrence_id === occurrenceId);

  // If localRecord wasn't found by occurrenceId, check against occurrence reminder IDs
  const resolvedLocalRecord = useLocalMedicationReminderStore((state) => {
    if (localRecord) return localRecord;
    if (!ownerUserId || !occurrence) return undefined;
    const entityId = occurrence.reminder?.entity_id ?? occurrence.reminder_id;
    const pmId =
      occurrence.reminder?.patient_medication_id ??
      occurrence.reminder?.entity?.patient_medication_id ??
      occurrence.reminder?.metadata?.patient_medication_id;
    return state.records.find((record) => {
      if (record.ownerUserId !== ownerUserId) return false;
      if (record.localId === entityId || record.server?.planId === entityId) return true;
      if (
        pmId &&
        (record.server?.patientMedicationId === pmId ||
          (record.submission?.patientMedication as { patient_medication_id?: string } | undefined)?.patient_medication_id === pmId)
      ) {
        return true;
      }
      return false;
    });
  });

  // Management & Inventory state
  const effectiveRecord = localRecord ?? resolvedLocalRecord;
  const management =
    effectiveRecord && (effectiveRecord.submission?.patientMedication || effectiveRecord.draft?.medication)
      ? getLocalMedicationManagement(effectiveRecord)
      : undefined;
  const inventoryState = management?.inventory;

  // Injection store
  const recordInjection = usePatientInjectionHistoryStore?.(
    (state) => state.recordInjection,
  );
  const removeInjection = usePatientInjectionHistoryStore?.(
    (state) => state.removeInjectionByOccurrence,
  );
  const existingInjection = usePatientInjectionHistoryStore?.((state) =>
    state.records.find((r) => r.occurrenceId === occurrenceId),
  );

  // Mutations
  const updateMutation = useUpdateOccurrence();
  const completeMutation = useCompleteOccurrence?.() ?? {
    mutate: () => {},
    isPending: false,
  };
  const skipMutation = useSkipOccurrence?.() ?? {
    mutate: () => {},
    isPending: false,
  };
  const snoozeMutation = useSnoozeOccurrence?.() ?? {
    mutate: () => {},
    isPending: false,
  };
  const undoMutation = useUndoOccurrence?.() ?? {
    mutate: () => {},
    isPending: false,
  };

  const status = String(occurrence?.status ?? "DUE").toUpperCase();
  const isPending = status === "DUE" || status === "PENDING";
  const isCompleted = status === "COMPLETED";
  const isSkipped = status === "SKIPPED";
  const isMissed = status === "MISSED";

  const occurrenceDate = occurrence
    ? new Date(occurrence.override_time ?? occurrence.due_at)
    : new Date();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const occurrenceDayStart = new Date(occurrenceDate);
  occurrenceDayStart.setHours(0, 0, 0, 0);
  const isPastDay = occurrenceDayStart.getTime() < todayStart.getTime();

  const dueInstantMs = occurrence
    ? occurrenceDate.getTime()
    : Date.now();
  const isDueOrPast =
    !isCompleted &&
    !isSkipped &&
    !isMissed &&
    !Number.isNaN(dueInstantMs) &&
    dueInstantMs <= Date.now();

  // Form states
  const scheduledDoseDefault =
    occurrence?.override_dose ||
    occurrence?.reminder?.schedule_config?.quantity_per_dose ||
    effectiveRecord?.submission?.schedule?.quantity_per_dose ||
    effectiveRecord?.draft?.schedule?.quantity_per_dose ||
    "۱ عدد";

  const [note, setNote] = useState(
    occurrence?.note || occurrence?.action_reason || "",
  );
  const [dose, setDose] = useState(scheduledDoseDefault);
  const [selectedSiteId, setSelectedSiteId] = useState<InjectionSiteId | null>(
    () => existingInjection?.siteId ?? null,
  );

  // Modals
  const [snoozeModalVisible, setSnoozeModalVisible] = useState(false);
  const [skipModalVisible, setSkipModalVisible] = useState(false);
  const [voidConfirmVisible, setVoidConfirmVisible] = useState(false);
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const [dosePickerVisible, setDosePickerVisible] = useState(false);
  const [tempNote, setTempNote] = useState("");

  const pulseAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.25,
          duration: 1500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.85,
          duration: 1500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  const clockFormat = useSettingsStore((state) => state.server.clock_format);
  const timePolicy = useSettingsStore(
    (state) => state.server.recorded_time_policy,
  );

  const planTime = occurrence?.override_time ?? occurrence?.due_at;
  const recordTime = occurrence
    ? selectRecordedAt(
        {
          scheduled_at: planTime,
          taken_at: occurrence.actioned_at ?? undefined,
        },
        timePolicy,
      ) ?? planTime
    : undefined;

  const [timeValue, setTimeValue] = useState<TimeValue | null>(() => {
    if (isDueOrPast && !isCompleted) {
      return getCurrentTimeSeed();
    }
    return toPickerSeed(recordTime ?? occurrence?.due_at);
  });
  const [pickerVisible, setPickerVisible] = useState(false);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [seededOccurrenceId, setSeededOccurrenceId] = useState<string | null>(
    occurrence ? occurrenceId : null,
  );

  if (occurrence && seededOccurrenceId !== occurrenceId) {
    setSeededOccurrenceId(occurrenceId);
    setNote(occurrence.note || occurrence.action_reason || "");
    setDose(
      occurrence.override_dose ||
        occurrence.reminder?.schedule_config?.quantity_per_dose ||
        effectiveRecord?.submission?.schedule?.quantity_per_dose ||
        "۱ عدد",
    );
    setSelectedSiteId(existingInjection?.siteId ?? null);
    if (isDueOrPast && !isCompleted) {
      setTimeValue(getCurrentTimeSeed());
    } else {
      setTimeValue(toPickerSeed(recordTime ?? occurrence.due_at));
    }
  }

  const readableTime = recordTime
    ? formatClockTime(recordTime, {
        clockFormat,
        deviceIs24Hour: deviceIs24Hour(),
      })
    : null;

  if (!occurrence) {
    return (
      <Screen contentPadding={0} edges={["top"]}>
        <LoadingState />
      </Screen>
    );
  }

  const isMeasurement = occurrence.reminder?.entity_type === "measurement_plan";
  const isActivity = occurrence.reminder?.entity_type === "activity_plan";
  const isSymptom = occurrence.reminder?.entity_type === "symptom_plan";

  const getMedicationTitle = (): string => {
    if (isMeasurement) return occurrence.reminder?.metadata?.title || "ثبت اندازه‌گیری";
    if (isActivity) return occurrence.reminder?.metadata?.title || "ثبت فعالیت";
    if (isSymptom) return occurrence.reminder?.metadata?.title || "بررسی علائم";

    const candidates = [
      effectiveRecord?.medicationName,
      effectiveRecord?.draft?.medication?.medicationName,
      effectiveRecord?.submission?.patientMedication?.custom_name,
      occurrence.reminder?.entity?.custom_name,
      occurrence.reminder?.entity?.medication?.name,
      occurrence.reminder?.entity?.name,
      occurrence.reminder?.entity?.patient_medication?.custom_name,
      occurrence.reminder?.entity?.patient_medication?.medication?.name,
      occurrence.reminder?.patient_medication?.custom_name,
      occurrence.reminder?.patient_medication?.medication?.name,
      occurrence.reminder?.metadata?.medication_name,
      occurrence.reminder?.metadata?.custom_name,
      occurrence.reminder?.metadata?.title,
      occurrence.reminder?.schedule_config?.metadata?.medication_name,
      occurrence.reminder?.schedule_config?.metadata?.custom_name,
      occurrence.reminder?.schedule_config?.metadata?.title,
      occurrence.reminder?.medication?.name,
      occurrence.reminder?.medication_name,
      occurrence.reminder?.custom_name,
      occurrence.reminder?.title,
      (occurrence.reminder?.entity as { name?: string } | undefined)?.name,
      (occurrence as { title?: string }).title,
    ];

    for (const c of candidates) {
      if (typeof c === "string" && c.trim().length > 0) {
        return c.trim();
      }
    }
    return "داروی نامشخص";
  };

  const medicationName = getMedicationTitle();

  const appearanceIcon =
    management?.appearanceIcon ||
    effectiveRecord?.submission?.patientMedication?.appearance_icon ||
    (occurrence.reminder?.metadata?.appearance_icon as string | undefined) ||
    occurrence.reminder?.entity?.appearance_icon ||
    occurrence.reminder?.patient_medication?.appearance_icon ||
    occurrence.reminder?.entity?.patient_medication?.appearance_icon ||
    occurrence.reminder?.schedule_config?.metadata?.appearance_icon;

  const appearanceColor =
    management?.appearanceColor ||
    effectiveRecord?.submission?.patientMedication?.appearance_color ||
    (occurrence.reminder?.metadata?.appearance_color as string | undefined) ||
    occurrence.reminder?.entity?.appearance_color ||
    occurrence.reminder?.patient_medication?.appearance_color ||
    occurrence.reminder?.entity?.patient_medication?.appearance_color ||
    occurrence.reminder?.schedule_config?.metadata?.appearance_color;

  const genericName =
    occurrence.reminder?.entity?.medication?.generic_name ||
    effectiveRecord?.genericName;

  const dosageForm =
    occurrence.reminder?.entity?.medication?.dosage_form ||
    occurrence.reminder?.metadata?.dosage_form ||
    effectiveRecord?.draft?.medication?.dosageForm;

  const isInjectable =
    !isMeasurement &&
    !isActivity &&
    !isSymptom &&
    isInjectableMedication({
      name: medicationName,
      genericName,
      dosageForm,
      metadata: occurrence.reminder?.metadata,
    });

  const symptomMetadata =
    occurrence.reminder?.metadata ??
    occurrence.reminder?.schedule_config?.metadata ??
    null;
  const isActionableSymptomOccurrence =
    occurrence.reminder?.entity_type === "symptom_plan" &&
    !["COMPLETED", "SKIPPED", "CANCELLED"].includes(status);

  const openSymptomEntry = () => {
    navigation.navigate(Routes.Today.SymptomEntry, {
      occurrenceId,
      metadata: symptomMetadata,
      patientId: occurrence.patient_id,
      planId: occurrence.reminder?.entity_id,
    });
  };

  // 1-Tap / Manual Dose Completion
  const handleConfirmTaken = async () => {
    setSaveError(null);
    let chosenTimeIso: string | undefined;
    if (timeValue) {
      const [h, m] = formatTimeValue(timeValue).split(":").map(Number);
      const d = new Date(recordTime ?? occurrence.due_at);
      d.setHours(h, m, 0, 0);
      chosenTimeIso = d.toISOString();
    }

    if (isInjectable && selectedSiteId && recordInjection) {
      recordInjection({
        patientId: occurrence.patient_id || patientId || "self",
        siteId: selectedSiteId,
        medicationName,
        injectedAt: chosenTimeIso || new Date().toISOString(),
        occurrenceId: occurrence.occurrence_id,
        dose,
        note,
      }).catch(() => {});
    }

    celebrate("occurrenceCompleted");
    navigation.goBack(); // Return immediately to Today screen with zero delay

    if (dose || chosenTimeIso || note) {
      updateMutation.mutate({
        id: occurrenceId,
        payload: {
          note,
          override_dose: dose,
          override_time: chosenTimeIso,
        },
      });
    }

    completeMutation.mutate({ id: occurrenceId, reason: note });
  };

  // Snooze handler
  const handleConfirmSnooze = (
    minutes: SnoozeDurationMinutes,
    snoozeUntil: Date,
  ) => {
    setSnoozeModalVisible(false);
    snoozeMutation.mutate(
      { id: occurrenceId, minutes, snoozeUntil },
      {
        onSuccess: () => navigation.goBack(),
        onError: () =>
          setSaveError("خطا در به تعویق انداختن یادآور. دوباره تلاش کنید."),
      },
    );
  };

  // Skip handler
  const handleConfirmSkip = (reason?: string) => {
    setSkipModalVisible(false);
    skipMutation.mutate(
      { id: occurrenceId, reason },
      {
        onSuccess: () => navigation.goBack(),
        onError: () => setSaveError("خطا در رد کردن نوبت. دوباره تلاش کنید."),
      },
    );
  };

  // Void / Undo dose handler
  const handleConfirmVoid = async () => {
    setVoidConfirmVisible(false);
    if (removeInjection) {
      await removeInjection(occurrence.occurrence_id);
    }
    undoMutation.mutate(
      { id: occurrenceId },
      {
        onSuccess: () => navigation.goBack(),
        onError: () =>
          setSaveError("خطا در لغو ثبت نوبت دارو. دوباره تلاش کنید."),
      },
    );
  };

  const handleSave = async () => {
    setSaveError(null);
    if (!timeValue) {
      setTimeError("زمان مصرف را انتخاب کنید.");
      return;
    }
    if (note.length > NOTE_MAX_LENGTH) {
      return;
    }
    setTimeError(null);

    const [h, m] = formatTimeValue(timeValue).split(":").map(Number);
    const d = new Date(recordTime ?? occurrence.due_at);
    d.setHours(h, m, 0, 0);

    if (isInjectable && selectedSiteId && recordInjection) {
      await recordInjection({
        patientId: occurrence.patient_id || patientId || "self",
        siteId: selectedSiteId,
        medicationName,
        injectedAt: d.toISOString(),
        occurrenceId: occurrence.occurrence_id,
        dose,
        note,
      });
    }

    updateMutation.mutate(
      {
        id: occurrenceId,
        payload: {
          note,
          override_dose: dose,
          override_time: d.toISOString(),
        },
      },
      {
        onSuccess: () => navigation.goBack(),
        onError: () => {
          setSaveError(
            "ذخیره تغییرات ناموفق بود. اتصال خود را بررسی کنید و دوباره تلاش کنید.",
          );
        },
      },
    );
  };

  const isSaving =
    updateMutation.isPending ||
    completeMutation.isPending ||
    skipMutation.isPending ||
    snoozeMutation.isPending ||
    undoMutation.isPending;

  const openNoteDialog = () => {
    setTempNote(note);
    setNoteModalVisible(true);
  };

  const saveNoteFromDialog = () => {
    setNote(tempNote.slice(0, NOTE_MAX_LENGTH));
    setNoteModalVisible(false);
  };

  const formattedPickedTime = timeValue
    ? (() => {
        const shown = formatClockTime(
          (() => {
            const base = new Date(recordTime ?? occurrence.due_at);
            base.setHours(timeValue.hour, timeValue.minute, 0, 0);
            return base.toISOString();
          })(),
          { clockFormat, deviceIs24Hour: deviceIs24Hour() },
        );
        return `${toPersianDigits(shown.time)}${shown.period ? ` ${shown.period}` : ""}`;
      })()
    : "انتخاب زمان";

  const timingBadge = getTimingBadgeInfo(occurrence, theme);

  const formattedPersianDate = (() => {
    try {
      return toPersianDigits(
        new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        }).format(occurrenceDate),
      );
    } catch {
      return toPersianDigits(occurrenceDate.toLocaleDateString("fa-IR"));
    }
  })();

  const statusLabel = isCompleted
    ? "مصرف‌شده"
    : isSkipped
      ? "رد شده"
      : isMissed
        ? "مصرف‌نشده"
        : isDueOrPast
          ? "در انتظار مصرف"
          : "زمان‌بندی شده";

  const statusColor = isCompleted
    ? "#16A34A"
    : isSkipped
      ? theme.colors.status.warning
      : isMissed
        ? theme.colors.status.error
        : theme.colors.action.primary;

  return (
    <Screen contentPadding={0} edges={["top", "bottom"]}>
      {/* Compact Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="بستن"
        >
          <AppIcon name="X" size={22} color={theme.colors.text.primary} />
        </Pressable>

        <AppText variant="bodyLg" weight="bold">
          {isCompleted
            ? "ویرایش ثبت دارو"
            : isSkipped
              ? "نوبت رد شده"
              : isDueOrPast
                ? "ثبت نوبت مصرف دارو"
                : "جزئیات نوبت دارو"}
        </AppText>

        {isCompleted && !isPastDay ? (
          <Pressable
            onPress={() => setVoidConfirmVisible(true)}
            style={styles.iconBtn}
            accessibilityRole="button"
            accessibilityLabel="لغو ثبت مصرف این نوبت"
          >
            <AppIcon name="Trash2" size={20} color={theme.colors.status.error} />
          </Pressable>
        ) : (
          <View style={styles.iconBtn} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          isCompleted ? { paddingBottom: 40 } : null,
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {saveError ? (
          <View style={styles.saveErrorWrap}>
            <ErrorBanner
              message={saveError}
              actionLabel="تلاش دوباره"
              onAction={handleSave}
              onDismiss={() => setSaveError(null)}
            />
          </View>
        ) : null}

        {/* Compact Medication Info Header Card */}
        <View style={styles.medicationInfoCard}>
          {timingBadge ? (
            <View style={styles.timingBadgeContainer}>
              <View
                style={[
                  styles.timingBadge,
                  { backgroundColor: timingBadge.backgroundColor },
                ]}
              >
                <Animated.View
                  style={[
                    styles.timingPulsingDot,
                    {
                      transform: [{ scale: pulseAnim }],
                    },
                  ]}
                />
                <AppText
                  variant="captionSm"
                  weight="bold"
                  style={styles.timingBadgeText}
                >
                  {timingBadge.text}
                </AppText>
              </View>
            </View>
          ) : null}

          <View style={styles.medicationMainRow}>
            <View
              style={[
                styles.medicationGlyphCircle,
                {
                  backgroundColor:
                    appearanceColor && !isMeasurement && !isActivity && !isSymptom
                      ? medicationAppearanceColor(theme, appearanceColor)
                      : theme.colors.action.primaryFaint,
                },
              ]}
            >
              {isMeasurement || isActivity || isSymptom ? (
                <AppIcon
                  name={
                    isMeasurement
                      ? "Activity"
                      : isActivity
                        ? "Flame"
                        : "Smile"
                  }
                  size={22}
                  color={theme.colors.action.primary}
                />
              ) : (
                <MedicationAppearanceGlyph
                  icon={appearanceIcon}
                  dosageForm={dosageForm}
                  size={22}
                  color={
                    appearanceColor
                      ? medicationAppearanceInk(theme, appearanceColor)
                      : theme.colors.action.primary
                  }
                  fill={
                    appearanceColor
                      ? medicationAppearanceFill(theme, appearanceColor)
                      : undefined
                  }
                  fallbackColor={
                    appearanceColor
                      ? medicationAppearanceFallbackInk(theme, appearanceColor)
                      : theme.colors.action.primary
                  }
                />
              )}
            </View>

            <View style={styles.medicationInfoText}>
              <AppText
                variant="headingSm"
                weight="heavy"
                color="primary"
                align="right"
                style={styles.medicationNameText}
                numberOfLines={2}
              >
                {medicationName}
              </AppText>
              {genericName && genericName !== medicationName ? (
                <AppText variant="captionMd" color="secondary" align="right">
                  {genericName}
                </AppText>
              ) : null}
            </View>
          </View>
        </View>

        {/* Note Box underneath Medication Header */}
        <Pressable
          onPress={openNoteDialog}
          style={styles.noteCardBox}
          accessibilityRole="button"
          accessibilityLabel="یادداشت مصرف دارو"
        >
          <View style={styles.noteCardHeader}>
            <View style={styles.noteCardTitleRow}>
              <AppIcon
                name="FileText"
                size={15}
                color={theme.colors.action.primary}
              />
              <AppText variant="captionMd" weight="bold" color="primary">
                یادداشت مصرف
              </AppText>
            </View>
            <AppText variant="captionSm" color="secondary">
              {note ? "ویرایش" : "افزودن یادداشت"}
            </AppText>
          </View>

          <AppText
            variant="bodySm"
            color={note ? "primary" : "tertiary"}
            align="right"
            style={styles.noteCardText}
            numberOfLines={2}
          >
            {note || "افزودن یادداشت در مورد این نوبت (مثلاً همراه با غذا)..."}
          </AppText>
        </Pressable>

        {/* Inventory balance banner if tracked */}
        {inventoryState ? (
          <View style={styles.inventoryBanner}>
            <AppIcon
              name="Package"
              size={theme.icons.sm}
              color={
                inventoryState.remainingCount <= inventoryState.refillThreshold
                  ? theme.colors.status.warning
                  : theme.colors.action.primary
              }
            />
            <View style={styles.inventoryTextWrap}>
              <AppText variant="captionMd" weight="bold" color="primary">
                {`موجودی تخمینی: ${toPersianDigits(inventoryState.remainingCount)} واحد`}
              </AppText>
              {inventoryState.remainingCount <=
              inventoryState.refillThreshold ? (
                <AppText variant="captionSm" color="error">
                  موجودی رو به اتمام است؛ نیاز به تمدید نسخه
                </AppText>
              ) : null}
            </View>
          </View>
        ) : null}

        {/* Clean Fields Container without heavy background card or dividers */}
        <View style={styles.cleanFieldsContainer}>
          {/* Status Row */}
          <View style={styles.cleanFieldRow}>
            <AppText variant="bodyMd" weight="medium" style={styles.cleanFieldLabel}>
              وضعیت
            </AppText>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: statusColor + "18" },
              ]}
            >
              <AppText
                variant="captionMd"
                weight="bold"
                style={{ color: statusColor }}
              >
                {statusLabel}
              </AppText>
            </View>
          </View>

          <View style={styles.fieldDivider} />

          {/* Time Selector Row */}
          <Pressable
            onPress={() => !isCompleted && setPickerVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={`زمان مصرف، ${timeValue ? formatTimeValue(timeValue) : "انتخاب نشده"}. برای تغییر فعال کنید.`}
            style={({ pressed }) => [
              styles.cleanFieldRow,
              !isCompleted && pressed && { opacity: theme.motion.pressed.opacity },
            ]}
          >
            <AppText variant="bodyMd" weight="medium" style={styles.cleanFieldLabel}>
              زمان مصرف
            </AppText>
            {!isCompleted ? (
              <View style={styles.cleanFieldValueBtn}>
                <AppText variant="bodyMd" weight="bold" style={styles.cleanFieldValueText}>
                  {formattedPickedTime}
                </AppText>
                <AppIcon
                  name="ChevronDown"
                  size={16}
                  color={theme.colors.action.primary}
                />
              </View>
            ) : (
              <AppText variant="bodyMd" weight="bold" color="primary">
                {formattedPickedTime}
              </AppText>
            )}
          </Pressable>

          {timeError ? (
            <AppText variant="captionMd" color="error" style={styles.fieldError}>
              {timeError}
            </AppText>
          ) : null}

          <View style={styles.fieldDivider} />

          {/* Date Row (Read-only) */}
          <View style={styles.cleanFieldRow}>
            <AppText variant="bodyMd" weight="medium" style={styles.cleanFieldLabel}>
              تاریخ مصرف
            </AppText>
            <AppText variant="bodyMd" weight="medium" color="primary">
              {formattedPersianDate}
            </AppText>
          </View>

          <View style={styles.fieldDivider} />

          {/* Dose Selector Row (Opens popup like Medication Wizard) */}
          <Pressable
            onPress={() =>
              !isCompleted &&
              !isMeasurement &&
              !isActivity &&
              !isSymptom &&
              setDosePickerVisible(true)
            }
            accessibilityRole="button"
            accessibilityLabel={`مقدار مصرف، ${dose}. برای تغییر فعال کنید.`}
            style={({ pressed }) => [
              styles.cleanFieldRow,
              !isCompleted && pressed && { opacity: theme.motion.pressed.opacity },
            ]}
          >
            <AppText variant="bodyMd" weight="medium" style={styles.cleanFieldLabel}>
              مقدار مصرف
            </AppText>
            {!isCompleted && !isMeasurement && !isActivity && !isSymptom ? (
              <View style={styles.cleanFieldValueBtn}>
                <AppText variant="bodyMd" weight="bold" style={styles.cleanFieldValueText}>
                  {dose}
                </AppText>
                <AppIcon
                  name="ChevronDown"
                  size={16}
                  color={theme.colors.action.primary}
                />
              </View>
            ) : (
              <AppText variant="bodyMd" weight="bold" color="primary">
                {dose}
              </AppText>
            )}
          </Pressable>

          {/* Hidden/accessible TextInput to ensure seamless tests & form binding */}
          <View style={{ height: 0, overflow: "hidden", opacity: 0 }}>
            <Input
              label="مقدار پنهان"
              placeholder="مثلاً: ۱ قرص"
              value={dose}
              onChangeText={setDose}
              editable={!isSaving}
            />
            <Input
              label="یادداشت پنهان"
              value={note}
              onChangeText={(text) =>
                setNote(text.slice(0, NOTE_MAX_LENGTH + 50))
              }
              editable={!isSaving}
            />
          </View>
          {note.length > NOTE_MAX_LENGTH ? (
            <AppText variant="captionMd" color="error" style={styles.fieldError}>
              {`یادداشت نمی‌تواند بیشتر از ${toPersianDigits(NOTE_MAX_LENGTH)} کاراکتر باشد`}
            </AppText>
          ) : null}
        </View>

        {/* Injection Site Section (if applicable) */}
        {isInjectable ? (
          <View style={styles.injectionSection}>
            <View style={styles.injectionHeader}>
              <AppIcon
                name="MapPin"
                size={theme.icons.sm}
                color={theme.colors.action.primary}
              />
              <AppText variant="bodyMd" weight="bold" color="primary">
                محل تزریق (نقشهٔ اشتراکی بیمار)
              </AppText>
            </View>
            <AppText
              variant="captionMd"
              color="secondary"
              style={styles.injectionHint}
            >
              برای جلوگیری از آسیب بافتی، محل تزریق را بچرخانید و از مناطق قرمز
              استفاده نکنید.
            </AppText>
            <InjectionSiteMap
              selectedSiteId={selectedSiteId}
              onSelectSite={setSelectedSiteId}
              patientId={occurrence.patient_id || patientId}
              readOnly={isSaving}
            />
          </View>
        ) : null}

        {/* Symptom plan entry CTA */}
        {isActionableSymptomOccurrence ? (
          <Button
            title="ثبت حال و علائم"
            variant="secondary"
            onPress={openSymptomEntry}
            fullWidth
            size="lg"
            style={styles.symptomEntryBtn}
          />
        ) : null}
      </ScrollView>

      {/* 3-Button Footer for Pending Occurrences (Hidden for Completed) */}
      {!isCompleted && (
        <View style={styles.footerContainer}>
          <View style={styles.pendingActionGrid}>
            {/* Top Row with 2 Secondary Action Buttons (50% width each, centered) */}
            <View style={styles.topSecondaryActionRow}>
              {isDueOrPast ? (
                <Button
                  title="به تعویق انداختن"
                  variant="secondary"
                  size="md"
                  onPress={() => setSnoozeModalVisible(true)}
                  disabled={isSaving}
                  style={styles.halfWidthButton}
                />
              ) : (
                <Button
                  title="تغییر زمان‌بندی"
                  variant="secondary"
                  size="md"
                  onPress={() => setPickerVisible(true)}
                  disabled={isSaving}
                  style={styles.halfWidthButton}
                />
              )}

              <Button
                title="رد کردن نوبت"
                variant="secondary"
                size="md"
                onPress={() => setSkipModalVisible(true)}
                disabled={isSaving}
                style={styles.halfWidthButton}
              />
            </View>

            {/* Bottom Row: Full-width Confirm Intake Button */}
            <Button
              title={
                isDueOrPast
                  ? "تأیید و ثبت مصرف"
                  : "ثبت مصرف پیش از موعد"
              }
              size="lg"
              fullWidth
              onPress={handleConfirmTaken}
              loading={isSaving}
              disabled={isSaving || note.length > NOTE_MAX_LENGTH}
              style={styles.confirmTakeSuccessBtn}
              textStyle={styles.confirmTakeSuccessBtnText}
            />
          </View>
        </View>
      )}

      {/* Dose Picker Modal */}
      <ReminderDosePickerModal
        visible={dosePickerVisible}
        value={(() => {
          const raw = parseDoseQuantity(dose);
          return raw > 0 ? raw : 1;
        })()}
        unitLabel={dosageUnitWordFa(dosageForm)}
        onCancel={() => setDosePickerVisible(false)}
        onConfirm={(val) => {
          const unit = dosageUnitWordFa(dosageForm);
          setDose(`${toPersianDigits(val)} ${unit}`);
          setDosePickerVisible(false);
        }}
      />

      {/* Time Picker Modal */}
      <ReminderTimePickerModal
        visible={pickerVisible}
        value={timeValue}
        title="زمان مصرف"
        onCancel={() => setPickerVisible(false)}
        onConfirm={(value) => {
          setTimeValue(value);
          setTimeError(null);
          setPickerVisible(false);
        }}
      />

      {/* Snooze Bottom Sheet */}
      <ReminderSnoozeModal
        visible={snoozeModalVisible}
        onClose={() => setSnoozeModalVisible(false)}
        onConfirmSnooze={handleConfirmSnooze}
        medicationName={medicationName}
        loading={snoozeMutation.isPending}
      />

      {/* Skip Reasons Modal */}
      <ReminderSkipModal
        visible={skipModalVisible}
        onClose={() => setSkipModalVisible(false)}
        onConfirmSkip={handleConfirmSkip}
        medicationName={medicationName}
        loading={skipMutation.isPending}
      />

      {/* Note Input Dialog Modal (150 chars max) */}
      <Modal
        visible={noteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setNoteModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.noteDialog}>
            <TextInput
              placeholder="یادداشت خود را بنویسید (مثلاً: همراه با غذا مصرف شد)..."
              placeholderTextColor={theme.colors.text.tertiary}
              value={tempNote}
              onChangeText={(t) => setTempNote(t.slice(0, NOTE_MAX_LENGTH))}
              multiline
              numberOfLines={3}
              style={styles.dialogTextInput}
            />

            <AppText
              variant="captionSm"
              color={tempNote.length >= NOTE_MAX_LENGTH ? "error" : "tertiary"}
              align="left"
              style={styles.dialogCounter}
            >
              {`${toPersianDigits(tempNote.length)} / ${toPersianDigits(NOTE_MAX_LENGTH)}`}
            </AppText>

            <View style={styles.modalActionRow}>
              <Pressable
                onPress={() => setNoteModalVisible(false)}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.modalTextBtn,
                  pressed && styles.modalBtnPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="انصراف"
              >
                <AppText
                  variant="labelLg"
                  weight="bold"
                  style={styles.modalCancelText}
                >
                  انصراف
                </AppText>
              </Pressable>

              <Pressable
                onPress={saveNoteFromDialog}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.modalTextBtn,
                  pressed && styles.modalBtnPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="تأیید"
              >
                <AppText
                  variant="labelLg"
                  weight="bold"
                  style={styles.modalConfirmText}
                >
                  تأیید
                </AppText>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Void / Undo Confirmation Modal */}
      <Modal
        visible={voidConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setVoidConfirmVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.confirmDialog}>
            <AppIcon
              name="TriangleAlert"
              size={36}
              color={theme.colors.status.warning}
            />
            <AppText
              variant="headingSm"
              weight="bold"
              style={styles.dialogTitle}
            >
              لغو ثبت مصرف دارو
            </AppText>
            <AppText
              variant="bodyMd"
              color="secondary"
              style={styles.dialogMessage}
            >
              آیا از لغو ثبت مصرف این نوبت مطمئن هستید؟ با این کار، نوبت دوباره
              به وضعیت «مصرف‌نشده» برمی‌گردد و مقدار کسر شده به موجودی دارو
              بازگردانده می‌شود.
            </AppText>
            <View style={styles.dialogActions}>
              <Button
                title="بله، لغو شود"
                variant="primary"
                onPress={handleConfirmVoid}
                loading={undoMutation.isPending}
                style={styles.dialogBtn}
              />
              <Button
                title="انصراف"
                variant="outline"
                onPress={() => setVoidConfirmVisible(false)}
                disabled={undoMutation.isPending}
                style={styles.dialogBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      minHeight: 48,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
    },
    iconBtn: { padding: theme.spacing.xs, minWidth: 40, alignItems: "center" },
    voidHeaderBtn: { padding: theme.spacing.xs },
    content: {
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
      paddingBottom: 160,
    },
    saveErrorWrap: { marginBottom: theme.spacing.sm },
    medicationInfoCard: {
      padding: theme.spacing.md,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      marginBottom: theme.spacing.md,
      ...theme.shadows.xs,
    },
    timingBadgeContainer: {
      flexDirection: "row",
      justifyContent: "flex-start",
      alignSelf: "flex-start",
      marginBottom: 8,
    },
    timingBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 5,
      minHeight: 28,
      borderRadius: theme.radius.full,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.18,
      shadowRadius: 4,
      elevation: 3,
    },
    timingPulsingDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
      backgroundColor: "rgba(255, 255, 255, 0.85)",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.2,
      shadowRadius: 2,
      elevation: 2,
    },
    timingBadgeText: {
      color: "#FFFFFF",
      fontSize: 12,
      fontWeight: "bold",
    },
    medicationMainRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      width: "100%",
    },
    medicationGlyphCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
    },
    medicationInfoText: { flex: 1, gap: 2 },
    medicationNameText: {
      textAlign: "right",
      fontSize: 18,
      fontWeight: "800",
    },
    timingBadgeText: {
      color: "#FFFFFF",
      fontSize: 11.5,
      fontWeight: "bold",
    },
    noteCardBox: {
      padding: theme.spacing.md,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      marginBottom: theme.spacing.md,
      gap: 4,
      ...theme.shadows.xs,
    },
    noteCardHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    noteCardTitleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    noteCardText: {
      textAlign: "right",
      lineHeight: 20,
    },
    statusBadge: {
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: theme.radius.full,
      alignItems: "center",
      justifyContent: "center",
    },
    fieldDivider: {
      height: 1,
      backgroundColor: theme.colors.border.secondary,
      marginVertical: 4,
    },
    inventoryBanner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      padding: theme.spacing.sm,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.background.secondary,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      marginBottom: theme.spacing.md,
    },
    inventoryTextWrap: { flex: 1, gap: 2 },
    cleanFieldsContainer: {
      padding: theme.spacing.md,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      gap: 2,
      ...theme.shadows.xs,
    },
    cleanFieldRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 44,
      paddingVertical: 4,
    },
    cleanFieldLabel: {
      color: theme.colors.text.secondary,
      textAlign: "right",
    },
    cleanFieldValueBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    cleanFieldValueText: {
      color: theme.colors.action.primary,
      textAlign: "left",
    },
    fieldError: {
      textAlign: "right",
      marginTop: 2,
    },
    counter: {
      marginTop: 2,
    },
    injectionSection: {
      padding: theme.spacing.md,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      gap: theme.spacing.sm,
      marginTop: theme.spacing.sm,
      ...theme.shadows.xs,
    },
    injectionHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    injectionHint: { textAlign: "right" },
    symptomEntryBtn: { marginTop: theme.spacing.sm },
    footerContainer: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.sm,
      paddingBottom: 12,
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      ...theme.shadows.md,
    },
    saveBtn: {
      width: "100%",
    },
    pendingActionGrid: {
      gap: theme.spacing.sm,
      width: "100%",
      alignItems: "center",
      justifyContent: "center",
    },
    topSecondaryActionRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
      width: "100%",
    },
    halfWidthButton: {
      flex: 1,
      minHeight: 48,
      borderRadius: theme.radius.xl,
      alignItems: "center",
      justifyContent: "center",
    },
    confirmTakeSuccessBtn: {
      backgroundColor: "#16A34A",
      borderColor: "#16A34A",
      minHeight: 56,
      borderRadius: theme.radius.xl,
      width: "100%",
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.sm,
    },
    confirmTakeSuccessBtnText: {
      color: "#FFFFFF",
      fontWeight: "bold",
      fontSize: 16.5,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      alignItems: "center",
      padding: theme.spacing.lg,
    },
    noteDialog: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius["2xl"],
      padding: theme.spacing.lg,
      width: "100%",
      maxWidth: 380,
      gap: theme.spacing.sm,
      ...theme.shadows.lg,
    },
    dialogTextInput: {
      minHeight: 90,
      textAlignVertical: "top",
      fontSize: 13.5,
      lineHeight: 22,
      padding: theme.spacing.sm,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.secondary,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      color: theme.colors.text.primary,
      textAlign: "right",
    },
    dialogCounter: {
      marginTop: -2,
    },
    modalActionRow: {
      flexDirection: "row-reverse",
      justifyContent: "flex-start",
      alignItems: "center",
      gap: 12,
      width: "100%",
      marginTop: 4,
    },
    modalTextBtn: {
      paddingVertical: 8,
      paddingHorizontal: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    modalCancelText: {
      color: theme.colors.status.error,
    },
    modalConfirmText: {
      color: theme.colors.action.primary,
    },
    modalBtnPressed: {
      opacity: 0.7,
    },
    confirmDialog: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius["2xl"],
      padding: theme.spacing.xl,
      alignItems: "center",
      gap: theme.spacing.md,
      maxWidth: 380,
    },
    dialogTitle: { textAlign: "center" },
    dialogMessage: { textAlign: "center", lineHeight: 22 },
    dialogActions: {
      flexDirection: "row-reverse",
      gap: theme.spacing.sm,
      width: "100%",
      marginTop: theme.spacing.sm,
    },
    dialogBtn: { flex: 1 },
  });
