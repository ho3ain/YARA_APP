import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from "@react-navigation/native-stack";
import React, { useCallback, useState } from "react";
import { Linking, Platform, Switch, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { getLocalMedicationManagement } from "@/src/features/reminder/local/localMedicationManagement";
import {
  localNotificationStateLabel,
  localSyncStateLabel,
} from "@/src/features/reminder/local/localMedicationReminderLabels";
import { useLocalMedicationReminderStore } from "@/src/features/reminder/local/localMedicationReminderStore";
import { readNotificationPermission } from "@/src/lib/settings/notificationChannel";
import { useAppTheme } from "@/src/theme/useAppTheme";

import {
  afterLocalManagementSave,
  ManagementLoading,
  ManagementNotFound,
  ManagementShell,
  useManagedMedicationRecord,
} from "./medicationManagementShared";

type RouteProp = NativeStackScreenProps<
  TreatmentStackParamList,
  typeof Routes.Treatment.MedicationReminderSettings
>["route"];
type NavigationProp = NativeStackNavigationProp<TreatmentStackParamList>;

/**
 * Card 4 — Reminder settings for one medication.
 *
 * The critical toggle is wired end-to-end: it persists on the durable local
 * record, re-arms future device notifications with the high-importance
 * presentation (dedicated Android channel / iOS time-sensitive request),
 * and syncs to the PatientMedication so server-sent notifications use the
 * high priority too. It is an opt-in presentation request — never a promise
 * to bypass silent mode, Focus/DND, a revoked permission or battery policy.
 */
export function MedicationReminderSettingsScreen() {
  const theme = useAppTheme();
  const route = useRoute<RouteProp>();
  const navigation = useNavigation<NavigationProp>();
  const { record, hydrated } = useManagedMedicationRecord(route.params.localId);
  const applyManagementUpdate = useLocalMedicationReminderStore(
    (s) => s.applyManagementUpdate,
  );

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permission, setPermission] = useState<{
    granted: boolean;
    canAsk: boolean;
    readable: boolean;
  } | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void readNotificationPermission().then((result) => {
        if (alive) setPermission(result);
      });
      return () => {
        alive = false;
      };
    }, []),
  );

  if (!hydrated) return <ManagementLoading />;
  if (!record) return <ManagementNotFound />;

  const management = getLocalMedicationManagement(record);
  const editable = record.activeState === "active";

  const toggleCritical = async (enabled: boolean) => {
    if (busy || enabled === management.criticalReminderEnabled) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await applyManagementUpdate(record.localId, (current) => {
        const currentManagement = getLocalMedicationManagement(current);
        return {
          ...current,
          management: {
            ...currentManagement,
            previousCriticalReminderEnabled:
              currentManagement.criticalReminderEnabled,
            criticalReminderEnabled: enabled,
            // Future-effective: doses at/before this instant keep the
            // presentation they were armed with.
            notificationEffectiveFrom: new Date().toISOString(),
          },
        };
      });
      if (!updated) throw new Error("record_missing");
      void afterLocalManagementSave(record.localId);
    } catch {
      setError("ذخیرهٔ تنظیم یادآور حیاتی روی این دستگاه انجام نشد؛ دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  };

  const permissionText =
    permission === null
      ? "در حال بررسی مجوز اعلان دستگاه…"
      : !permission.readable
        ? "وضعیت مجوز اعلان در این نسخه از برنامه قابل خواندن نیست؛ اعلان‌های محلی در این بیلد در دسترس نیستند."
        : permission.granted
          ? "مجوز اعلان دستگاه داده شده است."
          : "مجوز اعلان دستگاه داده نشده است؛ یادآورها بدون اعلان فعال‌اند.";

  return (
    <ManagementShell>
      <Card variant="default" padding="md">
        <View style={{ gap: theme.spacing.sm }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: theme.spacing.sm,
            }}
          >
            <View style={{ flex: 1, gap: theme.spacing.xxs }}>
              <AppText variant="headingSm">یادآوری حیاتی</AppText>
              <AppText variant="bodySm" color="secondary">
                فقط برای همین دارو ({record.medicationName}) فعال می‌شود.
              </AppText>
            </View>
            <Switch
              testID="critical-reminder-switch"
              accessibilityLabel="یادآوری حیاتی"
              value={management.criticalReminderEnabled}
              onValueChange={(value) => void toggleCritical(value)}
              disabled={!editable || busy}
            />
          </View>
          <AppText variant="bodySm" color="secondary">
            وقتی روشن است، یادآورهای آیندهٔ این دارو با اهمیت بالا نمایش داده
            می‌شوند
            {Platform.OS === "ios"
              ? " و در iOS سطح «حساس به زمان» برایشان درخواست می‌شود"
              : ""}
            . این تنظیم حالت بی‌صدا، تمرکز (Focus) و «مزاحم نشوید» دستگاه را
            دور نمی‌زند و تحویل اعلان را تضمین نمی‌کند؛ تصمیم نهایی با
            سیستم‌عامل و تنظیمات خود دستگاه است.
          </AppText>
          {!editable ? (
            <AppText variant="bodySm" color="secondary">
              این یادآور لغو شده است و تنظیم آن قابل تغییر نیست.
            </AppText>
          ) : null}
          <AppText variant="bodySm" color="secondary">
            وضعیت همگام‌سازی: {localSyncStateLabel(record)}
          </AppText>
        </View>
      </Card>

      <Card variant="default" padding="md">
        <View style={{ gap: theme.spacing.sm }}>
          <AppText variant="headingSm">اعلان روی این دستگاه</AppText>
          <AppText variant="bodyMd">
            {localNotificationStateLabel(record)}
          </AppText>
          <AppText variant="bodySm" color="secondary">
            {permissionText}
          </AppText>
          <Button
            title="تنظیمات اعلان برنامه"
            variant="outline"
            onPress={() => navigation.navigate(Routes.Treatment.Settings)}
            fullWidth
          />
          <Button
            title="باز کردن تنظیمات دستگاه"
            variant="outline"
            onPress={() => void Linking.openSettings().catch(() => undefined)}
            fullWidth
          />
        </View>
      </Card>

      {error ? (
        <AppText variant="bodySm" color="error">
          {error}
        </AppText>
      ) : null}
    </ManagementShell>
  );
}
