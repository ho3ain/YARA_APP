// src/features/today/screens/ReminderOccurrenceDetailScreen.tsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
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
import { useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Routes } from "@/src/navigation/routes";
import type { TodayStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  toPersianDigits,
  toLatinDigits,
  formatPersianTime,
} from "@/src/utils/digits";
import { formatClockTime, deviceIs24Hour } from "@/src/lib/settings/format";
import { formatTimeValue } from "@/src/features/treatment/utils/timePicker";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import {
  useCompleteOccurrence,
  useSkipOccurrence,
  useSnoozeOccurrence,
  useTodayReminders,
  useUndoOccurrence,
  useUpdateOccurrence,
  type ReminderOccurrence,
} from "@/src/features/today/hooks/useReminders";
import { ReminderTimePickerModal } from "@/src/features/reminder/components/time-picker/ReminderTimePickerModal";
import { ReminderDosePickerModal } from "@/src/features/reminder/components/dose-picker/ReminderDosePickerModal";
import {
  useLocalMedicationReminderStore,
  type LocalMedicationReminderRecord,
} from "@/src/features/reminder/local/localMedicationReminderStore";
import {
  getLocalMedicationManagement,
  parseDoseQuantity,
} from "@/src/features/reminder/local/localMedicationManagement";
import { usePatientMedications } from "@/src/features/treatment/hooks/useMedications";
import { useTreatmentPlanStore } from "@/src/features/treatment/state/treatmentPlanStore";
import { useAccountStore } from "@/src/app/state/accountStore";
import { dosageUnitWordFa } from "@/src/features/treatment/utils/medicationScheduleLabel";
import {
  isLocalOccurrenceId,
  parseLocalOccurrenceId,
} from "@/src/features/reminder/local/localMedicationReminder.types";
import {
  medicationAppearanceColor,
  medicationAppearanceFill,
  medicationAppearanceInk,
  medicationAppearanceFallbackInk,
} from "@/src/features/treatment/utils/medicationAppearance";
import { MedicationAppearanceGlyph } from "@/src/features/treatment/components/MedicationAppearanceGlyph";
import {
  isInjectableMedication,
  type InjectionSite,
} from "../types/injectionSite.types";
import {
  InjectionSiteModal,
  getInjectionSiteLabel,
} from "../components/InjectionSiteModal";
import { usePatientInjectionHistoryStore } from "../state/patientInjectionHistoryStore";
import {
  ReminderSnoozeModal,
  type SnoozeDurationMinutes,
} from "../components/ReminderSnoozeModal";
import { ReminderSkipModal } from "../components/ReminderSkipModal";
import { celebrate } from "@/src/lib/celebration";
import { useAuthStore } from "@/src/app/state/authStore";
import Toast from "react-native-toast-message";

const NOTE_MAX_LENGTH = 150;

function sameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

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

  if (diffMinutes >= -5 && diffMinutes <= 15) {
    return {
      text: "الان مصرف کنید",
      backgroundColor: theme.colors.status.success,
    };
  }

  if (diffMinutes > 15) {
    if (diffMinutes >= 120) {
      const hours = Math.floor(diffMinutes / 60);
      return {
        text: `${toPersianDigits(hours)} ساعت پیش`,
        backgroundColor: theme.colors.status.error,
      };
    }
    return {
      text: `${toPersianDigits(diffMinutes)} دقیقه پیش`,
      backgroundColor: theme.colors.status.error,
    };
  }

  if (diffMinutes < -5) {
    const absDiff = Math.abs(diffMinutes);
    if (absDiff >= 120) {
      const hours = Math.floor(absDiff / 60);
      return {
        text: `${toPersianDigits(hours)} ساعت مانده`,
        backgroundColor: theme.colors.action.primary,
      };
    }
    return {
      text: `${toPersianDigits(absDiff)} دقیقه مانده`,
      backgroundColor: theme.colors.action.primary,
    };
  }

  return null;
}

export function ReminderOccurrenceDetailScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation =
    useNavigation<NativeStackNavigationProp<TodayStackParamList>>();
  const route =
    useRoute<RouteProp<TodayStackParamList, typeof Routes.Today.ReminderDetail>>();

  const { occurrenceId } = route.params;

  const isLocalId = isLocalOccurrenceId(occurrenceId);
  const localOccurrence = useMemo(
    () => (isLocalId ? parseLocalOccurrenceId(occurrenceId) : null),
    [occurrenceId, isLocalId],
  );

  const activePerson = useAccountStore((s) => s.activePerson);
  const ownerUserId = useAuthStore((state) => state.user?.user_id);
  const allLocalRecords = useLocalMedicationReminderStore((state) => state.records);
  const hydrateLocal = useLocalMedicationReminderStore((state) => state.hydrate);
  const treatmentPlans = useTreatmentPlanStore((state) => state.plans);
  const hydrateTreatmentPlans = useTreatmentPlanStore((state) => state.hydrate);

  useEffect(() => {
    if (typeof hydrateLocal === "function") {
      void hydrateLocal();
    }
    if (typeof hydrateTreatmentPlans === "function") {
      void hydrateTreatmentPlans();
    }
  }, [hydrateLocal, hydrateTreatmentPlans]);

  const localRecord = useMemo(() => {
    return allLocalRecords.find((record) => {
      if (ownerUserId && record.ownerUserId && record.ownerUserId !== ownerUserId)
        return false;
      if (localOccurrence && record.localId === localOccurrence.localId)
        return true;
      return false;
    });
  }, [allLocalRecords, ownerUserId, localOccurrence]);

  const patientId = localOccurrence
    ? localRecord?.subjectPatientId ?? localRecord?.submission?.patientId ?? activePerson?.id
    : route.params.patientId ?? activePerson?.id;
  const targetDateParam = localOccurrence
    ? [
        localOccurrence.dueAt.getFullYear(),
        String(localOccurrence.dueAt.getMonth() + 1).padStart(2, "0"),
        String(localOccurrence.dueAt.getDate()).padStart(2, "0"),
      ].join("-")
    : route.params.localDate;

  const { data: reminders } = useTodayReminders(patientId, targetDateParam);
  const occurrence = reminders?.find((r) => r.occurrence_id === occurrenceId);

  const { data: patientMedications } = usePatientMedications(patientId);

  const resolvedLocalRecord = useMemo(() => {
    if (localRecord) return localRecord;
    const entityId = occurrence?.reminder?.entity_id ?? occurrence?.reminder_id;
    const pmId =
      occurrence?.reminder?.patient_medication_id ??
      occurrence?.reminder?.entity?.patient_medication_id ??
      occurrence?.reminder?.metadata?.patient_medication_id;
    const localRemId =
      occurrence?.reminder?.metadata?.local_reminder_id ??
      (occurrence?.reminder_id?.startsWith("local-")
        ? occurrence.reminder_id.slice("local-".length)
        : undefined);

    return allLocalRecords.find((record) => {
      if (ownerUserId && record.ownerUserId && record.ownerUserId !== ownerUserId) {
        return false;
      }
      if (localOccurrence && record.localId === localOccurrence.localId) {
        return true;
      }
      if (localRemId && record.localId === localRemId) {
        return true;
      }
      if (entityId && (record.localId === entityId || record.server?.planId === entityId)) {
        return true;
      }
      if (
        pmId &&
        (record.server?.patientMedicationId === pmId ||
          (record.submission?.patientMedication as { patient_medication_id?: string } | undefined)?.patient_medication_id === pmId)
      ) {
        return true;
      }
      if (
        occurrence?.reminder?.title &&
        record.medicationName &&
        record.medicationName.trim().toLowerCase() === occurrence.reminder.title.trim().toLowerCase()
      ) {
        return true;
      }
      return false;
    });
  }, [localRecord, occurrence, allLocalRecords, ownerUserId, localOccurrence]);

  const matchedPatientMedication = useMemo(() => {
    if (!patientMedications?.length) return undefined;
    const pmId =
      occurrence?.reminder?.patient_medication_id ??
      occurrence?.reminder?.entity?.patient_medication_id ??
      occurrence?.reminder?.metadata?.patient_medication_id ??
      resolvedLocalRecord?.server?.patientMedicationId;
    if (pmId) {
      const found = patientMedications.find((pm) => pm.patient_medication_id === pmId);
      if (found) return found;
    }
    const searchName =
      resolvedLocalRecord?.medicationName ??
      occurrence?.reminder?.entity?.custom_name ??
      occurrence?.reminder?.metadata?.medication_name ??
      occurrence?.reminder?.title;
    if (searchName) {
      const trimmed = searchName.trim().toLowerCase();
      const byName = patientMedications.find(
        (pm) =>
          pm.custom_name?.trim().toLowerCase() === trimmed ||
          pm.medication?.name?.trim().toLowerCase() === trimmed ||
          pm.medication?.name_fa?.trim().toLowerCase() === trimmed,
      );
      if (byName) return byName;
    }
    return undefined;
  }, [patientMedications, occurrence, resolvedLocalRecord]);

  const matchedTreatmentPlan = useMemo(() => {
    if (!treatmentPlans?.length) return undefined;
    const entityId = occurrence?.reminder?.entity_id ?? occurrence?.reminder_id;
    if (entityId) {
      const found = treatmentPlans.find((p) => p.id === entityId);
      if (found) return found;
    }
    const searchName =
      resolvedLocalRecord?.medicationName ??
      occurrence?.reminder?.title ??
      occurrence?.reminder?.metadata?.title;
    if (searchName) {
      const trimmed = searchName.trim().toLowerCase();
      const found = treatmentPlans.find((p) => p.title?.trim().toLowerCase() === trimmed);
      if (found) return found;
    }
    return undefined;
  }, [treatmentPlans, occurrence, resolvedLocalRecord]);

  const resolvedManagement = useMemo(() => {
    if (!resolvedLocalRecord) return undefined;
    return getLocalMedicationManagement(resolvedLocalRecord);
  }, [resolvedLocalRecord]);

  const isSymptom = occurrence?.reminder?.entity_type === "symptom_plan";

  const medicationName = useMemo(() => {
    const candidates = [
      resolvedLocalRecord?.medicationName,
      resolvedLocalRecord?.draft?.medication?.medicationName,
      resolvedLocalRecord?.draft?.brandName,
      resolvedLocalRecord?.submission?.patientMedication?.custom_name,
      resolvedLocalRecord?.submission?.medication?.name_fa,
      resolvedLocalRecord?.submission?.medication?.name,
      matchedPatientMedication?.custom_name,
      matchedPatientMedication?.medication?.name_fa,
      matchedPatientMedication?.medication?.name,
      occurrence?.reminder?.entity?.custom_name,
      occurrence?.reminder?.entity?.medication?.name_fa,
      occurrence?.reminder?.entity?.medication?.name,
      occurrence?.reminder?.entity?.name,
      occurrence?.reminder?.metadata?.custom_name,
      occurrence?.reminder?.metadata?.medication_name,
      occurrence?.reminder?.metadata?.displayName,
      occurrence?.reminder?.metadata?.title,
      occurrence?.reminder?.custom_name,
      occurrence?.reminder?.display_name,
      occurrence?.reminder?.title,
      matchedTreatmentPlan?.title,
      resolvedLocalRecord?.draft?.genericName,
      resolvedLocalRecord?.genericName,
    ];
    const found = candidates.find(
      (c) => typeof c === "string" && c.trim().length > 0 && c.trim() !== "دارو",
    );
    return found ? found.trim() : "داروی تجویزی";
  }, [resolvedLocalRecord, matchedPatientMedication, occurrence, matchedTreatmentPlan]);

  const genericName = useMemo(() => {
    const candidates = [
      resolvedLocalRecord?.genericName,
      resolvedLocalRecord?.draft?.genericName,
      resolvedLocalRecord?.submission?.medication?.generic_name,
      matchedPatientMedication?.medication?.generic_name,
      occurrence?.reminder?.entity?.medication?.generic_name,
      occurrence?.reminder?.metadata?.generic_name,
      occurrence?.reminder?.subtitle,
      matchedTreatmentPlan?.subtitle,
    ];
    const found = candidates.find(
      (c) => typeof c === "string" && c.trim().length > 0,
    );
    return found ? found.trim() : undefined;
  }, [resolvedLocalRecord, matchedPatientMedication, occurrence, matchedTreatmentPlan]);

  const dosageForm = useMemo(() => {
    const candidates = [
      resolvedLocalRecord?.draft?.medication?.dosageForm,
      resolvedLocalRecord?.submission?.medication?.dosage_form,
      resolvedLocalRecord?.draft?.dosageForm,
      matchedPatientMedication?.medication?.dosage_form,
      occurrence?.reminder?.entity?.dosage_form,
      occurrence?.reminder?.metadata?.dosage_form,
      occurrence?.reminder?.entity?.medication?.dosage_form,
    ];
    const found = candidates.find(
      (c) => typeof c === "string" && c.trim().length > 0,
    );
    return found ? found.trim() : undefined;
  }, [resolvedLocalRecord, matchedPatientMedication, occurrence]);

  const isInjectable = useMemo(() => {
    return (
      isInjectableMedication({
        name: medicationName,
        genericName: genericName,
        dosageForm: dosageForm,
      }) ||
      isInjectableMedication(
        dosageForm,
        resolvedLocalRecord?.draft?.unitLabel ??
          resolvedLocalRecord?.submission?.schedule?.quantity_per_dose,
      ) ||
      dosageForm === "قلم تزریقی" ||
      dosageForm === "آمپول" ||
      dosageForm === "ویال" ||
      dosageForm === "INJECTION" ||
      occurrence?.reminder?.entity?.dosage_form === "INJECTION" ||
      occurrence?.reminder?.entity?.dosage_form === "قلم تزریقی" ||
      occurrence?.reminder?.title?.toLowerCase().includes("injection") ||
      occurrence?.reminder?.title?.includes("تزریق") ||
      occurrence?.reminder?.title?.toLowerCase().includes("pen") ||
      medicationName.toLowerCase().includes("injection") ||
      medicationName.includes("تزریق") ||
      medicationName.toLowerCase().includes("diavic") ||
      medicationName.toLowerCase().includes("insulin") ||
      medicationName.includes("انسولین")
    );
  }, [medicationName, genericName, dosageForm, resolvedLocalRecord, occurrence]);

  const appearanceIcon = useMemo(() => {
    const candidates = [
      resolvedManagement?.appearanceIcon,
      resolvedLocalRecord?.submission?.patientMedication?.appearance_icon,
      resolvedLocalRecord?.submission?.appearance?.icon,
      resolvedLocalRecord?.draft?.appearance?.icon,
      matchedPatientMedication?.appearance_icon,
      occurrence?.reminder?.entity?.appearance_icon,
      occurrence?.reminder?.metadata?.appearance_icon,
      occurrence?.reminder?.schedule_config?.metadata?.appearance_icon,
      occurrence?.reminder?.entity?.appearance?.icon,
      occurrence?.reminder?.metadata?.appearance?.icon,
      occurrence?.reminder?.schedule_config?.metadata?.appearance?.icon,
    ];
    const found = candidates.find(
      (c) => typeof c === "string" && c.trim().length > 0,
    );
    if (found) return found.trim();
    return isInjectable ? "Syringe" : "Pill";
  }, [resolvedManagement, resolvedLocalRecord, matchedPatientMedication, occurrence, isInjectable]);

  const appearanceColor = useMemo(() => {
    const candidates = [
      resolvedManagement?.appearanceColor,
      resolvedLocalRecord?.submission?.patientMedication?.appearance_color,
      resolvedLocalRecord?.submission?.appearance?.color,
      resolvedLocalRecord?.draft?.appearance?.color,
      matchedPatientMedication?.appearance_color,
      occurrence?.reminder?.entity?.appearance_color,
      occurrence?.reminder?.metadata?.appearance_color,
      occurrence?.reminder?.schedule_config?.metadata?.appearance_color,
      occurrence?.reminder?.entity?.appearance?.color,
      occurrence?.reminder?.metadata?.appearance?.color,
      occurrence?.reminder?.schedule_config?.metadata?.appearance?.color,
    ];
    const found = candidates.find(
      (c) => typeof c === "string" && c.trim().length > 0,
    );
    return found ? found.trim() : "mint";
  }, [resolvedManagement, resolvedLocalRecord, matchedPatientMedication, occurrence]);

  const intakeAdvice = useMemo(() => {
    return (
      resolvedManagement?.intakeAdvice ??
      resolvedLocalRecord?.submission?.patientMedication?.intake_advice ??
      matchedPatientMedication?.intake_advice ??
      undefined
    );
  }, [resolvedManagement, resolvedLocalRecord, matchedPatientMedication]);

  const inventoryState = resolvedLocalRecord?.submission?.inventory
    ? {
        remainingCount: resolvedLocalRecord.submission.inventory.remaining_count,
        refillThreshold:
          resolvedLocalRecord.submission.inventory.refill_threshold ?? 10,
      }
    : null;

  const [dose, setDose] = useState("");
  const [note, setNote] = useState("");
  const [tempNote, setTempNote] = useState("");
  const [timeValue, setTimeValue] = useState<{ hour: number; minute: number } | null>(null);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [dosePickerVisible, setDosePickerVisible] = useState(false);
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const [injectionSiteModalVisible, setInjectionSiteModalVisible] = useState(false);
  const [snoozeModalVisible, setSnoozeModalVisible] = useState(false);
  const [skipModalVisible, setSkipModalVisible] = useState(false);
  const [voidConfirmVisible, setVoidConfirmVisible] = useState(false);
  const [statusSheetVisible, setStatusSheetVisible] = useState(false);

  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const clockFormat = useSettingsStore((s) => s.clockFormat);

  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.4,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  const completeMutation = useCompleteOccurrence();
  const skipMutation = useSkipOccurrence();
  const snoozeMutation = useSnoozeOccurrence();
  const undoMutation = useUndoOccurrence();
  const updateMutation = useUpdateOccurrence();
  const recordInjection = usePatientInjectionHistoryStore(
    (state) => state.recordInjection,
  );

  const isCompleted = occurrence?.status === "COMPLETED";
  const isSkipped = occurrence?.status === "SKIPPED";
  const isMissed = occurrence?.status === "MISSED";

  const now = new Date();
  const occurrenceDate = new Date(
    occurrence?.override_time ?? occurrence?.due_at ?? (localOccurrence?.dueAt || now),
  );
  const isPastDay =
    !sameLocalDay(occurrenceDate, now) && occurrenceDate.getTime() < now.getTime();
  const isDueOrPast = occurrenceDate.getTime() <= now.getTime();

  useEffect(() => {
    if (occurrence) {
      const fallbackDose =
        resolvedLocalRecord?.submission?.schedule?.quantity_per_dose ?? "۱ عدد";
      setDose(occurrence.override_dose || fallbackDose);
      setNote(occurrence.note || "");

      const recordTime = occurrence.override_time ?? occurrence.due_at;
      if (recordTime) {
        const d = new Date(recordTime);
        setTimeValue({ hour: d.getHours(), minute: d.getMinutes() });
      }
    } else if (localOccurrence) {
      setDose("۱ عدد");
      setTimeValue({
        hour: localOccurrence.dueAt.getHours(),
        minute: localOccurrence.dueAt.getMinutes(),
      });
    }
  }, [occurrence, localOccurrence, resolvedLocalRecord]);

  const handleConfirmTaken = async () => {
    setSaveError(null);
    if (!occurrence) return;

    celebrate("occurrenceCompleted");

    let remainingText = "";
    if (inventoryState) {
      const doseQty = parseDoseQuantity(dose);
      const rem = Math.max(0, inventoryState.remainingCount - doseQty);
      const unit =
        (resolvedLocalRecord?.draft as any)?.unitLabel ||
        dosageUnitWordFa(dosageForm) ||
        "عدد";
      remainingText = `موجودی باقیمانده: ${toPersianDigits(rem)} ${unit}`;
    }

    Toast.show({
      type: "success",
      position: "bottom",
      text1: "ثبت مصرف دارو با موفقیت انجام شد 🎉",
      text2: remainingText || undefined,
    });

    // Save note & dose changes
    updateMutation.mutate({
      id: occurrenceId,
      payload: {
        note: note || undefined,
        override_dose: dose || undefined,
      },
    });

    completeMutation.mutate({
      id: occurrenceId,
      reason: note || undefined,
    });

    navigation.goBack();

    try {
      if (isInjectable && selectedSiteId && recordInjection) {
        await recordInjection({
          patientId: occurrence.patient_id || patientId || "self",
          siteId: selectedSiteId as any,
          medicationName,
          injectedAt: new Date().toISOString(),
          occurrenceId: occurrence.occurrence_id,
          dose,
          note,
        });
      }
    } catch {
      // Non-blocking
    }
  };

  const handleConfirmSkip = async (reason?: string) => {
    try {
      await skipMutation.mutateAsync({ id: occurrenceId, reason });
      setSkipModalVisible(false);
      navigation.goBack();
    } catch {
      setSkipModalVisible(false);
    }
  };

  const handleConfirmSnooze = async (minutes: SnoozeDurationMinutes) => {
    try {
      await snoozeMutation.mutateAsync({ id: occurrenceId, minutes });
      setSnoozeModalVisible(false);
      navigation.goBack();
    } catch {
      setSnoozeModalVisible(false);
    }
  };

  const handleConfirmUndo = async () => {
    try {
      await undoMutation.mutateAsync({ id: occurrenceId });
      setVoidConfirmVisible(false);
      navigation.goBack();
    } catch {
      setVoidConfirmVisible(false);
    }
  };

  const openNoteDialog = () => {
    setTempNote(note);
    setNoteModalVisible(true);
  };

  const saveNoteFromDialog = () => {
    setNote(tempNote.slice(0, NOTE_MAX_LENGTH));
    setNoteModalVisible(false);
  };

  const formattedPickedTime = useMemo(() => {
    if (!timeValue) return "انتخاب زمان";
    const shown = formatClockTime(
      (() => {
        const base = new Date(occurrence?.override_time ?? occurrence?.due_at ?? now);
        base.setHours(timeValue.hour, timeValue.minute, 0, 0);
        return base.toISOString();
      })(),
      { clockFormat, deviceIs24Hour: deviceIs24Hour() },
    );
    return `${toPersianDigits(shown.time)}${shown.period ? ` ${shown.period}` : ""}`;
  }, [timeValue, occurrence, clockFormat, now]);

  const formattedPersianDate = useMemo(() => {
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
  }, [occurrenceDate]);

  const timingBadge = getTimingBadgeInfo(occurrence, theme);

  const isSaving =
    updateMutation.isPending ||
    completeMutation.isPending ||
    skipMutation.isPending ||
    snoozeMutation.isPending ||
    undoMutation.isPending;

  return (
    <Screen contentPadding={0} edges={["top", "bottom"]}>
      {/* Top Header */}
      <View style={styles.topHeader}>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="بستن"
          style={styles.closeBtn}
        >
          <AppIcon name="X" size={24} color={theme.colors.text.primary} />
        </Pressable>

        <AppText variant="headingSm" weight="bold" style={styles.topHeaderTitle}>
          {isCompleted ? "ویرایش ثبت دارو" : "دارو"}
        </AppText>

        {isCompleted && !isPastDay ? (
          <Pressable
            onPress={() => setVoidConfirmVisible(true)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="لغو ثبت مصرف این نوبت"
            style={styles.trashBtn}
          >
            <AppIcon name="Trash2" size={22} color={theme.colors.status.error} />
          </Pressable>
        ) : (
          <View style={styles.headerPlaceholder} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {saveError ? (
          <View style={styles.errorWrap}>
            <ErrorBanner
              message={saveError}
              actionLabel="تلاش دوباره"
              onAction={handleConfirmTaken}
              onDismiss={() => setSaveError(null)}
            />
          </View>
        ) : null}

        {/* 1. Remaining inventory subtitle if active */}
        {!isCompleted && inventoryState ? (
          <AppText variant="captionSm" color="tertiary" align="right" style={styles.inventoryCountText}>
            {`${toPersianDigits(inventoryState.remainingCount)} عدد باقیمانده`}
          </AppText>
        ) : null}

        {/* 2. Timing Badge if active */}
        {timingBadge ? (
          <View style={styles.timingBadgeWrap}>
            <View
              style={[
                styles.timingBadge,
                {
                  backgroundColor: timingBadge.backgroundColor,
                  shadowColor: timingBadge.backgroundColor,
                },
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
              <AppText variant="captionSm" weight="bold" style={styles.timingBadgeText}>
                {timingBadge.text}
              </AppText>
            </View>
          </View>
        ) : null}

        {/* 3. Medication Name & Pill Glyph Row */}
        <View style={styles.medicationHeaderRow}>
          <View
            style={[
              styles.medicationGlyphCircle,
              {
                backgroundColor: appearanceColor
                  ? medicationAppearanceColor(theme, appearanceColor)
                  : "#F3F4F6",
              },
            ]}
          >
            <MedicationAppearanceGlyph
              icon={appearanceIcon}
              dosageForm={dosageForm}
              size={26}
              color={
                appearanceColor
                  ? medicationAppearanceInk(theme, appearanceColor)
                  : theme.colors.text.primary
              }
              fill={
                appearanceColor
                  ? medicationAppearanceFill(theme, appearanceColor)
                  : undefined
              }
              fallbackColor={
                appearanceColor
                  ? medicationAppearanceFallbackInk(theme, appearanceColor)
                  : theme.colors.text.primary
              }
            />
          </View>

          <View style={styles.medicationTitleWrap}>
            <AppText variant="headingSm" weight="bold" color="primary" align="right" numberOfLines={2}>
              {medicationName}
            </AppText>
            {genericName && genericName !== medicationName ? (
              <AppText variant="captionMd" color="secondary" align="right">
                {genericName}
              </AppText>
            ) : null}
            {intakeAdvice ? (
              <AppText variant="captionSm" color="tertiary" align="right" style={{ marginTop: 2 }}>
                {intakeAdvice}
              </AppText>
            ) : null}
          </View>
        </View>

        {/* 4. Action Chips Row (Dose Chip + Note Chip + Injection Site Chip) */}
        {!isCompleted ? (
          <View style={styles.chipsRow}>
            {/* Dose Chip */}
            <Pressable
              onPress={() => setDosePickerVisible(true)}
              style={styles.dosePillChip}
              accessibilityRole="button"
              accessibilityLabel={`مقدار مصرف: ${dose}`}
            >
              <AppIcon name="Pencil" size={14} color="#1F2937" />
              <AppText style={styles.dosePillText}>{dose || "۱ عدد"}</AppText>
            </Pressable>

            {/* Note Chip */}
            <Pressable
              onPress={openNoteDialog}
              style={styles.noteDashedChip}
              accessibilityRole="button"
              accessibilityLabel="افزودن یادداشت"
            >
              <AppText style={styles.noteDashedText}>
                {note ? note : "+ یادداشت"}
              </AppText>
            </Pressable>

            {/* Injection Site Chip */}
            {isInjectable ? (
              <Pressable
                onPress={() => setInjectionSiteModalVisible(true)}
                style={selectedSiteId ? styles.dosePillChip : styles.noteDashedChip}
                accessibilityRole="button"
                accessibilityLabel={
                  selectedSiteId
                    ? `محل تزریق: ${getInjectionSiteLabel(selectedSiteId)}`
                    : "انتخاب محل تزریق"
                }
              >
                {selectedSiteId ? (
                  <AppIcon name="Check" size={14} color="#00C48C" />
                ) : null}
                <AppText style={selectedSiteId ? styles.dosePillText : styles.noteDashedText}>
                  {selectedSiteId
                    ? `${getInjectionSiteLabel(selectedSiteId)}`
                    : "+ محل تزریق"}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        ) : (
          /* For Completed / Edit Screen */
          <>
            <View style={styles.completedDoseRow}>
              <Pressable
                onPress={() => !isPastDay && setDosePickerVisible(true)}
                style={styles.dosePillChip}
                accessibilityRole="button"
              >
                <AppIcon name="Pencil" size={14} color="#1F2937" />
                <AppText style={styles.dosePillText}>{dose || "۱ عدد"}</AppText>
              </Pressable>

              {isInjectable && selectedSiteId ? (
                <Pressable
                  onPress={() => !isPastDay && setInjectionSiteModalVisible(true)}
                  style={[styles.dosePillChip, { marginRight: 8 }]}
                  accessibilityRole="button"
                >
                  <AppText style={styles.dosePillText}>
                    {`محل: ${getInjectionSiteLabel(selectedSiteId)}`}
                  </AppText>
                </Pressable>
              ) : null}
            </View>

            {/* Note Card in Edit View */}
            <Pressable
              onPress={openNoteDialog}
              style={styles.editNoteCard}
              accessibilityRole="button"
            >
              <AppText
                variant="bodyMd"
                color={note ? "primary" : "tertiary"}
                align="right"
                style={styles.editNoteInput}
              >
                {note || "می‌توانید یادداشت شخصی اضافه کنید..."}
              </AppText>

              <View style={styles.editNoteFooterRow}>
                <AppText variant="captionSm" color="tertiary">
                  {`${toPersianDigits(note.length)} / ${toPersianDigits(NOTE_MAX_LENGTH)}`}
                </AppText>
                <View style={styles.editNoteHelperWrap}>
                  <AppIcon name="Info" size={13} color={theme.colors.text.tertiary} />
                  <AppText variant="captionSm" color="tertiary">
                    مشاهده یادداشت‌ها در روند و گزارش سلامت
                  </AppText>
                </View>
              </View>
            </Pressable>
          </>
        )}

        {/* 5. Symptom Entry Callout if symptom occurrence */}
        {isSymptom && !isCompleted ? (
          <Button
            title="ثبت حال و علائم"
            variant="primary"
            size="md"
            onPress={() =>
              navigation.navigate(Routes.Today.SymptomEntry, {
                occurrenceId,
                patientId: occurrence?.patient_id || patientId,
                planId: occurrence?.reminder?.entity_id,
              })
            }
            style={styles.symptomCtaBtn}
          />
        ) : null}

        {/* 6. Field Rows */}
        <View style={styles.fieldRowsContainer}>
          {/* Status Row (only in Edit/Completed mode) */}
          {isCompleted && (
            <>
              <Pressable
                onPress={() => !isPastDay && setStatusSheetVisible(true)}
                style={styles.fieldRow}
                accessibilityRole="button"
              >
                <AppText variant="bodyMd" color="secondary" align="right">
                  وضعیت
                </AppText>
                <View style={styles.fieldValueRow}>
                  <AppText variant="bodyMd" weight="bold" style={styles.statusConfirmedText}>
                    مصرف‌شده
                  </AppText>
                  {!isPastDay && (
                    <AppIcon name="ChevronDown" size={16} color="#8D3B2E" />
                  )}
                </View>
              </Pressable>
              <View style={styles.fieldDivider} />
            </>
          )}

          {/* Date Row (ONLY shown for past days!) */}
          {isPastDay && (
            <>
              <View style={styles.fieldRow}>
                <AppText variant="bodyMd" color="tertiary" align="right">
                  تاریخ مصرف
                </AppText>
                <View style={styles.fieldValueRow}>
                  <AppText variant="bodyMd" weight="medium" color="secondary">
                    {formattedPersianDate}
                  </AppText>
                  <AppIcon name="ChevronDown" size={16} color={theme.colors.text.tertiary} />
                </View>
              </View>
              <View style={styles.fieldDivider} />
            </>
          )}

          {/* Time Row */}
          <Pressable
            onPress={() => !isCompleted && setPickerVisible(true)}
            style={styles.fieldRow}
            accessibilityRole="button"
            accessibilityLabel={`زمان مصرف، ${timeValue ? formatTimeValue(timeValue) : "انتخاب نشده"}. برای تغییر فعال کنید.`}
            disabled={isCompleted}
          >
            <AppText variant="bodyMd" color="primary" align="right" weight="medium">
              زمان مصرف
            </AppText>
            <View style={styles.fieldValueRow}>
              <AppText variant="bodyMd" weight="bold" color="primary">
                {formattedPickedTime}
              </AppText>
              {!isCompleted && (
                <AppIcon name="ChevronDown" size={16} color={theme.colors.text.primary} />
              )}
            </View>
          </Pressable>
        </View>
      </ScrollView>

      {/* 8. Bottom 3-Button Footer for Pending Occurrences */}
      {!isCompleted && (
        <View style={styles.footerContainer}>
          {/* Top Row: Skip + Snooze/Reschedule (Half-width each) */}
          <View style={styles.secondaryActionRow}>
            <Pressable
              onPress={() => setSkipModalVisible(true)}
              disabled={isSaving}
              style={({ pressed }) => [
                styles.halfSecondaryBtn,
                pressed && { opacity: 0.8 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="رد کردن نوبت"
            >
              <View style={styles.btnContentRow}>
                <View style={styles.circleIconBadge}>
                  <AppIcon name="X" size={13} color="#FFFFFF" />
                </View>
                <AppText style={styles.secondaryBtnText}>رد کردن نوبت</AppText>
              </View>
            </Pressable>

            <Pressable
              onPress={() =>
                isDueOrPast
                  ? setSnoozeModalVisible(true)
                  : setPickerVisible(true)
              }
              disabled={isSaving}
              style={({ pressed }) => [
                styles.halfSecondaryBtn,
                pressed && { opacity: 0.8 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                isDueOrPast ? "به تعویق انداختن" : "تغییر زمان‌بندی"
              }
            >
              <View style={styles.btnContentRow}>
                <AppIcon name="Bell" size={16} color="#8D3B2E" />
                <AppText style={styles.secondaryBtnText}>
                  {isDueOrPast ? "به تعویق انداختن" : "تغییر زمان‌بندی"}
                </AppText>
              </View>
            </Pressable>
          </View>

          {/* Bottom Row: Full-width Emerald Green Confirm Button */}
          <Pressable
            onPress={handleConfirmTaken}
            disabled={isSaving}
            style={({ pressed }) => [
              styles.confirmPrimaryBtn,
              pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              isDueOrPast ? "تأیید و ثبت مصرف" : "ثبت مصرف پیش از موعد"
            }
          >
            <View style={styles.btnContentRow}>
              <View style={styles.whiteCheckCircle}>
                <AppIcon name="Check" size={14} color="#00C48C" />
              </View>
              <AppText style={styles.confirmBtnText}>
                {isDueOrPast ? "تأیید و ثبت مصرف" : "ثبت مصرف پیش از موعد"}
              </AppText>
            </View>
          </Pressable>
        </View>
      )}

      {/* Injection Site Selection Modal */}
      <InjectionSiteModal
        visible={injectionSiteModalVisible}
        selectedSiteId={selectedSiteId}
        onClose={() => setInjectionSiteModalVisible(false)}
        onSave={(siteId) => setSelectedSiteId(siteId)}
      />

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

      {/* Snooze Modal */}
      <ReminderSnoozeModal
        visible={snoozeModalVisible}
        onClose={() => setSnoozeModalVisible(false)}
        onConfirmSnooze={handleConfirmSnooze}
        medicationName={medicationName}
        loading={snoozeMutation.isPending}
      />

      {/* Skip Modal */}
      <ReminderSkipModal
        visible={skipModalVisible}
        onClose={() => setSkipModalVisible(false)}
        onConfirmSkip={handleConfirmSkip}
        medicationName={medicationName}
        loading={skipMutation.isPending}
      />

      {/* Note Input Dialog Modal */}
      <Modal
        visible={noteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setNoteModalVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setNoteModalVisible(false)}
        >
          <Pressable
            style={styles.noteModalCard}
            onPress={(e) => e.stopPropagation()}
          >
            <AppText variant="headingSm" weight="bold" color="primary" align="right" style={styles.noteModalTitle}>
              افزودن یادداشت شخصی
            </AppText>

            <View style={styles.noteInnerBox}>
              <TextInput
                style={styles.modalTextInput}
                placeholder="می‌توانید یادداشت شخصی خود را در اینجا وارد کنید."
                placeholderTextColor={theme.colors.text.tertiary}
                value={tempNote}
                onChangeText={setTempNote}
                multiline
                maxLength={NOTE_MAX_LENGTH}
                autoFocus
                textAlign="right"
              />

              <View style={styles.noteInnerFooter}>
                <View style={styles.editNoteHelperWrap}>
                  <AppIcon name="Info" size={13} color={theme.colors.text.tertiary} />
                  <AppText variant="captionSm" color="tertiary">
                    مشاهده یادداشت‌ها در روند و گزارش سلامت
                  </AppText>
                </View>
                <AppText variant="captionSm" color="tertiary">
                  {`${toPersianDigits(tempNote.length)}/${toPersianDigits(NOTE_MAX_LENGTH)}`}
                </AppText>
              </View>
            </View>

            {/* Bottom Actions Row */}
            <View style={styles.modalActionRow}>
              <Pressable
                onPress={() => setNoteModalVisible(false)}
                style={styles.modalTextBtn}
                accessibilityRole="button"
                accessibilityLabel="لغو"
              >
                <AppText variant="bodyMd" weight="bold" style={styles.modalCancelText}>
                  لغو
                </AppText>
              </Pressable>

              <Pressable
                onPress={saveNoteFromDialog}
                style={styles.modalTextBtn}
                accessibilityRole="button"
                accessibilityLabel="تأیید"
              >
                <AppText variant="bodyMd" weight="bold" style={styles.modalConfirmText}>
                  تأیید
                </AppText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Status Picker Modal */}
      <Modal
        visible={statusSheetVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setStatusSheetVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setStatusSheetVisible(false)}
        >
          <Pressable
            style={styles.noteModalCard}
            onPress={(e) => e.stopPropagation()}
          >
            <AppText variant="headingSm" weight="bold" color="primary" align="right">
              تغییر وضعیت نوبت
            </AppText>
            <View style={styles.statusOptionsList}>
              <Pressable
                style={styles.statusOptionItem}
                onPress={() => setStatusSheetVisible(false)}
              >
                <AppText variant="bodyMd" weight="bold" style={styles.statusConfirmedText}>
                  مصرف‌شده (تأیید شده)
                </AppText>
              </Pressable>

              <Pressable
                style={styles.statusOptionItem}
                onPress={() => {
                  setStatusSheetVisible(false);
                  setSkipModalVisible(true);
                }}
              >
                <AppText variant="bodyMd" color="primary">
                  رد شده (صرف‌نظر)
                </AppText>
              </Pressable>

              {!isPastDay && (
                <Pressable
                  style={styles.statusOptionItem}
                  onPress={() => {
                    setStatusSheetVisible(false);
                    setVoidConfirmVisible(true);
                  }}
                >
                  <AppText variant="bodyMd" color="error">
                    لغو ثبت (بازگشت به مصرف‌نشده)
                  </AppText>
                </Pressable>
              )}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Delete / Undo Intake Confirmation Modal */}
      <Modal
        visible={voidConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setVoidConfirmVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setVoidConfirmVisible(false)}
        >
          <Pressable
            style={styles.noteModalCard}
            onPress={(e) => e.stopPropagation()}
          >
            <AppText variant="headingSm" weight="bold" color="error" align="right">
              لغو ثبت مصرف دارو
            </AppText>
            <AppText variant="bodySm" color="secondary" align="right" style={styles.modalSubtitle}>
              آیا از لغو ثبت مصرف این نوبت اطمینان دارید؟ وضعیت نوبت به حالت مصرف‌نشده بازمی‌گردد.
            </AppText>

            <View style={styles.modalActionRow}>
              <Pressable
                onPress={() => setVoidConfirmVisible(false)}
                style={styles.modalTextBtn}
                accessibilityRole="button"
                accessibilityLabel="انصراف"
              >
                <AppText variant="bodyMd" weight="bold" style={styles.modalCancelText}>
                  انصراف
                </AppText>
              </Pressable>

              <Pressable
                onPress={handleConfirmUndo}
                style={styles.modalTextBtn}
                accessibilityRole="button"
                accessibilityLabel="لغو ثبت"
              >
                <AppText variant="bodyMd" weight="bold" style={styles.modalConfirmText}>
                  لغو ثبت
                </AppText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    topHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      backgroundColor: theme.colors.background.primary,
    },
    topHeaderTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: theme.colors.text.primary,
    },
    closeBtn: {
      padding: theme.spacing.xs,
    },
    trashBtn: {
      padding: theme.spacing.xs,
    },
    headerPlaceholder: {
      width: 32,
    },
    scrollContent: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.xs,
      paddingBottom: theme.spacing[32],
    },
    errorWrap: {
      marginBottom: theme.spacing.md,
    },

    inventoryCountText: {
      marginBottom: 6,
    },

    timingBadgeWrap: {
      flexDirection: "row-reverse",
      marginBottom: 10,
    },
    timingBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 14,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.25,
      shadowRadius: 5,
      elevation: 3,
    },
    timingPulsingDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
      backgroundColor: "#FFFFFF",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.2,
      shadowRadius: 2,
      elevation: 2,
    },
    timingBadgeText: {
      color: "#FFFFFF",
      fontSize: 12,
      fontWeight: "700",
    },

    /* Medication Title Row */
    medicationHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
      marginTop: 4,
      marginBottom: 12,
    },
    medicationGlyphCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      justifyContent: "center",
      alignItems: "center",
    },
    medicationTitleWrap: {
      flex: 1,
    },

    /* Chips Row */
    chipsRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      marginBottom: 16,
    },
    dosePillChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      borderWidth: 1,
      borderColor: "#1F2937",
      borderRadius: 10,
      paddingVertical: 6,
      paddingHorizontal: 12,
      backgroundColor: "#FFFFFF",
    },
    dosePillText: {
      fontSize: 13,
      fontWeight: "700",
      color: "#1F2937",
    },
    noteDashedChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      borderWidth: 1.2,
      borderColor: "#9E9E9E",
      borderStyle: "dashed",
      borderRadius: 10,
      paddingVertical: 6,
      paddingHorizontal: 12,
      backgroundColor: "transparent",
    },
    noteDashedText: {
      fontSize: 13,
      fontWeight: "600",
      color: "#1F2937",
    },

    /* Completed View Elements */
    completedDoseRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      marginBottom: 12,
    },
    editNoteCard: {
      backgroundColor: "#FAFAFA",
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: "#F0F0F0",
      marginBottom: 16,
    },
    editNoteInput: {
      minHeight: 60,
      fontSize: 14,
      textAlign: "right",
    },
    editNoteFooterRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 8,
    },
    editNoteHelperWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },

    symptomCtaBtn: {
      marginBottom: 16,
    },

    /* Field Rows */
    fieldRowsContainer: {
      marginTop: 8,
    },
    fieldRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 14,
    },
    fieldValueRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    fieldDivider: {
      height: 1,
      backgroundColor: theme.colors.border.secondary,
    },
    statusConfirmedText: {
      color: "#8D3B2E",
      fontWeight: "700",
    },

    /* Footer Container */
    footerContainer: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      gap: 12,
    },
    secondaryActionRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      gap: 12,
    },
    halfSecondaryBtn: {
      flex: 1,
      height: 48,
      backgroundColor: "#FEEAE5",
      borderRadius: 24,
      justifyContent: "center",
      alignItems: "center",
    },
    btnContentRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    circleIconBadge: {
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: "#8D3B2E",
      justifyContent: "center",
      alignItems: "center",
    },
    whiteCheckCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: "#FFFFFF",
      justifyContent: "center",
      alignItems: "center",
    },
    secondaryBtnText: {
      fontSize: 15,
      fontWeight: "700",
      color: "#8D3B2E",
    },
    confirmPrimaryBtn: {
      width: "100%",
      height: 52,
      backgroundColor: "#00C48C",
      borderRadius: 26,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: "#00C48C",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      elevation: 4,
    },
    confirmBtnText: {
      fontSize: 17,
      fontWeight: "700",
      color: "#FFFFFF",
    },

    /* Modal Styles */
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.45)",
      justifyContent: "center",
      alignItems: "center",
      padding: theme.spacing.lg,
    },
    noteModalCard: {
      width: "100%",
      maxWidth: 380,
      backgroundColor: theme.colors.background.primary,
      borderRadius: 20,
      padding: theme.spacing.lg,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.15,
      shadowRadius: 16,
      elevation: 8,
    },
    noteModalTitle: {
      marginBottom: 12,
    },
    noteInnerBox: {
      borderWidth: 1,
      borderColor: "#E5E7EB",
      borderRadius: 14,
      padding: 12,
      backgroundColor: "#FAFAFA",
    },
    modalSubtitle: {
      marginTop: 4,
      marginBottom: 12,
    },
    modalTextInput: {
      minHeight: 80,
      maxHeight: 130,
      fontSize: 14,
      color: theme.colors.text.primary,
      textAlignVertical: "top",
    },
    noteInnerFooter: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 8,
      paddingTop: 6,
      borderTopWidth: 1,
      borderTopColor: "#F3F4F6",
    },
    charCountRow: {
      flexDirection: "row-reverse",
      marginTop: 6,
      marginBottom: 12,
    },
    modalActionRow: {
      flexDirection: "row-reverse",
      justifyContent: "flex-start",
      gap: theme.spacing.lg,
      marginTop: theme.spacing.md,
    },
    modalTextBtn: {
      paddingVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.xs,
    },
    modalCancelText: {
      color: "#8D3B2E",
      fontSize: 15,
      fontWeight: "700",
    },
    modalConfirmText: {
      color: "#8D3B2E",
      fontSize: 15,
      fontWeight: "700",
    },
    statusOptionsList: {
      marginTop: 12,
      gap: 12,
    },
    statusOptionItem: {
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
      alignItems: "flex-end",
    },
  });
