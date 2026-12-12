import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import React, { useMemo, useRef, useState, useLayoutEffect } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { toPersianDigits } from "@/src/utils/digits";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import Toast from "react-native-toast-message";

import { AppText } from "@/src/components/ui/AppText";
import { celebrate } from "@/src/lib/celebration";

import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { planSubmitError } from "@/src/features/treatment/utils/planSubmitErrors";import { Routes } from "@/src/navigation";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { queryClient } from "@/src/app/queryClient";
import { reminderKeys } from "@/src/features/today/hooks/useReminders";
import { buildMeasurementPlanPayload } from "../engine/measurementPlanPayload";
import { buildReminderSummary } from "../engine/reminderSummary";
import { validateReminderDraft } from "../engine/reminderValidation";
import { ReminderScreenLayout } from "../forms/ui/layout/ReminderScreenLayout";
import { useReminderDraftStore } from "../state/reminderDraftStore";
import { ReviewInstructionsAndPrioritySection } from "../components/review/ReviewInstructionsAndPrioritySection";

import { useCreatePatientMedication, useCreateMedicationPlan } from "@/src/features/treatment/hooks/useMedications";
import { useCreateMeasurementPlan } from "@/src/features/treatment/hooks/useMeasurements";
import { useCreateActivityPlan } from "@/src/features/treatment/hooks/useActivities";
import { useCreateSymptomPlan } from "@/src/features/treatment/hooks/useSymptoms";
import { useCustomMeasurementStore } from "@/src/features/treatment/state/customMeasurementStore";
import { useTreatmentPlanStore } from "@/src/features/treatment/state/treatmentPlanStore";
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
  const { width, height } = useWindowDimensions();

  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({ tabBarStyle: { display: "none" } });
    return () => {
      parent?.setOptions?.({ tabBarStyle: undefined });
    };
  }, [navigation]);

  const {
    draft,
    finalizeDraft,
    resetDraft,
    setInstructions,
    setNotes,
    setPriority,
    setPatientConfirmationRequired,
  } = useReminderDraftStore();

  const handleToggleInstruction = (instruction: string) => {
    const current = draft.instructions ?? [];
    if (current.includes(instruction)) {
      setInstructions(current.filter((i) => i !== instruction));
    } else {
      setInstructions([...current, instruction]);
    }
  };

  const isForCaregiver = Boolean(draft.recipient?.id && draft.recipient?.id !== "me");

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
  const submitInFlightRef = useRef(false);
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
    // React state disables the button after render; this ref also closes the
    // gap between two rapid taps before that render takes place.
    if (submitInFlightRef.current) return;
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

    submitInFlightRef.current = true;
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
        if (finalDraft.measurementDetails.isCustom && finalDraft.measurementDetails.displayName) {
          try {
            await useCustomMeasurementStore.getState().addCustomMeasurement({
              displayName: finalDraft.measurementDetails.displayName,
              unitCode: finalDraft.measurementDetails.unitCode,
              allowedUnitCodes: finalDraft.measurementDetails.allowedUnitCodes,
              valueType: (finalDraft.measurementDetails.valueType as any) || "single",
            });
          } catch (e) {
            console.warn("Could not persist custom measurement locally:", e);
          }
        }

        try {
          const scheduleSummary = buildReminderSummary(finalDraft);
          await useTreatmentPlanStore.getState().addPlan({
            id: `measurement-${Date.now()}`,
            sectionId: "measurement",
            title: finalDraft.measurementDetails.displayName,
            unitCode: finalDraft.measurementDetails.unitCode,
            scheduleLabel: scheduleSummary || "روزانه",
            pattern: finalDraft.pattern,
            times: finalDraft.schedule?.times?.map(t => `${String(t.hour).padStart(2, "0")}:${String(t.minute).padStart(2, "0")}`),
            patientId: finalDraft.recipient?.id,
          });
        } catch (e) {
          console.warn("Could not persist measurement plan locally:", e);
        }

        const planPayload = buildMeasurementPlanPayload(finalDraft, planStartDate);

        await createMeasurementPlan({
          patientId: finalDraft.recipient?.id === "me" ? undefined : finalDraft.recipient?.id,
          payload: planPayload,
          idempotencyKey: `${attemptKey}-measurement-plan`,
        });
        submitted = true;
        
        // Note: NO createReminder call here. Backend creates it automatically for measurements!
      } else if (finalDraft.targetType === "activity" && finalDraft.activityDetails) {
        const activity = finalDraft.activityDetails;
        
        try {
          const scheduleSummary = buildReminderSummary(finalDraft);
          await useTreatmentPlanStore.getState().addPlan({
            id: `activity-${Date.now()}`,
            sectionId: "activities",
            title: activity.displayName || activity.customName || "فعالیت",
            unitCode: activity.unitCode || undefined,
            scheduleLabel: scheduleSummary || "روزانه",
            pattern: finalDraft.pattern,
            times: finalDraft.schedule?.times?.map(t => `${String(t.hour).padStart(2, "0")}:${String(t.minute).padStart(2, "0")}`),
            patientId: finalDraft.recipient?.id,
          });
        } catch (e) {
          console.warn("Could not persist activity plan locally:", e);
        }

        const freq = finalDraft.pattern === "none" ? "as_needed" : finalDraft.pattern === "weekly" ? "specific_weekdays" : finalDraft.pattern === "everyXDays" ? "every_x_days" : "daily";
        const planPayload = {
          patient_id: finalDraft.recipient?.id === "me" ? undefined : finalDraft.recipient?.id,
          template_id: activity.templateId,
          custom_name: activity.customName?.trim() || undefined,
          frequency_type: freq,
          frequency_config: finalDraft.pattern === "none" ? {} : {
            reminder_times: finalDraft.schedule?.times?.map(t => `${String(t.hour).padStart(2, "0")}:${String(t.minute).padStart(2, "0")}:00`),
            ...(finalDraft.pattern === "weekly" ? { days_of_week: finalDraft.schedule?.daysOfWeek?.map(day => day === 0 ? 7 : day) } : {}),
            ...(finalDraft.pattern === "everyXDays" ? { interval_days: finalDraft.schedule?.everyXDays, schedule_version: 2 } : {}),
          },
          start_date: planStartDate,
        };

        await createActivityPlan({
          payload: planPayload as any,
          idempotencyKey: `${attemptKey}-activity-plan`,
        });
        submitted = true;
        
        // Note: NO createReminder call here. Backend creates it automatically for activities!
      } else if (finalDraft.targetType === "mood") {
        const symptom = finalDraft.symptomDetails;
        const freq = finalDraft.pattern === "none" ? "AS_NEEDED" : finalDraft.pattern === "weekly" ? "WEEKLY_DAYS" : finalDraft.pattern === "everyXDays" ? "EVERY_X_DAYS" : "DAILY";

        try {
          const scheduleSummary = buildReminderSummary(finalDraft);
          await useTreatmentPlanStore.getState().addPlan({
            id: `mood-${Date.now()}`,
            sectionId: "mood",
            title: symptom?.displayName || "حال و علائم",
            scheduleLabel: scheduleSummary || "روزانه",
            pattern: finalDraft.pattern,
            times: finalDraft.schedule?.times?.map(t => `${String(t.hour).padStart(2, "0")}:${String(t.minute).padStart(2, "0")}`),
            patientId: finalDraft.recipient?.id,
          });
        } catch (e) {
          console.warn("Could not persist mood plan locally:", e);
        }

        const planPayload = {
          patient_id: finalDraft.recipient?.id === "me" ? undefined : finalDraft.recipient?.id,
          frequency_type: freq as any,
          // B-FIX — real contract: the backend's CreateSymptomPlanDto expects
          // items ({ symptom_id }), not bare uuid strings. Bare strings made
          // EVERY symptom-plan creation a guaranteed 400
          // («must be either object or array»).
          symptoms: symptom?.symptomId ? [{ symptom_id: symptom.symptomId }] : [],
          start_date: planStartDate,
          frequency_config: {
            reminder_times: finalDraft.schedule?.times?.map(t => `${t.hour.toString().padStart(2, '0')}:${t.minute.toString().padStart(2, '0')}:00`),
            ...(finalDraft.pattern === "weekly" ? { days_of_week: finalDraft.schedule?.daysOfWeek?.map(day => day === 0 ? 7 : day) } : {}),
            ...(finalDraft.pattern === "everyXDays" ? { interval_days: finalDraft.schedule?.everyXDays, schedule_version: 2 } : {}),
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

      // Invalidate queries so Today and Treatment screens update immediately without pull-to-refresh
      void queryClient?.invalidateQueries({ queryKey: reminderKeys.all });
      void queryClient?.invalidateQueries({ queryKey: reminderKeys.todays() });
      void queryClient?.invalidateQueries({ queryKey: ["treatment"] });
      void queryClient?.invalidateQueries({ queryKey: ["measurements"] });
      void queryClient?.invalidateQueries({ queryKey: ["activities"] });
      void queryClient?.invalidateQueries({ queryKey: ["symptoms"] });

      // P2-16/P3-17 — confirmation-class tactile at the meaningful-completion
      // boundary (real backend success; the visual toast stays primary).
      celebrate("reminderPlanSubmitted");
      Toast.show({
        type: "success",
        text1: "برنامه ثبت شد",
        text2: finalDraft.pattern === "none"
          ? "به فهرست درمان شما اضافه شد."
          : "برنامه اضافه شد؛ نمایش اعلان به مجوز و تنظیمات دستگاه بستگی دارد.",
      });
      resetDraft();
      navigation.reset({
        index: 0,
        routes: [{ name: Routes.Treatment.Home }],
      });
    } catch (error) {
      console.error("Failed to create plan:", error);
      // Human, classified copy — keep the draft so the user can retry (F3/E3).
      setSubmitError(planSubmitError(error));
    } finally {
      submitInFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  const name = draft.measurementDetails?.displayName ?? draft.activityDetails?.displayName ?? draft.symptomDetails?.displayName ?? (draft.targetType === "mood" ? "حال و علائم" : undefined) ?? medication?.medicationName ?? "—";
  const kind = draft.targetType === "measurement" ? "شاخص سلامت" : draft.targetType === "activity" ? "فعالیت" : draft.targetType === "mood" ? "حال روحی" : "دارو";
  const icon: IconName = draft.targetType === "measurement" ? "HeartPulse" : draft.targetType === "activity" ? "Activity" : draft.targetType === "mood" ? "Smile" : "Pill";
  const scheduleOnly = buildReminderSummary({ ...draft, schedule: { ...draft.schedule, times: [] } });
  const times = draft.pattern === "none" ? [] : draft.schedule?.times ?? [];
  const target = draft.measurementDetails?.targetConfig;
  const rows: { label: string; value: string }[] = [
    { label: kind, value: name },
    { label: "گیرنده", value: draft.recipient?.name ?? "—" },
    { label: "الگو", value: scheduleOnly || summaryText || "—" },
    ...(draft.startDate ? [{ label: "شروع", value: formatJalaliDayFa(draft.startDate) ?? draft.startDate }] : []),
    ...(times.length ? [{ label: "ساعت‌ها", value: toPersianDigits(times.map(t => `${String(t.hour).padStart(2, "0")}:${String(t.minute).padStart(2, "0")}`).sort().join("، ")) }] : []),
    ...(draft.measurementDetails?.unitCode ? [{ label: "واحد اندازه‌گیری", value: draft.measurementDetails.unitCode }] : []),
    ...(target && Object.keys(target).length ? [{ label: "هدف", value: Object.entries(target).map(([key, value]) => `${key === "value" ? "مقدار" : key === "min" ? "کمینه" : key === "max" ? "بیشینه" : key}: ${toPersianDigits(String(value))}`).join("، ") }] : []),
    ...(medication?.genericName ? [{ label: "نام ژنریک", value: medication.genericName }] : []),
    ...(medication?.perReminderQuantity !== undefined ? [{ label: "مقدار هر یادآوری", value: `${toPersianDigits(medication.perReminderQuantity)} ${medication.unitLabel ?? ""}` }] : []),
    ...(medication?.dose !== undefined ? [{ label: "دوز", value: `${toPersianDigits(medication.dose)} ${medication.unitLabel ?? ""}` }] : []),
    ...(medication?.currentStock !== undefined ? [{ label: "موجودی", value: toPersianDigits(medication.currentStock) }] : []),
    ...(medication?.lowStockThreshold !== undefined ? [{ label: "هشدار موجودی", value: toPersianDigits(medication.lowStockThreshold) }] : []),
  ];
  return (
    <ReminderScreenLayout
      onBack={() => navigation.goBack()}
      title="مرور برنامه"
      topDecoration={<View style={styles.wave} pointerEvents="none"><Svg width={width} height={height * 0.3} viewBox="0 0 400 180" preserveAspectRatio="none"><Path opacity={0.25} d="M0 0 H400 V125 C320 90 240 150 150 130 C90 155 45 95 0 115 Z" fill={theme.colors.header.primary.to} /><Path opacity={0.25} d="M0 0 H400 V72 C320 40 250 110 165 75 C100 48 40 100 0 68 Z" fill={theme.colors.header.secondary.to} /></Svg></View>}
      wizardStep={draft.targetType === "medication" ? 4 : 3}
      wizardTotal={draft.targetType === "medication" ? 4 : 3}
      wizardLabel="پیشرفت ثبت یادآور"
      footer={<View style={styles.footer}>{submitError ? <ErrorBanner message={submitError} onDismiss={() => setSubmitError(null)} /> : null}<Button title="تأیید و ثبت نهایی" variant="outline" onPress={() => void handleConfirm()} loading={isSubmitting} disabled={!validation.valid || isSubmitting} fullWidth /></View>}
    >
      <View style={styles.hero}><View style={styles.icon}><AppIcon name={icon} size={theme.spacing[48]} color={theme.colors.action.primary} /></View><AppText variant="headingLg" weight="medium" align="center">برنامهٔ شما برای <AppText variant="headingLg" weight="bold" style={{ color: theme.colors.action.primary }}>{name}</AppText> آمادهٔ ثبت است.</AppText></View>
      <View style={styles.card}>{rows.map(row => <View key={row.label} style={styles.row}><AppText variant="bodySm" color="secondary">{row.label}</AppText><AppText variant="bodyMd" style={styles.rowValue}>{row.value}</AppText></View>)}</View>

      <ReviewInstructionsAndPrioritySection
        targetType={draft.targetType}
        selectedInstructions={draft.instructions ?? []}
        onToggleInstruction={handleToggleInstruction}
        notes={draft.notes ?? ""}
        onChangeNotes={setNotes}
        priority={draft.priority ?? "normal"}
        onChangePriority={setPriority}
        showPatientConfirmation={isForCaregiver}
        patientConfirmationRequired={draft.patientConfirmationRequired ?? false}
        onChangePatientConfirmation={setPatientConfirmationRequired}
      />
    </ReminderScreenLayout>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  wave: { position: "absolute", top: 0, left: 0, right: 0 },
  hero: { alignItems: "center", justifyContent: "center", gap: theme.spacing.md, minHeight: theme.spacing[64] + theme.spacing[64], paddingVertical: theme.spacing.xl },
  icon: { width: theme.spacing[64], height: theme.spacing[64], borderRadius: theme.radius.pill, backgroundColor: theme.colors.action.primarySoft, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: theme.colors.background.surface, borderRadius: theme.radius.lg, padding: theme.spacing.md, gap: theme.spacing.sm },
  row: { flexDirection: "row-reverse", justifyContent: "space-between", gap: theme.spacing.md },
  rowValue: { flexShrink: 1, textAlign: "left" }, footer: { gap: theme.spacing.sm },
});
