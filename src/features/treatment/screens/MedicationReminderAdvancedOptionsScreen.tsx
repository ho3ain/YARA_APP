import { useRoute } from "@react-navigation/native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React from "react";
import { SafeAreaView, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type RouteProp = NativeStackScreenProps<
  TreatmentStackParamList,
  "MedicationReminderAdvancedOptions"
>["route"];

export default function MedicationReminderAdvancedOptionsScreen() {
  const theme = useAppTheme();
  const route = useRoute<RouteProp>();

  return (
    <SafeAreaView
      style={[
        styles.container,
        { backgroundColor: theme.colors.background.primary },
      ]}
    >
      <View style={styles.content}>
        <AppText variant="titleMd" weight="bold">
          Advanced Options Placeholder
        </AppText>
        <AppText variant="bodyMd">
          frequency: {route.params.reminderFrequency}
        </AppText>
        <AppText variant="bodyMd">
          medication: {route.params.medicationName}
        </AppText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 24, gap: 12 },
});
