import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, Modal, StyleSheet, View } from "react-native";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { readNotificationPermission } from "@/src/lib/settings/notificationChannel";
import { loadNotificationsModule } from "@/src/lib/settings/notificationsRuntime";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";

type Permission = Awaited<ReturnType<typeof readNotificationPermission>>;
/** Checks the real OS permission; it does not claim that permission guarantees delivery. */
export function useNotificationPermissionGate() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const [permission, setPermission] = useState<Permission | null>(null);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const continuation = useRef<(() => void) | null>(null);
  const inFlight = useRef(false);
  const close = () => { continuation.current = null; setVisible(false); setError(null); };
  const check = useCallback(async () => {
    try {
      const value = await readNotificationPermission();
      setPermission(value);
      return value;
    } catch {
      const unavailable = { readable: false, granted: false, canAsk: false };
      setPermission(unavailable);
      return unavailable;
    }
  }, []);
  useEffect(() => {
    if (!visible) return;
    const subscription = AppState.addEventListener("change", state => { if (state === "active") void check(); });
    return () => subscription.remove();
  }, [visible, check]);
  const requirePermission = async (onGranted: () => void) => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError(null);
    try {
      const value = await check();
      if (value.readable && value.granted) onGranted();
      else { continuation.current = onGranted; setVisible(true); }
    } finally { inFlight.current = false; setBusy(false); }
  };
  const activate = async () => {
    if (!permission?.readable || !permission.canAsk || busy) return;
    setBusy(true); setError(null);
    try {
      await loadNotificationsModule().requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: true, allowSound: true } });
      await check();
    } catch { setError("درخواست مجوز ممکن نشد. از تنظیمات دستگاه استفاده کنید."); }
    finally { setBusy(false); }
  };
  const openSettings = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try { await Linking.openSettings(); }
    catch { setError("باز کردن تنظیمات ممکن نشد. تنظیمات برنامه را در دستگاه باز کنید."); }
    finally { setBusy(false); }
  };
  const retry = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const value = await check();
      if (value.readable && value.granted) {
        const next = continuation.current; continuation.current = null; setVisible(false); next?.();
      }
    } catch { setError("بررسی مجوز ممکن نشد. دوباره تلاش کنید."); }
    finally { setBusy(false); }
  };
  const gate = <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={close}>
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <MedicationSelectionHeader title="مجوز اعلان" onBack={close} />
      <View style={styles.body}><View style={styles.icon}><AppIcon name="Bell" size={theme.icons.xl} color={theme.colors.action.primary} /></View>
        <AppText variant="headingMd" weight="bold" align="center">اجازهٔ اعلان‌ها را فعال کنید</AppText>
        <AppText variant="bodyMd" color="secondary" align="center">برای ادامهٔ ساخت یادآور زمان‌بندی‌شده، اجازهٔ اعلان را در دستگاه فعال کنید. در تنظیمات برنامه وارد بخش اعلان‌ها شوید و گزینهٔ اجازهٔ اعلان‌ها را روشن کنید.</AppText>
        {!permission?.readable ? <AppText variant="bodySm" color="secondary" align="center">بررسی مجوز در این نسخه یا دستگاه در دسترس نیست. از نسخهٔ نصب‌شدهٔ سازگار استفاده کنید.</AppText> : null}
        {error ? <AppText variant="bodySm" color="error" align="center">{error}</AppText> : null}
      </View>
      <View style={styles.footer}>
        {permission?.readable && !permission.granted && permission.canAsk ? <Button title="فعال‌سازی اعلان‌ها" loading={busy} disabled={busy} onPress={() => void activate()} fullWidth /> : null}
        {!permission?.granted ? <Button title="باز کردن تنظیمات" variant={permission?.canAsk && permission.readable ? "outline" : "primary"} loading={busy} disabled={busy} onPress={() => void openSettings()} fullWidth /> : null}
        <Button title={permission?.granted ? "ادامه" : "بررسی دوباره"} variant={permission?.granted ? "primary" : "outline"} loading={busy} disabled={busy} onPress={() => void retry()} fullWidth />

      </View>
    </Screen>
  </Modal>;
  return { requirePermission, permissionGate: gate, checkingPermission: busy };
}
function createStyles(theme: AppTheme) { return StyleSheet.create({
  body: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: theme.spacing.xxl, gap: theme.spacing.md },
  icon: { width: theme.spacing[64], height: theme.spacing[64], borderRadius: theme.radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.action.primarySoft },
  footer: { gap: theme.spacing.sm, paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.lg },
}); }
