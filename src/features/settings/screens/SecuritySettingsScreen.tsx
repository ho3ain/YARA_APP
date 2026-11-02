import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { SettingsHeader } from "../components/SettingsHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import { usePinStore } from "@/src/app/state/pinStore";
import {
  SettingsGroup,
  SettingsSurface,
  SettingsNote,
  SettingsStateRow,
  SettingsSwitchRow,
} from "@/src/components/ui/SettingsControls";
import { isStrongEnoughPin } from "@/src/lib/settings/pinCrypto";
import { PinRecoveryCard } from "../components/PinRecoveryCard";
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
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <SettingsHeader title="امنیت و ورود" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        {cooldown > 0 ? (
          <SettingsNote tone="warn">
            {`به دلیل تلاش‌های ناموفق، وارد کردن پین تا ${Math.ceil(cooldown / 1000)} ثانیهٔ دیگر مسدود است.`}
          </SettingsNote>
        ) : null}

        <SettingsGroup
          title="قفل برنامه"
          footer={
            <View style={{ gap: theme.spacing.sm }}>
              <AppText variant="captionMd" color="tertiary" align="right">
                پین در حافظهٔ امن همین گوشی هش می‌شود (PBKDF2 + نمک تصادفی) و به سرور
                فرستاده نمی‌شود. شمارش تلاش‌های ناموفق و قفل موقت روی حساب نگه داشته
                می‌شود، پس پاک کردن برنامه آن را صفر نمی‌کند.
              </AppText>
              {!device.biometricAvailable ? (
                <AppText variant="captionMd" color="tertiary" align="right">
                  {describeDeviceLimitation("biometricAvailable")}
                </AppText>
              ) : null}
            </View>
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
          <SettingsSurface style={{ padding: theme.spacing.lg, marginBottom: theme.spacing[24] }}>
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
          </SettingsSurface>
        ) : null}

        {mode === "disable" ? (
          <SettingsSurface style={{ padding: theme.spacing.lg, marginBottom: theme.spacing[24] }}>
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
          </SettingsSurface>
        ) : null}

        {mode === "recover" ? (
          /*
            Phase 6: the recovery flow moved into `PinRecoveryCard` so the lock
            gate (PinScreen) can offer the same flow — a person who forgot the
            PIN cannot reach this screen. Behavior and copy are unchanged.
          */
          <PinRecoveryCard
            onReset={(ok) => {
              setMode(ok ? "enroll" : "recover");
            }}
            onCancel={() => setMode(undefined)}
          />
        ) : null}

        {pin.isPinEnabled ? (
          <View style={{ marginBottom: theme.spacing[16] }}>
            <Button
              title="پین خود را فراموش کرده‌ام"
              variant="ghost"
              onPress={() => {
                setMode(mode === "recover" ? undefined : "recover");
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
    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing[48],
    },
  });
