import type { AppTheme } from "@/src/theme/types";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import React, { useState } from "react";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Routes } from "@/src/navigation/routes";
import type { TodayStackParamList } from "@/src/navigation/types";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useTodayReminders, useUpdateOccurrence } from "../hooks/useReminders";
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

/** The note limit this screen has always enforced (no different contract limit exists). */
const NOTE_MAX_LENGTH = 150;

/** «HH:mm» from an occurrence instant, in 24h — the value the picker seeds from. */
function toPickerSeed(instant?: string | null): TimeValue | null {
  if (!instant) return null;
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return null;
  return { hour: date.getHours(), minute: date.getMinutes() };
}

/**
 * Occurrence detail & edit.
 *
 * Phase 7 repair (UX-013/026): time entry was a free-text «HH:mm» input with
 * `Alert.alert` validation, while the app already owns a canonical, tested
 * clock picker. Now:
 *  - time is a canonical read-only field that opens `ReminderTimePickerModal`
 *    (the same dialog every reminder/medication field uses — one picker, not a
 *    second one);
 *  - dose and note use the canonical `Input` with inline, field-adjacent
 *    validation and a Persian digit counter — `Alert.alert` is gone;
 *  - save is the canonical `Button` (pending replaces the label, duplicate
 *    submission impossible); a failed save keeps every entered value and shows
 *    a classified Persian banner with an in-place retry.
 */
export function ReminderOccurrenceDetailScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<NativeStackNavigationProp<TodayStackParamList, "Today.ReminderDetail">>();
  type DetailRoute = RouteProp<TodayStackParamList, "Today.ReminderDetail">;
  const route = useRoute<DetailRoute>();
  const { occurrenceId } = route.params;

  // A local occurrence ID carries its exact due instant. Ask the merged
  // Today read model for that device-local day instead of assuming the
  // dose belongs to today (tomorrow's row and a notification opened after
  // midnight must still resolve).
  const localOccurrence = parseLocalOccurrenceId(occurrenceId);
  const ownerUserId = useAuthStore((state) => state.user?.user_id);
  const localRecord = useLocalMedicationReminderStore((state) =>
    ownerUserId && localOccurrence
      ? state.records.find((record) => record.ownerUserId === ownerUserId && record.localId === localOccurrence.localId)
      : undefined,
  );
  // A pre-transfer notification can still be tapped after a local move. Its
  // occurrence id is stable; trust the current account-scoped record over an
  // old payload's patient id. Other links can use their supplied context.
  const patientId = localOccurrence
    ? localRecord?.subjectPatientId ?? localRecord?.submission.patientId
    : route.params.patientId;
  const localDateParam = localOccurrence
    ? [
        localOccurrence.dueAt.getFullYear(),
        String(localOccurrence.dueAt.getMonth() + 1).padStart(2, "0"),
        String(localOccurrence.dueAt.getDate()).padStart(2, "0"),
      ].join("-")
    : undefined;
  const { data: reminders } = useTodayReminders(patientId, localDateParam);
  const occurrence = reminders?.find(r => r.occurrence_id === occurrenceId);

  const [note, setNote] = useState(occurrence?.note || occurrence?.action_reason || "");
  const [dose, setDose] = useState(occurrence?.override_dose || "");
  const clockFormat = useSettingsStore((state) => state.server.clock_format);
  const timePolicy = useSettingsStore((state) => state.server.recorded_time_policy);

  // Two different instants live in this sheet and they must not be confused.
  // The field the patient edits is the plan (a moved dose defaults to where it
  // was moved to), while the readable line underneath follows the account's
  // «مبنای زمان ثبت»: a planned account sees that plan hour, an actual account
  // sees the moment the dose was recorded (`actioned_at`, set by the server).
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

  // The picker edits a TimeValue; what the user is *shown* as the readable
  // form is their own clock format — previously this screen read the device
  // locale instead of the account setting.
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
    // The occurrence can arrive after the first render (server fetch or
    // local-store hydration). Seed the editable fields once it exists;
    // otherwise a perfectly valid dose would open with an empty time.
    setSeededOccurrenceId(occurrenceId);
    setNote(occurrence.note || occurrence.action_reason || "");
    setDose(occurrence.override_dose || "");
    setTimeValue(toPickerSeed(recordTime ?? occurrence.due_at));
  }

  const readableTime = recordTime
    ? formatClockTime(recordTime, {
        clockFormat,
        deviceIs24Hour: deviceIs24Hour(),
      })
    : null;

  const updateMutation = useUpdateOccurrence();

  if (!occurrence) {
    return (
      <Screen contentPadding={0} edges={["top"]}>
        <LoadingState />
      </Screen>
    );
  }

  const occurrenceStatus = String(occurrence.status).toUpperCase();
  const symptomMetadata =
    occurrence.reminder?.metadata ??
    occurrence.reminder?.schedule_config?.metadata ??
    null;
  const isActionableSymptomOccurrence =
    occurrence.reminder?.entity_type === "symptom_plan" &&
    !["COMPLETED", "SKIPPED", "CANCELLED"].includes(occurrenceStatus);
  const openSymptomEntry = () => {
    navigation.navigate(Routes.Today.SymptomEntry, {
      occurrenceId,
      metadata: symptomMetadata,
      patientId: occurrence.patient_id,
      planId: occurrence.reminder?.entity_id,
    });
  };

  const handleSave = () => {
    setSaveError(null);

    // Inline validation, adjacent to the field — never a console-only or
    // dialog-only response.
    if (!timeValue) {
      setTimeError("زمان مصرف را انتخاب کنید.");
      return;
    }
    setTimeError(null);

    const [h, m] = formatTimeValue(timeValue).split(":").map(Number);
    // Editing starts from the instant the row is actually about, so an
    // "actual"-time account does not overwrite its own record time with a
    // shifted version of the scheduled one.
    const d = new Date(recordTime ?? occurrence.due_at);
    d.setHours(h, m, 0, 0);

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
          // Every entered value stays on screen; the failure is classified,
          // visible Persian — and the banner carries the retry action.
          setSaveError("ذخیره تغییرات ناموفق بود. اتصال خود را بررسی کنید و دوباره تلاش کنید.");
        },
      },
    );
  };

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="بستن">
          <AppIcon name="X" size={24} color={theme.colors.text.primary} />
        </Pressable>
        <AppText variant="headingMd" weight="bold">ویرایش یادآور</AppText>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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

        <AppText variant="bodyMd" weight="bold" style={styles.label}>زمان مصرف</AppText>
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
          <AppIcon name="Clock" size={theme.icons.md} color={theme.colors.text.secondary} />
        </Pressable>
        {timeError ? (
          <AppText variant="captionMd" color="error" style={styles.fieldError}>
            {timeError}
          </AppText>
        ) : null}
        {readableTime ? (
          <AppText variant="captionMd" color="tertiary" style={styles.readableLine}>
            {`نمایش در برنامه: ${toPersianDigits(readableTime.time)}${readableTime.period ? ` ${readableTime.period}` : ""}`}
            {timePolicy === "actual"
              ? " · بر پایهٔ زمان ثبت"
              : " · بر پایهٔ زمان برنامه‌ریزی"}
          </AppText>
        ) : null}

        <Input
          label="مقدار مصرف"
          placeholder="مثلاً: ۱ قرص"
          value={dose}
          onChangeText={setDose}
          editable={!updateMutation.isPending}
        />

        <View style={styles.noteGap} />

        <Input
          label="یادداشت"
          placeholder="یادداشت خود را بنویسید..."
          value={note}
          onChangeText={(text) => setNote(text.slice(0, NOTE_MAX_LENGTH + 50))}
          multiline
          editable={!updateMutation.isPending}
          error={note.length > NOTE_MAX_LENGTH ? `یادداشت نمی‌تواند بیشتر از ${toPersianDigits(NOTE_MAX_LENGTH)} کاراکتر باشد` : undefined}
        />
        <AppText
          variant="captionSm"
          color={note.length > NOTE_MAX_LENGTH ? "error" : "tertiary"}
          align="left"
          style={styles.counter}
        >
          {`${toPersianDigits(note.length)} / ${toPersianDigits(NOTE_MAX_LENGTH)}`}
        </AppText>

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

        <Button
          title="ذخیره تغییرات"
          onPress={handleSave}
          loading={updateMutation.isPending}
          disabled={updateMutation.isPending || note.length > NOTE_MAX_LENGTH}
          fullWidth
          size="lg"
          style={[
            styles.saveBtn,
            !isActionableSymptomOccurrence && { marginTop: theme.spacing.xl },
          ]}
        />
      </ScrollView>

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
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row-reverse',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: theme.spacing.lg,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
    },
    iconBtn: { padding: theme.spacing.xs, minWidth: 40, alignItems: 'center' },
    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing.xxl },
    saveErrorWrap: { marginBottom: theme.spacing.lg },
    label: { marginBottom: theme.spacing.sm, textAlign: 'right' },
    timeField: {
      flexDirection: 'row-reverse',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.surface,
      paddingHorizontal: theme.spacing.md,
      height: 48,
    },
    fieldError: { marginTop: theme.spacing.xs, textAlign: 'right' },
    readableLine: { marginTop: theme.spacing.sm, textAlign: 'right' },
    noteGap: { height: theme.spacing.lg },
    counter: { marginTop: theme.spacing.xs },
    symptomEntryBtn: { marginTop: theme.spacing.xl },
    saveBtn: { marginTop: theme.spacing.md },
  });
