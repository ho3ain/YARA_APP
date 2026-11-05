/**
 * CareTasksScreen — the patient's shared task list (spec §5 page 6).
 *
 * Reached from the Care Circle dashboard. Lists tasks for the patient's own
 * `patient_id`; companions appear as creators/assignees by provenance, never
 * by invented names. Creating a task needs no permission (it is the
 * patient's own space); assigning one to a companion is checked server-side
 * against that relationship's MANAGE_CARE_TASKS grant.
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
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
import { Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import { useCareTasks } from "../hooks/useCareTasks";
import { CareTaskRow } from "../components/CareTaskRow";
import { SalamatError } from "@/src/lib/api/errors";
import { PermissionDeniedState } from "../components/CareContextComponents";

type AppTheme = ReturnType<typeof useAppTheme>;

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Tasks">;
type Route = RouteProp<CareNetworkStackParamList, "CareNetwork.Tasks">;

export function CareTasksScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const selfPatient = useAccountStore((s) => s.selfPatient);
  const accountInfo = useAccountStore((s) => s.accountInfo);
  const patientId = route.params?.patientId ?? selfPatient?.patient_id;

  const tasks = useCareTasks({ patient_id: patientId, limit: 50 }, !!patientId);

  if (!patientId) {
    return (
      <Screen contentPadding={0}>
        <MedicationSelectionHeader title="وظایف مراقبتی" onBack={() => navigation.goBack()} />
        <EmptyState
          title="پروفایل بیمار یافت نشد"
          message="برای استفاده از وظایف مراقبتی ابتدا پروفایل سلامت خود را کامل کنید."
        />
      </Screen>
    );
  }

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader title="وظایف مراقبتی" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AppText variant="bodySm" color="secondary" style={styles.intro}>
          وظیفه‌های مشترکی که خودتان ساخته‌اید یا همراهانتان برای شما ساخته‌اند.
          انجام وظیفه هرگز به‌معنای مصرف دارو نیست.
        </AppText>

        <Button
          title="ساخت وظیفهٔ جدید"
          onPress={() =>
            navigation.navigate(Routes.CareNetwork.TaskCreate, { patientId })
          }
        />

        {tasks.isPending ? (
          <LoadingState message="در حال بارگذاری وظایف…" />
        ) : tasks.isError ? (
          tasks.error instanceof SalamatError && tasks.error.code === "FORBIDDEN" ? (
            <PermissionDeniedState permissionLabel="مدیریت وظایف مراقبتی" />
          ) : (
            <ErrorState
              message="بارگذاری وظایف انجام نشد."
              onRetry={() => void tasks.refetch()}
            />
          )
        ) : tasks.data.items.length === 0 ? (
          <EmptyState
            title="هنوز وظیفه‌ای ندارید"
            message="اولین وظیفهٔ مراقبتی را بسازید تا شما و همراهانتان پیشرفت آن را ببینید."
          />
        ) : (
          <View style={styles.list}>
            {tasks.data.items.map((task) => (
              <CareTaskRow
                key={task.id}
                task={task}
                viewerUserId={accountInfo?.userId}
                onPress={() =>
                  navigation.navigate(Routes.CareNetwork.TaskDetail, {
                    taskId: task.id,
                  })
                }
              />
            ))}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: { padding: theme.spacing[16], gap: theme.spacing[12] },
    intro: { lineHeight: 22 },
    list: { marginTop: theme.spacing[4] },
  });
}
