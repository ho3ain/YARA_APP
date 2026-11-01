import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import React, { useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";

import { AppText } from "@/src/components/ui/AppText";
import { celebrate } from "@/src/lib/celebration";

import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { planSubmitError } from "@/src/features/treatment/utils/planSubmitErrors";import { Routes } from "@/src/navigation";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { buildReminderSummary } from "../engine/reminderSummary";
import { validateReminderDraft } from "../engine/reminderValidation";
import { ReminderScreenLayout } from "../forms/ui/layout/ReminderScreenLayout";
import { useReminderDraftStore } from "../state/reminderDraftStore";

import { useCreatePatientMedication, useCreateMedicationPlan } from "@/src/features/treatment/hooks/useMedications";
import { useCreateMeasurementPlan } from "@/src/features/treatment/hooks/useMeasurements";
import { useCreateActivityPlan } from "@/src/features/treatment/hooks/useActivities";
import { useCreateSymptomPlan } from "@/src/features/treatment/hooks/useSymptoms";
import { localTodayKey } from "@/src/shared/calendar/localDate";

function generateIdempotencyKey() {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

export function ReminderReviewScreen() {
  const navigation = useNavigation<
    NativeStackNavigationProp<TreatmentStackParamList, "Reminder.Review">
  >();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const { draft, finalizeDraft, resetDraft } = useReminderDraftStore();

  const summaryText = useMemo(() => buildReminderSummary(draft), [draft]);

  const validation = useMemo(() => validateReminderDraft(draft), [draft]);

  const medication = draft.medicationDetails;

  const { mutateAsync: createPatientMedication } = useCreatePatientMedication();
  const { mutateAsync: createMedicationPlan } = useCreateMedicationPlan();
  const { mutateAsync: createMeasurementPlan } = useCreateMeasurementPlan();
  const { mutateAsync: createActivityPlan } = useCreateActivityPlan();
  const { mutateAsync: createSymptomPlan } = useCreateSymptomPlan();
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const attemptKeyRef = useRef<string | null>(null);
  const attemptSignatureRef = useRef<string | null>(null);

  // One attempt root per unchanged final draft; each endpoint gets a scoped
  // suffix. A retry after partial failure can therefore replay completed
  // steps, while any edit mints a fresh attempt.
  const attemptKeyFor = (finalDraft: typeof draft): string => {
    const signature = JSON.stringify(finalDraft);
    if (!attemptKeyRef.current || attemptSignatureRef.current !== signature) {
      attemptKeyRef.current = generateIdempotencyKey();
      attemptSignatureRef.current = signature;
    }
    return attemptKeyRef.current;
  };

  const handleConfirm = async () => {
    if (!validation.valid) {
      // Blocked submit must explain itself (never a silent dead button).
      setSubmitError("برای ثبت، مراحل قبلی را کامل کنید.");
      console.warn("Reminder validation failed:", validation.errors);
      return;
    }
    setSubmitError(null);

    const finalDraft = finalizeDraft();
    if (!finalDraft) return;
    const attemptKey = attemptKeyFor(finalDraft);
    // Every domain receives the same draft start date. Replacing it with a
    // UTC "today" (or omitting it) can move the first generated reminder
    // before the day shown to the user in positive-offset timezones.
    const planStartDate = finalDraft.startDate ?? localTodayKey();
    let submitted = false;

    setIsSubmitting(true);
    try {
      if (finalDraft.targetType === "medication" && finalDraft.medicationDetails) {
        const medication = finalDraft.medicationDetails;
        // 1. Create PatientMedication
        const medicationPayload = {
          medication_id: medication.isCustom ? undefined : medication.medicationId,
          custom_name: medication.isCustom ? medication.medicationName : undefined,
          is_active: true,
          condition_state: medication.conditionState,
          condition_id: medication.conditionId,
          condition_custom: medication.conditionCustom,
        };

        const pmResponse = await createPatientMedication({
          patientId: finalDraft.recipient?.id,
          payload: medicationPayload,
          idempotencyKey: `${attemptKey}-patient-medication`,
        });

        const pmId = pmResponse.patient_medication_id;

        // 2. Create MedicationPlan with the pattern's real plan type. This
        // shared flow can only persist onceDaily/twiceDaily for medication
        // (the pattern/details screens gate everything else); never degrade
        // a selection to a generic DAILY plan.
        const planType =
          finalDraft.pattern === "onceDaily"
            ? "once_daily"
            : finalDraft.pattern === "twiceDaily"
              ? "twice_daily"
              : null;
        if (!planType) {
          throw new Error("unsupported medication pattern for shared flow");
        }
        const planPayload = {
          patient_medication_id: pmId,
          plan_type: planType,
          start_date: planStartDate,
          time_of_day: finalDraft.schedule?.times?.map(t => `${t.hour.toString().padStart(2, '0')}:${t.minute.toString().padStart(2, '0')}`),
        };

        await createMedicationPlan({
          patientId: finalDraft.recipient?.id,
          payload: planPayload as any,
          idempotencyKey: `${attemptKey}-plan`,
        });
        submitted = true;

        // No separate Reminder Core call: medication-plan creation already
        // creates the one linked Reminder + occurrences on the backend. A
        // second client-created reminder would duplicate every dose.

      } else if (finalDraft.targetType === "measurement" && finalDraft.measurementDetails) {
        const measurement = finalDraft.measurementDetails;
        
        // Maps Pattern to the measurement contract (PD-08). onceDaily and
        // twiceDaily both persist as a "daily" frequency with a times list.
        // weekly maps to the contract's explicit weekday list (`week_days`);
        // the frequency value follows the repo's established
        // "specific_weekdays" vocabulary (typed string on this DTO —
        // value flagged for backend confirmation in the report).
        let freq = "daily";
        let weekDays: number[] | undefined;
        if (finalDraft.pattern === "weekly") {
          freq = "specific_weekdays";
          weekDays = finalDraft.schedule?.daysOfWeek;
        }

        const planPayload = {
          measurement_definition_id: measurement.definitionId,
          selected_unit_code: measurement.unitCode,
          frequency_type: freq,
          times_of_day: finalDraft.schedule?.times?.map(t => `${t.hour.toString().padStart(2, '0')}:${t.minute.toString().padStart(2, '0')}:00`),
          ...(weekDays ? { week_days: weekDays } : {}),
          target_config: measurement.targetConfig,
          reminder_enabled: true,
          start_date: planStartDate,
        };

        await createMeasurementPlan({
          patientId: finalDraft.recipient?.id === "me" ? undefined : finalDraft.recipient?.id,
          payload: planPayload as any,
          idempotencyKey: `${attemptKey}-measurement-plan`,
        });
        submitted = true;
        
        // Note: NO createReminder call here. Backend creates it automatically for measurements!
      } else if (finalDraft.targetType === "activity" && finalDraft.activityDetails) {
        const activity = finalDraft.activityDetails;
        
        let freq = "daily";
        if (finalDraft.pattern === "onceDaily" || finalDraft.pattern === "twiceDaily") freq = "daily";

        const planPayload = {
          patient_id: finalDraft.recipient?.id === "me" ? undefined : finalDraft.recipient?.id,
          template_id: activity.templateId,
          custom_name: activity.customName?.trim() || undefined,
          frequency_type: freq as any,
          frequency_config: {
            reminder_times: finalDraft.schedule?.times?.map(t => `${t.hour.toString().padStart(2, '0')}:${t.minute.toString().padStart(2, '0')}:00`)
          },
          start_date: planStartDate,
        };

        await createActivityPlan({
          payload: planPayload as any,
          idempotencyKey: `${attemptKey}-activity-plan`,
        });
        submitted = true;
        
        // Note: NO createReminder call here. Backend creates it automatically for activities!
      } else if (finalDraft.targetType === "mood" && finalDraft.symptomDetails) {
        const symptom = finalDraft.symptomDetails;

        let freq = "DAILY";
        if (finalDraft.pattern === "onceDaily" || finalDraft.pattern === "twiceDaily") freq = "DAILY";

        const planPayload = {
          patient_id: finalDraft.recipient?.id,
          frequency_type: freq as any,
          // B-FIX — real contract: the backend's CreateSymptomPlanDto expects
          // items ({ symptom_id }), not bare uuid strings. Bare strings made
          // EVERY symptom-plan creation a guaranteed 400
          // («must be either object or array»).
          symptoms: [{ symptom_id: symptom.symptomId }],
          start_date: planStartDate,
          frequency_config: {
            reminder_times: finalDraft.schedule?.times?.map(t => `${t.hour.toString().padStart(2, '0')}:${t.minute.toString().padStart(2, '0')}:00`)
          }
        };

        await createSymptomPlan({
          payload: planPayload as any,
          idempotencyKey: `${attemptKey}-symptom-plan`,
        });
        submitted = true;
        
        // Note: Backend automatically generates reminder
      }

      if (!submitted) {
        // Defensive truthfulness: no target branch ran, so there is no
        // created plan to celebrate or navigate away from.
        setSubmitError("برای ثبت، مراحل قبلی را کامل کنید.");
        return;
      }

      // P2-16/P3-17 — confirmation-class tactile at the meaningful-completion
      // boundary (real backend success; the visual toast stays primary).
      celebrate("reminderPlanSubmitted");
      Toast.show({
        type: "success",
        text1: "برنامه ثبت شد",
        text2: "به فهرست درمان شما اضافه شد.",
      });
      resetDraft();
      navigation.navigate(Routes.Treatment.Home);
    } catch (error) {
      console.error("Failed to create plan:", error);
      // Human, classified copy — keep the draft so the user can retry (F3/E3).
      setSubmitError(planSubmitError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ReminderScreenLayout
      onBack={() => navigation.goBack()}
      onSubmit={handleConfirm}
      submitLabel="تایید و ثبت نهایی"
      submitLoading={isSubmitting}
      submitDisabled={!validation.valid || isSubmitting}
    >
      {submitError ? (
        <ErrorBanner
          message={submitError}
          onDismiss={() => setSubmitError(null)}
        />
      ) : null}
      <View style={styles.section}>
        <AppText variant="headingMd" weight="bold" style={styles.title}>
          مرور و تأیید یادآور
        </AppText>

        <AppText color="secondary" style={styles.summary}>
          {summaryText}
        </AppText>
      </View>

      {/* Schedule Summary */}
      <View style={styles.card}>
        <AppText variant="bodyMd" weight="medium">
          برنامه زمانی
        </AppText>

        <AppText color="secondary" style={styles.summary}>
          {summaryText}
        </AppText>
      </View>

      {/* Start Date */}
      <View style={styles.detailsGroup}>
        <AppText variant="bodySm" color="secondary">
          تاریخ شروع: {draft.startDate || "ثبت نشده"}
        </AppText>
      </View>

      {/* Medication Section */}
      {medication?.medicationName && (
        <View style={styles.card}>
          <AppText variant="bodyMd" weight="medium">
            اطلاعات دارو
          </AppText>

          <AppText variant="bodySm">دارو: {medication.medicationName}</AppText>

          {medication.genericName && (
            <AppText variant="bodySm" color="secondary">
              {medication.genericName}
            </AppText>
          )}

          {medication.dose !== undefined && (
            <AppText variant="bodySm">
              دوز: {medication.dose} {medication.unitLabel || ""}
            </AppText>
          )}

          {medication.perReminderQuantity !== undefined && (
            <AppText variant="bodySm">
              مقدار در هر یادآوری: {medication.perReminderQuantity}{" "}
              {medication.unitLabel || ""}
            </AppText>
          )}

          {medication.currentStock !== undefined && (
            <AppText variant="bodySm">
              موجودی فعلی: {medication.currentStock}
            </AppText>
          )}

          {medication.lowStockThreshold !== undefined && (
            <AppText variant="bodySm" color="secondary">
              هشدار کمبود در کمتر از {medication.lowStockThreshold}
            </AppText>
          )}
        </View>
      )}
    </ReminderScreenLayout>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    section: {
      gap: theme.spacing.md,
    },

    title: {
      marginBottom: theme.spacing.xs,
    },

    card: {
      backgroundColor: theme.colors.background.secondary,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      gap: theme.spacing.xs,
    },

    summary: {
      fontSize: theme.typography.body.md.fontSize,
      lineHeight: 24,
    },

    detailsGroup: {
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.xs,
    },
  });
