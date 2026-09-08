import type { AppTheme } from "@/src/theme/types";
import { Button } from "@/src/components/ui/Button";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React, { useState } from "react";
import { View, StyleSheet, TextInput, Pressable, ScrollView, Alert } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useLogSymptom } from "@/src/features/treatment/hooks/useSymptoms";
import Slider from "@react-native-community/slider";

export function SymptomEntryScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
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
      if (__DEV__) {
        console.log("Failed to log symptoms", e);
      }
    }
  };

  const hasSymptoms = metadata?.symptoms && metadata.symptoms.length > 0;

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="بستن">
          <AppIcon name="X" size={24} color={theme.colors.text.primary} />
        </Pressable>
        <AppText variant="headingMd" weight="bold">{metadata?.title || "ثبت علائم"}</AppText>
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
              minimumTrackTintColor={theme.colors.action.primary}
              maximumTrackTintColor={theme.colors.border.secondary}
              thumbTintColor={theme.colors.action.primary}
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
          style={{ marginTop: theme.spacing.xs, marginBottom: theme.spacing.xxxl }}
        >
          {note.length} / 2000
        </AppText>
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: theme.colors.background.primary }]}>
        <Button
          title="ثبت و تکمیل"
          onPress={handleSave}
          disabled={isPending || !hasSymptoms}
          loading={isPending}
          fullWidth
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
    content: { padding: theme.spacing.lg, paddingBottom: 100 },
    symptomCard: {
      marginBottom: theme.spacing.xxl,
    },
    symptomHeader: {
      flexDirection: 'row-reverse',
      justifyContent: 'space-between',
      marginBottom: theme.spacing.sm,
    },
    sliderLabels: {
      flexDirection: 'row-reverse',
      justifyContent: 'space-between',
      marginTop: -8,
    },
    label: { marginBottom: theme.spacing.sm, textAlign: 'right' },
    input: {
      borderWidth: 1,
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      textAlign: 'right',
      minHeight: 120,
      fontFamily: 'IRANSansX',
    },
    footer: {
      position: 'absolute',
      bottom: 0, left: 0, right: 0,
      padding: theme.spacing.lg,
      borderTopWidth: 1,
      borderTopColor: 'rgba(0,0,0,0.05)'
    },
    saveBtn: {
      height: 56,
      borderRadius: theme.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    }
  });
