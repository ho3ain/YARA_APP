import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Input } from "@/src/components/ui/Input";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Screen } from "@/src/components/layout/Screen";
import { Spacer } from "@/src/components/ui/Spacer";
import { usePinStore } from "@/src/app/state/pinStore";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import { PinRecoveryCard } from "@/src/features/settings/components/PinRecoveryCard";
import { isStrongEnoughPin } from "@/src/lib/settings/pinCrypto";
import { toLatinDigits } from "@/src/utils/digits";

/**
 * The unlock gate.
 *
 * Three things the previous version of this screen did not do, all of them
 * security-visible rather than cosmetic: it accepted input while a lockout was
 * running (the counter was only consulted after a guess, so a fast keyboard
 * macro stayed unthrottled); it said only "wrong code", never how many attempts
 * were left or when the gate would open; and it offered no way out for a person
 * who genuinely forgot the PIN, which is how people end up reinstalling the app —
 * and a reinstall used to clear the counter.
 *
 * The cooldown is read from the mirrored state (server first, local fallback) so
 * it holds while offline too, and the failure it reports is the account's count,
 * not a per-install number.
 *
 * Phase 6 repair: «پین را فراموش کرده‌ام» used to navigate to the settings
 * security screen — a route that is NOT mounted while the lock gate is showing
 * (the RootNavigator mounts only the gate in the `pin` phase), i.e. a dead
 * control at the exact moment recovery was needed. The gate now hosts the same
 * `PinRecoveryCard` the settings screen uses (one implementation), and after
 * the old PIN is destroyed it re-enrols a new one inline — the store flip then
 * hands control back to the RootNavigator phase machine.
 */
export function PinScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [mode, setMode] = useState<"verify" | "recover" | "enroll">("verify");
  const [enrollPin, setEnrollPin] = useState("");
  const [enrollConfirm, setEnrollConfirm] = useState("");
  const [enrollError, setEnrollError] = useState<string | null>(null);

  const verifyPin = usePinStore((state) => state.verifyPin);
  const enrollPinAction = usePinStore((state) => state.enroll);
  const attemptsLeft = usePinStore((state) => state.serverState?.attempts_left ?? null);
  const secretMissing = usePinStore((state) => state.secretMissing);
  const remainingCooldownMs = usePinStore((state) => state.remainingCooldownMs);
  const haptics = useSettingsStore((state) => state.local.hapticsEnabled);

  useEffect(() => {
    const timer = setInterval(() => setCooldown(remainingCooldownMs()), 500);
    setCooldown(remainingCooldownMs());
    return () => clearInterval(timer);
  }, [remainingCooldownMs]);

  const handleVerify = async () => {
    const success = await verifyPin(pin);
    setPin("");
    if (success) {
      setError(null);
      return;
    }
    setError("رمز وارد شده اشتباه است");
    if (haptics) {
      const Haptics = await import("expo-haptics").catch(() => null);
      void Haptics?.notificationAsync?.(Haptics.NotificationFeedbackType.Error);
    }
  };

  const handleEnroll = async () => {
    const result = await enrollPinAction(enrollPin);
    if (result.ok) {
      // isUnlocked flips in the store → the RootNavigator phase machine takes
      // over from here (PIN → onboarding/main). No manual navigation.
      setEnrollError(null);
      return;
    }
    setEnrollError(
      result.error === "PIN_TOO_COMMON"
        ? "این ترکیب خیلی رایج است؛ عدد دیگری انتخاب کنید."
        : result.error === "PIN_FORMAT"
          ? "پین باید ۴ تا ۶ رقم باشد."
          : "فضای ذخیره‌سازی امن در دسترس نیست؛ قفل بدون آن معنایی ندارد.",
    );
  };

  const locked = cooldown > 0;

  return (
    <Screen keyboardAvoiding>
      <View style={styles.container}>
        {mode === "verify" ? (
          <>
            <AppText variant="headingMd" align="center">
              رمز عبور برنامه
            </AppText>
            <Spacer size={16} />

            {secretMissing ? (
              <AppText variant="bodyMd" color="secondary" align="center">
                این حساب قفل دارد، اما راز آن روی این نصب نیست (برنامه پاک یا جابه‌جا شده
                است). باید پین را بازنشانی کنید.
              </AppText>
            ) : (
              <Input
                value={pin}
                onChangeText={(text) =>
                  setPin(toLatinDigits(text).replace(/\D/g, "").slice(0, 6))
                }
                placeholder="رمز را وارد کنید"
                keyboardType="number-pad"
                secureTextEntry
                maxLength={6}
                textAlign="center"
                error={error ?? undefined}
                hint={
                  !locked && attemptsLeft != null
                    ? `${attemptsLeft} تلاش دیگر پیش از قفل موقت`
                    : undefined
                }
              />
            )}

            <Spacer size={24} />

            {locked ? (
              <AppText variant="bodySm" color="secondary" align="center" style={{ marginBottom: theme.spacing.md }}>
                {`${Math.ceil(cooldown / 1000)} ثانیه صبر کنید؛ شمارش تلاش‌ها روی حساب نگه داشته می‌شود.`}
              </AppText>
            ) : null}

            <Button
              title="ورود"
              onPress={() => void handleVerify()}
              fullWidth
              disabled={locked || secretMissing || pin.length < 4}
            />

            <View style={{ marginTop: theme.spacing.lg, width: "100%" }}>
              <Button
                title="پین را فراموش کرده‌ام"
                variant="ghost"
                fullWidth
                onPress={() => {
                  setError(null);
                  setMode("recover");
                }}
              />
            </View>
          </>
        ) : null}

        {mode === "recover" ? (
          <>
            <AppText variant="headingMd" align="center">
              بازنشانی پین قفل برنامه
            </AppText>
            <Spacer size={16} />
            <PinRecoveryCard
              onReset={(ok) => {
                if (ok) setMode("enroll");
              }}
              onCancel={() => {
                setMode("verify");
                setError(null);
              }}
            />
          </>
        ) : null}

        {mode === "enroll" ? (
          <Card variant="default" padding="md">
            <AppText variant="headingSm" align="center">
              پین جدید
            </AppText>
            <Spacer size={12} />
            <Input
              label="پین ۴ تا ۶ رقمی"
              value={enrollPin}
              onChangeText={(text) =>
                setEnrollPin(toLatinDigits(text).replace(/\D/g, "").slice(0, 6))
              }
              secureTextEntry
              keyboardType="number-pad"
              maxLength={6}
            />
            <Spacer size={12} />
            <Input
              label="تکرار پین"
              value={enrollConfirm}
              onChangeText={(text) =>
                setEnrollConfirm(toLatinDigits(text).replace(/\D/g, "").slice(0, 6))
              }
              secureTextEntry
              keyboardType="number-pad"
              maxLength={6}
              error={enrollError ?? undefined}
            />
            <AppText variant="captionMd" color="tertiary" style={{ marginTop: theme.spacing.sm }} align="center">
              از «۱۲۳۴»، «۰۰۰۰» و ترتیب‌های صعودی/نزولی استفاده نکنید.
            </AppText>
            <Spacer size={16} />
            <Button
              title="فعال کردن قفل"
              fullWidth
              disabled={!isStrongEnoughPin(enrollPin) || enrollPin !== enrollConfirm}
              onPress={() => void handleEnroll()}
            />
          </Card>
        ) : null}
      </View>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: "center",
      padding: theme.spacing.lg,
    },
  });
