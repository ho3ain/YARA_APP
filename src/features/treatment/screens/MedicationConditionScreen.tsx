import { MedicationWizardProgress } from "@/src/features/reminder/components/medication/MedicationWizardProgress";
import React, { useMemo, useState, useLayoutEffect } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { AnimatedSelectionCard } from "@/src/components/motion/AnimatedSelectionCard";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Spinner } from "@/src/components/ui/Spinner";
import { useMedicationWizardStore } from "@/src/features/reminder/state/medicationWizardStore";
import type { MedicalCondition } from "@/src/lib/api/endpoints/medication";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { MedicationSelectionHeader } from "../components/MedicationSelectionHeader";
import { useCatalogMedicationIndications } from "../hooks/useMedications";

type Navigation = NativeStackNavigationProp<TreatmentStackParamList, typeof Routes.Treatment.MedicationCondition>;
export function MedicationConditionScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<Navigation>();

  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({ tabBarStyle: { display: "none" } });
    return () => {
      parent?.setOptions?.({ tabBarStyle: undefined });
    };
  }, [navigation]);
  const { draft, setCondition, goToStep, editingLocalReminderId } = useMedicationWizardStore();
  const [initialCondition] = useState(draft.condition);
  const [preferSelected, setPreferSelected] = useState(Boolean((editingLocalReminderId || draft.step === 7) && draft.condition.state === "PREFER_NOT_TO_SAY"));
  const condition = draft.condition;
  const medicationId = draft.medication?.isCustom ? undefined : draft.medication?.medicationId;
  const { data, isLoading, isError } = useCatalogMedicationIndications(medicationId);
  const results = data ?? [];
  const selected = condition.state === "CATALOG" && condition.conditionId ? condition.conditionId : null;
  const selectedElsewhere = selected && !results.some(item => item.condition_id === selected);
  const other = condition.state === "OTHER" && !!condition.conditionCustom?.trim();
  const preferActive = preferSelected && condition.state === "PREFER_NOT_TO_SAY";
  const valid = !!selected || other || preferActive;
  const advance = () => { goToStep(7); navigation.navigate(Routes.Reminder.MedicationReview); };
  const select = (item: MedicalCondition) => {
    setPreferSelected(false);
    setCondition(selected === item.condition_id ? { state: "PREFER_NOT_TO_SAY" } : { state: "CATALOG", conditionId: item.condition_id, conditionName: item.name });
  };
  return <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
    <MedicationSelectionHeader title="علت مصرف دارو" onBack={() => navigation.goBack()} onSkip={() => { setCondition(editingLocalReminderId ? initialCondition : { state: "PREFER_NOT_TO_SAY" }); advance(); }} />
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.imageSpace} testID="condition-image-slot" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
      <View style={styles.titleSection}>
        {draft.medication?.medicationName ? <AppText variant="captionMd" weight="medium" style={styles.medicationName}>{draft.medication.medicationName}</AppText> : null}
        <AppText variant="headingMd" weight="bold" style={styles.title}>این دارو را برای چه شرایطی مصرف می‌کنید؟</AppText>
      </View>
      <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel="علت مصرف">
        {selectedElsewhere ? <AnimatedSelectionCard compact title={condition.conditionName ?? "علت انتخاب‌شده"} selected onPress={() => { setCondition({ state: "PREFER_NOT_TO_SAY" }); setPreferSelected(false); }} /> : null}
        {other ? <AnimatedSelectionCard compact title={condition.conditionCustom!} selected onPress={() => { setCondition({ state: "PREFER_NOT_TO_SAY" }); setPreferSelected(false); }} /> : null}
        {medicationId && isLoading ? <Spinner /> : null}
        {medicationId && isError ? <AppText color="error" align="center">دریافت علت‌های مرتبط ممکن نشد. اتصال را بررسی کنید.</AppText> : null}
        {!isError && !isLoading ? results.map(item => <AnimatedSelectionCard compact key={item.condition_id} title={item.name} selected={selected === item.condition_id} onPress={() => select(item)} />) : null}
        {!isError && !isLoading && results.length === 0 ? <AppText color="secondary" align="center">علت تأییدشده‌ای برای این دارو در کاتالوگ موجود نیست.</AppText> : null}
        <AnimatedSelectionCard compact title="تمایلی به گفتن ندارم" selected={preferActive} onPress={() => { setPreferSelected(true); setCondition({ state: "PREFER_NOT_TO_SAY" }); }} />
        <AnimatedSelectionCard compact role="button" title="سایر" selected={false} onPress={() => navigation.navigate(Routes.Treatment.MedicationConditionSearch)} />
      </View>
    </ScrollView>
    <View style={styles.footer}><Button title="افزودن" onPress={advance} disabled={!valid} fullWidth /><MedicationWizardProgress step={6} /></View>
  </Screen>;
}
function createStyles(theme: AppTheme) { return StyleSheet.create({
  scroll: { flex: 1 }, content: { paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.md, paddingBottom: theme.layout.footerClearance },
  imageSpace: { height: theme.spacing["6xl"] }, titleSection: { marginTop: theme.spacing.lg, marginBottom: theme.spacing.xl, gap: theme.spacing.xs },
  medicationName: { color: theme.colors.text.tertiary, textAlign: "right" }, title: { color: theme.colors.text.primary, textAlign: "right" },
  list: { gap: theme.spacing.sm },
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
}); }
