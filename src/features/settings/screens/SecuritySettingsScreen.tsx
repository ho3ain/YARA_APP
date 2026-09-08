import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import { usePinStore } from "@/src/app/state/pinStore";
import {
  SettingsGroup,
  SettingsNote,
  SettingsStateRow,
  SettingsSwitchRow,
} from "@/src/components/ui/SettingsControls";
import { isStrongEnoughPin } from "@/src/lib/settings/pinCrypto";
import { toPersianDigits } from "@/src/lib/settings/format";
import { describeDeviceLimitation } from "@/src/lib/settings/deviceState";

/**
 * «امنیت و ورود» — the app lock, with its two halves shown as what they are.
 *
 * The PIN is a *device* secret: hashed here into the keystore and checked
 * offline, because a lock that needs the network is a lock that fails open on a
 * plane. What the account holds is the metadata that must not be resettable by
 * wiping the app — that a lock exists, how many wrong guesses were made, and
 * until when guessing is blocked. The screen says which of the two it is reading,
 * so nobody has to guess whether "PIN forgotten" is recoverable (it is, by
 * destroying the old PIN through the emailed code — never by revealing it).
 */
export function SecuritySettingsScreen() {
  const navigation = useNavigation();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const device = useSettingsStore((state) => state.device);
  const refreshDeviceState = useSettingsStore((state) => state.refreshDeviceState);

  const pin = usePinStore();
  const [pinValue, setPinValue] = useState("");
  const [confirmValue, setConfirmValue] = useState("");
  const [disableValue, setDisableValue] = useState("");
  const [mode, setMode] = useState<"idle" | "enroll" | "disable" | "recover">();
  const [recoveryCode, setRecoveryCode] = useState("");
  const [recoveryStage, setRecoveryStage] = useState<"request" | "verify" | "reset">("request");
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    void pin.checkPinStatus();
    void refreshDeviceState();
    // One second is what a visible countdown needs; nothing else reads this.
    const timer = setInterval(() => setCooldown(usePinStore.getState().remainingCooldownMs()), 1_000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFocusEffect(
    useCallback(() => {
      void usePinStore.getState().checkPinStatus();
    }, []),
  );

  const enroll = async () => {
    const result = await pin.enroll(pinValue);
    if (result.ok) {
      setPinValue("");
      setConfirmValue("");
      setMode(undefined);
      setNotice("قفل برنامه فعال شد. پین فقط روی همین دستگاه هش می‌شود.");
    } else {
      setNotice(
        result.error === "PIN_TOO_COMMON"
          ? "این ترکیب خیلی رایج است؛ عدد دیگری انتخاب کنید."
          : result.error === "PIN_FORMAT"
            ? "پین باید ۴ تا ۶ رقم باشد."
            : "فضای ذخیره‌سازی امن در دسترس نیست؛ قفل بدون آن معنایی ندارد.",
      );
    }
  };

  return (
    <Screen scrollable>
      <Header title="امنیت و ورود" showBack onBackPress={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        {cooldown > 0 ? (
          <SettingsNote tone="warn">
            {`به دلیل تلاش‌های ناموفق، وارد کردن پین تا ${Math.ceil(cooldown / 1000)} ثانیهٔ دیگر مسدود است.`}
          </SettingsNote>
        ) : null}

        <SettingsGroup
          title="قفل برنامه"
          footer={
            <AppText variant="captionMd" color="tertiary" align="right">
              پین در حافظهٔ امن همین گوشی هش می‌شود (PBKDF2 + نمک تصادفی) و به سرور
              فرستاده نمی‌شود. شمارش تلاش‌های ناموفق و قفل موقت روی حساب نگه داشته
              می‌شود، پس پاک کردن برنامه آن را صفر نمی‌کند.
            </AppText>
          }
        >
          <SettingsSwitchRow
            label="قفل چهاررقمی هنگام باز شدن برنامه"
            value={pin.isPinEnabled}
            testId="switch-app-lock"
            onValueChange={(next) => {
              if (next) {
                setMode("enroll");
                setNotice(null);
              } else {
                setMode("disable");
                setNotice(null);
              }
            }}
            hint={
              pin.isPinEnabled
                ? `تعداد هشدار ثبت‌شده روی حساب: ${toPersianDigits(pin.serverState?.consecutive_failures ?? 0)}`
                : undefined
            }
          />

          <SettingsSwitchRow
            label="باز کردن با اثر انگشت"
            value={false}
            onValueChange={() => undefined}
            disabled
            disabledReason={
              device.biometricAvailable
                ? undefined
                : describeDeviceLimitation("biometricAvailable")
            }
            last
          />
        </SettingsGroup>

        {mode === "enroll" ? (
          <Card variant="default" padding="md" style={{ marginBottom: theme.spacing[24] }}>
            <AppText variant="headingSm" align="right">
              پین جدید
            </AppText>
            <View style={{ marginTop: theme.spacing[12], gap: theme.spacing[12] }}>
              <Input
                label="پین ۴ تا ۶ رقمی"
                value={pinValue}
                onChangeText={(text) => setPinValue(text.replace(/\D/g, "").slice(0, 6))}
                secureTextEntry
                keyboardType="number-pad"
              />
              <Input
                label="تکرار پین"
                value={confirmValue}
                onChangeText={(text) => setConfirmValue(text.replace(/\D/g, "").slice(0, 6))}
                secureTextEntry
                keyboardType="number-pad"
              />
            </View>
            <AppText variant="captionMd" color="tertiary" style={{ marginTop: theme.spacing.sm }} align="right">
              از «۱۲۳۴»، «۰۰۰۰» و ترتیب‌های صعودی/نزولی استفاده نکنید.
            </AppText>
            <View style={{ flexDirection: "row", gap: theme.spacing[12], marginTop: theme.spacing[16] }}>
              <Button
                title="فعال کردن"
                variant="primary"
                disabled={!isStrongEnoughPin(pinValue) || pinValue !== confirmValue}
                onPress={() => void enroll()}
              />
              <Button title="انصراف" variant="ghost" onPress={() => setMode(undefined)} />
            </View>
          </Card>
        ) : null}

        {mode === "disable" ? (
          <Card variant="default" padding="md" style={{ marginBottom: theme.spacing[24] }}>
            <AppText variant="headingSm" align="right">
              برای خاموش کردن، پین فعلی را وارد کنید
            </AppText>
            <View style={{ marginTop: theme.spacing[12] }}>
              <Input
                label="پین فعلی"
                value={disableValue}
                onChangeText={(text) => setDisableValue(text.replace(/\D/g, "").slice(0, 6))}
                secureTextEntry
                keyboardType="number-pad"
              />
            </View>
            <View style={{ flexDirection: "row", gap: theme.spacing[12], marginTop: theme.spacing[16] }}>
              <Button
                title="خاموش کردن قفل"
                variant="destructive"
                disabled={disableValue.length < 4}
                onPress={async () => {
                  const ok = await pin.disablePin(disableValue);
                  setDisableValue("");
                  setMode(undefined);
                  setNotice(ok ? null : "پین درست نبود؛ قفل فعال ماند.");
                }}
              />
              <Button title="انصراف" variant="ghost" onPress={() => setMode(undefined)} />
            </View>
          </Card>
        ) : null}

        {mode === "recover" ? (
          <Card variant="default" padding="md" style={{ marginBottom: theme.spacing[24] }}>
            <AppText variant="headingSm" align="right">
              بازنشانی پین
            </AppText>
            <AppText variant="captionMd" color="tertiary" style={{ marginTop: theme.spacing.xs }} align="right">
              پین بازیابی نمی‌شود — فقط حذف و جایگزین می‌شود. کد شش‌رقمی به ایمیل
              حساب ارسال می‌شود و یک‌بار مصرف است.
            </AppText>

            {recoveryStage === "request" ? (
              <Button
                title="ارسال کد به ایمیل"
                variant="primary"
                style={{ marginTop: theme.spacing[12] }}
                onPress={async () => {
                  const result = await pin.startRecovery();
                  if (!result) {
                    setNotice("ارسال کد ممکن نشد (اتصال یا ایمیل حساب در دسترس نیست).");
                    return;
                  }
                  setNotice(
                    result.delivered
                      ? `کد به ${result.masked_to} ارسال شد.`
                      : `کد به ${result.masked_to} فرستاده شد اما تحویل داده نشد (سرویس ایمیل این محیط: ${result.transport}).`,
                  );
                  setRecoveryStage("verify");
                }}
              />
            ) : null}

            {recoveryStage === "verify" ? (
              <View style={{ marginTop: theme.spacing[12], gap: theme.spacing[12] }}>
                <Input
                  label="کد ۶ رقمی"
                  value={recoveryCode}
                  onChangeText={(text) => setRecoveryCode(text.replace(/\D/g, "").slice(0, 6))}
                  keyboardType="number-pad"
                />
                <Button
                  title="تأیید کد"
                  variant="primary"
                  disabled={recoveryCode.length < 6}
                  onPress={async () => {
                    const ok = await pin.verifyRecovery(recoveryCode);
                    setRecoveryCode("");
                    if (ok) {
                      setRecoveryStage("reset");
                      setNotice("کد تأیید شد. با مرحلهٔ بعد پین فعلی حذف می‌شود.");
                    } else {
                      setNotice("کد معتبر نبود (یا منقضی شده بود).");
                    }
                  }}
                />
              </View>
            ) : null}

            {recoveryStage === "reset" ? (
              <Button
                title="حذف پین و انتخاب پین جدید"
                variant="destructive"
                style={{ marginTop: theme.spacing[12] }}
                onPress={async () => {
                  const ok = await pin.finishRecovery();
                  setMode(ok ? "enroll" : "recover");
                  setRecoveryStage("request");
                  setNotice(
                    ok
                      ? "پین قبلی حذف شد. برای فعال ماندن قفل، پین جدید را وارد کنید."
                      : "حذف پین انجام نشد؛ دوباره تلاش کنید.",
                  );
                }}
              />
            ) : null}
          </Card>
        ) : null}

        {pin.isPinEnabled ? (
          <View style={{ marginBottom: theme.spacing[16] }}>
            <Button
              title="پین خود را فراموش کرده‌ام"
              variant="ghost"
              onPress={() => {
                setMode(mode === "recover" ? undefined : "recover");
                setRecoveryStage("request");
                setNotice(null);
              }}
            />
          </View>
        ) : null}

        {notice ? (
          <SettingsNote tone={notice.startsWith("پین درست نبود") ? "warn" : "info"}>{notice}</SettingsNote>
        ) : null}

        <SettingsGroup title="وضعیت">
          <SettingsStateRow
            label="قفل روی این دستگاه"
            state={
              pin.secretMissing
                ? "حساب قفل دارد اما این نصب پین را ندارد — بازیابی لازم است"
                : pin.isPinEnabled
                  ? "فعال"
                  : "غیرفعال"
            }
            tone={pin.secretMissing ? "bad" : pin.isPinEnabled ? "ok" : "neutral"}
          />
          <SettingsStateRow
            label="تلاش‌های ناموفق روی حساب"
            state={`${toPersianDigits(pin.serverState?.consecutive_failures ?? 0)} تلاش${
              pin.serverState?.attempts_left != null
                ? ` — ${toPersianDigits(pin.serverState.attempts_left)} باقی‌مانده`
                : ""
            }`}
            tone={(pin.serverState?.consecutive_failures ?? 0) > 0 ? "warn" : "neutral"}
          />
          <SettingsStateRow
            label="بازیابی از طریق ایمیل"
            state={
              pin.serverState?.recovery_available
                ? "ممکن است (ایمیل تأییدشده دارد)"
                : "ممکن نیست — ایمیلی روی حساب ثبت نشده است"
            }
            tone={pin.serverState?.recovery_available ? "ok" : "warn"}
            last
          />
        </SettingsGroup>
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing[48] },
  });
