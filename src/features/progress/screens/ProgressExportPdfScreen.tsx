import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAuthStore } from "@/src/app/state/authStore";
import {
  progressErrorCode,
  progressErrorMessage,
  type ExportPdfResult,
} from "@/src/lib/api/endpoints/progress";
import type { ProgressStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { FlowPersonPicker } from "../components/FlowPersonPicker";
import { MonthPickerSheet } from "../components/MonthPickerSheet";
import { ProgressFlowHeader } from "../components/ProgressFlowHeader";
import {
  useExportProgressPdf,
  useProgressMonths,
  useProgressPersons,
  useProgressSubject,
} from "../hooks/useProgress";
import { useProgressStore } from "../state/progressStore";
import { buildMonthOptions } from "../utils/progressFormat";
import { validateExportEmail } from "../utils/progressValidation";

type Nav = NativeStackNavigationProp<ProgressStackParamList, "Progress.ExportPdf">;
type Route = NativeStackScreenProps<ProgressStackParamList, "Progress.ExportPdf">["route"];

/**
 * Export as PDF — person → email → month → send.
 *
 * The month list is the backend's `available_months` (never a client-side
 * calendar sweep) and the success card is built from the response only:
 * `status: "sent"` + `emailed: true` says "ارسال شد", anything else says "در صف
 * است/تحویل داده نشد" and shows `delivery_note`. A transport that only logs
 * (development `MAIL_TRANSPORT=logging`) therefore cannot be presented as a
 * delivery — the UI repeats the server's honesty instead of decorating it.
 */
export function ProgressExportPdfScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();

  const persons = useProgressPersons();
  const storedPatientId = useProgressStore((state) => state.patientId);
  const routePatientId = route.params?.patientId;
  const { patientId } = useProgressSubject(persons.data, routePatientId ?? storedPatientId);
  const selectedPerson = useMemo(
    () => persons.data?.find((person) => person.patient_id === patientId) ?? persons.data?.[0] ?? null,
    [patientId, persons.data],
  );

  const accountEmail = useAccountStore((state) => state.accountInfo?.email);
  const authEmail = useAuthStore((state) => state.user?.email);

  const months = useProgressMonths(patientId, Boolean(selectedPerson));
  const monthsPending = persons.isPending || (Boolean(selectedPerson) && months.isPending);
  const monthOptions = useMemo(() => buildMonthOptions(months.data?.months ?? []), [months.data?.months]);

  const [email, setEmail] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const [monthKey, setMonthKey] = useState<string | null>(null);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [result, setResult] = useState<ExportPdfResult | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Default = the account's own email, still editable (the recipient of a
  // medical PDF must never be silently decided by the app).
  useEffect(() => {
    const fallback = accountEmail ?? authEmail ?? "";
    if (fallback && !email) setEmail(fallback);
  }, [accountEmail, authEmail, email]);

  const exportPdf = useExportProgressPdf(patientId);
  const exporting = exportPdf.isPending;

  const emailCheck = validateExportEmail(email);
  const selectedMonth = monthOptions.find((month) => month.month_key === monthKey) ?? null;
  const canSubmit = Boolean(selectedPerson) && emailCheck.ok && Boolean(monthKey) && !exporting;

  const submit = useCallback(() => {
    if (!monthKey) return;
    if (!emailCheck.ok) {
      setEmailTouched(true);
      return;
    }
    setSubmitError(null);
    setResult(null);
    exportPdf.mutate(
      { month: monthKey, email: email.trim() },
      {
        onSuccess: (response) => setResult(response),
        onError: (error) => {
          const code = progressErrorCode(error);
          if (code === "PROGRESS_MONTH_EMPTY") void months.refetch();
          setSubmitError(
            progressErrorMessage(
              error,
              code === "PROGRESS_EXPORT_IN_FLIGHT"
                ? "یک درخواست برای همین ماه در حال انجام است."
                : "ارسال گزارش ناموفق بود.",
            ),
          );
        },
      },
    );
  }, [email, emailCheck.ok, exportPdf, monthKey, months]);

  const selectedMonthLabel = selectedMonth?.label ?? "";

  return (
    <Screen contentPadding={0}>
      <ProgressFlowHeader
        title="گزارش PDF پیشرفت"
        subtitle="گزارش یک ماه، با همان چیدمانی که می‌بینید."
        onClose={() => navigation.goBack()}
        closeLabel="بستن"
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <FlowPersonPicker
            label="برای چه کسی؟"
            persons={persons.data}
            selected={selectedPerson}
            isLoading={persons.isPending}
            errorMessage={persons.error ? progressErrorMessage(persons.error, "لیست افراد دریافت نشد.") : null}
            onRetry={() => void persons.refetch()}
            onSelect={(person) => {
              useProgressStore.getState().setPatient(person.patient_id);
              setResult(null);
            }}
            showTabs
          />

          <Card padding="md" style={styles.block}>
            <AppText variant="labelLg">گزارش به چه ایمیلی فرستاده شود؟</AppText>
            <Input
              label="ایمیل گیرنده"
              value={email}
              onChangeText={(next) => {
                setEmail(next);
                setEmailTouched(true);
              }}
              onBlur={() => setEmailTouched(true)}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              placeholder="name@example.com"
              leftIcon="Mail"
              error={emailTouched && !emailCheck.ok ? emailCheck.message : undefined}
              hint="پیش‌فرض، ایمیل حساب شماست؛ می‌توانید آن را عوض کنید."
              inputStyle={styles.inputLTR}
              accessibilityLabel="آدرس ایمیل گیرنده"
            />
            <AppText variant="captionSm" color="tertiary">
              سرور هم همین آدرس را دوباره اعتبارسنجی می‌کند؛ ایمیل به‌صورت مخفی‌شده در سابقه می‌ماند.
            </AppText>
          </Card>

          <Card padding="md" style={styles.block}>
            <AppText variant="labelLg">ماه گزارش</AppText>

            <Button
              title={selectedMonthLabel || (monthsPending ? "در حال دریافت…" : "انتخاب ماه")}
              variant="outline"
              leftIcon="CalendarDays"
              onPress={() => setMonthPickerOpen(true)}
              disabled={monthsPending || monthOptions.length === 0}
              fullWidth
            />

            {selectedMonth ? (
              <View style={styles.monthMeta}>
                <AppText variant="captionMd" color="secondary">
                  {`${toFa(selectedMonth.event_count)} رویداد در این ماه`}
                </AppText>
                {selectedMonth.byTabLine ? (
                  <AppText variant="captionSm" color="tertiary">
                    {selectedMonth.byTabLine}
                  </AppText>
                ) : null}
              </View>
            ) : null}

            {monthsPending ? (
              <AppText variant="captionSm" color="tertiary">
                در حال خواندن ماه‌های دارای داده…
              </AppText>
            ) : null}

            {!monthsPending && monthOptions.length === 0 ? (
              <View style={[styles.notice, { backgroundColor: theme.colors.status.warningSoft }]}>
                <AppIcon name="TriangleAlert" size={theme.icons.sm} color={theme.colors.status.warning} />
                <AppText variant="captionMd" color="secondary" style={{ flex: 1 }}>
                  ماهی با دادهٔ کامل برای این فرد یافت نشد؛ وقتی داده ثبت شد دوباره امتحان کنید.
                </AppText>
              </View>
            ) : null}

            {months.error ? (
              <View style={[styles.notice, { backgroundColor: theme.colors.status.errorSoft }]}>
                <AppIcon name="CircleAlert" size={theme.icons.sm} color={theme.colors.status.error} />
                <AppText variant="captionMd" color="secondary" style={{ flex: 1 }}>
                  {progressErrorMessage(months.error, "فهرست ماه‌ها دریافت نشد.")}
                </AppText>
                <AppText variant="labelMd" color="info" onPress={() => void months.refetch()}>
                  تلاش دوباره
                </AppText>
              </View>
            ) : null}
          </Card>

          {result ? <ExportResultCard result={result} /> : null}

          {submitError ? (
            <View style={[styles.notice, { backgroundColor: theme.colors.status.errorSoft }]}>
              <AppIcon name="CircleAlert" size={theme.icons.sm} color={theme.colors.status.error} />
              <AppText variant="captionMd" color="secondary" style={{ flex: 1 }}>
                {submitError}
              </AppText>
            </View>
          ) : null}

          <Button
            title={exporting ? "در حال آماده‌سازی گزارش…" : "ارسال گزارش"}
            onPress={submit}
            loading={exporting}
            disabled={!canSubmit}
            leftIcon="Send"
            fullWidth
            style={{ marginTop: theme.spacing.sm }}
          />

          {!canSubmit && !exporting ? (
            <AppText variant="captionSm" color="tertiary" align="center" style={{ marginTop: theme.spacing.xs }}>
              {!emailCheck.ok
                ? "ایمیل معتبر را وارد کنید."
                : !monthKey
                  ? "ماه گزارش را انتخاب کنید."
                  : "برای شروع، فرد گزارش را انتخاب کنید."}
            </AppText>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <MonthPickerSheet
        visible={monthPickerOpen}
        months={monthOptions}
        selected={monthKey}
        onSelect={(key) => {
          setMonthKey(key);
          setResult(null);
        }}
        onClose={() => setMonthPickerOpen(false)}
      />
    </Screen>
  );
}

/** Success copy follows the server status; nothing here infers a delivery. */
function ExportResultCard({ result }: { result: ExportPdfResult }) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const delivered = result.status === "sent" && result.emailed;

  return (
    <Card
      padding="md"
      style={[
        styles.block,
        {
          borderColor: delivered ? theme.colors.status.success : theme.colors.status.warning,
          backgroundColor: delivered ? theme.colors.status.successSoft : theme.colors.status.warningSoft,
        },
      ]}
    >
      <View style={styles.resultHead}>
        <AppIcon
          name={delivered ? "CircleCheck" : "Clock"}
          size={theme.icons.md}
          color={delivered ? theme.colors.status.success : theme.colors.status.warning}
        />
        <AppText variant="labelLg" style={{ flex: 1 }}>
          {delivered ? "گزارش ایمیل شد" : "گزارش آماده شد اما تحویل داده نشد"}
        </AppText>
      </View>

      <AppText variant="bodySm" color="secondary">
        {delivered
          ? `${toFa(result.pages)} صفحه، ${toFa(Math.round(result.pdf_bytes / 1024))} کیلوبایت، برای ${result.recipient_masked}.`
          : (result.delivery_note ??
            "تحویل ایمیل توسط سرور انجام نشد؛ وضعیت کار روی «ارسال‌نشده» ثبت شده است.")}
      </AppText>

      <AppText variant="captionSm" color="tertiary">
        {`شناسهٔ گزارش: ${result.export_id.slice(0, 8)} · ${result.month_label} · ${result.period_label}`}
      </AppText>
      <AppText variant="captionSm" color="tertiary">
        {`فونت فارسی جای‌گذاری شد: ${result.font_embedded ? "بله" : "خیر"} · ${result.font_family}`}
      </AppText>
    </Card>
  );
}

function toFa(value: number | string): string {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({

    flex: { flex: 1 },
    content: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["6xl"],
      gap: theme.spacing.lg,
    },
    block: { gap: theme.spacing.sm },
    // Emails are latin addresses: keep them LTR inside an RTL layout so the
    // caret, the @ and the domain read the way the user typed them.
    inputLTR: { writingDirection: "ltr", textAlign: "left" },
    monthMeta: { gap: theme.spacing.xxs },
    notice: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
    },
    resultHead: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },
  });
}
