import { AppText } from "@/src/components/ui/AppText";
import React from "react";
import { FlatList, Pressable, TextInput, View } from "react-native";

import { useMedicationDraft } from "../hooks/useMedicationDraft";
import { useMedicationSearch } from "../hooks/useMedicationSearch";

export function MedicationSearchField() {
  const { query, setQuery, results } = useMedicationSearch();
  const { updateMedication } = useMedicationDraft();

  return (
    <View style={{ gap: 12 }}>
      <TextInput
        placeholder="جستجوی نام دارو..."
        value={query}
        onChangeText={setQuery}
        style={{
          borderWidth: 1,
          borderRadius: 12,
          padding: 12,
        }}
      />

      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              updateMedication({
                medicationId: item.id,
                medicationName: item.name,
                genericName: item.genericName,
                type: item.type,
              })
            }
            style={{
              padding: 12,
              borderBottomWidth: 1,
            }}
          >
            <AppText>{item.name}</AppText>
            {item.genericName && (
              <AppText color="secondary">{item.genericName}</AppText>
            )}
          </Pressable>
        )}
      />
    </View>
  );
}
