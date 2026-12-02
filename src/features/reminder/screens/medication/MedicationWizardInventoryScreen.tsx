import { MedicationWizardProgress } from "@/src/features/reminder/components/medication/MedicationWizardProgress";
import { Screen } from "@/src/components/layout/Screen";
import { AnimatedSwitch } from "@/src/components/motion/AnimatedSwitch";
import { Collapse } from "@/src/components/motion/Collapse";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Routes } from "@/src/navigation";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo, useState, useLayoutEffect } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { MedicationDetailRow } from "../../components/medication/MedicationDetailRow";
import { MedicationQuantityDialog } from "../../components/medication/MedicationQuantityDialog";
import { initialRefillThreshold } from "../../engine/inventoryDefaults";
import { validateStep5 } from "../../engine/medicationWizardValidation";
import { getLocalMedicationManagement } from "../../local/localMedicationManagement";
import { useLocalMedicationReminderStore } from "../../local/localMedicationReminderStore";
import { useMedicationWizardStore } from "../../state/medicationWizardStore";

type NavigationProp = NativeStackNavigationProp<TreatmentStackParamList, typeof Routes.Reminder.Inventory>;
type QuantityKey = "currentQuantity" | "lowStockThreshold";

export function MedicationWizardInventoryScreen() {
  const navigation = useNavigation<NavigationProp>();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { draft, setInventory, goToStep, editingLocalReminderId } = useMedicationWizardStore();

  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({ tabBarStyle: { display: "none" } });
    return () => {
      parent?.setOptions?.({ tabBarStyle: undefined });
    };
  }, [navigation]);
  const localRecords = useLocalMedicationReminderStore((s) => s.records);
  const editingRecord = editingLocalReminderId ? localRecords.find((r) => r.localId === editingLocalReminderId) : undefined;
  const managedInventory = editingRecord ? getLocalMedicationManagement(editingRecord).inventory : null;
  const hasManagedInventory = Boolean(managedInventory);
  const [field, setField] = useState<QuantityKey | null>(null);
  const errors = validateStep5(draft);
  const label = field === "currentQuantity" ? "موجودی فعلی" : "هشدار زمانی که ماند";
  const unit = draft.medication?.unitLabel?.trim();
  const current = managedInventory?.remainingCount ?? draft.inventory.currentQuantity;
  const display = (value: number) => `${toPersianDigits(value)}${unit ? ` ${unit}` : ""}`;
  return <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
    <MedicationSelectionHeader title="موجودی دارو" onBack={() => navigation.goBack()} />
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View style={styles.titleSection}>
        {draft.medication?.medicationName ? <AppText variant="captionMd" weight="medium" style={styles.medicationName}>{draft.medication.medicationName}</AppText> : null}
        <AppText variant="headingMd" weight="bold" style={styles.title}>می‌خواهید برای تهیهٔ دوبارهٔ دارو به شما یادآوری شود؟</AppText>
      </View>
      <View style={styles.switchRow}>
        <AppText variant="bodyMd" weight="medium" style={styles.rowLabel}>یادآوری کم شدن موجودی</AppText>
        <AnimatedSwitch label="یادآوری کم شدن موجودی" value={draft.inventory.enabled} disabled={hasManagedInventory} onValueChange={(enabled) => setInventory({ ...draft.inventory, enabled })} />
      </View>
      <Collapse expanded={draft.inventory.enabled}>
        <View style={styles.fields}>
          <View style={styles.separator} />
          <MedicationDetailRow label="موجودی فعلی" value={display(current)} disabled={hasManagedInventory} onPress={() => setField("currentQuantity")} />
          <View style={styles.separator} />
          <MedicationDetailRow label="هشدار زمانی که ماند" value={display(draft.inventory.lowStockThreshold)} onPress={() => setField("lowStockThreshold")} />
          {hasManagedInventory ? <AppText variant="bodySm" color="secondary" align="right">موجودی این دارو از بخش «موجودی» در جزئیات دارو مدیریت می‌شود تا هر تغییر آن قابل ردیابی باشد؛ در این گام فقط حد هشدار قابل تغییر است.</AppText> : null}
        </View>
      </Collapse>
      {Object.entries(errors).map(([key, message]) => <AppText key={key} variant="bodySm" color="error" align="right">{message}</AppText>)}
    </ScrollView>
    <View style={styles.footer}><Button title="ادامه" disabled={Object.keys(errors).length > 0} fullWidth onPress={() => { goToStep(6); navigation.navigate(Routes.Treatment.MedicationCondition, {}); }} /><MedicationWizardProgress step={5} /></View>
    <MedicationQuantityDialog visible={field !== null} title={label} value={field ? draft.inventory[field] : 0} minimum={0} allowInput unit={unit} onClose={() => setField(null)} onConfirm={(value) => {
      if (field && !(field === "currentQuantity" && hasManagedInventory)) {
        if (field === "lowStockThreshold") {
          setInventory({ ...draft.inventory, lowStockThreshold: value, lowStockThresholdIsDefault: false, lowStockThresholdWasEdited: true });
        } else {
          setInventory({ ...draft.inventory, currentQuantity: value,
            ...(draft.inventory.lowStockThresholdIsDefault === true ? { lowStockThreshold: initialRefillThreshold(value) } : {}) });
        }
      }
      setField(null);
    }} />
  </Screen>;
}
function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    scroll: { flex: 1 },
    content: { paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.md, paddingBottom: theme.layout.footerClearance },
    titleSection: { marginTop: theme.spacing.lg, marginBottom: theme.spacing.xl, gap: theme.spacing.xs },
    medicationName: { color: theme.colors.text.tertiary, textAlign: "right" }, title: { color: theme.colors.text.primary, textAlign: "right" },
    switchRow: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.sm, minHeight: theme.spacing[64], paddingHorizontal: theme.spacing.xs },
    rowLabel: { flex: 1, textAlign: "right" },
    separator: { height: StyleSheet.hairlineWidth, backgroundColor: theme.colors.border.secondary, marginHorizontal: theme.spacing.md },
    fields: { gap: theme.spacing.xs },
    footer: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: theme.borders.thin,
      borderTopColor: theme.colors.border.secondary,
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
      paddingBottom: Platform.OS === "ios" ? theme.spacing.md : theme.spacing.sm,
    },
  });
}
