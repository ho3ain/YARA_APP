/**
 * Shared plumbing for the four focused medication-management editors.
 *
 * Every editor follows the same offline-first contract:
 *   1. mutate the durable local record and await the storage write
 *      (`applyManagementUpdate`) — only then may the UI say "saved";
 *   2. re-arm device notifications from the updated records;
 *   3. attempt the existing staged sync when connectivity allows; the
 *      record's persisted sync state (not a toast) remains the truth.
 */
import NetInfo from "@react-native-community/netinfo";
import React, { useEffect, useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { useAuthStore } from "@/src/app/state/authStore";
import { AppText } from "@/src/components/ui/AppText";
import { Spinner } from "@/src/components/ui/Spinner";
import { reconcileLocalMedicationNotifications } from "@/src/features/reminder/local/localMedicationNotifications";
import {
  selectLocalMedicationReminders,
  useLocalMedicationReminderStore,
} from "@/src/features/reminder/local/localMedicationReminderStore";
import { syncLocalMedicationReminder } from "@/src/features/reminder/local/localMedicationReminderSync";
import type { LocalMedicationReminderRecord } from "@/src/features/reminder/local/localMedicationReminder.types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toLatinDigits } from "@/src/utils/digits";

/** The durable record behind one editor route, scoped to the signed-in owner. */
export function useManagedMedicationRecord(
  localId: string,
): { record: LocalMedicationReminderRecord | undefined; hydrated: boolean } {
  const ownerUserId = useAuthStore((s) => s.user?.user_id);
  const records = useLocalMedicationReminderStore((s) => s.records);
  const hydrated = useLocalMedicationReminderStore((s) => s.hydrated);
  const hydrate = useLocalMedicationReminderStore((s) => s.hydrate);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);
  const record = useMemo(
    () =>
      records.find(
        (candidate) =>
          candidate.localId === localId &&
          (!ownerUserId || candidate.ownerUserId === ownerUserId),
      ),
    [records, localId, ownerUserId],
  );
  return { record, hydrated };
}

/**
 * Post-save follow-through shared by all editors: notifications first (they
 * are device-local and must reflect the edit immediately, online or not),
 * then a best-effort staged sync. Failures stay visible on the record's
 * persisted sync state; this helper never throws away a local save.
 */
export async function afterLocalManagementSave(
  localId: string,
  options: { notifications?: boolean } = {},
): Promise<void> {
  const store = useLocalMedicationReminderStore.getState();
  const ownerUserId = useAuthStore.getState().user?.user_id;
  if (options.notifications !== false) {
    const visible = selectLocalMedicationReminders(store.records, ownerUserId);
    await reconcileLocalMedicationNotifications(visible).catch(
      () => undefined,
    );
  }
  const net = await NetInfo.fetch().catch(() => null);
  if (net?.isConnected !== false) {
    await syncLocalMedicationReminder(localId).catch(() => undefined);
  }
}

/** Parse a whole-unit count typed with Latin, Persian or Arabic digits. */
export function parseWholeCount(raw: string): number | null {
  const latin = toLatinDigits(raw).replace(/[^0-9]/g, "");
  if (!latin) return null;
  const value = Number(latin);
  return Number.isInteger(value) ? value : null;
}

export function ManagementShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const theme = useAppTheme();
  return (
    <ScrollView
      style={{
        flex: 1,
        backgroundColor: theme.colors.background.primary,
        direction: "rtl",
      }}
      contentContainerStyle={{
        paddingHorizontal: theme.spacing[16],
        paddingTop: 14,
        paddingBottom: theme.spacing[32],
        gap: theme.spacing.md,
      }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function ManagementLoading() {
  const theme = useAppTheme();
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: theme.colors.background.primary,
      }}
    >
      <Spinner size="large" />
    </View>
  );
}

export function ManagementNotFound() {
  const theme = useAppTheme();
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: theme.spacing[24],
        backgroundColor: theme.colors.background.primary,
      }}
    >
      <AppText variant="headingMd">این دارو پیدا نشد</AppText>
      <AppText
        variant="bodyMd"
        color="secondary"
        style={{ textAlign: "center", marginTop: theme.spacing.sm }}
      >
        ممکن است این دارو با حساب دیگری ساخته شده یا از این دستگاه حذف شده
        باشد.
      </AppText>
    </View>
  );
}

export const managementStyles = StyleSheet.create({
  cardInner: {
    gap: 10,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  flex1: {
    flex: 1,
  },
});
