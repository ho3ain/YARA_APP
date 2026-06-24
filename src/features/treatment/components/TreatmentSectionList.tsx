import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { View } from "react-native";
import type { TreatmentSectionViewModel } from "../types/treatment.types";
import { TreatmentSectionCard } from "./TreatmentSectionCard";

type Props = {
  sections: TreatmentSectionViewModel[];
};

export function TreatmentSectionList({ sections }: Props) {
  const theme = useAppTheme();
  return (
    <View style={{ paddingHorizontal: theme.spacing[16] }}>
      {sections.map((section) => (
        <TreatmentSectionCard
          key={section.id}
          section={section}
          items={[]}
          isExpanded={false}
          onToggle={function (): void {
            throw new Error("Function not implemented.");
          }}
          onPressStart={function (): void {
            throw new Error("Function not implemented.");
          }}
          onPressAdd={function (): void {
            throw new Error("Function not implemented.");
          }}
        />
      ))}
    </View>
  );
}
