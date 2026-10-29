import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { Spinner } from "@/src/components/ui/Spinner";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState, useMemo } from "react";
import { ScrollView, View } from "react-native";
import { Screen } from "@/src/components/layout/Screen";

import { Spacer } from "@/src/components/ui/Spacer";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { Header } from "@/src/components/layout/Header";
import { IconButton } from "@/src/components/ui/IconButton";
import { TreatmentSectionCard } from "../components/TreatmentSectionCard";
import { treatmentSections } from "../constants/treatmentSections";
import type {
  TreatmentExpandedSectionsState,
  TreatmentItem,
  TreatmentSectionId,
} from "../types/treatment.types";

import { usePatientMedications } from "../hooks/useMedications";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAuthStore } from "@/src/app/state/authStore";
import {
  localScheduleSummary,
  localSyncStateLabel,
} from "@/src/features/reminder/local/localMedicationReminderLabels";
import { nextLocalOccurrence } from "@/src/features/reminder/local/localMedicationOccurrenceView";
import {
  selectLocalMedicationReminders,
  useLocalMedicationReminderStore,
} from "@/src/features/reminder/local/localMedicationReminderStore";

type TreatmentHomeNavigationProp =
  NativeStackNavigationProp<TreatmentStackParamList>;

const initialExpandedSections: TreatmentExpandedSectionsState = {
  medication: true,
  measurement: false,
  activities: false,
  mood: false,
};

export function TreatmentHomeScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<TreatmentHomeNavigationProp>();

  const activePerson = useAccountStore((s) => s.activePerson);
  const ownerUserId = useAuthStore((s) => s.user?.user_id);
  const localRecords = useLocalMedicationReminderStore((s) => s.records);
  const hydrateLocal = useLocalMedicationReminderStore((s) => s.hydrate);
  useEffect(() => {
    void hydrateLocal();
  }, [hydrateLocal]);
  const { data: medicationsData, isLoading, isError, refetch, hasPatientContext } =
    usePatientMedications(activePerson?.id);

  const realMedicationItems: TreatmentItem[] = useMemo(() => {
    const serverItems = (medicationsData ?? []).map((pm) => ({
      id: pm.patient_medication_id,
      sectionId: "medication" as const,
      type: "medication" as const,
      title: pm.custom_name || pm.medication?.name || "داروی نامشخص",
      subtitle: pm.medication?.generic_name || undefined,
      createdAt: pm.created_at,
    }));
    const serverIds = new Set(serverItems.map((item) => item.id));
    const localItems = selectLocalMedicationReminders(
      localRecords,
      ownerUserId,
      activePerson?.id,
    )
      .filter(
        (record) =>
          record.activeState === "active" &&
          !(
            record.server.patientMedicationId &&
            serverIds.has(record.server.patientMedicationId)
          ),
      )
      .map((record) => {
        const next = nextLocalOccurrence(record);
        const nextLabel = next
          ? `دوز بعدی ${next.toLocaleTimeString("fa-IR", {
              hour: "2-digit",
              minute: "2-digit",
            })}`
          : localScheduleSummary(record);
        return {
          id: `local:${record.localId}`,
          sectionId: "medication" as const,
          type: "medication" as const,
          title: record.medicationName || "داروی نامشخص",
          subtitle:
            record.genericName ??
            (!record.isSelfRecipient ? record.recipientName : undefined),
          timeLabel: `${nextLabel} — ${localSyncStateLabel(record)}`,
          createdAt: record.createdAt,
        };
      });
    return [...localItems, ...serverItems].sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt)),
    );
  }, [medicationsData, localRecords, ownerUserId, activePerson?.id]);

  const [expandedSections, setExpandedSections] =
    useState<TreatmentExpandedSectionsState>(initialExpandedSections);

  const toggleSection = useCallback((sectionId: TreatmentSectionId) => {
    setExpandedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  }, []);

  const goToSettings = useCallback(() => {
    navigation.navigate(Routes.Treatment.Settings);
  }, [navigation]);

  const handlePressAdd = useCallback(
    (sectionId: TreatmentSectionId) => {
      if (sectionId === "medication") {
        navigation.navigate(Routes.Treatment.SelectMedication);
      } else if (sectionId === "measurement") {
        navigation.navigate(Routes.Treatment.SelectMeasurement);
      } else if (sectionId === "activities") {
        navigation.navigate(Routes.Treatment.SelectActivity);
      } else if (sectionId === "mood") {
        navigation.navigate(Routes.Treatment.SelectSymptom);
      } else {
      }
    },
    [navigation],
  );

  const handleManualSymptomEntry = useCallback(() => {
    navigation.navigate(Routes.Treatment.SymptomEntry, {
      patientId: activePerson?.id,
    });
  }, [navigation, activePerson?.id]);

  const handlePressItem = useCallback(
    (sectionId: TreatmentSectionId, item: TreatmentItem) => {
      navigation.navigate(Routes.Treatment.ItemDetail, {
        sectionId,
        itemId: item.id,
      });
    },
    [navigation],
  );

  return (
    <Screen contentPadding={0} keyboardAvoiding={false}>
    <ScrollView
      style={{
        flex: 1,
        backgroundColor: theme.colors.background.primary,
      }}
      contentContainerStyle={{
        paddingHorizontal: theme.spacing[16],
        paddingTop: theme.spacing[16],
        paddingBottom: theme.spacing[48],
      }}
      showsVerticalScrollIndicator={false}
    >
      <Header
        title="برنامه درمان"
        style={{ paddingHorizontal: 0 }}
        trailing={
          <IconButton
            icon="Settings"
            size={24}
            onPress={goToSettings}
            accessibilityRole="button"
            accessibilityLabel="تنظیمات درمان"
            color={theme.colors.text.primary}
          />
        }
      />

      <Spacer size={24} />

      {isError && hasPatientContext !== false && !isLoading && realMedicationItems.length === 0 ? (
        <ErrorState
          message="خطا در دریافت برنامه درمان"
          onRetry={() => void refetch()}
          retryLabel="تلاش مجدد"
        />
      ) : isLoading && realMedicationItems.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: theme.spacing["5xl"] }}>
          <Spinner size="large"/>
        </View>
      ) : (
        treatmentSections.map((section) => {
          // Truth rule (UX-003): only medication has a read model today — the
          // other sections render their honest empty state (never mock data).
          const items =
            section.id === "medication" ? realMedicationItems : [];
          const listComingSoon = section.id !== "medication";

          return (
            <TreatmentSectionCard
              key={section.id}
              section={section}
              items={items}
              emptyNote={
                listComingSoon
                  ? "نمایش فهرست این بخش به‌زودی اضافه می‌شود."
                  : undefined
              }
              isExpanded={expandedSections[section.id]}
              onToggle={() => toggleSection(section.id)}
              onPressAdd={() => handlePressAdd(section.id)}
              secondaryActionLabel={
                section.id === "mood" ? "ثبت دستی وضعیت" : undefined
              }
              onPressSecondary={
                section.id === "mood" ? handleManualSymptomEntry : undefined
              }
              onPressItem={(item) => handlePressItem(section.id, item)}
            />
          );
        })
      )}
    </ScrollView>
    </Screen>
  );
}
