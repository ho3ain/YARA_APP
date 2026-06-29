import { useNavigation } from "@react-navigation/native";
import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Routes } from "@/src/navigation";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { buildReminderSummary } from "../engine/reminderSummary";
import { validateReminderDraft } from "../engine/reminderValidation";
import { ReminderScreenLayout } from "../forms/ui/layout/ReminderScreenLayout";
import { useReminderDraftStore } from "../state/reminderDraftStore";

export function ReminderReviewScreen() {
  const navigation = useNavigation();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const { draft, finalizeDraft } = useReminderDraftStore();

  const summaryText = useMemo(() => buildReminderSummary(draft), [draft]);

  const validation = useMemo(() => validateReminderDraft(draft), [draft]);

  const medication = draft.medicationDetails;

  const handleConfirm = () => {
    if (!validation.valid) {
      console.warn("Reminder validation failed:", validation.errors);
      return;
    }

    const finalDraft = finalizeDraft();
    if (!finalDraft) return;

    console.log("FINAL REMINDER:", finalDraft);

    navigation.navigate(Routes.Treatment.Dashboard as never);
  };

  return (
    <ReminderScreenLayout
      onBack={() => navigation.goBack()}
      onSubmit={handleConfirm}
      submitLabel="تایید و ثبت نهایی"
      submitDisabled={!validation.valid}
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
