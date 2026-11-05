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
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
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
  const activeCompanions = (connections.data?.items ?? []).filter(
    (c) => c.status === "active",
  );

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader title="جزئیات وظیفه" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AppText variant="headingMd" weight="bold">
          {t.title}
        </AppText>
        {t.description ? (
          <AppText variant="bodyMd" color="secondary">
            {t.description}
          </AppText>
        ) : null}
        <AccessProvenanceBadge byCompanion={t.created_by_user_id !== myUserId} />
        <View style={styles.metaBox}>
          <AppText variant="bodySm" color="secondary">
            وضعیت: {CARE_TASK_STATUS_LABELS[t.status]}
          </AppText>
          {t.due_at ? (
            <AppText variant="bodySm" color="secondary">
              موعد: {new Date(t.due_at).toLocaleDateString("fa-IR")}
            </AppText>
          ) : null}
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
              variant="secondary"
              loading={cancel.isPending}
              onPress={() => void run(() => cancel.mutateAsync(t.id))}
            />
          </View>
        ) : null}

        {t.patient_confirmation_required &&
        t.patient_confirmation_status === "requested" &&
        t.status === "completed" ? (
          <Button
            title="تأیید انجام توسط بیمار"
            loading={confirm.isPending}
            onPress={() => void run(() => confirm.mutateAsync(t.id))}
          />
        ) : null}

        {t.status !== "completed" && t.status !== "cancelled" ? (
          <View style={styles.assignBox}>
            <AppText variant="bodyMd" weight="medium">
              واگذاری به همراه
            </AppText>
            <AppText variant="captionSm" color="secondary">
              فقط همراهی که از بیمار مجوز «مدیریت وظایف مراقبتی» دارد می‌تواند
              وظیفه بگیرد؛ سرور این را دوباره بررسی می‌کند.
            </AppText>
            {activeCompanions.map((c) => (
              <Pressable
                key={c.id}
                style={styles.assignRow}
                onPress={() =>
                  void run(() =>
                    assign.mutateAsync({
                      id: t.id,
                      assignedToUserId: c.acceptor_account_id,
                    }),
                  )
                }
              >
                <AppText variant="bodySm">
                  {c.acceptor_account_id === t.assigned_to_user_id
                    ? "همراه فعلی این وظیفه"
                    : "واگذاری به این همراه"}
                </AppText>
              </Pressable>
            ))}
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
    assignBox: { gap: theme.spacing[8], marginTop: theme.spacing[8] },
    assignRow: {
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      padding: theme.spacing[12],
    },
  });
}
