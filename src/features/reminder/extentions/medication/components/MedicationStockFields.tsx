import { AppText } from "@/src/components/ui/AppText";
import React from "react";
import { TextInput, View } from "react-native";
import { useMedicationDraft } from "../hooks/useMedicationDraft";

export function MedicationStockFields() {
  const { medication, updateMedication } = useMedicationDraft();

  return (
    <View style={{ gap: 12 }}>
      <View>
        <AppText>موجودی فعلی</AppText>
        <TextInput
          keyboardType="numeric"
          value={String(medication?.currentStock ?? "")}
          onChangeText={(v) => updateMedication({ currentStock: Number(v) })}
        />
      </View>

      <View>
        <AppText>آستانه هشدار کمبود</AppText>
        <TextInput
          keyboardType="numeric"
          value={String(medication?.lowStockThreshold ?? "")}
          onChangeText={(v) =>
            updateMedication({ lowStockThreshold: Number(v) })
          }
        />
      </View>
    </View>
  );
}
