import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo } from "react";
import { StyleSheet, Switch, TextInput, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { fontWeights } from "@/src/constants/typography";
import { Routes } from "@/src/navigation";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { getLocalMedicationManagement } from "../../local/localMedicationManagement";
import { useLocalMedicationReminderStore } from "../../local/localMedicationReminderStore";
import { validateStep5 } from "../../engine/medicationWizardValidation";
import { ReminderScreenLayout } from "../../forms/ui/layout/ReminderScreenLayout";
import { useMedicationWizardStore } from "../../state/medicationWizardStore";

type NavigationProp = NativeStackNavigationProp<
  TreatmentStackParamList,
  typeof Routes.Reminder.Inventory
>;

/**
 * Step 5 — "یادآوری کم شدن موجودی" (low-stock reminder).
 * Toggle + current quantity + threshold, both >= 0, persisted through the
 * existing medication inventory model at submit time.
 */
export function MedicationWizardInventoryScreen() {
  const navigation = useNavigation<NavigationProp>();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const { draft, setInventory, goToStep, editingLocalReminderId } =
    useMedicationWizardStore();
  const localRecords = useLocalMedicationReminderStore((s) => s.records);
  // When an already-managed medication is being edited, its counted stock
  // lives in the inventory ledger. This step must not overwrite it with the
  // creation quantity — only the focused inventory editor changes stock,
  // as a traceable event.
  const editingRecord = editingLocalReminderId
    ? localRecords.find((r) => r.localId === editingLocalReminderId)
    : undefined;
  const hasManagedInventory = editingRecord
    ? Boolean(getLocalMedicationManagement(editingRecord).inventory)
    : false;

  const errors = validateStep5(draft);
  const unit = draft.medication?.unitLabel ?? "";

  const setNumeric = (
    key: "currentQuantity" | "lowStockThreshold",
    raw: string,
  ) => {
    const cleaned = raw.replace(/[^\d]/g, "");
    setInventory({
      ...draft.inventory,
      [key]: cleaned === "" ? 0 : Number(cleaned),
    });
  };

  const handleContinue = () => {
    goToStep(6);
    navigation.navigate(Routes.Treatment.MedicationCondition, {});
  };

  return (
    <ReminderScreenLayout
      onBack={() => navigation.goBack()}
      onSubmit={handleContinue}
      submitLabel="ادامه"
      submitDisabled={Object.keys(errors).length > 0}
    >
      <View style={styles.header}>
        <AppText variant="headingMd">
          موجودی دارو
        </AppText>
        <AppText variant="bodyMd" color="secondary">
          می‌خواهید وقتی دارو کم می‌شود، هشدار بگیرید؟
        </AppText>
      </View>

      <View style={styles.container}>
        <View style={styles.toggleRow}>
          <AppText variant="bodyMd">
            یادآوری کم شدن موجودی
          </AppText>
          <Switch
            value={draft.inventory.enabled}
            disabled={hasManagedInventory}
            onValueChange={(enabled) =>
              setInventory({ ...draft.inventory, enabled })
            }
            trackColor={{
              false: theme.colors.background.disabled,
              true: theme.colors.action.primarySoft,
            }}
            thumbColor={
              draft.inventory.enabled
                ? theme.colors.action.primary
                : theme.colors.text.tertiary
            }
          />
        </View>

        {draft.inventory.enabled && (
          <View style={styles.fields}>
            <View style={styles.fieldRow}>
              <AppText variant="bodyMd">موجودی فعلی</AppText>
              <TextInput
                style={[
                  styles.numInput,
                  {
                    color: theme.colors.text.primary,
                    borderColor: theme.colors.border.primary,
                    backgroundColor: theme.colors.background.surface,
                  },
                ]}
                value={
                  draft.inventory.currentQuantity
                    ? String(draft.inventory.currentQuantity)
                    : "0"
                }
                onChangeText={(v) => setNumeric("currentQuantity", v)}
                keyboardType="number-pad"
                editable={!hasManagedInventory}
              />
            </View>
            <AppText variant="bodySm" color="secondary">
              {unit ? `مقدار فعلی شما (${unit})` : "مقدار فعلی شما"}
            </AppText>

            <View style={styles.fieldRow}>
              <AppText variant="bodyMd">هشدار زمانی که ماند:</AppText>
              <TextInput
                style={[
                  styles.numInput,
                  {
                    color: theme.colors.text.primary,
                    borderColor: theme.colors.border.primary,
                    backgroundColor: theme.colors.background.surface,
                  },
                ]}
                value={
                  draft.inventory.lowStockThreshold
                    ? String(draft.inventory.lowStockThreshold)
                    : "0"
                }
                onChangeText={(v) => setNumeric("lowStockThreshold", v)}
                keyboardType="number-pad"
              />
            </View>
            <AppText variant="bodySm" color="tertiary">
              هر دو عدد باید صفر یا بزرگ‌تر باشند
            </AppText>
            {hasManagedInventory ? (
              <AppText variant="bodySm" color="secondary">
                موجودی این دارو از بخش «موجودی» در جزئیات دارو مدیریت می‌شود
                تا هر تغییر آن قابل ردیابی باشد؛ در این گام فقط حد هشدار
                قابل تغییر است.
              </AppText>
            ) : null}
          </View>
        )}

        {Object.entries(errors).map(([key, msg]) => (
          <AppText key={key} color="error" variant="bodySm">
            {msg}
          </AppText>
        ))}
      </View>
    </ReminderScreenLayout>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.md,
    },
    container: {
      gap: theme.spacing.md,
    },
    toggleRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
    },
    fields: {
      gap: theme.spacing.sm,
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
    },
    fieldRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    numInput: {
      width: 110,
      height: 44,
      borderWidth: 1,
      borderRadius: theme.radius.md,
      textAlign: "center",
      fontSize: theme.typography.body.md.fontSize,
      fontFamily: theme.typography.fontFamily.persian,
      fontWeight: fontWeights.semibold,
      paddingVertical: 0,
    },
  });
