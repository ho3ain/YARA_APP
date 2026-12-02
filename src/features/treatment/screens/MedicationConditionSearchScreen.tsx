import React, { useEffect, useState, useLayoutEffect } from "react";
import { ScrollView, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { AnimatedSelectionCard } from "@/src/components/motion/AnimatedSelectionCard";
import { SearchField } from "@/src/components/ui/SearchField";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Spinner } from "@/src/components/ui/Spinner";
import { useMedicationWizardStore } from "@/src/features/reminder/state/medicationWizardStore";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { Routes } from "@/src/navigation/routes";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { MedicationSelectionHeader } from "../components/MedicationSelectionHeader";
import { useMedicalConditions } from "../hooks/useMedications";

type Navigation = NativeStackNavigationProp<TreatmentStackParamList, typeof Routes.Treatment.MedicationConditionSearch>;
export function MedicationConditionSearchScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<Navigation>();

  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({ tabBarStyle: { display: "none" } });
    return () => {
      parent?.setOptions?.({ tabBarStyle: undefined });
    };
  }, [navigation]);

  const setCondition = useMedicationWizardStore(s => s.setCondition);
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => { const timer = setTimeout(() => setDebounced(query.trim()), 400); return () => clearTimeout(timer); }, [query]);
  const { data, isLoading, isError } = useMedicalConditions(debounced);
  const ready = !!query.trim() && query.trim() === debounced;
  return <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
    <MedicationSelectionHeader title="انتخاب علت مصرف" onBack={() => navigation.goBack()} />
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg, paddingBottom: theme.layout.footerClearance, gap: theme.spacing.lg }}>
      <SearchField value={query} onChangeText={setQuery} placeholder="جستجوی بیماری یا شرایط..." inputSize="sm" autoCorrect={false} maxLength={255} />
      {ready && isLoading ? <Spinner /> : null}
      {ready && isError ? <AppText color="error" align="center">دریافت نتایج ناموفق بود؛ اتصال را بررسی کنید.</AppText> : null}
      <View style={{ gap: theme.spacing.sm }}>
        {ready && !isLoading && !isError ? (data ?? []).map(item => <AnimatedSelectionCard compact role="button" key={item.condition_id} title={item.name} selected={false} onPress={() => { setCondition({ state: "CATALOG", conditionId: item.condition_id, conditionName: item.name }); navigation.goBack(); }} />) : null}
        {ready && !isLoading && !isError && !data?.length ? <AppText color="secondary" align="center">موردی یافت نشد.</AppText> : null}
      </View>
      {query.trim() ? <Button title="ثبت علت نوشته‌شده" variant="outline" onPress={() => { setCondition({ state: "OTHER", conditionCustom: query.trim() }); navigation.goBack(); }} /> : null}
    </ScrollView>
  </Screen>;
}
