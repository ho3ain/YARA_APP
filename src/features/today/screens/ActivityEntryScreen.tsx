import React, { useState } from "react";
import { View, StyleSheet, TextInput, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useRoute } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Ionicons } from "@expo/vector-icons";
import { useLogActivity } from "@/src/features/treatment/hooks/useActivities";

export function ActivityEntryScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation();
  const route = useRoute<any>();
  const { occurrenceId, metadata, patientId, planId } = route.params;

  const [value, setValue] = useState("");

  const { mutateAsync: logActivity, isPending } = useLogActivity();

  const handleSave = async () => {
    if (!value) return;

    try {
      await logActivity({
        occurrenceId,
        record: {
          activity_plan_id: planId,
          patient_id: patientId,
          value: Number(value),
          unit: metadata.unit,
        }
      });
      navigation.goBack();
    } catch (e) {
      console.log("Failed to log activity", e);
    }
  };

  const isValid = !!value;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background.primary }]} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <Ionicons name="close" size={24} color={theme.colors.text.primary} />
        </Pressable>
        <AppText variant="titleMd" weight="bold">ثبت مقادیر {metadata?.title || "فعالیت"}</AppText>
        <View style={{ width: 32 }} />
      </View>

      <View style={styles.content}>
        <AppText variant="bodyMd" weight="bold" style={styles.label}>
          مقدار {metadata?.unit ? `(${metadata.unit})` : ""}
        </AppText>
        <TextInput
          style={[styles.input, { backgroundColor: theme.colors.background.secondary, color: theme.colors.text.primary, height: 48 }]}
          placeholder="مقدار را وارد کنید..."
          placeholderTextColor={theme.colors.text.tertiary}
          value={value}
          onChangeText={setValue}
          keyboardType="numeric"
        />
        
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
