import React, { useState } from "react";
import { View, StyleSheet, TextInput, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useRoute } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Ionicons } from "@expo/vector-icons";
import { useLogMeasurement } from "@/src/features/treatment/hooks/useMeasurements";

export function MeasurementEntryScreen() {
  const theme = useAppTheme();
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
      console.log("Failed to log measurement", e);
    }
  };

  const isCompound = metadata?.value_type === "compound";
  const isValid = isCompound ? (systolic && diastolic) : singleValue;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background.primary }]} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <Ionicons name="close" size={24} color={theme.colors.text.primary} />
        </Pressable>
        <AppText variant="titleMd" weight="bold">ثبت مقادیر {metadata?.title || "اندازه‌گیری"}</AppText>
        <View style={{ width: 32 }} />
      </View>

      <View style={styles.content}>
        {isCompound ? (
          <>
            <AppText variant="bodyMd" weight="bold" style={styles.label}>سیستولیک (بالا)</AppText>
            <TextInput
              style={[styles.input, { backgroundColor: theme.colors.background.secondary, color: theme.colors.text.primary, height: 48, marginBottom: 16 }]}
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

        <Pressable 
          style={[styles.saveBtn, { backgroundColor: isValid ? theme.colors.action.primary : theme.colors.action.primaryDisabled }]} 
          disabled={!isValid || isPending}
          onPress={handleSave}
        >
          {isPending ? (
            <ActivityIndicator color={theme.colors.text.inverse} />
          ) : (
            <AppText variant="bodyMd" weight="bold" color="inverse">ثبت و تکمیل</AppText>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)'
  },
  iconBtn: { padding: 4 },
  content: { padding: 16, flex: 1 },
  label: { marginBottom: 8, textAlign: 'right' },
  input: {
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: 12,
    padding: 12,
    textAlign: 'right',
  },
  saveBtn: {
    height: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  }
});
