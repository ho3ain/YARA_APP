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
import { useLogActivity } from "@/src/features/treatment/hooks/useActivities";
import { entryLogError } from "@/src/features/treatment/utils/planSubmitErrors";
import { toLatinDigits } from "@/src/utils/digits";

/**
 * Activity logging from a Today reminder.
 *
 * Phase 7 (UX-018): the silent `console.log` failure path is replaced by a
 * classified Persian banner with retry; entered values survive a failure, and
 * Persian-digit input is normalized before the number is built.
 */
export function ActivityEntryScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation();
  const route = useRoute<RouteProp<TodayStackParamList, "Today.ActivityEntry">>();
  const { occurrenceId, metadata, patientId, planId } = route.params;

  const [value, setValue] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);

  const { mutateAsync: logActivity, isPending } = useLogActivity();

  // If it's a completion task, we allow empty values and submit as null
  const isCompletionOnly = metadata?.metric_type === "completion";
  const isValid = isCompletionOnly || !!value;

  const handleSave = async () => {
    setSaveError(null);
    let numericValue: number | undefined;
    if (!isCompletionOnly) {
      const normalized = toLatinDigits(value).trim();
      if (!/^\d+(\.\d+)?$/.test(normalized)) {
        setSaveError("مقدار وارد شده معتبر نیست. فقط رقم وارد کنید.");
        return;
      }
      numericValue = Number(normalized);
    }

    try {
      await logActivity({
        occurrenceId,
        record: {
          activity_plan_id: planId,
          patient_id: patientId,
          value: numericValue,
          unit: isCompletionOnly ? undefined : metadata.unit,
        }
      });
      // P3-17 — confirmation tactile at the meaningful-completion boundary.
      celebrate("activitySaved");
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
          ثبت {metadata?.title || "فعالیت"}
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

        {!isCompletionOnly ? (
          <Input
            label={`مقدار ${metadata?.unit ? `(${metadata.unit})` : ""}`}
            placeholder="مقدار را وارد کنید..."
            value={value}
            onChangeText={setValue}
            keyboardType="numeric" returnKeyType="done"
            editable={!isPending}
          />
        ) : (
          <View style={styles.completionOnly}>
            <AppIcon name="CircleCheck" size={64} color={theme.colors.action.primary} />
            <AppText variant="bodyLg" weight="medium" style={styles.completionText}>آیا این فعالیت را انجام داده‌اید؟</AppText>
          </View>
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
    completionOnly: { alignItems: 'center', marginTop: theme.spacing.xxxl },
    completionText: { marginTop: theme.spacing.lg },
    footer: {
      padding: theme.spacing.lg,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.primary,
    },
  });
