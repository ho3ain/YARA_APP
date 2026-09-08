/**
 * EnterConnectionCodeScreen — Phase 2 v3.
 *
 * Caregiver enters 6-digit code OR chooses to scan QR.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { Spacer } from "@/src/components/ui/Spacer";
import { AppText } from "@/src/components/ui/AppText";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { CodeInput } from "@/src/components/ui/CodeInput";
import { useConnectionRequestLookup } from "../hooks/useConnections";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";
import { SalamatError } from "@/src/lib/api/errors";
import type { CareNetworkStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.EnterCode">;

export function EnterConnectionCodeScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const [code, setCode] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookup = useConnectionRequestLookup(
    { code },
    enabled,
  );

  React.useEffect(() => {
    if (lookup.isSuccess && lookup.data) {
      // Navigate to confirmation screen with the lookup result
      navigation.replace(Routes.CareNetwork.Confirmation, {
        lookupResult: JSON.stringify(lookup.data),
      });
    } else if (lookup.isError && lookup.error) {
      const err = lookup.error;
      const message =
        err instanceof SalamatError
          ? translateError(err.code)
          : "خطا در بررسی کد";
      setError(message);
      setEnabled(false);
    }
  }, [lookup.isSuccess, lookup.isError, lookup.data, lookup.error, navigation]);

  const handleLookup = () => {
    setError(null);
    if (code.length !== 6) {
      setError("کد باید ۶ رقم باشد");
      return;
    }
    setEnabled(true);
  };

  return (
    <Screen scrollable>
      <Header
        title="اتصال به بیمار"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <View style={styles.content}>
        {error ? <ErrorBanner message={error} /> : null}

        <AppText variant="bodyMd" color="secondary" align="center">
          کد ۶ رقمی که از بیمار دریافت کرده‌اید را وارد کنید.
        </AppText>

        <Spacer size={32} />

        <CodeInput
          value={code}
          onChange={(v) => {
            setCode(v);
            setError(null);
            setEnabled(false);
          }}
          disabled={lookup.isFetching}
        />

        <Spacer size={24} />

        <Button
          title="بررسی کد"
          onPress={handleLookup}
          loading={lookup.isFetching}
          disabled={code.length !== 6 || lookup.isFetching}
          fullWidth
          size="lg"
        />

        <Spacer size={16} />

        <Button
          title="اسکن QR Code"
          onPress={() => navigation.navigate(Routes.CareNetwork.ScanQR)}
          variant="outline"
          fullWidth
          size="lg"
        />
      </View>
    </Screen>
  );
}

function translateError(code: string): string {
  switch (code) {
    case "NOT_FOUND":
      return "کد نامعتبر است. لطفاً دوباره بررسی کنید.";
    case "GONE":
      return "این کد منقضی شده است.";
    case "FORBIDDEN":
      return "شما نمی‌توانید به این درخواست متصل شوید.";
    case "RATE_LIMITED":
      return "تعداد تلاش‌ها زیاد است. لطفاً کمی صبر کنید.";
    default:
      return "خطا در بررسی کد. لطفاً دوباره تلاش کنید.";
  }
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      flex: 1,
      padding: theme.spacing.lg,
    },
  });
