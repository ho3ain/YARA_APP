/**
 * EnterConnectionCodeScreen — Phase 2 v3 (Prompt 11).
 *
 * Manual 6-digit code entry — one of the transports of the single connection
 * flow. The lookup response identifies WHO is requesting and with which
 * relationship type, so this screen stays role-neutral: a caregiver pairing
 * with a patient and a patient receiving a doctor's/pharmacy's request both
 * land here and learn the counterpart on the confirmation screen.
 *
 * No dead ends: failure keeps the typed code, says what happened in Persian,
 * and the QR path is one tap away.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { Spacer } from "@/src/components/ui/Spacer";
import { AppText } from "@/src/components/ui/AppText";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { CodeInput } from "@/src/components/ui/CodeInput";
import { useConnectionRequestLookup } from "../hooks/useConnections";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";
import { isConnectivityError } from "@/src/features/auth/utils/authErrors";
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

  // Stable identity: the lookup key derives from this object, so a re-render
  // must not look like a new request.
  const params = React.useMemo(() => ({ code }), [code]);
  const lookup = useConnectionRequestLookup(params, enabled);

  React.useEffect(() => {
    if (lookup.isSuccess && lookup.data) {
      // Navigate to confirmation screen with the lookup result
      navigation.replace(Routes.CareNetwork.Confirmation, {
        lookupResult: JSON.stringify(lookup.data),
      });
    }
  }, [lookup.isSuccess, lookup.data, navigation]);

  React.useEffect(() => {
    if (enabled && lookup.isError && lookup.error) {
      const msg = translateLookupError(lookup.error);
      Toast.show({
        type: "error",
        text1: msg,
        position: "top",
      });
    }
  }, [enabled, lookup.isError, lookup.error]);

  const displayedError = error ?? (enabled && lookup.isError && lookup.error ? translateLookupError(lookup.error) : null);

  const handleLookup = () => {
    setError(null);
    if (code.length !== 6) {
      const msg = "کد باید ۶ رقم باشد";
      setError(msg);
      Toast.show({
        type: "error",
        text1: msg,
        position: "top",
      });
      return;
    }
    if (enabled) void lookup.refetch();
    else setEnabled(true);
  };

  return (
    <Screen scrollable>
      <MedicationSelectionHeader title="ورود کد اتصال" onBack={() => navigation.goBack()} />
      <View style={styles.content}>
        {displayedError ? <ErrorBanner message={displayedError} /> : null}

        <AppText variant="bodyMd" color="secondary" align="center">
          کد ۶ رقمی که دریافت کرده‌اید را وارد کنید.
        </AppText>

        <Spacer size={32} />

        <CodeInput
          accessibilityLabel="کد اتصال"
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
          title={lookup.isFetching ? "در حال بررسی کد..." : "بررسی کد"}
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

/**
 * Persian copy per real API error code — the code-specific wording is the
 * Phase-2 table the audit calls exemplary (TS-CARE-PRESERVE-001); connectivity
 * gets the canonical line instead of a generic fallback.
 */
export function translateLookupError(err: unknown): string {
  if (isConnectivityError(err)) {
    return "اتصال به سرور برقرار نیست — دوباره تلاش کنید";
  }
  if (err instanceof SalamatError) {
    switch (err.code) {
      case "NOT_FOUND":
        return "کد نامعتبر است یا چنین درخواستی یافت نشد.";
      case "CONNECTION_REQUEST_EXPIRED":
        return "مهلت زمانی این کد (۱۰ دقیقه) به پایان رسیده است.";
      case "CONNECTION_REQUEST_ALREADY_ACCEPTED":
        return "این کد دعوت قبلاً استفاده و تأیید شده است.";
      case "CONNECTION_REQUEST_ALREADY_REJECTED":
        return "این درخواست اتصال قبلاً رد شده است.";
      case "CONNECTION_REQUEST_REVOKED":
        return "این دعوت‌نامه توسط ایجادکننده لغو شده است.";
      case "CANNOT_CONNECT_TO_SELF":
        return "شما نمی‌توانید به حساب کاربری خودتان متصل شوید.";
      case "FORBIDDEN":
        return "شما اجازهٔ اتصال به این درخواست را ندارید.";
      case "RATE_LIMITED":
        return "تعداد تلاش‌ها زیاد است. لطفاً کمی صبر کنید.";
      default:
        return "خطا در بررسی کد. لطفاً دوباره تلاش کنید.";
    }
  }
  return "خطا در بررسی کد. لطفاً دوباره تلاش کنید.";
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      flex: 1,
      padding: theme.spacing.lg,
    },
  });
