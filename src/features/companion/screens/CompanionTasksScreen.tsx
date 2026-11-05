/**
 * CompanionTasksScreen — the companion's task view for the supported
 * patient (spec §5 page 15): tasks assigned to me first, then the patient's
 * other open tasks when the relationship allows seeing them. Completing is
 * one tap; the server re-checks the assignment/permission on every call and
 * a lost grant renders the ended-relationship state.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { AppText } from "@/src/components/ui/AppText";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useIsOffline } from "@/src/lib/net/useIsOffline";
import { v4 as uuidv4 } from "uuid";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";
import type { CompanionStackParamList } from "@/src/navigation/types";
import { useCareContextStore } from "@/src/features/connection/state/careContextStore";
import {
  useCareTasks,
  useCompleteCareTask,
} from "@/src/features/connection/hooks/useCareTasks";
import {
  CompanionContextBanner,
  PermissionDeniedState,
  RelationshipEndedState,
} from "@/src/features/connection/components/CareContextComponents";
import { CareTaskRow } from "@/src/features/connection/components/CareTaskRow";
import { careTaskErrorKind } from "@/src/features/connection/utils/careTaskErrors";

type AppTheme = ReturnType<typeof useAppTheme>;

type Nav = NativeStackNavigationProp<CompanionStackParamList, "Companion.Tasks">;

export function CompanionTasksScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const context = useCareContextStore((s) => s.context);
  const myUserId = useAccountStore((s) => s.accountInfo?.userId);
  const isOffline = useIsOffline();
  const [ended, setEnded] = useState(false);

  const patientId = context.mode === "companion" ? context.patientId : undefined;
  const tasks = useCareTasks({ patient_id: patientId, limit: 50 }, !!patientId);
  const complete = useCompleteCareTask();

  if (context.mode !== "companion") {
    return (
      <Screen contentPadding={0}>
        <MedicationSelectionHeader title="وظایف بیمار" onBack={() => navigation.goBack()} />
        <PermissionDeniedState />
      </Screen>
    );
  }
  if (ended || (tasks.isError && careTaskErrorKind(tasks.error) === "ended")) {
    return (
      <Screen contentPadding={0}>
        <MedicationSelectionHeader title="وظایف بیمار" onBack={() => navigation.goBack()} />
        <RelationshipEndedState onBack={() => navigation.goBack()} />
      </Screen>
    );
  }

  const items = (tasks.data?.items ?? []).filter((t) => t.status !== "cancelled");
  const mine = items.filter((t) => t.assigned_to_user_id === myUserId);
  const others = items.filter((t) => t.assigned_to_user_id !== myUserId);

  const doComplete = async (id: string) => {
    if (isOffline) {
      useOfflineQueue.getState().addOperation({
        ownerUserId: myUserId,
        action: "COMPLETE_CARE_TASK",
        payload: { taskId: id },
        idempotencyKey: uuidv4(),
      });
      return;
    }
    try {
      await complete.mutateAsync(id);
    } catch (err) {
      if (careTaskErrorKind(err) === "ended") setEnded(true);
    }
  };

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader title="وظایف بیمار" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <CompanionContextBanner />
        {tasks.isPending ? (
          <LoadingState message="در حال بارگذاری وظایف…" />
        ) : tasks.isError ? (
          <ErrorState message="بارگذاری وظایف انجام نشد." onRetry={() => void tasks.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState title="وظیفه‌ای نیست" message="وقتی بیمار یا شما وظیفه‌ای بسازید، اینجا دیده می‌شود." />
        ) : (
          <>
            <AppText variant="headingSm" weight="bold">
              وظایف من
            </AppText>
            {mine.length === 0 ? (
              <AppText variant="bodySm" color="secondary">
                وظیفه‌ای به شما واگذار نشده است.
              </AppText>
            ) : (
              mine.map((t) => (
                <View key={t.id}>
                  <CareTaskRow task={t} viewerUserId={myUserId} onPress={() => undefined} />
                  {t.status !== "completed" && t.status !== "cancelled" ? (
                    <Button
                      title="انجام شد"
                      loading={complete.isPending}
                      onPress={() => void doComplete(t.id)}
                    />
                  ) : null}
                </View>
              ))
            )}
            {others.length > 0 ? (
              <>
                <AppText variant="headingSm" weight="bold" style={styles.section}>
                  دیگر وظایف این بیمار
                </AppText>
                {others.map((t) => (
                  <CareTaskRow key={t.id} task={t} viewerUserId={myUserId} onPress={() => undefined} />
                ))}
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: { padding: theme.spacing[16], gap: theme.spacing[8] },
    section: { marginTop: theme.spacing[16] },
  });
}
