import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useMemo, useState, useLayoutEffect } from "react";
import { StyleSheet, View } from "react-native";

import { Routes } from "@/src/navigation";
import { TreatmentStackParamList } from "@/src/navigation/types";
import { AppText } from "@/src/components/ui/AppText";
import { localTodayKey } from "@/src/shared/calendar/localDate";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { PatternFormRenderer } from "../forms/PatternFormRenderer";
import { ReminderScreenLayout } from "../forms/ui/layout/ReminderScreenLayout";
import {
  draftToFormPattern,
  formPatternToDraftPatch,
} from "../forms/utils/draftPatternMapping";
import { useReminderDraftStore } from "../state/reminderDraftStore";
import type {
  ReminderDraft,
  ReminderPatternType,
} from "../types/reminderDraft.types";
import type { ReminderPattern } from "../forms/types/pattern.types";

type NavigationProp = NativeStackNavigationProp<
  TreatmentStackParamList,
  typeof Routes.Reminder.Details
>;

const PATTERN_LABELS: Record<ReminderPatternType, string> = {
  daily: "هر روز",
  everyXDays: "هر چند روز",
  onceDaily: "روزی یکبار",
  twiceDaily: "روزی دوبار",
  weekly: "روزهای مشخص هفته",
  interval: "فاصله زمانی",
  cyclic: "چرخه‌ای",
  none: "بدون الگو",
};

/**
 * Which pattern/target combinations can be *persisted truthfully* through the
 * shared creation contracts (PD-08):
 *
 * - onceDaily / twiceDaily → times list, supported by every domain payload.
 * - weekly → needs an explicit day-list field; only the measurement contract
 *   has one (`week_days`). For activity/symptom the endpoint enums accept a
 *   specific-weekdays frequency but the day-list field is not in the contract
 *   (BACKEND CONTRACT REQUIRED) — so weekly is gated at pattern selection for
 *   those targets, and defended against here.
 * - interval / cyclic → no shared contract can represent them (hourly
 *   intervals / on-off cycles) — honest unavailable state (PD-08 blocker).
 */
function isScheduleConfigurable(
  pattern: ReminderPatternType | undefined,
  targetType: ReminderDraft["targetType"],
): boolean {
  if (pattern === "onceDaily" || pattern === "twiceDaily") return true;
  if (pattern === "weekly") return targetType === "measurement";
  return false;
}

export function ReminderDetailsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({ tabBarStyle: { display: "none" } });
    return () => {
      parent?.setOptions?.({ tabBarStyle: undefined });
    };
  }, [navigation]);

  const { draft, setPattern, setSchedule, setStartDate } =
    useReminderDraftStore();

  const pattern = draft.pattern;
  const configurable = isScheduleConfigurable(pattern, draft.targetType);

  const structuredPattern = useMemo(
    () => (configurable ? draftToFormPattern(draft) : null),
    [configurable, draft],
  );

  // The forms report their own validity (time validity, ≥1 weekday, …); the
  // Next action stays disabled until the schedule is actually complete, and
  // the gate is never silent.
  const [formValid, setFormValid] = useState(false);
  const onValidationChange = useCallback((valid: boolean) => {
    setFormValid(valid);
  }, []);

  // A schedule must be in the draft BEFORE Review: finalizeDraft() requires
  // it. Users who accept the visible seeded times without touching the form
  // still get the exact values shown on screen written into the draft (the
  // same values Review then displays) — nothing silent, nothing invented.
  useEffect(() => {
    if (!structuredPattern || draft.schedule) return;
    const patch = formPatternToDraftPatch(structuredPattern);
    if (!patch) return;
    setPattern(patch.pattern);
    setSchedule(patch.schedule);
    if (!draft.startDate) {
      setStartDate(localTodayKey());
    }
  }, [structuredPattern, draft.schedule, draft.startDate, setPattern, setSchedule, setStartDate]);

  const handlePatternChange = useCallback(
    (value: ReminderPattern) => {
      const patch = formPatternToDraftPatch(value);
      if (!patch) return;
      setPattern(patch.pattern);
      setSchedule(patch.schedule);
      // Operational default, shown verbatim on the review screen («تاریخ
      // شروع») — never a clinical value, and always visible before submit.
      if (!draft.startDate) {
        setStartDate(localTodayKey());
      }
    },
    [draft.startDate, setPattern, setSchedule, setStartDate],
  );

  const handleSubmit = () => {
    if (!configurable || !formValid) return;
    navigation.navigate(Routes.Reminder.Review);
  };

  if (!pattern || !configurable || !structuredPattern) {
    // Honest unavailable state (PD-08) — never a blank form and never fake
    // controls: the user is told why and sent back to pick a supported one.
    return (
      <ReminderScreenLayout
        onBack={() => navigation.goBack()}
        onSubmit={() => undefined}
        submitDisabled
        submitLabel="ادامه"
      >
        <View style={styles.container}>
          <View style={styles.unavailableBox}>
            <AppText variant="headingSm" weight="bold">
              تنظیم این الگو فعلاً در دسترس نیست
            </AppText>
            <AppText variant="bodySm" color="secondary">
              ثبت زمان‌بندی برای الگوی «
              {pattern ? PATTERN_LABELS[pattern] : "نامشخص"}» هنوز پشتیبانی
              نمی‌شود. لطفاً یکی از الگوهای قابل ثبت را انتخاب کنید.
            </AppText>
          </View>
        </View>
      </ReminderScreenLayout>
    );
  }

  return (
    <ReminderScreenLayout
      onBack={() => navigation.goBack()}
      title="انتخاب زمان"
      wizardStep={3}
      wizardTotal={4}
      wizardLabel="پیشرفت ثبت یادآور"
      onSubmit={handleSubmit}
      submitLabel="ادامه"
      submitDisabled={!formValid}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <AppText variant="headingSm" weight="bold">
            زمان‌بندی یادآوری
          </AppText>
          <AppText variant="bodySm" color="secondary">
            الگوی «{PATTERN_LABELS[pattern]}» — زمان‌های یادآوری را مشخص کنید
          </AppText>
        </View>

        {/* رندر فرم ساختاریافتهٔ الگو + بازنویسی مستقیم در استور پیش‌نویس */}
        <PatternFormRenderer
          pattern={structuredPattern}
          onChange={handlePatternChange}
          onValidationChange={onValidationChange}
        />
      </View>
    </ReminderScreenLayout>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      gap: theme.spacing.md,
    },
    header: {
      gap: theme.spacing.xs,
    },
    unavailableBox: {
      gap: theme.spacing.sm,
      padding: theme.spacing.lg,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
    },
  });
