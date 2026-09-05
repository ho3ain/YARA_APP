import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { TreatmentStackParamList } from "@/src/navigation/types";

import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useState } from "react";
import { View, StyleSheet, Pressable, TextInput, ScrollView, Platform, StatusBar } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";

export function MeasurementConfigurationScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();
  const route = useRoute<any>();
  const {
    definitionId,
    displayName,
    valueType,
    defaultUnitCode,
    allowedUnitCodes,
    supportsGoal,
  } = route.params;

  const [unit, setUnit] = useState(defaultUnitCode);
  const [targetMin, setTargetMin] = useState("");
  const [targetMax, setTargetMax] = useState("");
  const [targetValue, setTargetValue] = useState("");

  const handleContinue = () => {
    let targetConfig = undefined;
    if (supportsGoal) {
      if (valueType === "compound" && (targetMin || targetMax)) {
        targetConfig = { min: targetMin, max: targetMax };
      } else if (valueType === "single" && targetValue) {
        targetConfig = { value: targetValue };
      }
    }

    navigation.navigate(Routes.Treatment.MeasurementRecipient, {
      measurementDetails: {
        definitionId,
        displayName,
        valueType,
        unitCode: unit,
        targetConfig,
      }
    });
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.colors.background.primary }]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={theme.colors.text.primary} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="titleMd" weight="bold" style={styles.title}>
          پیکربندی {displayName}
        </AppText>
        
        <AppText variant="bodyMd" weight="medium" style={styles.label}>واحد اندازه‌گیری</AppText>
        <View style={styles.unitsRow}>
          {allowedUnitCodes.map((u: string) => (
            <Pressable
              key={u}
              style={[
                styles.unitChip,
                { borderColor: theme.colors.border.secondary },
                unit === u && { backgroundColor: theme.colors.action.primary, borderColor: theme.colors.action.primary }
              ]}
              onPress={() => setUnit(u)}
            >
              <AppText variant="bodySm" color={unit === u ? "inverse" : "primary"}>{u}</AppText>
            </Pressable>
          ))}
        </View>

        {supportsGoal && (
          <View style={styles.targetSection}>
            <AppText variant="bodyMd" weight="medium" style={styles.label}>مقدار هدف (اختیاری)</AppText>
            {valueType === "compound" ? (
              <View style={styles.compoundRow}>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.colors.background.secondary, color: theme.colors.text.primary, flex: 1 }]}
                  placeholder="کمینه"
                  placeholderTextColor={theme.colors.text.tertiary}
                  value={targetMin}
                  onChangeText={setTargetMin}
                  keyboardType="numeric"
                />
                <View style={{ width: 16 }} />
                <TextInput
                  style={[styles.input, { backgroundColor: theme.colors.background.secondary, color: theme.colors.text.primary, flex: 1 }]}
                  placeholder="بیشینه"
                  placeholderTextColor={theme.colors.text.tertiary}
                  value={targetMax}
                  onChangeText={setTargetMax}
                  keyboardType="numeric"
                />
              </View>
            ) : (
              <TextInput
                style={[styles.input, { backgroundColor: theme.colors.background.secondary, color: theme.colors.text.primary }]}
                placeholder="مقدار هدف..."
                placeholderTextColor={theme.colors.text.tertiary}
                value={targetValue}
                onChangeText={setTargetValue}
                keyboardType="numeric"
              />
            )}
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: theme.colors.background.primary, borderTopColor: theme.colors.border.secondary }]}>
        <Pressable onPress={handleContinue} style={[styles.continueButton, { backgroundColor: theme.colors.action.primary }]}>
          <AppText variant="bodyMd" weight="bold" color="inverse">ادامه</AppText>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: { height: 56, justifyContent: "center", alignItems: "flex-start", paddingHorizontal: 16 },
  backButton: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 132 },
  title: { textAlign: "right", marginBottom: 32 },
  label: { textAlign: "right", marginBottom: 12 },
  unitsRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8, marginBottom: 32 },
  unitChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16, borderWidth: 1 },
  targetSection: {},
  input: { height: 48, borderRadius: 12, paddingHorizontal: 16, textAlign: "right" },
  compoundRow: { flexDirection: "row-reverse" },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopWidth: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: Platform.OS === "ios" ? 32 : 24 },
  continueButton: { height: 56, borderRadius: 16, alignItems: "center", justifyContent: "center" },
});
