import type { AppTheme } from "@/src/theme/types";
import { Button } from "@/src/components/ui/Button";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React, { useState } from "react";
import { View, StyleSheet, Pressable, ScrollView } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import type { TodayStackParamList } from "@/src/navigation/types";
import { AppText } from "@/src/components/ui/AppText";
import { Input } from "@/src/components/ui/Input";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { celebrate } from "@/src/lib/celebration";
import { useLogMeasurement } from "@/src/features/treatment/hooks/useMeasurements";
import { entryLogError } from "@/src/features/treatment/utils/planSubmitErrors";
import { toLatinDigits } from "@/src/utils/digits";

/**
 * Measurement logging from a Today reminder.
 *
 * Phase 7 (UX-018): a failed log used to die in a dev-only console.log — the
 * button stopped spinning and nothing told the user what happened. Now the
 * failure is a classified Persian banner with a retry action, every entered
 * value stays on screen, and Persian-digit input is normalized before the
 * number is built (the backend contract is Latin digits).
 */
export function MeasurementEntryScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation();
  const route = useRoute<RouteProp<TodayStackParamList, "Today.MeasurementEntry">>();
  const { occurrenceId, metadata, patientId } = route.params;

  // Single
  const [singleValue, setSingleValue] = useState("");
  // Compound
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);

  const { mutateAsync: logMeasurement, isPending } = useLogMeasurement();

  const isCompound = metadata?.value_type === "compound";
  const isValid = isCompound ? (systolic && diastolic) : singleValue;

  const parseNumber = (raw: string): number | null => {
    const normalized = toLatinDigits(raw).trim();
    if (!normalized || !/^\d+(\.\d+)?$/.test(normalized)) return null;
    return Number(normalized);
  };

  const handleSave = async () => {
    setSaveError(null);
    let components: { component_key: string; value: number }[] = [];
    if (isCompound) {
      const sys = parseNumber(systolic);
      const dia = parseNumber(diastolic);
      if (sys === null || dia === null) {
        setSaveError("مقدار وارد شده معتبر نیست. فقط رقم وارد کنید.");
        return;
      }
      components = [
        { component_key: "systolic", value: sys },
        { component_key: "diastolic", value: dia },
      ];
    } else {
      const value = parseNumber(singleValue);
      if (value === null) {
        setSaveError("مقدار وارد شده معتبر نیست. فقط رقم وارد کنید.");
        return;
      }
      components = [{ component_key: "value", value }];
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
      // Offline path: the hook queues the record and resolves — returning to
      // Today (queued banner + completed row) is the truthful feedback.
      // P3-17 — confirmation tactile at the meaningful-completion boundary.
      celebrate("measurementSaved");
      navigation.goBack();
    } catch (e) {
      // Visible, classified Persian — never silent, never raw (UX-018).
      setSaveError(entryLogError(e));
    }
  };

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <View style={styles.header}>
        <AppText variant="headingMd" weight="bold" style={styles.headerTitle}>
          ثبت مقادیر {metadata?.title || "اندازه‌گیری"}
        </AppText>
        <Pressable onPress={() => navigation.goBack()} hitSlop={8} accessibilityRole="button" accessibilityLabel="بستن" style={styles.iconBtn}>
          <AppIcon name="X" size={24} color={theme.colors.text.primary} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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

        {isCompound ? (
          <>
            <Input
              label="سیستولیک (بالا)"
              placeholder="مثال: 120"
              value={systolic}
              onChangeText={setSystolic}
              keyboardType="numeric" returnKeyType="done"
              editable={!isPending}
            />
            <View style={styles.gap} />
            <Input
              label="دیاستولیک (پایین)"
              placeholder="مثال: 80"
              value={diastolic}
              onChangeText={setDiastolic}
              keyboardType="numeric" returnKeyType="done"
              editable={!isPending}
            />
          </>
        ) : (
          <Input
            label={`مقدار ${metadata?.unit_code ? `(${metadata.unit_code})` : ""}`}
            placeholder="مقدار را وارد کنید..."
            value={singleValue}
            onChangeText={setSingleValue}
            keyboardType="numeric" returnKeyType="done"
            editable={!isPending}
          />
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="ثبت و تکمیل"
          onPress={handleSave}
          disabled={!isValid || isPending}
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
      borderBottomColor: theme.colors.border.secondary,
    },
    headerTitle: { flex: 1, textAlign: 'right', marginEnd: theme.spacing.sm },
    iconBtn: { padding: theme.spacing.xs },
    content: { padding: theme.spacing.lg, flexGrow: 1 },
    errorWrap: { marginBottom: theme.spacing.lg },
    gap: { height: theme.spacing.lg },
    footer: {
      padding: theme.spacing.lg,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.primary,
    },
  });
