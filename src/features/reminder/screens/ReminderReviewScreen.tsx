import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import React, { useMemo, useState } from "react";
import { StyleSheet, View, ActivityIndicator, Alert } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Routes } from "@/src/navigation";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { buildReminderSummary } from "../engine/reminderSummary";
import { validateReminderDraft } from "../engine/reminderValidation";
import { ReminderScreenLayout } from "../forms/ui/layout/ReminderScreenLayout";
import { useReminderDraftStore } from "../state/reminderDraftStore";

import { useCreatePatientMedication, useCreateMedicationPlan } from "@/src/features/treatment/hooks/useMedications";
import { useCreateReminder } from "@/src/features/today/hooks/useReminders";
import { useCreateMeasurementPlan } from "@/src/features/treatment/hooks/useMeasurements";
import { useCreateActivityPlan } from "@/src/features/treatment/hooks/useActivities";
import { useCreateSymptomPlan } from "@/src/features/treatment/hooks/useSymptoms";

function generateIdempotencyKey() {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

export function ReminderReviewScreen() {
  const navigation = useNavigation<
    NativeStackNavigationProp<TreatmentStackParamList, "Reminder.Review">
  >();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const { draft, finalizeDraft } = useReminderDraftStore();

  const summaryText = useMemo(() => buildReminderSummary(draft), [draft]);

  const validation = useMemo(() => validateReminderDraft(draft), [draft]);

  const medication = draft.medicationDetails;

  const { mutateAsync: createPatientMedication } = useCreatePatientMedication();
  const { mutateAsync: createMedicationPlan } = useCreateMedicationPlan();
  const { mutateAsync: createReminder } = useCreateReminder();
  const { mutateAsync: createMeasurementPlan } = useCreateMeasurementPlan();
  const { mutateAsync: createActivityPlan } = useCreateActivityPlan();
  const { mutateAsync: createSymptomPlan } = useCreateSymptomPlan();
  
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleConfirm = async () => {
    if (!validation.valid) {
      console.warn("Reminder validation failed:", validation.errors);
      return;
    }

    const finalDraft = finalizeDraft();
    if (!finalDraft) return;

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
          idempotencyKey: generateIdempotencyKey(),
        });

        const pmId = pmResponse.patient_medication_id;

        // 2. Create MedicationPlan
        const planPayload = {
          patient_medication_id: pmId,
          plan_type: finalDraft.pattern === "onceDaily" ? "DAILY" : 
                     finalDraft.pattern === "twiceDaily" ? "DAILY" : 
                     finalDraft.pattern === "asNeeded" ? "AS_NEEDED" : "DAILY", // Simplified mapping for now
          time_of_day: finalDraft.schedule?.times?.map(t => `${t.hour.toString().padStart(2, '0')}:${t.minute.toString().padStart(2, '0')}`),
        };

        await createMedicationPlan({
          patientId: finalDraft.recipient?.id,
          payload: planPayload as any,
          idempotencyKey: generateIdempotencyKey(),
        });

        // 3. Create Reminder Core
        let reminderType = "once_daily";
        if (finalDraft.pattern === "twiceDaily") reminderType = "multiple_times_daily";
        if (finalDraft.pattern === "asNeeded") reminderType = "as_needed";
        
        const reminderPayload = {
          patient_id: finalDraft.recipient?.id,
          entity_type: "medication",
          entity_id: pmId,
          schedule_config: {
            type: reminderType,
            times: finalDraft.schedule?.times?.map(t => `${t.hour.toString().padStart(2, '0')}:${t.minute.toString().padStart(2, '0')}:00`)
          }
        };

        await createReminder({
          payload: reminderPayload,
          idempotencyKey: generateIdempotencyKey(),
        });

      } else if (finalDraft.targetType === "measurement" && finalDraft.measurementDetails) {
        const measurement = finalDraft.measurementDetails;
        
        // Maps Pattern to MeasurementFrequencyType
        let freq = "daily";
        if (finalDraft.pattern === "onceDaily" || finalDraft.pattern === "twiceDaily") freq = "daily";
        if (finalDraft.pattern === "asNeeded") freq = "as_needed";

        const planPayload = {
          measurement_definition_id: measurement.definitionId,
          selected_unit_code: measurement.unitCode,
          frequency_type: freq,
          times_of_day: finalDraft.schedule?.times?.map(t => `${t.hour.toString().padStart(2, '0')}:${t.minute.toString().padStart(2, '0')}:00`),
          target_config: measurement.targetConfig,
          reminder_enabled: true,
        };

        await createMeasurementPlan({
          patientId: finalDraft.recipient?.id,
          payload: planPayload as any,
          idempotencyKey: generateIdempotencyKey(),
        });
        
        // Note: NO createReminder call here. Backend creates it automatically for measurements!
      } else if (finalDraft.targetType === "activity" && finalDraft.activityDetails) {
        const activity = finalDraft.activityDetails;
        
        let freq = "daily";
        if (finalDraft.pattern === "onceDaily" || finalDraft.pattern === "twiceDaily") freq = "daily";
        if (finalDraft.pattern === "asNeeded") freq = "as_needed";

        const planPayload = {
          patient_id: finalDraft.recipient?.id,
          template_id: activity.templateId,
          frequency_type: freq as any,
          frequency_config: {
            reminder_times: finalDraft.schedule?.times?.map(t => `${t.hour.toString().padStart(2, '0')}:${t.minute.toString().padStart(2, '0')}:00`)
          }
        };

        await createActivityPlan({
          payload: planPayload as any,
          idempotencyKey: generateIdempotencyKey(),
        });
        
        // Note: NO createReminder call here. Backend creates it automatically for activities!
      } else if (finalDraft.targetType === "mood" && finalDraft.symptomDetails) {
        const symptom = finalDraft.symptomDetails;

        let freq = "DAILY";
        if (finalDraft.pattern === "onceDaily" || finalDraft.pattern === "twiceDaily") freq = "DAILY";
        if (finalDraft.pattern === "asNeeded") freq = "AS_NEEDED";

        const planPayload = {
          patient_id: finalDraft.recipient?.id,
          frequency_type: freq as any,
          symptoms: [symptom.symptomId],
          start_date: new Date().toISOString().split('T')[0],
          frequency_config: {
            reminder_times: finalDraft.schedule?.times?.map(t => `${t.hour.toString().padStart(2, '0')}:${t.minute.toString().padStart(2, '0')}:00`)
          }
        };

        await createSymptomPlan({
          payload: planPayload as any,
          idempotencyKey: generateIdempotencyKey(),
        });
        
        // Note: Backend automatically generates reminder
      }

      navigation.navigate(Routes.Treatment.Home);
    } catch (error) {
      console.error("Failed to create plan:", error);
      Alert.alert("خطا", "ثبت با مشکل مواجه شد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ReminderScreenLayout
      onBack={() => navigation.goBack()}
      onSubmit={handleConfirm}
      submitLabel={isSubmitting ? "در حال ثبت..." : "تایید و ثبت نهایی"}
      submitDisabled={!validation.valid || isSubmitting}
    >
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
      borderRadius: theme.borderRadius.md,
      gap: theme.spacing.xs,
    },

    summary: {
      fontSize: 16,
      lineHeight: 24,
    },

    detailsGroup: {
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.xs,
    },
  });
