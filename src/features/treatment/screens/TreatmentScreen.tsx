import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useState, useMemo } from "react";
import { ScrollView, ActivityIndicator, View } from "react-native";

import { Spacer } from "@/src/components/ui/Spacer";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { TreatmentHeader } from "../components/TreatmentHeader";
import { TreatmentSectionCard } from "../components/TreatmentSectionCard";
import { treatmentMockData } from "../constants/treatmentMockData";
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
  const { data: medicationsData, isLoading } = usePatientMedications(activePerson?.id);

  const realMedicationItems: TreatmentItem[] = useMemo(() => {
    if (!medicationsData) return [];
    return medicationsData.map((pm) => ({
      id: pm.patient_medication_id,
      title: pm.custom_name || pm.medication?.name || "داروی نامشخص",
      subtitle: pm.medication?.generic_name || undefined,
      icon: "medical-outline",
      iconColor: theme.colors.action.primary,
      iconBackgroundColor: theme.colors.action.primary + "15", // 15 for some opacity
      status: pm.is_active ? "active" : "paused",
    }));
  }, [medicationsData, theme]);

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

  const handlePressStart = useCallback((sectionId: TreatmentSectionId) => {
    console.log("Start treatment section:", sectionId);
  }, []);

  // اصلاح شده: هدایت به صفحه انتخاب دارو در صورت انتخاب بخش medication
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
        console.log("Add treatment item for:", sectionId);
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
      <TreatmentHeader onPressSettings={goToSettings} />

      <Spacer size={24} />

      {isLoading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: 48 }}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        treatmentSections.map((section) => {
          const items = section.id === "medication" ? realMedicationItems : (treatmentMockData[section.id] ?? []);
          
          return (
            <TreatmentSectionCard
              key={section.id}
              section={section}
              items={items}
              isExpanded={expandedSections[section.id]}
              onToggle={() => toggleSection(section.id)}
              onPressStart={() => handlePressStart(section.id)}
              onPressAdd={() => handlePressAdd(section.id)}
              onPressItem={(item) => handlePressItem(section.id, item)}
            />
          );
        })
      )}
    </ScrollView>
  );
}
