import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo, useEffect, useLayoutEffect } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Routes } from "@/src/navigation";
import { TreatmentStackParamList } from "@/src/navigation/types";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { MeasurementScheduleScreen } from "./MeasurementScheduleScreen";
import { MedicationWizardProgress } from "../components/medication/MedicationWizardProgress";
import { ReminderPatternCard } from "../forms/ui/cards/ReminderPatternCard";
import { ReminderScreenLayout } from "../forms/ui/layout/ReminderScreenLayout";
import { useReminderDraftStore } from "../state/reminderDraftStore";
import { ReminderPatternType } from "../types/reminderDraft.types";
import type { ReminderDraft } from "../types/reminderDraft.types";

/**
 * PD-08 — pattern/target availability, decided by what the shared creation
 * contracts can persist truthfully (see REMINDERS-IMPLEMENTATION-REPORT.md):
 *
 * - onceDaily / twiceDaily: a times list every domain payload accepts.
 * - weekly ("روزهای مشخص هفته"): needs an explicit weekday-list field. Only
 *   the measurement contract has one (`week_days`); the activity/symptom
 *   frequency enums name a specific-weekdays option but expose no day-list
 *   field (BACKEND CONTRACT REQUIRED) → unavailable for those targets.
 * - interval / cyclic: no shared contract represents hourly intervals or
 *   on/off cycles → unavailable everywhere (documented blocker).
 */
function isPatternAvailable(
  pattern: ReminderPatternType,
  targetType: ReminderDraft["targetType"],
): boolean {
  if (pattern === "onceDaily" || pattern === "twiceDaily") return true;
  if (pattern === "weekly") return targetType === "measurement";
  return false;
}

const PATTERN_UNAVAILABLE_REASONS: Partial<Record<ReminderPatternType, string>> = {
  weekly: "ثبت روزهای هفته برای این بخش فعلاً در دسترس نیست",
  interval: "الگوی فاصله زمانی فعلاً در دسترس نیست",
  cyclic: "الگوی چرخه‌ای فعلاً در دسترس نیست",
};

const PATTERN_OPTIONS: ReminderPatternType[] = [
  "onceDaily",
  "twiceDaily",
  "interval",
  "weekly",
  "cyclic",
];

const PATTERN_LABELS: Record<ReminderPatternType, string> = {
  daily: "هر روز",
  everyXDays: "هر چند روز",
  onceDaily: "روزی یکبار",
  twiceDaily: "روزی دوبار",
  interval: "فاصله زمانی",
  weekly: "روزهای هفته",
  cyclic: "چرخه‌ای",
  none: "بدون الگو",
};

// Short human descriptions — the pattern cards previously carried titles only
// (UX-038).
const PATTERN_DESCRIPTIONS: Record<ReminderPatternType, string> = {
  daily: "هر روز در ساعت‌های مشخص",
  everyXDays: "با فاصلهٔ مشخص روزانه",
  onceDaily: "هر روز در یک ساعت مشخص",
  twiceDaily: "هر روز در دو ساعت مشخص",
  interval: "هر چند ساعت یکبار",
  weekly: "فقط در روزهای انتخابی هفته",
  cyclic: "چند روز مصرف، چند روز استراحت",
  none: "بدون زمان‌بندی",
};

type NavigationProp = NativeStackNavigationProp<
  TreatmentStackParamList,
  typeof Routes.Reminder.Pattern
>;

type PatternRouteProp = RouteProp<
  TreatmentStackParamList,
  typeof Routes.Reminder.Pattern
>;

export function ReminderPatternScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<PatternRouteProp>();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({ tabBarStyle: { display: "none" } });
    return () => {
      parent?.setOptions?.({ tabBarStyle: undefined });
    };
  }, [navigation]);

  const { draft, startDraft, setPattern, setMedicationDetails, setMeasurementDetails, setActivityDetails, setSymptomDetails, setRecipient } = useReminderDraftStore();

  useEffect(() => {
    if (route.params?.targetType) {
      startDraft(route.params.targetType);
    }
    
    if (route.params?.recipientId) {
      setRecipient({
        id: route.params.recipientId,
        name: route.params.recipientName || "نامشخص",
      });
    }

    if (route.params?.targetType === "medication" && route.params?.medicationName) {
      setMedicationDetails({
        medicationId: route.params.medicationId,
        medicationName: route.params.medicationName,
        isCustom: route.params.isCustom,
        conditionState: route.params.conditionState,
        conditionId: route.params.conditionId,
        conditionCustom: route.params.conditionCustom,
      });
    } else if (route.params?.targetType === "measurement" && route.params?.measurementDetails) {
      setMeasurementDetails(route.params.measurementDetails);
    } else if (route.params?.targetType === "activity" && route.params?.activityDetails) {
      setActivityDetails(route.params.activityDetails);
    } else if (route.params?.targetType === "mood" && route.params?.symptomDetails) {
      setSymptomDetails(route.params.symptomDetails);
    }
  }, [route.params, setActivityDetails, setMeasurementDetails, setMedicationDetails, setRecipient, setSymptomDetails, startDraft]);

  // route.params is the entry truth for this flow instance; the effect above
  // mirrors it into the draft store.
  const targetType = route.params?.targetType ?? draft.targetType;

  const handleSelect = (pattern: ReminderPatternType) => {
    setPattern(pattern);
    navigation.navigate(Routes.Reminder.Details);
  };

  if (targetType === "measurement" || targetType === "activity" || targetType === "mood") return <MeasurementScheduleScreen targetType={targetType} onBack={() => navigation.goBack()} onContinue={() => navigation.navigate(Routes.Reminder.Review)} />;

  return (
    <ReminderScreenLayout title="الگوی تکرار" onBack={() => navigation.goBack()}>
      <MedicationWizardProgress step={2} total={4} label="پیشرفت ثبت یادآور" />
      <View style={styles.header}>
        <AppText variant="headingSm" weight="bold" numberOfLines={1}>
          الگوی یادآوری
        </AppText>
        <AppText variant="bodyMd" color="secondary" numberOfLines={1}>
          مشخص کنید این مورد چگونه یادآوری شود
        </AppText>
      </View>

      <View style={styles.list}>
        {PATTERN_OPTIONS.map(option => {
          const available = targetType
            ? isPatternAvailable(option, targetType)
            : true;
          return (
            <ReminderPatternCard
              key={option}
              title={PATTERN_LABELS[option]}
              description={PATTERN_DESCRIPTIONS[option]}
              onPress={() => handleSelect(option)}
              disabled={!available}
              disabledReason={
                available ? undefined : PATTERN_UNAVAILABLE_REASONS[option]
              }
            />
          );
        })}
      </View>
    </ReminderScreenLayout>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.md,
    },
    list: {
      gap: theme.spacing.sm,
    },
  });
