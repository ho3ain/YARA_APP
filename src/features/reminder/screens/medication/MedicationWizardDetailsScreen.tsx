import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Routes } from "@/src/navigation";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { fontWeights } from "@/src/constants/typography";
import { resolveFontFamily } from "@/src/constants/fonts";
import {
  calendarDateToIsoDate,
  isoDateToCalendarDate,
} from "@/src/shared/calendar/jalaliDate";

import {
  requiredTimeCount,
  validateStep4,
} from "../../engine/medicationWizardValidation";
import { toLatinDigits, toPersianDigits } from "@/src/utils/digits";
import { ReminderScreenLayout } from "../../forms/ui/layout/ReminderScreenLayout";
import { DatePickerField } from "../../forms/ui/fields/DatePickerField";
import { TimePickerField } from "../../forms/ui/fields/TimePickerField";
import { useMedicationWizardStore } from "../../state/medicationWizardStore";

type NavigationProp = NativeStackNavigationProp<
  TreatmentStackParamList,
  typeof Routes.Reminder.MedicationDetails
>;

function todayLocal(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/**
 * Step 4 — dynamic details:
 *  - start date (patient-local calendar day)
 *  - ONE explicit wall-clock time per administration (never a single generic
 *    time for the whole pattern)
 *  - dose quantity ("N unit")
 */
export function MedicationWizardDetailsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const { draft, setStartDate, setTimes, goToStep, setMedication } =
    useMedicationWizardStore();

  const required = requiredTimeCount(draft);
  // Keep the in-progress decimal text locally: a value such as "0." is not a
  // dose yet, but clearing it would make fractional doses impossible to type.
  const [doseText, setDoseText] = useState(() =>
    draft.medication?.doseQuantity
      ? String(draft.medication.doseQuantity)
      : "",
  );

  // Default the start date to today on first entry (kept across back-nav).
  useEffect(() => {
    if (!draft.startDate) setStartDate(todayLocal());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const errors = validateStep4(draft);

  const setTimeAt = (index: number, value: string) => {
    // Dense slots only: writing dose 3 before dose 1 must leave doses 1-2
    // explicitly empty (and invalid), never as array holes validation can
    // skip. Slots beyond the selected pattern are not retained.
    const next = Array.from(
      { length: required },
      (_, i) => draft.times[i] ?? "",
    );
    if (index >= 0 && index < required) next[index] = value;
    setTimes(next);
  };

  const handleDoseChange = (raw: string) => {
    if (!draft.medication) return;
    const latin = toLatinDigits(raw)
      .replace(/[٫،]/g, ".")
      .replace(/[^0-9.]/g, "");
    const firstDot = latin.indexOf(".");
    const cleaned =
      firstDot === -1
        ? latin
        : `${latin.slice(0, firstDot + 1)}${latin
            .slice(firstDot + 1)
            .replace(/\./g, "")}`;
    setDoseText(cleaned);

    const qty = cleaned === "" || cleaned === "." ? NaN : Number(cleaned);
    setMedication({
      ...draft.medication,
      doseQuantity:
        Number.isFinite(qty) && qty > 0 ? qty : undefined,
    });
  };

  const stepDose = (delta: number) => {
    const current = draft.medication?.doseQuantity ?? 0;
    const next = Math.round((current + delta) * 1000) / 1000;
    if (next > 0) handleDoseChange(String(next));
  };

  const handleContinue = () => {
    goToStep(5);
    navigation.navigate(Routes.Reminder.Inventory);
  };

  return (
    <ReminderScreenLayout
      onBack={() => navigation.goBack()}
      onSubmit={handleContinue}
      submitLabel="ادامه"
      submitDisabled={Object.keys(errors).length > 0}
    >
      <View style={styles.header}>
        <AppText variant="headingMd">
          جزئیات برنامه
        </AppText>
        <AppText variant="bodyMd" color="secondary">
          {draft.medication?.medicationName ?? ""}
        </AppText>
      </View>

      <View style={styles.container}>
        <DatePickerField
          label="تاریخ شروع"
          value={draft.startDate ? isoDateToCalendarDate(draft.startDate) : undefined}
          onChange={(value) => setStartDate(calendarDateToIsoDate(value))}
        />

        {required > 0 && (
          <View style={styles.timesBlock}>
            <AppText variant="headingSm">
              ساعت هر دوز
            </AppText>
            {Array.from({ length: required }).map((_, i) => (
              <TimePickerField
                key={i}
                label={`دوز ${toPersianDigits(i + 1)}`}
                value={draft.times[i]}
                onChange={(v) => setTimeAt(i, v)}
              />
            ))}
          </View>
        )}

        {required === 0 && (
          <AppText variant="bodyMd" color="secondary">
            این برنامه «در صورت نیاز» است — ساعتی تعیین نمی‌شود.
          </AppText>
        )}

        <View style={styles.doseRow}>
          <View style={styles.doseLabel}>
            <AppText variant="bodyMd">
              مقدار هر دوز
            </AppText>
            <AppText variant="bodySm" color="secondary">
              {draft.medication?.unitLabel ?? ""}
            </AppText>
          </View>
          <View style={styles.doseControl}>
            <Pressable
              style={[styles.doseBtn, { backgroundColor: theme.colors.background.surface }]}
              accessibilityRole="button"
              accessibilityLabel="کم کردن مقدار دوز"
              onPress={() => stepDose(-0.5)}
            >
              <AppText>−</AppText>
            </Pressable>
            <TextInput
              style={[
                styles.doseInput,
                {
                  color: theme.colors.text.primary,
                  borderColor: theme.colors.border.primary,
                  backgroundColor: theme.colors.background.surface,
                },
              ]}
              accessibilityLabel="مقدار هر دوز"
              value={doseText}
              onChangeText={handleDoseChange}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={theme.colors.text.tertiary}
            />
            <Pressable
              style={[styles.doseBtn, { backgroundColor: theme.colors.background.surface }]}
              accessibilityRole="button"
              accessibilityLabel="زیاد کردن مقدار دوز"
              onPress={() => stepDose(0.5)}
            >
              <AppText>+</AppText>
            </Pressable>
          </View>
        </View>

        {Object.entries(errors).map(([key, msg]) => (
          <AppText key={key} color="error" variant="bodySm">
            {msg}
          </AppText>
        ))}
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
    container: {
      gap: theme.spacing.md,
    },
    timesBlock: {
      gap: theme.spacing.sm,
    },
    doseRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    doseLabel: {
      gap: theme.spacing.xxs,
    },
    doseControl: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    doseBtn: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    doseInput: {
      width: 64,
      height: 44,
      borderWidth: 1,
      borderRadius: theme.radius.md,
      textAlign: "center",
      fontSize: theme.typography.heading.sm.fontSize,
      fontFamily: resolveFontFamily(
        "persian",
        theme.typography.heading.sm.fontWeight,
      ),
      fontWeight: fontWeights.semibold,
      paddingVertical: 0,
    },
  });
