import type { AppTheme } from "@/src/theme/types";
import { Button } from "@/src/components/ui/Button";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React, { useState } from "react";
import { View, StyleSheet, Pressable, ScrollView } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { Input } from "@/src/components/ui/Input";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { celebrate } from "@/src/lib/celebration";
import { useLogSymptom } from "@/src/features/treatment/hooks/useSymptoms";
import { entryLogError } from "@/src/features/treatment/utils/planSubmitErrors";
import { toPersianDigits } from "@/src/utils/digits";
import Slider from "@react-native-community/slider";

/** Contract-free note limit this screen has always enforced. */
const NOTE_MAX_LENGTH = 2000;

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
  const [noteError, setNoteError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const { mutateAsync: logSymptom, isPending } = useLogSymptom();

  const handleSave = async () => {
    setSaveError(null);
    if (note.length > NOTE_MAX_LENGTH) {
      // Inline, field-adjacent — never a dialog-only response.
      setNoteError(`یادداشت نمی‌تواند بیشتر از ${toPersianDigits(NOTE_MAX_LENGTH)} کاراکتر باشد`);
      return;
    }
    setNoteError(null);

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
      // P3-17 — confirmation tactile at the meaningful-completion boundary.
      celebrate("symptomSaved");
      navigation.goBack();
    } catch (e) {
      // Visible, classified Persian — never silent, never raw (UX-018).
      setSaveError(entryLogError(e));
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
        {saveError ? (
          <View style={styles.errorWrap}>
            <ErrorBanner
              message={saveError}
              actionLabel="تلاش دوباره"
              onAction={handleSave}
              onDismiss={() => setSaveError(null)}
            />
          </View>
        ) : null}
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

        <Input
          label="یادداشت (اختیاری)"
          placeholder="شرح حال یا توضیحات تکمیلی..."
          value={note}
          onChangeText={(text) => setNote(text.slice(0, NOTE_MAX_LENGTH + 100))}
          multiline
          editable={!isPending}
          error={noteError ?? undefined}
        />
        <AppText
          variant="captionSm"
          color={note.length > NOTE_MAX_LENGTH ? "error" : "tertiary"}
          align="left"
          style={styles.counter}
        >
          {`${toPersianDigits(note.length)} / ${toPersianDigits(NOTE_MAX_LENGTH)}`}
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
      borderBottomColor: theme.colors.border.secondary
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
    errorWrap: { marginBottom: theme.spacing.lg },
    counter: { marginTop: theme.spacing.xs, marginBottom: theme.spacing.xxxl },
    footer: {
      position: 'absolute',
      bottom: 0, left: 0, right: 0,
      padding: theme.spacing.lg,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary
    },
    saveBtn: {
      height: 56,
      borderRadius: theme.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    }
  });
