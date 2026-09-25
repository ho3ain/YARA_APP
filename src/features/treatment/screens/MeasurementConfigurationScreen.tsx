import type { AppTheme } from "@/src/theme/types";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { TreatmentStackParamList } from "@/src/navigation/types";

import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useState } from "react";
import { View, StyleSheet, Pressable, TextInput, ScrollView, Platform } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";

export function MeasurementConfigurationScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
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
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backButton} accessibilityRole="button" accessibilityLabel="بازگشت">
          <AppIcon name="ChevronLeft" size={24} color={theme.colors.text.primary} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="headingMd" weight="bold" style={styles.title}>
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
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({

    header: { height: 56, justifyContent: "center", alignItems: "flex-start", paddingHorizontal: theme.spacing.lg },
    backButton: { width: 44, height: 44, borderRadius: theme.radius.pill, alignItems: "center", justifyContent: "center" },
    content: { paddingHorizontal: theme.spacing.xxl, paddingTop: theme.spacing.lg, paddingBottom: theme.layout.footerClearance },
    title: { textAlign: "right", marginBottom: theme.spacing.xxxl },
    label: { textAlign: "right", marginBottom: theme.spacing.md },
    unitsRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.sm, marginBottom: theme.spacing.xxxl },
    unitChip: { paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.sm, borderRadius: theme.radius.lg, borderWidth: 1 },
    targetSection: {},
    input: { height: 48, borderRadius: theme.radius.md, paddingHorizontal: theme.spacing.lg, textAlign: "right" },
    compoundRow: { flexDirection: "row-reverse" },
    footer: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopWidth: 1, paddingHorizontal: theme.spacing.xxl, paddingTop: theme.spacing.lg, paddingBottom: Platform.OS === "ios" ? 32 : 24 },
    continueButton: { height: 56, borderRadius: theme.radius.lg, alignItems: "center", justifyContent: "center" },
  });
