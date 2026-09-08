import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";

import { AppText } from "@/src/components/ui/AppText";
import { Input } from "@/src/components/ui/Input";
import { Button } from "@/src/components/ui/Button";
import { Screen } from "@/src/components/layout/Screen";
import { Spacer } from "@/src/components/ui/Spacer";
import { usePinStore } from "@/src/app/state/pinStore";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import { Routes } from "@/src/navigation";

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
 */
export function PinScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const verifyPin = usePinStore((state) => state.verifyPin);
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

  const locked = cooldown > 0;

  return (
    <Screen keyboardAvoiding>
      <View style={styles.container}>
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
            onChangeText={(text) => setPin(text.replace(/\D/g, "").slice(0, 6))}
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
            onPress={() => navigation.navigate(Routes.Settings.Security as never)}
          />
        </View>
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
