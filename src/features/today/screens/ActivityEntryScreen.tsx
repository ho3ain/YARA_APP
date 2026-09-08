import type { AppTheme } from "@/src/theme/types";
import { Button } from "@/src/components/ui/Button";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React, { useState } from "react";
import { View, StyleSheet, TextInput, Pressable } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useLogActivity } from "@/src/features/treatment/hooks/useActivities";

export function ActivityEntryScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation();
  const route = useRoute<any>();
  const { occurrenceId, metadata, patientId, planId } = route.params;

  const [value, setValue] = useState("");

  const { mutateAsync: logActivity, isPending } = useLogActivity();

  const handleSave = async () => {
    // If it's a completion task, we allow empty values and submit as null
    const isCompletionOnly = metadata.metric_type === "completion";
    if (!isCompletionOnly && !value) return;

    try {
      await logActivity({
        occurrenceId,
        record: {
          activity_plan_id: planId,
          patient_id: patientId,
          value: isCompletionOnly ? undefined : Number(value),
          unit: isCompletionOnly ? undefined : metadata.unit,
        }
      });
      navigation.goBack();
    } catch (e) {
      if (__DEV__) {
        console.log("Failed to log activity", e);
      }
    }
  };

  const isCompletionOnly = metadata?.metric_type === "completion";
  const isValid = isCompletionOnly || !!value;

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="بستن">
          <AppIcon name="X" size={24} color={theme.colors.text.primary} />
        </Pressable>
        <AppText variant="headingMd" weight="bold">ثبت {metadata?.title || "فعالیت"}</AppText>
        <View style={{ width: 32 }} />
      </View>

      <View style={styles.content}>
        {!isCompletionOnly ? (
          <>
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
          </>
        ) : (
          <View style={{ alignItems: 'center', marginTop: theme.spacing.xxxl }}>
            <AppIcon name="CircleCheck" size={64} color={theme.colors.action.primary} />
            <AppText variant="bodyLg" weight="medium" style={{ marginTop: theme.spacing.lg }}>آیا این فعالیت را انجام داده‌اید؟</AppText>
          </View>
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
    saveBtn: { marginBottom: theme.spacing.lg }
  });
