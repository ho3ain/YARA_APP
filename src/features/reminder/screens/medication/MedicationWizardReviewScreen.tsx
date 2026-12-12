import { Button } from "@/src/components/ui/Button";
import { Spinner } from "@/src/components/ui/Spinner";
import { celebrate } from "@/src/lib/celebration";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useEffect, useMemo, useRef, useState, useLayoutEffect } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";
import { toPersianDigits } from "@/src/utils/digits";

import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { presentMedicationForm } from "@/src/features/treatment/utils/medicationCatalogPresentation";
import {
  formatJalaliDayFa,
} from "@/src/shared/calendar/jalaliDate";
import { Routes } from "@/src/navigation";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { AppTheme } from "@/src/theme/types";
import { queryClient } from "@/src/app/queryClient";
import { reminderKeys } from "@/src/features/today/hooks/useReminders";
import { medicationKeys } from "@/src/features/treatment/hooks/useMedications";
import { useAppTheme } from "@/src/theme/useAppTheme";

import {
  buildSchedulePayload,
  doseString,
} from "../../engine/medicationPlanMapper";
import { buildMedicationWizardSubmission } from "../../engine/medicationWizardSubmit";
import {
  nextLocalMedicationOccurrences,
  zonedDateTimeParts,
} from "../../engine/localMedicationOccurrences";
import {
  PERSIAN_WEEK,
  canSubmitWizard,
} from "../../engine/medicationWizardValidation";
import { ReminderScreenLayout } from "../../forms/ui/layout/ReminderScreenLayout";
import { medicationApi } from "@/src/lib/api/endpoints/medication";
import { useNetInfo } from "@react-native-community/netinfo";
import { useMedicationWizardStore } from "../../state/medicationWizardStore";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAuthStore } from "@/src/app/state/authStore";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import { reconcileLocalMedicationNotifications } from "../../local/localMedicationNotifications";
import { syncLocalMedicationReminder } from "../../local/localMedicationReminderSync";
import {
  buildLocalMedicationReminderRecord,
  useLocalMedicationReminderStore,
} from "../../local/localMedicationReminderStore";
import { ReviewInstructionsAndPrioritySection } from "../../components/review/ReviewInstructionsAndPrioritySection";

type NavigationProp = NativeStackNavigationProp<
  TreatmentStackParamList,
  typeof Routes.Reminder.MedicationReview
>;

function resolveLocalTimezone(candidate?: string | null): string {
  const candidates = [
    candidate,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    "Asia/Tehran",
  ];
  for (const value of candidates) {
    if (!value) continue;
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: value });
      return value;
    } catch {
      // Try the next source; an invalid stored value must never become the
      // schedule's timezone.
    }
  }
  return "Asia/Tehran";
}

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
            ? `هر ${toPersianDigits(draft.interval.value)} ${label} یک بار`
            : "فاصله زمانی";
        }
        case "multipleTimes":
          return draft.multipleTimes
            ? `${toPersianDigits(draft.multipleTimes.timesCount)} بار در روز`
            : "چندین بار در روز";
        case "specificDays": {
          const days = draft.specificDays?.days ?? [];
          const labels = PERSIAN_WEEK.filter((w) => days.includes(w.iso)).map(
            (w) => w.label,
          );
          return labels.length ? `روزهای ${labels.join("، ")}` : "روزهای هفته";
        }
        case "cyclic":
          return draft.cyclic?.onDays !== undefined &&
            draft.cyclic?.offDays !== undefined
            ? `چرخه ${toPersianDigits(draft.cyclic.onDays)} روز روشن / ${toPersianDigits(draft.cyclic.offDays)} روز خاموش`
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
 *  - NEXT 5 doses from the backend preview when reachable, otherwise from
 *    the same bounded local occurrence engine that powers the saved
 *    reminder (labelled honestly as an on-device calculation)
 *  - "ثبت برنامه دارویی" first durably saves a local-first reminder record.
 *    Only a successful durable write may be reported as saved. Local
 *    notifications and server synchronization then proceed independently;
 *    neither can roll the local reminder back.
 */
export function MedicationWizardReviewScreen() {
  const navigation = useNavigation<NavigationProp>();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { height: windowHeight } = useWindowDimensions();

  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({ tabBarStyle: { display: "none" } });
    return () => {
      parent?.setOptions?.({ tabBarStyle: undefined });
    };
  }, [navigation]);

  const {
    draft,
    resetWizard,
    editingLocalReminderId,
    setInstructions,
    setNotes,
    setPriority,
    setPatientConfirmationRequired,
  } = useMedicationWizardStore();

  const handleToggleInstruction = (instruction: string) => {
    const current = draft.instructions ?? [];
    if (current.includes(instruction)) {
      setInstructions(current.filter((i) => i !== instruction));
    } else {
      setInstructions([...current, instruction]);
    }
  };

  const isForCaregiver = Boolean(!draft.recipient?.isSelf && draft.recipient?.patientId);

  const [submitting, setSubmitting] = useState(false);
  const submitInFlightRef = useRef(false);
  const saveCompletedRef = useRef(false);
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const netInfo = useNetInfo();

  useEffect(() => () => {
    if (successTimerRef.current) clearTimeout(successTimerRef.current);
  }, []);

  const patientId = draft.recipient?.patientId;
  const isPrn = draft.frequencyMode === "asNeeded";
  const schedulePayload = useMemo(() => buildSchedulePayload(draft), [draft]);
  // Tie an asynchronous preview to the exact request that produced it. This
  // prevents a result for a previous schedule or recipient being displayed
  // (or used as the new record's timezone) while another request is pending.
  const previewRequest = useMemo(
    () => schedulePayload && !isPrn ? { patientId, schedulePayload } : null,
    [schedulePayload, patientId, isPrn],
  );
  const [previewState, setPreviewState] = useState<{
    request: NonNullable<typeof previewRequest>;
    value: { timezone: string; doses: { sequence: number; local_date: string; local_time: string; weekday: string; dose: string | null }[] } | null;
    error: string | null;
  } | null>(null);
  const currentPreview = previewState?.request === previewRequest ? previewState : null;
  const preview = currentPreview?.value ?? null;
  const previewLoading = Boolean(previewRequest && !currentPreview);
  const previewError = currentPreview?.error ?? null;
  const submission = useMemo(
    () => buildMedicationWizardSubmission(draft),
    [draft],
  );
  const errors = canSubmitWizard(draft);
  const canSubmit =
    Object.keys(errors).length === 0 &&
    !submitting &&
    !showSuccessPopup &&
    schedulePayload !== null &&
    submission !== null;

  // Offline fallback: the same bounded local engine that will power the
  // saved reminder. Server preview remains preferred whenever it arrives.
  const localPreview = useMemo(() => {
    if (!schedulePayload || isPrn) return null;
    const timezone = resolveLocalTimezone(
      useSettingsStore.getState().server.timezone,
    );
    try {
      const doses = nextLocalMedicationOccurrences(
        schedulePayload,
        timezone,
        new Date(),
        5,
      ).map((dose, index) => {
        const parts = zonedDateTimeParts(dose, timezone);
        const pad = (value: number) => String(value).padStart(2, "0");
        return {
          sequence: index + 1,
          local_date: `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`,
          local_time: `${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`,
          weekday: new Intl.DateTimeFormat("fa-IR", {
            weekday: "long",
            timeZone: timezone,
          }).format(dose),
          dose: doseString(draft),
        };
      });
      return { timezone, doses };
    } catch {
      return null;
    }
  }, [schedulePayload, isPrn, draft]);
  const displayPreview = preview ?? localPreview;

  // Fetch the next 5 doses from the backend engine (same algorithm as the
  // real generation). Re-fetch when the payload changes. PRN has no
  // scheduled reminders, so there is nothing to preview.
  useEffect(() => {
    if (!previewRequest) return;
    let cancelled = false;
    medicationApi
      .previewMedicationSchedule(previewRequest.patientId, previewRequest.schedulePayload)
      .then((value) => {
        if (!cancelled) setPreviewState({ request: previewRequest, value, error: null });
      })
      .catch(() => {
        if (!cancelled) setPreviewState({
          request: previewRequest,
          value: null,
          error: "دریافت پیش‌نمایش دوزها ناموفق بود — اتصال را بررسی کنید",
        });
      });
    return () => { cancelled = true; };
  }, [previewRequest]);

  const submitPlan = async () => {
    if (!canSubmit || !submission) return;

    const ownerUserId = useAuthStore.getState().user?.user_id;
    if (!ownerUserId) {
      setSubmitError("نشست کاربری معتبر نیست — لطفاً دوباره وارد شوید");
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    const localStore = useLocalMedicationReminderStore.getState();
    let record;
    try {
      await localStore.hydrate();
      if (editingLocalReminderId) {
        const existing = localStore.records.find(
          (item) =>
            item.localId === editingLocalReminderId &&
            item.ownerUserId === ownerUserId,
        );
        if (!existing) throw new Error("local reminder to edit not found");
        record = await localStore.applyEditedDraft(
          editingLocalReminderId,
          draft,
        );
        if (!record) throw new Error("local reminder edit was not persisted");
      } else {
        const account = useAccountStore.getState();
        const timezone = resolveLocalTimezone(
          preview?.timezone ?? useSettingsStore.getState().server.timezone,
        );
        record = await localStore.createRecord(
          buildLocalMedicationReminderRecord({
            draft,
            ownerUserId,
            subjectPatientId:
              draft.recipient?.patientId ??
              account.selfPatient?.patient_id ??
              account.activePerson?.id,
            timezone,
          }),
        );
      }
    } catch (error) {
      // The one failure that must keep the user here: without a durable
      // local write there is no saved reminder to navigate to.
      setSubmitError(
        error instanceof Error && error.message === "recipient_changed_during_edit"
          ? "دریافت‌کننده هنگام ویرایش تغییر کرده است. برای جلوگیری از جابه‌جایی اشتباه سوابق، برنامه ذخیره نشد؛ صفحه را دوباره باز کنید."
          : error instanceof Error && error.message === "inventory_changed_during_edit"
            ? "آستانهٔ مخزن هنگام ویرایش تغییر کرده است. برای جلوگیری از بازنویسی، برنامه ذخیره نشد؛ صفحه را دوباره باز کنید."
            : "ذخیرهٔ برنامه روی این دستگاه ناموفق بود — برنامه ثبت نشد. فضای دستگاه را بررسی و دوباره تلاش کنید.",
      );
      return;
    }

    // The local reminder is real from this point. Prevent another save even
    // after the async work completes but before the success popup closes.
    // Notifications and sync cannot roll the durable local write back.
    saveCompletedRef.current = true;
    try {
      await reconcileLocalMedicationNotifications(
        useLocalMedicationReminderStore.getState().records,
      );
    } catch {
      // The helper persists its own honest failure state.
    }

    // Invalidate queries so Today and Treatment screens update immediately without manual pull-to-refresh
    void queryClient?.invalidateQueries({ queryKey: reminderKeys.all });
    void queryClient?.invalidateQueries({ queryKey: reminderKeys.todays() });
    void queryClient?.invalidateQueries({ queryKey: medicationKeys.all });
    void queryClient?.invalidateQueries({ queryKey: ["medications"] });
    void queryClient?.invalidateQueries({ queryKey: ["medication-plans"] });
    void queryClient?.invalidateQueries({ queryKey: ["treatment"] });

    let syncState = record.syncState;
    if (netInfo.isConnected !== false) {
      const outcome = await syncLocalMedicationReminder(
        record.localId,
        undefined,
        { force: true },
      ).catch(() => null);
      if (outcome) syncState = outcome.state;
      void queryClient?.invalidateQueries({ queryKey: reminderKeys.all });
      void queryClient?.invalidateQueries({ queryKey: reminderKeys.todays() });
      void queryClient?.invalidateQueries({ queryKey: medicationKeys.all });
      void queryClient?.invalidateQueries({ queryKey: ["medications"] });
      void queryClient?.invalidateQueries({ queryKey: ["medication-plans"] });
      void queryClient?.invalidateQueries({ queryKey: ["treatment"] });
    }

    if (syncState === "synced") {
      celebrate("medicationPlanSubmitted");
    }
    setShowSuccessPopup(true);
    // Show the local-save confirmation briefly, then return to treatment.
    successTimerRef.current = setTimeout(() => {
      resetWizard();
      navigation.reset({
        index: 0,
        routes: [{ name: Routes.Treatment.Home }],
      });
    }, 2000);
  };

  const handleSubmit = async () => {
    // Preserve single-flight saves after removing the permission gate: two
    // rapid taps must not create two local medication records.
    if (submitInFlightRef.current || saveCompletedRef.current) return;
    submitInFlightRef.current = true;
    try {
      await submitPlan();
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const med = draft.medication;
  const dose = doseString(draft);

  return (
    <React.Fragment>
    <ReminderScreenLayout
      wizardStep={7}
      topDecoration={<View style={{ height: windowHeight * 0.3, opacity: 0.18 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Svg width="100%" height="100%" viewBox="0 0 400 240" preserveAspectRatio="none">
        <Path d="M0 0 H400 V152 C320 112 250 200 160 160 C90 128 45 160 0 145 Z" fill={theme.colors.action.primary} />
        <Path d="M0 0 H400 V115 C310 180 240 95 150 130 C90 155 45 95 0 115 Z" fill={theme.colors.header.primary.to} />
        <Path d="M0 0 H400 V72 C320 40 250 110 165 75 C100 48 40 100 0 68 Z" fill={theme.colors.header.secondary.to} />
      </Svg></View>}
      onBack={() => navigation.goBack()}
      title="مرور برنامه"
      footer={
        <View style={styles.footer}>
          {submitError && (
            <AppText color="error" variant="bodySm" style={styles.errorText}>
              {submitError}
            </AppText>
          )}
          {/* P1-6 canonical Button: the title stays mounted while pending
              (no width jump), busy+disabled are announced, duplicate submit
              is impossible. Replaces the pre-P1 raw Pressable. */}
          <Button
            title="تایید"
            variant="primary"
            loading={submitting}
            disabled={!canSubmit}
            onPress={() => void handleSubmit()}
            fullWidth
          />
        </View>
      }
    >
      <View style={styles.scroll}>
        <View style={[styles.hero, { minHeight: Math.max(theme.spacing[64], windowHeight * 0.3 - theme.layout.header.height - theme.spacing.lg) }]}>
          <View style={styles.medicationIcon}><AppIcon name={presentMedicationForm(med?.dosageForm).icon} size={theme.spacing[48]} color={theme.colors.action.primary} /></View>
          <AppText variant="headingLg" weight="medium" align="center">برنامه مصرف شما برای داروی <AppText variant="headingLg" weight="bold" style={{ color: theme.colors.action.primary }}>{med?.medicationName ?? "—"}</AppText> {editingLocalReminderId ? "آمادهٔ بررسی است." : "آمادهٔ ثبت است."}</AppText>
        </View>

        <View style={styles.card}>
          <View style={styles.row}>
            <AppText variant="bodySm" color="secondary">
              دارو
            </AppText>
            <AppText variant="bodyMd" style={styles.rowValue}>
              {med?.medicationName ?? "—"}
              {dose ? ` — هر دوز ${dose}` : ""}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="bodySm" color="secondary">
              گیرنده
            </AppText>
            <AppText variant="bodyMd" style={styles.rowValue}>
              {draft.recipient?.name ?? "—"}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="bodySm" color="secondary">
              الگو
            </AppText>
            <AppText variant="bodyMd" style={styles.rowValue}>{frequencySummary(draft)}</AppText>
          </View>
          {draft.startDate && (!isPrn || draft.endDate) && (
            <View style={styles.row}>
              <AppText variant="bodySm" color="secondary">
                شروع
              </AppText>
              <AppText variant="bodyMd" style={styles.rowValue}>
                {formatJalaliDayFa(draft.startDate)}
              </AppText>
            </View>
          )}
          {draft.endDate ? (
            <View style={styles.row}>
              <AppText variant="bodySm" color="secondary">
                پایان
              </AppText>
              <AppText variant="bodyMd" style={styles.rowValue}>
                {formatJalaliDayFa(draft.endDate)}
              </AppText>
            </View>
          ) : null}
          {!isPrn && draft.times.length > 0 && (
            <View style={styles.row}>
              <AppText variant="bodySm" color="secondary">
                ساعت‌ها
              </AppText>
              <AppText variant="bodyMd" style={styles.rowValue}>
                {toPersianDigits([...draft.times].sort().join("، "))}
              </AppText>
            </View>
          )}
          {!isPrn && draft.weekendOverride?.enabled ? (
            <View style={styles.row}>
              <AppText variant="bodySm" color="secondary">
                آخرهفته
              </AppText>
              <AppText variant="bodyMd" style={styles.rowValue}>
                {draft.weekendOverride.days
                  .map(
                    (day) =>
                      ({
                        "1": "دوشنبه",
                        "2": "سه‌شنبه",
                        "3": "چهارشنبه",
                        "4": "پنجشنبه",
                        "5": "جمعه",
                        "6": "شنبه",
                        "7": "یکشنبه",
                      })[day] ?? day,
                  )
                  .join("، ")}
                {(draft.weekendTimes?.length ?? 0) > 0
                  ? ` — ${[...(draft.weekendTimes ?? [])].sort().join("، ")}`
                  : ""}
              </AppText>
            </View>
          ) : null}
          <View style={styles.row}>
            <AppText variant="bodySm" color="secondary">
              موجودی
            </AppText>
            <AppText variant="bodyMd" style={styles.rowValue}>
              {draft.inventory.enabled
                ? `موجودی ${toPersianDigits(draft.inventory.currentQuantity)} — هشدار زیر ${toPersianDigits(draft.inventory.lowStockThreshold)}`
                : "پیگیری نمی‌شود"}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="bodySm" color="secondary">
              دلیل مصرف
            </AppText>
            <AppText variant="bodyMd" style={styles.rowValue}>
              {draft.condition.state === "CATALOG"
                ? draft.condition.conditionName ?? "گزینه فهرست"
                : draft.condition.state === "OTHER"
                  ? draft.condition.conditionCustom
                  : "خواستم نگویم"}
            </AppText>
          </View>
        </View>

        {/* Instructions, Notes, Priority & Patient Confirmation */}
        <ReviewInstructionsAndPrioritySection
          targetType="medication"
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

        {/* NEXT 5 REAL doses — backend preview, not FE math */}
        <View style={styles.card}>
          <AppText variant="headingSm" style={styles.previewTitle}>
            ۵ دوز بعدی
          </AppText>

          {previewLoading && (
            <View style={styles.previewLoading}>
              <Spinner />
            </View>
          )}

          {previewError && !displayPreview && (
            <AppText color="error" variant="bodySm">
              {previewError}
            </AppText>
          )}

          {(isPrn || !schedulePayload) && (
            <AppText variant="bodyMd" color="secondary">
              این برنامه «در صورت نیاز» است و زمان‌بندی ندارد.
            </AppText>
          )}

          {displayPreview && !previewLoading && (
            <View style={{ gap: theme.spacing.xs }}>
              {displayPreview.doses.length === 0 && (
                <AppText variant="bodyMd" color="secondary">
                  دوز آتی‌ای یافت نشد
                </AppText>
              )}
              {displayPreview.doses.map((d) => (
                <View
                  key={d.sequence}
                  style={[
                    styles.doseRow,
                    { borderColor: theme.colors.border.secondary },
                  ]}
                >
                  <View style={styles.doseIndex}>
                    <AppText variant="captionSm" color="secondary">
                      {toPersianDigits(d.sequence)}
                    </AppText>
                  </View>
                  <View style={styles.doseText}>
                    <AppText variant="bodyMd">
                      {formatPreviewDoseDate(d.local_date, d.local_time)}
                    </AppText>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
    </ReminderScreenLayout>

    {/* Custom success popup — green card, white text, icon on right */}
    {showSuccessPopup && (
      <View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "rgba(0, 0, 0, 0.4)",
          zIndex: 1000,
        }}
      >
        <View
          style={{
            backgroundColor: theme.colors.action.primary,
            borderRadius: theme.radius.lg,
            paddingHorizontal: theme.spacing.lg,
            paddingVertical: theme.spacing.md,
            minWidth: "75%",
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "row-reverse",
            gap: theme.spacing.md,
            ...theme.shadows.lg,
          }}
        >
          <AppIcon
            name="CircleCheck"
            size={theme.icons.lg}
            color={theme.colors.text.inverse}
          />
          <AppText
            variant="labelLg"
            color="inverse"
            style={{ textAlign: "center" }}
          >
            یادآور شما با موفقیت ایجاد شد
          </AppText>
        </View>
      </View>
    )}

    </React.Fragment>
  );
}

export function formatPreviewDoseDate(localDate: string, localTime: string): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(localDate);
  if (!parts) return "—";
  const weekday = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"][new Date(Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]))).getUTCDay()];
  return `${weekday} ${formatJalaliDayFa(localDate) ?? "—"} - ${toPersianDigits(localTime.slice(0, 5))}`;
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    scroll: {
      gap: theme.spacing.md,
      padding: theme.spacing.md,
    },
    medicationIcon: { width: theme.spacing[64], height: theme.spacing[64], borderRadius: theme.radius.pill, backgroundColor: theme.colors.action.primarySoft, alignItems: "center", justifyContent: "center" },
    hero: { alignItems: "center", justifyContent: "center", gap: theme.spacing.md },
    card: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    row: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },
    rowValue: { flexShrink: 1, textAlign: "left" },
    previewTitle: {
      color: theme.colors.text.primary,
      textAlign: "center",
      marginBottom: theme.spacing.md,
    },
    previewLoading: {
      paddingVertical: theme.spacing.md,
      alignItems: "center",
    },
    doseRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      borderBottomWidth: theme.borders.thin,
      padding: theme.spacing.md,
      minHeight: theme.spacing[16],
    },
    doseIndex: {
      width: theme.spacing.xl,
      alignItems: "center",
      justifyContent: "center",
    },
    doseText: {
      flex: 1,
      gap: theme.spacing.xxs,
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
