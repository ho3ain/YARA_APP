/**
 * ScanConnectionQRScreen — Phase 2 v3 (Prompt 11).
 *
 * Camera-based QR scanner for the connection's opaque qr_ref.
 *
 * No dead ends (TS-CARE-NAV-001 / UX-049): a failed lookup offers
 * «اسکن دوباره» and the crossover to the manual code path; camera denial
 * inside the scanner offers the same crossover (TS-CARE-STATE-001).
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { QRScannerView } from "../components/QRScannerView";
import { useConnectionRequestLookup } from "../hooks/useConnections";
import { isConnectivityError } from "@/src/features/auth/utils/authErrors";
import { SalamatError } from "@/src/lib/api/errors";
import { Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.ScanQR">;

export function ScanConnectionQRScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const [scannedRef, setScannedRef] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const lookup = useConnectionRequestLookup(
    { qr_ref: scannedRef ?? "" },
    !!scannedRef,
  );

  React.useEffect(() => {
    if (lookup.isSuccess && lookup.data) {
      navigation.replace(Routes.CareNetwork.Confirmation, {
        lookupResult: JSON.stringify(lookup.data),
      });
    } else if (lookup.isError && lookup.error && scannedRef) {
      setError(translateLookupError(lookup.error));
      // Reset so the camera is live again — «اسکن دوباره» is just re-framing.
      setScannedRef(null);
    }
  }, [lookup.isSuccess, lookup.isError, lookup.data, lookup.error, scannedRef, navigation]);

  return (
    <View style={styles.flex}>
      <MedicationSelectionHeader title="اسکن QR" onBack={() => navigation.goBack()} />
      {error ? (
        <ScrollView style={styles.errorArea} contentContainerStyle={styles.errorContent}>
          <ErrorBanner message={error} />
          <Button
            title="اسکن دوباره"
            onPress={() => {
              setError(null);
              setScannedRef(null);
            }}
            fullWidth
            size="lg"
          />
          <Button
            title="ورود با کد"
            onPress={() => navigation.replace(Routes.CareNetwork.EnterCode)}
            variant="outline"
            fullWidth
            size="lg"
            leftIcon="Keyboard"
          />
        </ScrollView>
      ) : null}
      <QRScannerView
        onScanned={(value) => {
          setError(null);
          setScannedRef(value);
        }}
        onCancel={() => navigation.goBack()}
        onEnterCode={() => navigation.replace(Routes.CareNetwork.EnterCode)}
      />
    </View>
  );
}

/**
 * Persian copy per real API error code. The specific wording for the
 * code-specific codes is preserved from Phase 2 (the audit calls this table
 * exemplary — TS-CARE-PRESERVE-001); connectivity now gets its canonical line.
 */
export function translateLookupError(err: unknown): string {
  if (isConnectivityError(err)) {
    return "اتصال به سرور برقرار نیست — دوباره تلاش کنید";
  }
  if (err instanceof SalamatError) {
    switch (err.code) {
      case "NOT_FOUND":
        return "این QR معتبر نیست یا منقضی شده.";
      case "FORBIDDEN":
        return "شما نمی‌توانید به این درخواست متصل شوید.";
      case "RATE_LIMITED":
        return "تعداد تلاش‌ها زیاد است. لطفاً کمی صبر کنید.";
      default:
        return "خطا در بررسی QR.";
    }
  }
  return "خطا در بررسی QR.";
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    flex: {
      flex: 1,
    },
    errorArea: {
      maxHeight: 220,
    },
    errorContent: {
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
    },
  });
