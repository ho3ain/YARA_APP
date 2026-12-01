import type { AppTheme } from "@/src/theme/types";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import React, { useState } from "react";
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

/** The maximum note length allowed. */
const NOTE_MAX_LENGTH = 150;

/** «HH:mm» from an occurrence instant, in 24h — the value the picker seeds from. */
function toPickerSeed(instant?: string | null): TimeValue | null {
  if (!instant) return null;
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return null;
  return { hour: date.getHours(), minute: date.getMinutes() };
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
      if (localOccurrence && record.localId === localOccurrence.localId) return true;
      if (ownerUserId && record.ownerUserId && record.ownerUserId !== ownerUserId) return false;
      return false;
    }) ?? (localOccurrence ? state.records.find((r) => r.localId === localOccurrence.localId) : undefined),
  );

  const patientId = localOccurrence
    ? localRecord?.subjectPatientId ?? localRecord?.submission?.patientId
    : route.params.patientId;
  const localDateParam = localOccurrence
    ? [
        localOccurrence.dueAt.getFullYear(),
        String(localOccurrence.dueAt.getMonth() + 1).padStart(2, "0"),
        String(localOccurrence.dueAt.getDate()).padStart(2, "0"),
      ].join("-")
    : undefined;

  const { data: reminders } = useTodayReminders(patientId, localDateParam);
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

  // Form states
  const scheduledDoseDefault =
    occurrence?.override_dose ||
    occurrence?.reminder?.schedule_config?.quantity_per_dose ||
    "";
  const [note, setNote] = useState(
    occurrence?.note || occurrence?.action_reason || "",
  );
  const [dose, setDose] = useState(scheduledDoseDefault);
  const [selectedSiteId, setSelectedSiteId] = useState<InjectionSiteId | null>(
    null,
  );

  // Modals
  const [snoozeModalVisible, setSnoozeModalVisible] = useState(false);
  const [skipModalVisible, setSkipModalVisible] = useState(false);
  const [voidConfirmVisible, setVoidConfirmVisible] = useState(false);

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

  const [timeValue, setTimeValue] = useState<TimeValue | null>(() =>
    toPickerSeed(recordTime ?? occurrence?.due_at),
  );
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
        "",
    );
    setTimeValue(toPickerSeed(recordTime ?? occurrence.due_at));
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

  const status = String(occurrence.status).toUpperCase();
  const isPending = status === "DUE" || status === "PENDING";
  const isCompleted = status === "COMPLETED";
  const isSkipped = status === "SKIPPED";
  const isMissed = status === "MISSED";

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
      await recordInjection({
        patientId: occurrence.patient_id || patientId || "self",
        siteId: selectedSiteId,
        medicationName,
        injectedAt: chosenTimeIso || new Date().toISOString(),
        occurrenceId: occurrence.occurrence_id,
        dose,
        note,
      });
    }

    celebrate("occurrenceCompleted");

    if (dose || chosenTimeIso || note) {
      updateMutation.mutate(
        {
          id: occurrenceId,
          payload: {
            override_dose: dose,
            override_time: chosenTimeIso,
            note,
          },
        },
        {
          onSuccess: () => {
            completeMutation.mutate(
              { id: occurrenceId, reason: note || undefined },
              {
                onSuccess: () => navigation.goBack(),
                onError: () =>
                  setSaveError("خطا در ثبت مصرف دارو. دوباره تلاش کنید."),
              },
            );
          },
          onError: () =>
            setSaveError("خطا در به‌روزرسانی نوبت. دوباره تلاش کنید."),
        },
      );
    } else {
      completeMutation.mutate(
        { id: occurrenceId, reason: note || undefined },
        {
          onSuccess: () => navigation.goBack(),
          onError: () =>
            setSaveError("خطا در ثبت مصرف دارو. دوباره تلاش کنید."),
        },
      );
    }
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
        onError: () => setSaveError("خطا در لغو ثبت. دوباره تلاش کنید."),
      },
    );
  };

  // Save changes handler
  const handleSave = async () => {
    setSaveError(null);
    if (!timeValue) {
      setTimeError("زمان مصرف را انتخاب کنید.");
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

  return (
    <Screen contentPadding={0} edges={["top"]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="بستن"
        >
          <AppIcon name="X" size={24} color={theme.colors.text.primary} />
        </Pressable>

        <AppText variant="headingMd" weight="bold">
          {isCompleted
            ? "ویرایش ثبت دارو"
            : isSkipped
              ? "نوبت رد شده"
              : "ویرایش یادآور"}
        </AppText>

        {isCompleted ? (
          <Pressable
            onPress={() => setVoidConfirmVisible(true)}
            style={styles.voidHeaderBtn}
            accessibilityRole="button"
            accessibilityLabel="لغو ثبت مصرف این نوبت"
          >
            <AppText variant="captionMd" color="error" weight="bold">
              لغو ثبت
            </AppText>
          </Pressable>
        ) : (
          <View style={styles.iconBtn} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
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

        {/* Medication Info Header Card */}
        <View style={styles.medicationInfoCard}>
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
                size={26}
                color={theme.colors.action.primary}
              />
            ) : (
              <MedicationAppearanceGlyph
                icon={appearanceIcon}
                dosageForm={dosageForm}
                size={28}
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
              weight="bold"
              color="primary"
              align="right"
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

        {/* Time Selector */}
        <AppText variant="bodyMd" weight="bold" style={styles.label}>
          زمان مصرف
        </AppText>
        <Pressable
          onPress={() => setPickerVisible(true)}
          accessibilityRole="button"
          accessibilityLabel={`زمان مصرف، ${timeValue ? formatTimeValue(timeValue) : "انتخاب نشده"}. برای تغییر فعال کنید.`}
          style={({ pressed }) => [
            styles.timeField,
            pressed && { opacity: theme.motion.pressed.opacity },
          ]}
        >
          <AppText variant="bodyLg" weight="medium" color="primary">
            {timeValue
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
              : "انتخاب زمان"}
          </AppText>
          <AppIcon
            name="Clock"
            size={theme.icons.md}
            color={theme.colors.text.secondary}
          />
        </Pressable>
        {timeError ? (
          <AppText variant="captionMd" color="error" style={styles.fieldError}>
            {timeError}
          </AppText>
        ) : null}
        {readableTime ? (
          <AppText
            variant="captionMd"
            color="tertiary"
            style={styles.readableLine}
          >
            {`نمایش در برنامه: ${toPersianDigits(readableTime.time)}${readableTime.period ? ` ${readableTime.period}` : ""}`}
            {timePolicy === "actual"
              ? " · بر پایهٔ زمان ثبت"
              : " · بر پایهٔ زمان برنامه‌ریزی"}
          </AppText>
        ) : null}

        {/* Dose input */}
        <Input
          label="مقدار مصرف"
          placeholder="مثلاً: ۱ قرص"
          value={dose}
          onChangeText={setDose}
          editable={!isSaving}
        />

        <View style={styles.noteGap} />

        {/* Note input */}
        <Input
          label="یادداشت"
          placeholder="یادداشت خود را بنویسید..."
          value={note}
          onChangeText={(text) => setNote(text.slice(0, NOTE_MAX_LENGTH + 50))}
          multiline
          editable={!isSaving}
          error={
            note.length > NOTE_MAX_LENGTH
              ? `یادداشت نمی‌تواند بیشتر از ${toPersianDigits(NOTE_MAX_LENGTH)} کاراکتر باشد`
              : undefined
          }
        />
        <AppText
          variant="captionSm"
          color={note.length > NOTE_MAX_LENGTH ? "error" : "tertiary"}
          align="left"
          style={styles.counter}
        >
          {`${toPersianDigits(note.length)} / ${toPersianDigits(NOTE_MAX_LENGTH)}`}
        </AppText>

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

        {/* Quick actions for pending medication */}
        {(isPending || isMissed) &&
        occurrence.reminder?.entity_type !== "symptom_plan" &&
        occurrence.reminder?.entity_type !== "measurement_plan" &&
        occurrence.reminder?.entity_type !== "activity_plan" ? (
          <View style={styles.quickActionsContainer}>
            <Button
              title="مصرف کردم"
              variant="primary"
              size="lg"
              fullWidth
              onPress={handleConfirmTaken}
              loading={isSaving}
              disabled={isSaving || note.length > NOTE_MAX_LENGTH}
              style={styles.confirmBtn}
            />
            <View style={styles.secondaryActionsRow}>
              <Button
                title="به تعویق انداختن"
                variant="outline"
                size="md"
                onPress={() => setSnoozeModalVisible(true)}
                disabled={isSaving}
                style={styles.secondaryBtn}
              />
              <Button
                title="رد کردن نوبت"
                variant="outline"
                size="md"
                onPress={() => setSkipModalVisible(true)}
                disabled={isSaving}
                style={styles.secondaryBtn}
              />
            </View>
          </View>
        ) : null}

        {/* Save Edits button */}
        <Button
          title="ذخیره تغییرات"
          onPress={handleSave}
          loading={updateMutation.isPending}
          disabled={isSaving || note.length > NOTE_MAX_LENGTH}
          fullWidth
          size="lg"
          style={[
            styles.saveBtn,
            !isActionableSymptomOccurrence && { marginTop: theme.spacing.lg },
          ]}
        />
      </ScrollView>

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
      padding: theme.spacing.lg,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
    },
    iconBtn: { padding: theme.spacing.xs, minWidth: 40, alignItems: "center" },
    voidHeaderBtn: {
      paddingVertical: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      minWidth: 40,
      alignItems: "center",
    },
    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing.xxl },
    saveErrorWrap: { marginBottom: theme.spacing.lg },
    medicationInfoCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      backgroundColor: theme.colors.background.surface,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      marginBottom: theme.spacing.lg,
    },
    medicationGlyphCircle: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
    },
    medicationInfoText: {
      flex: 1,
      gap: 2,
    },
    inventoryBanner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      marginBottom: theme.spacing.lg,
    },
    inventoryTextWrap: {
      alignItems: "flex-end",
      gap: 2,
    },
    label: { marginBottom: theme.spacing.sm, textAlign: "right" },
    timeField: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.surface,
      paddingHorizontal: theme.spacing.md,
      height: 48,
    },
    fieldError: { marginTop: theme.spacing.xs, textAlign: "right" },
    readableLine: { marginTop: theme.spacing.sm, textAlign: "right" },
    noteGap: { height: theme.spacing.lg },
    counter: { marginTop: theme.spacing.xs },
    injectionSection: {
      marginTop: theme.spacing.xl,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      paddingTop: theme.spacing.lg,
    },
    injectionHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      marginBottom: 2,
    },
    injectionHint: {
      textAlign: "right",
      marginBottom: theme.spacing.sm,
    },
    quickActionsContainer: {
      marginTop: theme.spacing.xl,
      gap: theme.spacing.md,
    },
    confirmBtn: {
      minHeight: 48,
    },
    secondaryActionsRow: {
      flexDirection: "row-reverse",
      gap: theme.spacing.md,
    },
    secondaryBtn: {
      flex: 1,
    },
    symptomEntryBtn: { marginTop: theme.spacing.xl },
    saveBtn: { marginTop: theme.spacing.md },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      alignItems: "center",
      padding: theme.spacing.xl,
    },
    confirmDialog: {
      width: "100%",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.xl,
      padding: theme.spacing.xl,
      alignItems: "center",
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      ...theme.shadows.lg,
    },
    dialogTitle: {
      marginTop: theme.spacing.md,
      marginBottom: theme.spacing.xs,
      textAlign: "center",
    },
    dialogMessage: {
      textAlign: "center",
      marginBottom: theme.spacing.lg,
    },
    dialogActions: {
      flexDirection: "row-reverse",
      gap: theme.spacing.md,
      width: "100%",
    },
    dialogBtn: {
      flex: 1,
    },
  });
