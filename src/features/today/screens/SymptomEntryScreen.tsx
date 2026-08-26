import React, { useState } from "react";
import { View, StyleSheet, TextInput, Pressable, ActivityIndicator, ScrollView, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useRoute } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Ionicons } from "@expo/vector-icons";
import { useLogSymptom } from "@/src/features/treatment/hooks/useSymptoms";
import Slider from "@react-native-community/slider";

export function SymptomEntryScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation();
  const route = useRoute<any>();
  const { occurrenceId, metadata, patientId, planId } = route.params;

  // Track severities mapped by symptom id
  const [severities, setSeverities] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    if (metadata?.symptoms) {
      metadata.symptoms.forEach((s: any) => initial[s.id] = 5); // Default to middle 5
    }
    return initial;
  });

  const [note, setNote] = useState("");

  const { mutateAsync: logSymptom, isPending } = useLogSymptom();

  const handleSave = async () => {
    if (note.length > 2000) {
      Alert.alert("خطا", "یادداشت نمی‌تواند بیشتر از 2000 کاراکتر باشد");
      return;
    }

    const items = Object.entries(severities).map(([symptom_id, severity]) => ({
      symptom_id,
      severity
    }));

    try {
      await logSymptom({
        occurrenceId,
        record: {
          plan_id: planId,
          patient_id: patientId,
          note: note.trim() || undefined,
          items
        }
      });
      navigation.goBack();
    } catch (e) {
      console.log("Failed to log symptoms", e);
    }
  };

  const hasSymptoms = metadata?.symptoms && metadata.symptoms.length > 0;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background.primary }]} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <Ionicons name="close" size={24} color={theme.colors.text.primary} />
        </Pressable>
        <AppText variant="titleMd" weight="bold">{metadata?.title || "ثبت علائم"}</AppText>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {hasSymptoms && metadata.symptoms.map((symptom: any) => (
          <View key={symptom.id} style={styles.symptomCard}>
            <View style={styles.symptomHeader}>
              <AppText variant="bodyMd" weight="bold">{symptom.name}</AppText>
              <AppText variant="bodyMd" color="primary">{severities[symptom.id]}</AppText>
            </View>
            <Slider
              style={{ width: '100%', height: 40 }}
              minimumValue={0}
              maximumValue={10}
              step={1}
              value={severities[symptom.id]}
              onValueChange={(val) => setSeverities(prev => ({ ...prev, [symptom.id]: val }))}
              minimumTrackTintColor={theme.colors.primary}
              maximumTrackTintColor={theme.colors.border.secondary}
              thumbTintColor={theme.colors.primary}
            />
            <View style={styles.sliderLabels}>
              <AppText variant="captionSm" color="tertiary">شدید (۱۰)</AppText>
              <AppText variant="captionSm" color="tertiary">خفیف (۰)</AppText>
            </View>
          </View>
        ))}

        <AppText variant="bodyMd" weight="bold" style={styles.label}>یادداشت (اختیاری)</AppText>
        <TextInput
          style={[
            styles.input, 
            { 
              backgroundColor: theme.colors.background.secondary,
              color: theme.colors.text.primary,
              borderColor: note.length > 2000 ? theme.colors.status?.error : theme.colors.border.secondary
            }
          ]}
          multiline
          textAlignVertical="top"
          placeholder="شرح حال یا توضیحات تکمیلی..."
          placeholderTextColor={theme.colors.text.tertiary}
          value={note}
          onChangeText={setNote}
        />
        <AppText 
          variant="captionSm" 
          color={note.length > 2000 ? "error" : "tertiary"} 
          align="left"
          style={{ marginTop: 4, marginBottom: 32 }}
        >
          {note.length} / 2000
        </AppText>
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: theme.colors.background.primary }]}>
        <Pressable 
          style={[styles.saveBtn, { backgroundColor: theme.colors.action.primary }]} 
          disabled={isPending || !hasSymptoms}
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
  content: { padding: 16, paddingBottom: 100 },
  symptomCard: {
    marginBottom: 24,
  },
  symptomHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sliderLabels: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    marginTop: -8,
  },
  label: { marginBottom: 8, textAlign: 'right' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    textAlign: 'right',
    minHeight: 120,
    fontFamily: 'IRANSansX',
  },
  footer: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)'
  },
  saveBtn: {
    height: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  }
});
