import type { AppTheme } from "@/src/theme/types";
import { Button } from "@/src/components/ui/Button";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React, { useState } from "react";
import { View, StyleSheet, TextInput, Pressable } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useLogMeasurement } from "@/src/features/treatment/hooks/useMeasurements";

export function MeasurementEntryScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation();
  const route = useRoute<any>();
  const { occurrenceId, metadata, patientId } = route.params;

  // Single
  const [singleValue, setSingleValue] = useState("");
  // Compound
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");

  const { mutateAsync: logMeasurement, isPending } = useLogMeasurement();

  const handleSave = async () => {
    let components = [];
    if (metadata.value_type === "compound") {
      if (!systolic || !diastolic) return;
      components = [
        { component_key: "systolic", value: Number(systolic) },
        { component_key: "diastolic", value: Number(diastolic) }
      ];
    } else {
      if (!singleValue) return;
      components = [{ component_key: "value", value: Number(singleValue) }];
    }

    try {
      await logMeasurement({
        occurrenceId,
        patientId,
        record: {
          measurement_definition_id: metadata.definition_id,
          source: "REMINDER_CONFIRMED",
          entered_unit_code: metadata.unit_code || "unit",
          components,
        }
      });
      navigation.goBack();
    } catch (e) {
      if (__DEV__) {
        console.log("Failed to log measurement", e);
      }
    }
  };

  const isCompound = metadata?.value_type === "compound";
  const isValid = isCompound ? (systolic && diastolic) : singleValue;

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="بستن">
          <AppIcon name="X" size={24} color={theme.colors.text.primary} />
        </Pressable>
        <AppText variant="headingMd" weight="bold">ثبت مقادیر {metadata?.title || "اندازه‌گیری"}</AppText>
        <View style={{ width: 32 }} />
      </View>

      <View style={styles.content}>
        {isCompound ? (
          <>
            <AppText variant="bodyMd" weight="bold" style={styles.label}>سیستولیک (بالا)</AppText>
            <TextInput
              style={[styles.input, { backgroundColor: theme.colors.background.secondary, color: theme.colors.text.primary, height: 48, marginBottom: theme.spacing.lg }]}
              placeholder="مثال: 120"
              placeholderTextColor={theme.colors.text.tertiary}
              value={systolic}
              onChangeText={setSystolic}
              keyboardType="numeric"
            />
            <AppText variant="bodyMd" weight="bold" style={styles.label}>دیاستولیک (پایین)</AppText>
            <TextInput
              style={[styles.input, { backgroundColor: theme.colors.background.secondary, color: theme.colors.text.primary, height: 48 }]}
              placeholder="مثال: 80"
              placeholderTextColor={theme.colors.text.tertiary}
              value={diastolic}
              onChangeText={setDiastolic}
              keyboardType="numeric"
            />
          </>
        ) : (
          <>
            <AppText variant="bodyMd" weight="bold" style={styles.label}>مقدار {metadata?.unit_code ? `(${metadata.unit_code})` : ""}</AppText>
            <TextInput
              style={[styles.input, { backgroundColor: theme.colors.background.secondary, color: theme.colors.text.primary, height: 48 }]}
              placeholder="مقدار را وارد کنید..."
              placeholderTextColor={theme.colors.text.tertiary}
              value={singleValue}
              onChangeText={setSingleValue}
              keyboardType="numeric"
            />
          </>
        )}
        
        <View style={{ flex: 1 }} />

        <Button
          title="ثبت و تکمیل"
          onPress={handleSave}
          disabled={!isValid || isPending}
          loading={isPending}
          fullWidth
          style={styles.saveBtn}
        />
      </View>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row-reverse',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: theme.spacing.lg,
      borderBottomWidth: 1,
      borderBottomColor: 'rgba(0,0,0,0.05)'
    },
    iconBtn: { padding: theme.spacing.xs },
    content: { padding: theme.spacing.lg, flex: 1 },
    label: { marginBottom: theme.spacing.sm, textAlign: 'right' },
    input: {
      borderWidth: 1,
      borderColor: 'transparent',
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      textAlign: 'right',
    },
    saveBtn: {
      height: 56,
      borderRadius: theme.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: theme.spacing.lg,
    }
  });
