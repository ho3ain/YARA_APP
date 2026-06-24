import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useState } from "react";
import { ScrollView } from "react-native";
import { TreatmentSectionCard } from "../components/TreatmentSectionCard";
import { treatmentMockData } from "../constants/treatmentMockData";
import { treatmentSections } from "../constants/treatmentSections";
import type {
    TreatmentExpandedSectionsState,
    TreatmentSectionId,
} from "../types/treatment.types";

const initialExpandedSections: TreatmentExpandedSectionsState = {
  medication: true,
  measurement: false,
  activities: false,
  mood: false,
};

export function TreatmentHomeScreen() {
  const theme = useAppTheme();
  const [expandedSections, setExpandedSections] =
    useState<TreatmentExpandedSectionsState>(initialExpandedSections);

  const toggleSection = (sectionId: TreatmentSectionId) => {
    setExpandedSections((prev) => ({ ...prev, [sectionId]: !prev[sectionId] }));
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background.primary }}
      contentContainerStyle={{
        padding: theme.spacing[16],
        paddingBottom: theme.spacing[48],
      }}
    >
      <AppText
        variant="headingLg"
        color="primary"
        style={{ textAlign: "right" }}
      >
        برنامه درمان
      </AppText>
      <AppText
        variant="bodyMd"
        color="secondary"
        style={{ textAlign: "right" }}
      >
        داروها، اندازه‌گیری‌ها، فعالیت‌ها و حال روحی خود را پیگیری کنید.
      </AppText>
      <Spacer size={24} />

      {treatmentSections.map((section) => (
        <TreatmentSectionCard
          key={section.id}
          section={section}
          items={treatmentMockData[section.id]}
          isExpanded={expandedSections[section.id]}
          onToggle={() => toggleSection(section.id)}
          onPressStart={() => {}}
          onPressAdd={() => {}}
        />
      ))}
    </ScrollView>
  );
}
