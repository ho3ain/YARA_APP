/**
 * CareTasksScreen — Care tasks hub designed identically to TreatmentScreen.
 *
 * Categorized into 5 clinical care categories with accordion disclosures:
 *   1. داروها و تزریقات (Medications)
 *   2. اندازه‌گیری‌ها (Measurements)
 *   3. فعالیت‌ها و تمرینات (Activities)
 *   4. علائم و حال‌روحی (Symptoms & Mood)
 *   5. قرارهای ملاقات و بالینی (Appointments)
 *
 * Features floating action button (FAB) opening CareTaskAddSheet and
 * rich interactive task cards matching TreatmentItemSummaryCard.
 *
 * Offline-first: Renders instantly from persistent offline cache without
 * jarring multi-stage loading screens.
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { FloatingAddButton } from "@/src/components/ui/FloatingAddButton";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { OfflineBanner } from "@/src/components/feedback/OfflineBanner";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { useIsOffline } from "@/src/lib/net/useIsOffline";
import { Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import { useCareTasks } from "../hooks/useCareTasks";
import { CareTaskRow } from "../components/CareTaskRow";
import { SalamatError } from "@/src/lib/api/errors";
import { PermissionDeniedState } from "../components/CareContextComponents";
import {
  TreatmentAccordionSection,
  TreatmentEmptyInvite,
} from "@/src/features/treatment/components/TreatmentAccordionSection";
import {
  CARE_TASK_CATEGORIES,
  CareTaskAddSheet,
  type CareTaskCategory,
} from "../components/CareTaskAddSheet";
import type { CareTask } from "@/src/lib/api/endpoints/careTasks";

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
  const isOffline = useIsOffline();

  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<CareTaskCategory, boolean>>({
    medication: true,
    measurement: true,
    activity: true,
    symptom: true,
    appointment: true,
  });

  const tasksQuery = useCareTasks({ patient_id: patientId, limit: 100 }, !!patientId);
  const visibleTasks = (tasksQuery.data?.items ?? []).filter((t) => t.status !== "cancelled");

  const toggleSection = (cat: CareTaskCategory) => {
    setExpandedSections((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const tasksByCategory = useMemo(() => {
    const map: Record<CareTaskCategory, CareTask[]> = {
      medication: [],
      measurement: [],
      activity: [],
      symptom: [],
      appointment: [],
    };

    for (const t of visibleTasks) {
      const type = (t.task_type || "").toLowerCase();
      if (type === "medication" || type.includes("دارو") || type.includes("قرص") || type.includes("تزریق")) {
        map.medication.push(t);
      } else if (type === "measurement" || type.includes("فشار") || type.includes("قند") || type.includes("وزن")) {
        map.measurement.push(t);
      } else if (type === "activity" || type.includes("ورزش") || type.includes("پیاده") || type.includes("تمرین")) {
        map.activity.push(t);
      } else if (type === "symptom" || type.includes("علامت") || type.includes("درد") || type.includes("خلق")) {
        map.symptom.push(t);
      } else if (type === "appointment" || type.includes("ویزیت") || type.includes("پزشک") || type.includes("آزمایش")) {
        map.appointment.push(t);
      } else {
        // Fallback default: medication
        map.medication.push(t);
      }
    }

    return map;
  }, [visibleTasks]);

  const handleStartAdd = (category: CareTaskCategory) => {
    setAddSheetOpen(false);
    navigation.navigate(Routes.CareNetwork.TaskCreate, {
      patientId: patientId!,
      taskType: category,
    } as any);
  };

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

  // Initial loading only when there is no cached data to display
  const isInitialLoading = tasksQuery.isPending && visibleTasks.length === 0;

  return (
    <Screen contentPadding={0}>
      <View style={styles.root}>
        <MedicationSelectionHeader title="وظایف مراقبتی" onBack={() => navigation.goBack()} />

        {isOffline ? <OfflineBanner /> : null}

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {isInitialLoading ? (
            <LoadingState message="در حال بارگذاری وظایف مراقبتی…" />
          ) : tasksQuery.isError && visibleTasks.length === 0 ? (
            tasksQuery.error instanceof SalamatError && tasksQuery.error.code === "FORBIDDEN" ? (
              <PermissionDeniedState permissionLabel="مدیریت وظایف مراقبتی" />
            ) : (
              <ErrorState
                message="بارگذاری وظایف انجام نشد."
                onRetry={() => void tasksQuery.refetch()}
              />
            )
          ) : (
            <View style={styles.sectionsWrapper}>
              {CARE_TASK_CATEGORIES.map((cat) => {
                const sectionTasks = tasksByCategory[cat.id] ?? [];
                const isExpanded = expandedSections[cat.id];

                return (
                  <TreatmentAccordionSection
                    key={cat.id}
                    title={cat.title}
                    count={sectionTasks.length}
                    expanded={isExpanded}
                    onToggle={() => toggleSection(cat.id)}
                    testID={`care-task-section-${cat.id}`}
                  >
                    {sectionTasks.length === 0 ? (
                      <TreatmentEmptyInvite
                        title="هنوز وظیفه‌ای اضافه نکرده‌اید!"
                        icon={cat.icon}
                        onPress={() => handleStartAdd(cat.id)}
                        accessibilityLabel={`افزودن وظیفه به ${cat.title}`}
                        testID={`care-task-empty-${cat.id}`}
                      />
                    ) : (
                      <View style={styles.tasksList}>
                        {sectionTasks.map((t) => (
                          <CareTaskRow
                            key={t.id}
                            task={t}
                            viewerUserId={accountInfo?.userId}
                            onPress={() =>
                              navigation.navigate(Routes.CareNetwork.TaskDetail, {
                                taskId: t.id,
                              })
                            }
                          />
                        ))}
                      </View>
                    )}
                  </TreatmentAccordionSection>
                );
              })}
            </View>
          )}

          {/* Quick Create Action Button */}
          <Button
            title="ساخت وظیفهٔ جدید"
            size="lg"
            fullWidth
            leftIcon="Plus"
            style={styles.createButton}
            onPress={() => setAddSheetOpen(true)}
          />
        </ScrollView>

        {/* Floating Action Button (matching TreatmentScreen FAB) */}
        <FloatingAddButton
          onPress={() => setAddSheetOpen(true)}
          label="افزودن"
          accessibilityLabel="افزودن وظیفه جدید به برنامه مراقبت"
          testID="care-tasks-add-fab"
        />
      </View>

      {/* Category Chooser Sheet */}
      <CareTaskAddSheet
        visible={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
        onSelectCategory={handleStartAdd}
      />
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background.primary,
    },
    content: {
      paddingHorizontal: theme.spacing[16],
      paddingTop: theme.spacing[12],
      paddingBottom: theme.spacing["6xl"] + theme.spacing.lg,
      gap: theme.spacing[12],
    },
    sectionsWrapper: {
      gap: theme.spacing[8],
    },
    tasksList: {
      gap: theme.spacing[8],
    },
    createButton: {
      marginTop: theme.spacing[16],
      marginBottom: theme.spacing[16],
    },
  });
}
