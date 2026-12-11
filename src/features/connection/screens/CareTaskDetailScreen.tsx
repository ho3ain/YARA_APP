/**
 * CareTaskDetailScreen (spec §5 pages 6/15 — one detail, both roles).
 *
 * Actions are strictly the ones the server allows for the caller; the screen
 * offers complete/cancel/confirm and lets the server decide (a lost grant
 * returns an explained ended state, never a stuck spinner). Assignment to a
 * companion lives here as a picker over the patient's own active
 * relationships — the server re-checks MANAGE_CARE_TASKS per relationship.
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { Dialog } from "@/src/components/ui/Dialog";
import { Spacer } from "@/src/components/ui/Spacer";
import { Routes } from "@/src/navigation";
import { AppText } from "@/src/components/ui/AppText";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useIsOffline } from "@/src/lib/net/useIsOffline";
import { v4 as uuidv4 } from "uuid";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import {
  useAssignCareTask,
  useCancelCareTask,
  useCareTask,
  useCompleteCareTask,
  useConfirmCareTask,
} from "../hooks/useCareTasks";
import { useConnections } from "../hooks/useConnections";
import { CARE_TASK_STATUS_LABELS } from "../components/CareTaskRow";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/utils/digits";
import {
  AccessProvenanceBadge,
  RelationshipEndedState,
} from "../components/CareContextComponents";
import { careTaskErrorKind } from "../utils/careTaskErrors";
import { connectionErrorToMessage } from "../utils/connectionErrors";

type AppTheme = ReturnType<typeof useAppTheme>;

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.TaskDetail">;
type Route = RouteProp<CareNetworkStackParamList, "CareNetwork.TaskDetail">;

export function CareTaskDetailScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const accountInfo = useAccountStore((s) => s.accountInfo);
  const myUserId = accountInfo?.userId;

  const task = useCareTask(route.params.taskId);
  const complete = useCompleteCareTask();
  const cancel = useCancelCareTask();
  const confirm = useConfirmCareTask();
  const assign = useAssignCareTask();
  const connections = useConnections({ type: "caregiver", status: "active" });
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);

  const handleCancelConfirm = async () => {
    if (isOffline) {
      useOfflineQueue.getState().addOperation({
        ownerUserId: myUserId,
        action: "CANCEL_CARE_TASK",
        payload: { taskId: route.params.taskId },
        idempotencyKey: uuidv4(),
      });
      setCancelOpen(false);
      navigation.navigate(Routes.CareNetwork.Tasks);
      return;
    }
    try {
      await cancel.mutateAsync(route.params.taskId);
      setCancelOpen(false);
      navigation.navigate(Routes.CareNetwork.Tasks);
    } catch (err) {
      setError(connectionErrorToMessage(err, "لغو وظیفه انجام نشد."));
    }
  };

  const isOffline = useIsOffline();

  const completeTask = async () => {
    if (isOffline) {
      useOfflineQueue.getState().addOperation({
        ownerUserId: myUserId,
        action: "COMPLETE_CARE_TASK",
        payload: { taskId: t.id },
        idempotencyKey: uuidv4(),
      });
      setError("آفلاین هستید؛ انجام وظیفه در صف همگام‌سازی ذخیره شد.");
      return;
    }
    await run(() => complete.mutateAsync(t.id));
  };

  const confirmTask = async () => {
    if (isOffline) {
      useOfflineQueue.getState().addOperation({
        ownerUserId: myUserId,
        action: "CONFIRM_CARE_TASK",
        payload: { taskId: t.id },
        idempotencyKey: uuidv4(),
      });
      setError("آفلاین هستید؛ تأیید وظیفه در صف همگام‌سازی ذخیره شد.");
      return;
    }
    await run(() => confirm.mutateAsync(t.id));
  };

  const assignTask = async (assignedToUserId: string) => {
    if (isOffline) {
      useOfflineQueue.getState().addOperation({
        ownerUserId: myUserId,
        action: "ASSIGN_CARE_TASK",
        payload: { taskId: t.id, assignedToUserId },
        idempotencyKey: uuidv4(),
      });
      setError("آفلاین هستید؛ واگذاری وظیفه در صف همگام‌سازی ذخیره شد.");
      return;
    }
    await run(() =>
      assign.mutateAsync({ id: t.id, assignedToUserId }),
    );
  };

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(connectionErrorToMessage(err, "انجام این کار ممکن نشد."));
    }
  };

  if (task.isPending) {
    return (
      <Screen contentPadding={0}>
        <MedicationSelectionHeader title="جزئیات وظیفه" onBack={() => navigation.goBack()} />
        <LoadingState message="در حال بارگذاری…" />
      </Screen>
    );
  }

  if (task.isError || !task.data) {
    return (
      <Screen contentPadding={0}>
        <MedicationSelectionHeader title="جزئیات وظیفه" onBack={() => navigation.goBack()} />
        {careTaskErrorKind(task.error) === "ended" ? (
          <RelationshipEndedState onBack={() => navigation.goBack()} />
        ) : (
          <ErrorBanner message="بارگذاری وظیفه انجام نشد." />
        )}
      </Screen>
    );
  }

  const t = task.data;
  const dueTimeLabel = t.due_at
    ? (() => {
        const d = new Date(t.due_at);
        const hh = String(d.getHours()).padStart(2, "0");
        const mm = String(d.getMinutes()).padStart(2, "0");
        return toPersianDigits(`${hh}:${mm}`);
      })()
    : null;
  const activeCompanions = (connections.data?.items ?? []).filter(
    (c) => c.status === "active",
  );

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader title="جزئیات وظیفه" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AppText variant="headingLg" weight="bold" align="center">
          {t.title}
        </AppText>
        {t.description ? (
          <AppText variant="bodyMd" color="secondary" align="center">
            {t.description}
          </AppText>
        ) : null}
        <View style={styles.provenanceCenter}>
          <AccessProvenanceBadge byCompanion={t.created_by_user_id !== myUserId} />
        </View>
        <View style={styles.metaBox}>
          <View style={styles.metaRow}>
            <View style={styles.statusChip}>
              <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
                {CARE_TASK_STATUS_LABELS[t.status]}
              </AppText>
            </View>
            {t.due_at ? (
              <AppText variant="bodySm" color="secondary">
                {formatJalaliDayFa(t.due_at)}
                {dueTimeLabel ? ` · ساعت ${dueTimeLabel}` : ""}
              </AppText>
            ) : (
              <AppText variant="bodySm" color="secondary">بدون موعد</AppText>
            )}
          </View>
          {t.patient_confirmation_required ? (
            <AppText variant="bodySm" color="secondary">
              تأیید بیمار:{" "}
              {t.patient_confirmation_status === "confirmed"
                ? "تأیید شده"
                : t.patient_confirmation_status === "requested"
                  ? "در انتظار تأیید"
                  : "—"}
            </AppText>
          ) : null}
        </View>

        {error ? <ErrorBanner message={error} /> : null}

        {t.status !== "completed" && t.status !== "cancelled" ? (
          <View style={styles.actions}>
            <Button
              title="انجام شد"
              loading={complete.isPending}
              onPress={() => void completeTask()}
            />
            <Button
              title="لغو وظیفه"
              variant="destructive"
              onPress={() => setCancelOpen(true)}
            />
          </View>
        ) : null}

        {t.patient_confirmation_required &&
        t.patient_confirmation_status === "requested" &&
        t.status === "completed" ? (
          <Button
            title="تأیید انجام توسط بیمار"
            loading={confirm.isPending}
            onPress={() => void confirmTask()}
          />
        ) : null}

        <Dialog visible={cancelOpen} onClose={() => setCancelOpen(false)} title="لغو وظیفه">
          <View style={styles.dialogContent}>
            <AppText variant="bodyMd" align="right">
              آیا از لغو وظیفهٔ «{t.title}» مطمئن هستید؟
            </AppText>
            <AppText variant="bodySm" color="secondary" align="right" style={{ marginTop: theme.spacing.sm }}>
              این وظیفه از فهرست وظایف و صفحهٔ امروز حذف می‌شود و همراه شما نیز از لغو آن باخبر می‌شود.
            </AppText>
            {error ? (
              <AppText variant="bodySm" color="error" align="right" style={{ marginTop: theme.spacing.sm }}>
                {error}
              </AppText>
            ) : null}
            <Spacer size={16} />
            <View style={styles.dialogActions}>
              <View style={styles.dialogButton}>
                <Button title="بله، لغو شود" variant="destructive" loading={cancel.isPending} onPress={() => void handleCancelConfirm()} />
              </View>
              <Spacer size={12} horizontal />
              <View style={styles.dialogButton}>
                <Button title="انصراف" variant="secondary" onPress={() => setCancelOpen(false)} />
              </View>
            </View>
          </View>
        </Dialog>

        {t.status !== "completed" && t.status !== "cancelled" ? (
          <View style={styles.assignBox}>
            {activeCompanions.map((c) => {
              const companionName = c.counterparty_display_name?.trim() || "همراه";
              const isCurrent = c.acceptor_account_id === t.assigned_to_user_id;
              return (
                <Button
                  key={c.id}
                  title={isCurrent ? `همراه فعلی: ${companionName}` : `واگذاری به ${companionName}`}
                  variant="outline"
                  fullWidth
                  disabled={isCurrent}
                  loading={assign.isPending}
                  leftIcon="ArrowLeftRight"
                  onPress={() =>
                    void assignTask(c.acceptor_account_id)
                  }
                />
              );
            })}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: { padding: theme.spacing[16], gap: theme.spacing[12] },
    metaBox: {
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.md,
      padding: theme.spacing[12],
      gap: theme.spacing[4],
    },
    actions: { gap: theme.spacing[8] },
    provenanceCenter: { alignItems: "center" },
    metaRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    statusChip: {
      backgroundColor: theme.colors.action.primarySoft,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xxs,
      borderRadius: theme.radius.full,
    },
    dialogContent: {
      paddingHorizontal: theme.spacing[16],
      paddingBottom: theme.spacing[16],
      paddingTop: theme.spacing[4],
    },
    dialogActions: { flexDirection: "row-reverse" },
    dialogButton: { flex: 1 },
    assignBox: { gap: theme.spacing[8], marginTop: theme.spacing[8] },
    assignRow: {
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      padding: theme.spacing[12],
    },
  });
}
