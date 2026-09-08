import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { Spinner } from "@/src/components/ui/Spinner";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useState, useMemo } from "react";
import { ScrollView, View } from "react-native";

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
  const { data: medicationsData, isLoading, isError, refetch } =
    usePatientMedications(activePerson?.id);

  const realMedicationItems: TreatmentItem[] = useMemo(() => {
    if (!medicationsData) return [];
    return medicationsData.map((pm) => ({
      id: pm.patient_medication_id,
      sectionId: "medication" as const,
      type: "medication" as const,
      title: pm.custom_name || pm.medication?.name || "داروی نامشخص",
      subtitle: pm.medication?.generic_name || undefined,
      createdAt: pm.created_at,
    }));
  }, [medicationsData]);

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

      {isError && !isLoading ? (
        <ErrorState
          message="خطا در دریافت برنامه درمان"
          onRetry={() => void refetch()}
          retryLabel="تلاش مجدد"
        />
      ) : isLoading ? (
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
              onPressItem={(item) => handlePressItem(section.id, item)}
            />
          );
        })
      )}
    </ScrollView>
  );
}
