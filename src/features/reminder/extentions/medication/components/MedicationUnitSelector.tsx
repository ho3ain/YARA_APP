import { AppText } from "@/src/components/ui/AppText";
import { MEDICATION_UNIT_OPTIONS } from "@/src/features/treatment/constants/medicationMasterData";
import React from "react";
import { Pressable, View } from "react-native";
import { useMedicationDraft } from "../hooks/useMedicationDraft";

export function MedicationUnitSelector() {
  const { medication, updateMedication } = useMedicationDraft();

  return (
    <View style={{ gap: 8 }}>
      {MEDICATION_UNIT_OPTIONS.map((unit) => (
        <Pressable
          key={unit.id}
          onPress={() =>
            updateMedication({
              unit: unit.value,
              unitLabel: unit.label,
            })
          }
          style={{
            padding: 10,
            borderWidth: 1,
            borderRadius: 10,
            backgroundColor:
              medication?.unit === unit.value ? "#2F6BFF20" : "transparent",
          }}
        >
          <AppText>{unit.label}</AppText>
        </Pressable>
      ))}
    </View>
  );
}
