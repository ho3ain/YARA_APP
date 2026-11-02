import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { SettingsHeader } from "../components/SettingsHeader";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useAuthStore } from "@/src/app/state/authStore";
import {
  SettingsGroup,
  SettingsNote,
  SettingsStateRow,
} from "@/src/components/ui/SettingsControls";
import {
  settingsApi,
  type DataManifest,
  type ExportStatus,
} from "@/src/lib/api/endpoints/settings";
import { getInstallPrincipalHeaders } from "@/src/lib/settings/installPrincipal";
import { toPersianDigits } from "@/src/lib/settings/format";

/**
 * «حساب و داده‌های من» — export, the manifest behind it, and erasure.
 *
 * Three details that make this screen more than a button:
 *
 *   - the quota is read from the server (`/account/export/status`) rather than
 *     counted locally, and the reasons come back as reasons: `cooldown`,
 *     `limit_reached`, and — for a signed-out install — `requires_registration`,
 *     which is the sentence the spec asked for («برای خروجی بیشتر وارد حساب شوید»)
 *     and only the server can know;
 *   - the file is *emailed* and never stored on the server, so there is no
 *     download link that could be guessed or left in a log. The response says
 *     whether the transport actually accepted it — `delivered: false` shows a
 *     warning here instead of «برایتان ایمیل شد»;
 *   - erasure needs the emailed one-time code *and* the exact confirmation
 *     phrase, and the manifest above is what will be deleted, counted from the
 *     real schema. No row is deleted on a promise.
 */
export function DataExportScreen() {
  const navigation = useNavigation();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  // The token itself is in memory only; `status` is what the app uses to decide
  // whether account-scoped calls are possible at all.
  const isAuthed = useAuthStore((state) => state.status === "authenticated");

  const [status, setStatus] = useState<ExportStatus | null>(null);
  const [manifest, setManifest] = useState<DataManifest | null>(null);
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [eraseStage, setEraseStage] = useState<"idle" | "code" | "confirm">("idle");
  const [eraseCode, setEraseCode] = useState("");
  const [erasePhrase, setErasePhrase] = useState("");
  const [verifier, setVerifier] = useState<string | null>(null);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const headers = isAuthed ? undefined : (await getInstallPrincipalHeaders()) ?? undefined;
      const [nextStatus, nextManifest] = await Promise.all([
        settingsApi.exportStatus(headers ?? undefined),
        // The manifest is account-scoped on the server; a guest gets nothing and
        // that is the truth, not an error to show the user.
        isAuthed ? settingsApi.dataManifest() : Promise.resolve(null),
      ]);
      setStatus(nextStatus);
      setManifest(nextManifest);
    } catch {
      setStatus(null);
      setNotice("وضعیت خروجی گرفته نشد؛ اتصال یا ورود به حساب را بررسی کنید.");
    } finally {
      setBusy(false);
    }
  }, [isAuthed]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const requestExport = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const headers = isAuthed ? undefined : (await getInstallPrincipalHeaders()) ?? undefined;
      const result = await settingsApi.requestExport(email, headers ?? undefined);
      setStatus(result.status_after);
      setNotice(
        result.delivered
          ? `فایل CSV با ${result.row_count} رکورد به ${result.masked_to} فرستاده شد.`
          : `درخواست ثبت شد اما سرویس ایمیل این محیط آن را تحویل نگرفت (transport: ${result.transport}).`,
      );
    } catch (error) {
      const code = (error as { code?: string }).code;
      setNotice(
        code === "EXPORT_LIMIT_REACHED"
          ? "سهم شما در این بازه تمام شده است."
          : code === "EXPORT_COOLDOWN"
            ? "خیلی زود درخواست دوم را فرستادید؛ کمی صبر کنید."
            : code === "NO_DATA_TO_EXPORT"
              ? "داده‌ای برای خروجی گرفتن روی این حساب نیست."
              : code === "EMAIL_REQUIRED"
                ? "برای ارسال فایل، ایمیل لازم است."
                : "ارسال درخواست خروجی ممکن نشد.",
      );
    } finally {
      setBusy(false);
      void load();
    }
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <SettingsHeader title="حساب و داده‌های من" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        {notice ? <SettingsNote tone="warn">{notice}</SettingsNote> : null}

        <SettingsGroup
          title="خروجی CSV"
          footer={
            <AppText variant="captionMd" color="tertiary" align="right">
              فایل فقط ایمیل می‌شود و روی سرور نگه داشته نمی‌شود. اگر درخواست را
              شما نفرستادید، رمز حساب را عوض کنید.
            </AppText>
          }
        >
          <SettingsStateRow
            label="سهم باقی‌مانده در ۳۰ روز"
            state={
              status
                ? `${toPersianDigits(status.remaining)} از ${toPersianDigits(status.limit)} خروجی`
                : busy
                  ? "در حال خواندن…"
                  : "قابل خواندن نیست"
            }
            tone={status?.allowed ? "ok" : status ? "warn" : "neutral"}
          />
          <SettingsStateRow
            label="هویت درخواست"
            state={
              status?.identity === "device"
                ? "این نصب (بدون حساب)"
                : status?.identity === "account"
                  ? "حساب کاربری"
                  : "—"
            }
            tone="neutral"
          />
          {status?.requires_registration ? (
            <SettingsStateRow
              label="برای خروجی بیشتر"
              state="وارد حساب شوید تا سهم حسابی اعمال شود"
              tone="warn"
              actionLabel="ورود"
              onAction={() => navigation.navigate("Root.Auth" as never)}
            />
          ) : null}
          <View style={{ padding: theme.spacing[16] }}>
            <Input
              label=" ایمیل برای دریافت فایل"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              hint={
                status && !status.allowed
                  ? status.reason === "cooldown"
                    ? status.retry_after ? `پس از ${new Date(status.retry_after).toLocaleTimeString("fa-IR")} دوباره تلاش کنید.` : "بعداً دوباره تلاش کنید."
                    : "سهم این بازه تمام شده است."
                  : undefined
              }
            />
            <Button
              title="ارسال فایل CSV برایم"
              variant="primary"
              style={{ marginTop: theme.spacing[12] }}
              loading={busy}
              disabled={!status?.allowed || email.trim().length < 5}
              onPress={() => void requestExport()}
            />
          </View>
        </SettingsGroup>

        {manifest ? (
          <SettingsGroup
            title="چه چیزی روی سرور است"
            footer={
              <AppText variant="captionMd" color="tertiary" align="right">
                این جدول‌ها از خودِ اسکیما خوانده می‌شوند، نه از یک فهرست دستی — پس
                جدولی که بعداً اضافه شود هم اینجا دیده می‌شود.
              </AppText>
            }
          >
            {manifest.tables.slice(0, 12).map((table, index) => (
              <SettingsStateRow
                key={table.table}
                label={table.table}
                state={`${toPersianDigits(table.row_count)} رکورد${
                  table.exportable ? "" : " — قابل تحویل به کاربر نیست"
                }`}
                tone={table.exportable ? "neutral" : "warn"}
                last={index === Math.min(manifest.tables.length, 12) - 1}
              />
            ))}
          </SettingsGroup>
        ) : null}

        <SettingsGroup
          title="حذف دائمی داده‌ها"
          footer={
            <AppText variant="captionMd" color="tertiary" align="right">
              یکبار و برگشت‌ناپذیر. ابتدا کد ایمیلی، سپس عبارت تأیید را باید
              دقیقاً همان‌طور که نوشته شده وارد کنید.
            </AppText>
          }
        >
          {eraseStage === "idle" ? (
            <View style={{ padding: theme.spacing[16] }}>
              <Button
                title="شروع فرایند حذف"
                variant="outline"
                disabled={!isAuthed}
                onPress={async () => {
                  setBusy(true);
                  try {
                    const result = await settingsApi.eraseChallenge();
                    setNotice(
                      result.delivered
                        ? `کد به ${result.masked_to} ارسال شد.`
                        : `کد به ${result.masked_to} فرستاده شد اما سرویس ایمیل آن را تحویل نگرفت (${result.transport}).`,
                    );
                    setEraseStage("code");
                  } catch {
                    setNotice("ارسال کد حذف ممکن نشد.");
                  } finally {
                    setBusy(false);
                  }
                }}
              />
              {!isAuthed ? (
                <AppText variant="captionMd" color="tertiary" style={{ marginTop: theme.spacing.sm }} align="right">
                  برای حذف داده‌ها باید وارد حساب شوید.
                </AppText>
              ) : null}
            </View>
          ) : null}

          {eraseStage === "code" ? (
            <View style={{ padding: theme.spacing[16], gap: theme.spacing[12] }}>
              <Input
                label="کد ۶ رقمی ایمیل"
                value={eraseCode}
                onChangeText={(text) => setEraseCode(text.replace(/\D/g, "").slice(0, 6))}
                keyboardType="number-pad"
              />
              <Button
                title="تأیید کد"
                variant="primary"
                disabled={eraseCode.length < 6}
                onPress={async () => {
                  setBusy(true);
                  try {
                    const result = await settingsApi.eraseVerify(eraseCode);
                    setVerifier(result.verifier);
                    setEraseCode("");
                    setEraseStage("confirm");
                    setNotice("کد تأیید شد. عبارت تأیید را وارد کنید.");
                  } catch {
                    setNotice("کد معتبر نبود یا منقضی شده است.");
                  } finally {
                    setBusy(false);
                  }
                }}
              />
            </View>
          ) : null}

          {eraseStage === "confirm" && verifier ? (
            <View style={{ padding: theme.spacing[16], gap: theme.spacing[12] }}>
              <AppText variant="bodyMd" color="secondary" align="right">
                عبارت زیر را دقیقاً بنویسید: «حذف دائمی اطلاعات من»
              </AppText>
              <Input label="عبارت تأیید" value={erasePhrase} onChangeText={setErasePhrase} />
              <Button
                title="حذف همه‌چیز"
                variant="destructive"
                disabled={erasePhrase.trim() !== "حذف دائمی اطلاعات من"}
                onPress={async () => {
                  setBusy(true);
                  try {
                    const result = await settingsApi.erase(verifier, erasePhrase.trim());
                    const total = Object.values(result.deleted).reduce((sum, n) => sum + n, 0);
                    setNotice(`${toPersianDigits(total)} رکورد حذف شد. این عمل بازگشت ندارد.`);
                    setEraseStage("idle");
                    setVerifier(null);
                    setErasePhrase("");
                    void load();
                  } catch (error) {
                    setNotice(
                      (error as { code?: string }).code === "ERASE_INCOMPLETE"
                        ? "برخی رکوردها حذف نشدند؛ برای امنیت داده‌ها کل عملیات متوقف شد."
                        : "حذف انجام نشد (عبارت یا مجوز تأیید نشد).",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              />
              <Button title="انصراف" variant="ghost" onPress={() => { setEraseStage("idle"); setVerifier(null); }} />
            </View>
          ) : null}
        </SettingsGroup>
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing[48],
    },
  });
