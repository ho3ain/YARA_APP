import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import {
  formatJalaliDisplayDate,
  isoDateToCalendarDate,
} from "@/src/shared/calendar/jalaliDate";
import { Routes } from "@/src/navigation";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import {
  buildInventoryPayload,
  buildPatientMedicationPayload,
  buildSchedulePayload,
  doseString,
  newIdempotencyKey,
} from "../../engine/medicationPlanMapper";
import {
  PERSIAN_WEEK,
  canSubmitWizard,
} from "../../engine/medicationWizardValidation";
import { ReminderScreenLayout } from "../../forms/ui/layout/ReminderScreenLayout";
import { medicationApi } from "@/src/lib/api/endpoints/medication";
import { useMedicationWizardStore } from "../../state/medicationWizardStore";

type NavigationProp = NativeStackNavigationProp<
  TreatmentStackParamList,
  typeof Routes.Reminder.MedicationReview
>;

function frequencySummary(draft: ReturnType<typeof useMedicationWizardStore.getState>["draft"]): string {
  switch (draft.frequencyMode) {
    case "onceDaily":
      return "روزی یک بار";
    case "twiceDaily":
      return "روزی دو بار";
    case "asNeeded":
      return "در صورت نیاز (بدون زمان‌بندی)";
    case "advanced":
      switch (draft.advancedKind) {
        case "interval": {
          const unit = draft.interval?.unit;
          const label =
            unit === "hour" ? "ساعت" : unit === "day" ? "روز" : "ماه";
          return draft.interval
            ? `هر ${draft.interval.value} ${label} یک بار`
            : "فاصله زمانی";
        }
        case "multipleTimes":
          return draft.multipleTimes
            ? `${draft.multipleTimes.timesCount} بار در روز`
            : "چندین بار در روز";
        case "specificDays": {
          const days = draft.specificDays?.days ?? [];
          const labels = PERSIAN_WEEK.filter((w) => days.includes(w.iso)).map(
            (w) => w.label,
          );
          return labels.length ? `روزهای ${labels.join("، ")}` : "روزهای هفته";
        }
        case "cyclic":
          return draft.cyclic
            ? `چرخه ${draft.cyclic.onDays} روز روشن / ${draft.cyclic.offDays} روز خاموش`
            : "چرخه‌ای";
        default:
          return "برنامه پیشرفته";
      }
    default:
      return "—";
  }
}

/**
 * Step 7 — review:
 *  - full summary of the whole wizard
 *  - NEXT 5 REAL doses coming from the backend preview endpoint
 *    (the frontend never computes them)
 *  - "ثبت برنامه دارویی" submit: patient-medication (with S6 condition) →
 *    plan (backend auto-creates the Reminder + 30-day horizon) → optional
 *    inventory. One idempotency key per submit attempt.
 */
export function MedicationWizardReviewScreen() {
  const navigation = useNavigation<NavigationProp>();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const { draft, resetWizard } = useMedicationWizardStore();

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string | null>(null);

  const [preview, setPreview] = useState<
    { timezone: string; doses: { sequence: number; local_date: string; local_time: string; weekday: string; dose: string | null }[] } | null
  >(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const patientId = draft.recipient?.patientId;
  const isPrn = draft.frequencyMode === "asNeeded";
  const schedulePayload = useMemo(() => buildSchedulePayload(draft), [draft]);
  const errors = canSubmitWizard(draft);
  const canSubmit =
    Object.keys(errors).length === 0 &&
    !submitting &&
    schedulePayload !== null;

  // Fetch the next 5 doses from the backend engine (same algorithm as the
  // real generation). Re-fetch when the payload changes. PRN has no
  // scheduled reminders, so there is nothing to preview.
  useEffect(() => {
    if (!schedulePayload || isPrn) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError(null);
    medicationApi
      .previewMedicationSchedule(patientId, schedulePayload)
      .then((res) => {
        if (!cancelled) setPreview(res);
      })
      .catch(() => {
        if (!cancelled)
          setPreviewError(
            "دریافت پیش‌نمایش دوزها ناموفق بود — اتصال را بررسی کنید",
          );
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [schedulePayload, patientId, isPrn]);

  const handleSubmit = async () => {
    if (!canSubmit || !schedulePayload) return;
    setSubmitting(true);
    setSubmitError(null);
    // One key for the whole submit attempt (retry-safe, duplicate-safe).
    idempotencyKeyRef.current = newIdempotencyKey();
    const key = idempotencyKeyRef.current;

    try {
      // 1) patient medication (includes the S6 condition)
      const pmPayload = buildPatientMedicationPayload(draft);
      if (!pmPayload) throw new Error("دارو انتخاب نشده است");
      const pm = await medicationApi.createPatientMedication(
        patientId,
        pmPayload,
        key,
      );

      // 2) plan — the backend creates the linked reminder + occurrences
      const planPayload = {
        ...schedulePayload,
        patient_medication_id: pm.patient_medication_id,
      };
      await medicationApi.createMedicationPlan(patientId, planPayload, key);

      // 3) optional low-stock inventory
      const invPayload = buildInventoryPayload(
        draft,
        pm.patient_medication_id,
      );
      if (invPayload) {
        await medicationApi.createMedicationInventory(
          patientId,
          invPayload,
          key,
        );
      }

      resetWizard();
      navigation.reset({
        index: 0,
        routes: [{ name: Routes.Treatment.Home }],
      });
    } catch (err) {
      // Network-class failure (axios error without a server response, or a
      // plain network error) gets a friendly RTL message; anything else is
      // reported with a generic failure + short detail.
      const hasServerResponse =
        typeof err === "object" &&
        err !== null &&
        "response" in (err as Record<string, unknown>);
      setSubmitError(
        hasServerResponse
          ? `ثبت برنامه ناموفق بود: ${
              err instanceof Error ? err.message : "خطای سرور"
            }`
          : "اتصال به سرور برقرار نیست — دوباره تلاش کنید",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const med = draft.medication;
  const dose = doseString(draft);

  return (
    <ReminderScreenLayout
      onBack={() => navigation.goBack()}
      footer={
        <View style={styles.footer}>
          {submitError && (
            <AppText color="error" variant="bodySm" style={styles.errorText}>
              {submitError}
            </AppText>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy: submitting, disabled: !canSubmit }}
            onPress={handleSubmit}
            style={[
              styles.submitBtn,
              (!canSubmit || submitting) && {
                opacity: 0.5,
                backgroundColor: theme.colors.action.disabled,
              },
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={theme.colors.text.inverse} />
            ) : (
              <AppText color="inverse">
                ثبت برنامه دارویی
              </AppText>
            )}
          </Pressable>
        </View>
      }
    >
      <View style={styles.scroll}>
        <AppText variant="headingMd" style={styles.title}>
          مرور برنامه
        </AppText>

        <View style={styles.card}>
          <View style={styles.row}>
            <AppText variant="bodySm" color="secondary">
              دارو
            </AppText>
            <AppText variant="bodyMd">
              {med?.medicationName ?? "—"}
              {dose ? ` — هر دوز ${dose}` : ""}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="bodySm" color="secondary">
              گیرنده
            </AppText>
            <AppText variant="bodyMd">
              {draft.recipient?.name ?? "—"}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="bodySm" color="secondary">
              الگو
            </AppText>
            <AppText variant="bodyMd">{frequencySummary(draft)}</AppText>
          </View>
          {draft.startDate && (
            <View style={styles.row}>
              <AppText variant="bodySm" color="secondary">
                شروع
              </AppText>
              <AppText variant="bodyMd">
                {formatJalaliDisplayDate(
                  draft.startDate ? isoDateToCalendarDate(draft.startDate) : undefined,
                )}
              </AppText>
            </View>
          )}
          {draft.times.length > 0 && (
            <View style={styles.row}>
              <AppText variant="bodySm" color="secondary">
                ساعت‌ها
              </AppText>
              <AppText variant="bodyMd">{draft.times.join("، ")}</AppText>
            </View>
          )}
          <View style={styles.row}>
            <AppText variant="bodySm" color="secondary">
              موجودی
            </AppText>
            <AppText variant="bodyMd">
              {draft.inventory.enabled
                ? `موجودی ${draft.inventory.currentQuantity} — هشدار زیر ${draft.inventory.lowStockThreshold}`
                : "پیگیری نمی‌شود"}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="bodySm" color="secondary">
              دلیل مصرف
            </AppText>
            <AppText variant="bodyMd">
              {draft.condition.state === "CATALOG"
                ? "گزینه فهرست"
                : draft.condition.state === "OTHER"
                  ? draft.condition.conditionCustom
                  : "خواستم نگویم"}
            </AppText>
          </View>
        </View>

        {/* NEXT 5 REAL doses — backend preview, not FE math */}
        <View style={styles.card}>
          <AppText variant="headingSm" style={styles.previewTitle}>
            ۵ دوز بعدی (محاسبه‌شده توسط سرور)
          </AppText>

          {previewLoading && (
            <View style={styles.previewLoading}>
              <ActivityIndicator color={theme.colors.action.primary} />
            </View>
          )}

          {previewError && (
            <AppText color="error" variant="bodySm">
              {previewError}
            </AppText>
          )}

          {(isPrn || !schedulePayload) && (
            <AppText variant="bodyMd" color="secondary">
              این برنامه «در صورت نیاز» است و زمان‌بندی ندارد.
            </AppText>
          )}

          {preview && !previewLoading && (
            <View style={{ gap: theme.spacing.xs }}>
              {preview.doses.length === 0 && (
                <AppText variant="bodyMd" color="secondary">
                  دوز آتی‌ای یافت نشد
                </AppText>
              )}
              {preview.doses.map((d) => (
                <View
                  key={d.sequence}
                  style={[
                    styles.doseRow,
                    { borderColor: theme.colors.border.secondary },
                  ]}
                >
                  <View
                    style={[
                      styles.doseIndex,
                      { backgroundColor: theme.colors.action.primarySoft },
                    ]}
                  >
                    <AppText style={{ color: theme.colors.action.primary }}>
                      {d.sequence}
                    </AppText>
                  </View>
                  <View style={styles.doseText}>
                    <AppText variant="bodyMd">
                      {d.weekday} {d.local_date} — {d.local_time.slice(0, 5)}
                    </AppText>
                    {d.dose && (
                      <AppText variant="bodySm" color="secondary">
                        {d.dose}
                      </AppText>
                    )}
                  </View>
                </View>
              ))}
              <AppText variant="captionSm" color="tertiary">
                تایم‌زون: {preview.timezone}
              </AppText>
            </View>
          )}
        </View>
      </View>
    </ReminderScreenLayout>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    scroll: {
      gap: theme.spacing.md,
      padding: theme.spacing.md,
    },
    title: {
      color: theme.colors.text.primary,
    },
    card: {
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    row: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },
    previewTitle: {
      color: theme.colors.text.primary,
    },
    previewLoading: {
      paddingVertical: theme.spacing.md,
      alignItems: "center",
    },
    doseRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      borderWidth: 1,
      borderRadius: theme.radius.md,
      padding: theme.spacing.sm,
    },
    doseIndex: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    doseText: {
      flex: 1,
      gap: 2,
    },
    footer: {
      gap: theme.spacing.sm,
    },
    errorText: {
      textAlign: "center",
    },
    submitBtn: {
      backgroundColor: theme.colors.action.primary,
      borderRadius: theme.radius.lg,
      paddingVertical: theme.spacing.md,
      alignItems: "center",
    },
  });
