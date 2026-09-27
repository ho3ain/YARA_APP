/**
 * QRScannerView — Phase 2 v3.
 *
 * Camera-based QR scanner (expo-camera) with the full, non-dead-end permission
 * path (TS-CARE-STATE-001 / UX-048):
 *
 *   undetermined → human pre-permission explanation → explicit request
 *   denied       → retry request · «ورود با کد» crossover · open Settings
 *   granted      → camera + scan frame
 *
 * The camera is requested ONCE per mount: re-prompting in an effect loop after
 * an OS denial is both useless (the OS resolves instantly) and hostile.
 */

import { CameraView, useCameraPermissions } from "expo-camera";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  onScanned: (value: string) => void;
  onCancel?: () => void;
  /**
   * Crossover to the manual code path — the scanner must never dead-end when
   * the camera is unavailable, denied, or failing (Invariant 1–3).
   */
  onEnterCode?: () => void;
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

export function QRScannerView({ onScanned, onCancel, onEnterCode }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const [permission, requestPermission] = useCameraPermissions();
  const [error, setError] = useState<string | null>(null);
  const scannedRef = useRef(false);
  const askedRef = useRef(false);

  useEffect(() => {
    if (!permission || askedRef.current) return;
    askedRef.current = true;
    if (!permission.granted) {
      void requestPermission();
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
        {onEnterCode ? (
          <View style={{ marginTop: theme.spacing.xxl, width: "100%" }}>
            <Button
              title="ورود با کد"
              onPress={onEnterCode}
              variant="outline"
              fullWidth
              size="lg"
              leftIcon="Keyboard"
            />
          </View>
        ) : null}
      </View>
    );
  }

  if (!permission.granted) {
    const denied = !permission.canAskAgain;
    return (
      <View style={styles.center}>
        {denied ? (
          <>
            <AppText variant="headingMd" align="center">
              دسترسی دوربین فعال نیست
            </AppText>
            <AppText
              variant="bodyMd"
              color="secondary"
              align="center"
              style={{ marginTop: theme.spacing.md }}
            >
              برای اسکن QR، دسترسی دوربین لازم است. می‌توانید کد اتصال را به‌صورت
              دستی هم وارد کنید.
            </AppText>
          </>
        ) : (
          <>
            <AppText variant="headingMd" align="center">
              اسکن کد اتصال
            </AppText>
            <AppText
              variant="bodyMd"
              color="secondary"
              align="center"
              style={{ marginTop: theme.spacing.md }}
            >
              برای اسکن کد اتصال، YARA به دوربین نیاز دارد.
            </AppText>
          </>
        )}
        <View style={{ marginTop: theme.spacing.xxl, width: "100%" }}>
          {!denied ? (
            <>
              <Button
                title="اجازه دسترسی"
                onPress={() => void requestPermission()}
                fullWidth
                size="lg"
              />
              <Spacer size={12} />
            </>
          ) : null}
          {onEnterCode ? (
            <>
              <Button
                title="ورود با کد"
                onPress={onEnterCode}
                variant={denied ? "primary" : "outline"}
                fullWidth
                size="lg"
                leftIcon="Keyboard"
              />
              <Spacer size={12} />
            </>
          ) : null}
          {denied ? (
            <>
              <Button
                title="رفتن به تنظیمات"
                onPress={() => void Linking.openSettings()}
                variant="outline"
                fullWidth
                size="lg"
              />
              <Spacer size={12} />
              <Button
                title="تلاش دوباره"
                onPress={() => void requestPermission()}
                variant="ghost"
                fullWidth
                size="lg"
              />
              <Spacer size={12} />
            </>
          ) : null}
          {onCancel ? (
            <Button
              title="انصراف"
              onPress={onCancel}
              variant="ghost"
              fullWidth
              size="lg"
            />
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.cameraContainer}>
      <CameraView
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
        }}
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
    </View>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing.xxl,
    },
    cameraContainer: {
      flex: 1,
      backgroundColor: theme.colors.background.primary,
    },
    overlay: {
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      alignItems: "center",
      justifyContent: "center",
    },
    frame: {
      width: 240,
      height: 240,
      borderRadius: theme.radius.lg,
      borderWidth: 2,
      borderColor: theme.colors.text.inverse,
    },
    hint: {
      marginTop: theme.spacing.lg,
      backgroundColor: "rgba(0,0,0,0.55)",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.full,
      overflow: "hidden",
    },
    errorBox: {
      position: "absolute",
      bottom: theme.spacing.xxl,
      left: theme.spacing.lg,
      right: theme.spacing.lg,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.status.error,
    },
  });
