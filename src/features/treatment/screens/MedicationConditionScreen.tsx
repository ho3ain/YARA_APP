import React, { useEffect, useMemo, useState } from "react";
import { Keyboard, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { AnimatedSelectionCard } from "@/src/components/motion/AnimatedSelectionCard";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { SearchField } from "@/src/components/ui/SearchField";
import { Spinner } from "@/src/components/ui/Spinner";
import { useMedicationWizardStore } from "@/src/features/reminder/state/medicationWizardStore";
import type { WizardConditionState } from "@/src/features/reminder/types/medicationWizard.types";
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
  const { draft, setCondition, goToStep, editingLocalReminderId } = useMedicationWizardStore();
  const existing = draft.condition;
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => { const timer = setTimeout(() => setDebounced(query.trim()), 400); return () => clearTimeout(timer); }, [query]);
  const [selectedState, setSelectedState] = useState<WizardConditionState | null>(
    existing.state !== "PREFER_NOT_TO_SAY" || editingLocalReminderId ? existing.state : null,
  );
  const [selectedCondition, setSelectedCondition] = useState<MedicalCondition | null>(
    existing.state === "CATALOG" && existing.conditionId ? { condition_id: existing.conditionId, name: existing.conditionName ?? "علت انتخاب‌شده" } : null,
  );
  const [custom, setCustom] = useState(existing.state === "OTHER" ? existing.conditionCustom ?? "" : "");
  const medicationId = draft.medication?.isCustom ? undefined : draft.medication?.medicationId;
  const { data, isLoading, isError } = useCatalogMedicationIndications(medicationId);
  const valid = (selectedState === "CATALOG" && selectedCondition !== null) || selectedState === "PREFER_NOT_TO_SAY" || (selectedState === "OTHER" && custom.trim().length > 0);
  const advance = () => { Keyboard.dismiss(); goToStep(7); navigation.navigate(Routes.Reminder.MedicationReview); };
  const add = () => {
    if (!valid || !selectedState) return;
    setCondition({ state: selectedState, conditionId: selectedState === "CATALOG" ? selectedCondition?.condition_id : undefined,
      conditionName: selectedState === "CATALOG" ? selectedCondition?.name : undefined,
      conditionCustom: selectedState === "OTHER" ? custom.trim() : undefined });
    advance();
  };
  const select = (item: MedicalCondition) => {
    if (selectedState === "CATALOG" && selectedCondition?.condition_id === item.condition_id) { setSelectedState(null); setSelectedCondition(null); }
    else { setSelectedState("CATALOG"); setSelectedCondition(item); }
    Keyboard.dismiss();
  };
  const normalize = (text: string) => text.toLocaleLowerCase().replace(/ي/g, "ی").replace(/ك/g, "ک").trim();
  const results = (data ?? []).filter((item) => normalize(item.name).includes(normalize(debounced)));
  const ready = !medicationId || (!isLoading && !isError);
  const selectedVisible = selectedState === "CATALOG" && selectedCondition && !(ready && debounced === query.trim() && results.some((item) => item.condition_id === selectedCondition.condition_id));
  return <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
    <MedicationSelectionHeader title="علت مصرف دارو" onBack={() => navigation.goBack()} onSkip={advance} />
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <View style={styles.titleSection}>
        {draft.medication?.medicationName ? <AppText variant="captionMd" weight="medium" style={styles.medicationName}>{draft.medication.medicationName}</AppText> : null}
        <AppText variant="headingMd" weight="bold" style={styles.title}>این دارو را برای چه شرایطی مصرف می‌کنید؟</AppText>
      </View>
      <SearchField value={query} onChangeText={setQuery} placeholder="جستجوی بیماری یا شرایط..." inputSize="sm" autoCorrect={false} />
      <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel="علت مصرف">
        {selectedVisible ? <AnimatedSelectionCard title={selectedCondition.name} selected onPress={() => { setSelectedCondition(null); setSelectedState(null); }} /> : null}
        {medicationId && isLoading ? <Spinner /> : null}
        {medicationId && isError ? <AppText color="error" align="center">دریافت علت‌های مرتبط ممکن نشد. اتصال را بررسی کنید.</AppText> : null}
        {ready && debounced === query.trim() ? results.map((item) => <AnimatedSelectionCard key={item.condition_id} title={item.name} selected={selectedState === "CATALOG" && selectedCondition?.condition_id === item.condition_id} onPress={() => select(item)} />) : null}
        {ready && debounced === query.trim() && results.length === 0 ? <AppText color="secondary" align="center">{query.trim() ? "موردی یافت نشد." : "علت تأییدشده‌ای برای این دارو در کاتالوگ موجود نیست."}</AppText> : null}
        <AnimatedSelectionCard title="تمایلی به گفتن ندارم" selected={selectedState === "PREFER_NOT_TO_SAY"} onPress={() => { setSelectedState("PREFER_NOT_TO_SAY"); setSelectedCondition(null); Keyboard.dismiss(); }} />
        <AnimatedSelectionCard title="سایر" selected={selectedState === "OTHER"} onPress={() => { setSelectedState("OTHER"); setSelectedCondition(null); }} />
        {selectedState === "OTHER" ? <Input value={custom} onChangeText={setCustom} placeholder="علت مصرف را بنویسید" accessibilityLabel="علت مصرف دیگر" maxLength={255} inputStyle={styles.customInput} /> : null}
      </View>
    </ScrollView>
    <View style={styles.footer}><Button title="افزودن" onPress={add} disabled={!valid} fullWidth /></View>
  </Screen>;
}
function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    scroll: { flex: 1 },
    content: { paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.md, paddingBottom: theme.layout.footerClearance },
    titleSection: { marginTop: theme.spacing.lg, marginBottom: theme.spacing.xl, gap: theme.spacing.xs },
    medicationName: { color: theme.colors.text.tertiary, textAlign: "right" },
    title: { color: theme.colors.text.primary, textAlign: "right" },
    list: { gap: theme.spacing.md, marginTop: theme.spacing.lg },
    customInput: { textAlign: "right" },
    footer: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: theme.colors.background.primary, borderTopWidth: theme.borders.thin, borderTopColor: theme.colors.border.secondary, paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.md, paddingBottom: Platform.OS === "ios" ? theme.spacing.xl : theme.spacing.lg },
  });
}
