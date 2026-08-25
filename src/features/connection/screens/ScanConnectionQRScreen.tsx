/**
 * ScanConnectionQRScreen — Phase 2 v3.
 *
 * Camera-based QR scanner for the connection's opaque qr_ref.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { Header } from "@/src/components/layout/Header";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { QRScannerView } from "../components/QRScannerView";
import { useConnectionRequestLookup } from "../hooks/useConnections";
import { SalamatError } from "@/src/lib/api/errors";
import { Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.ScanQR">;

export function ScanConnectionQRScreen() {
  const navigation = useNavigation<Nav>();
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
      const err = lookup.error;
      const message =
        err instanceof SalamatError ? translateError(err.code) : "خطا در بررسی QR";
      setError(message);
      setScannedRef(null);
    }
  }, [lookup.isSuccess, lookup.isError, lookup.data, lookup.error, scannedRef, navigation]);

  return (
    <>
      <Header
        title="اسکن QR"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      {error ? <ErrorBanner message={error} /> : null}
      <QRScannerView
        onScanned={(value) => {
          setError(null);
          setScannedRef(value);
        }}
        onCancel={() => navigation.goBack()}
      />
    </>
  );
}

function translateError(code: string): string {
  switch (code) {
    case "NOT_FOUND":
      return "این QR معتبر نیست یا منقضی شده.";
    case "GONE":
      return "این درخواست منقضی شده است.";
    case "FORBIDDEN":
      return "شما نمی‌توانید به این درخواست متصل شوید.";
    case "RATE_LIMITED":
      return "تعداد تلاش‌ها زیاد است.";
    default:
      return "خطا در بررسی QR.";
  }
}
