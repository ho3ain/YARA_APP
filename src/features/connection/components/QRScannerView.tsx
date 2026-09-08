/**
 * QRScannerView — Phase 2 v3.
 *
 * Camera-based QR scanner.
 * Uses expo-camera with onBarcodeScanned.
 */

import { CameraView, useCameraPermissions } from "expo-camera";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  onScanned: (value: string) => void;
  onCancel?: () => void;
};

/**
 * A QR payload from a Connection request is expected to be either:
 *   - Plain qr_ref (base64url)
 *   - JSON: { ref: "..." }
 */
function parseQrPayload(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Try JSON first
  if (trimmed.startsWith("{")) {
    try {
      const obj = JSON.parse(trimmed);
      if (typeof obj?.ref === "string") return obj.ref;
    } catch {
      return null;
    }
  }
  // Fallback: assume raw is the ref
  return trimmed;
}

export function QRScannerView({ onScanned, onCancel }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const [permission, requestPermission] = useCameraPermissions();
  const [error, setError] = useState<string | null>(null);
  const scannedRef = useRef(false);

  useEffect(() => {
    if (!permission) return;
    if (!permission.granted) {
      requestPermission();
    }
  }, [permission, requestPermission]);

  const handleBarcode = useCallback(
    (event: { data?: string }) => {
      if (scannedRef.current) return;
      const raw = event?.data;
      if (!raw) return;
      const parsed = parseQrPayload(raw);
      if (!parsed) {
        setError("QR نامعتبر است");
        return;
      }
      scannedRef.current = true;
      onScanned(parsed);
    },
    [onScanned],
  );

  if (!permission) {
    return (
      <View style={styles.center}>
        <AppText variant="bodyMd">در حال بارگذاری دوربین...</AppText>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <AppText variant="headingMd" align="center">
          نیاز به دسترسی دوربین
        </AppText>
        <AppText
          variant="bodyMd"
          color="secondary"
          align="center"
          style={{ marginTop: theme.spacing.md }}
        >
          برای اسکن QR، لطفاً دسترسی دوربین را فعال کنید.
        </AppText>
        <View style={{ marginTop: theme.spacing.xxl, width: "100%" }}>
          <Button
            title="درخواست دسترسی"
            onPress={requestPermission}
            fullWidth
            size="lg"
          />
        </View>
        {onCancel ? (
          <View style={{ marginTop: theme.spacing.md, width: "100%" }}>
            <Button
              title="انصراف"
              onPress={onCancel}
              variant="outline"
              fullWidth
              size="lg"
            />
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.cameraContainer}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        facing="back"
        onBarcodeScanned={handleBarcode}
        barcodeScannerSettings={{
          barcodeTypes: ["qr"],
        }}
      />
      <View style={styles.overlay} pointerEvents="none">
        <View style={styles.frame} />
        <AppText
          variant="bodyMd"
          color="inverse"
          align="center"
          style={styles.hint}
        >
          QR را در کادر قرار دهید
        </AppText>
      </View>
      {error ? (
        <View style={styles.errorBox}>
          <AppText variant="bodyMd" color="error" align="center">
            {error}
          </AppText>
        </View>
      ) : null}
      {onCancel ? (
        <View style={styles.cancelBox}>
          <Button
            title="انصراف"
            onPress={onCancel}
            variant="outline"
            fullWidth
            size="md"
          />
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    cameraContainer: {
      flex: 1,
      backgroundColor: "#000",
    },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing.xxl,
    },
    overlay: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    frame: {
      width: 250,
      height: 250,
      borderWidth: 2,
      borderColor: "#fff",
      borderRadius: theme.radius.md,
    },
    hint: {
      marginTop: theme.spacing.xxl,
      color: "#fff",
    },
    errorBox: {
      position: "absolute",
      top: 60,
      left: 24,
      right: 24,
      padding: theme.spacing.md,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.sm,
    },
    cancelBox: {
      position: "absolute",
      bottom: 32,
      left: 24,
      right: 24,
    },
  });
