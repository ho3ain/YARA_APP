import React, { useMemo, useState } from "react";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { CatalogSearchScreen } from "../components/CatalogSearchScreen";
import { useMeasurementCatalog } from "../hooks/useMeasurements";
import { catalogMatches, measurementCategoryIcon } from "../utils/catalogSearchPresentation";

export function SelectMeasurementScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();
  const [query, setQuery] = useState("");
  // Fetch the authoritative catalog once; search does not issue extra requests.
  const { data = [], isLoading, isError } = useMeasurementCatalog("");
  const entries = useMemo(() => data.filter(item => catalogMatches(query, item.display_name, item.description, item.slug, ...(item.search_keywords ?? []))).map(item => ({ id: item.id, name: item.display_name, subtitle: item.description, icon: measurementCategoryIcon(item.category), disabled: !item.supports_reminder })), [data, query]);
  return <CatalogSearchScreen title="انتخاب شاخص سلامت" placeholder="نام شاخص سلامت را جست‌وجو کنید" query={query} onQuery={setQuery} onBack={() => navigation.goBack()} entries={entries} isLoading={isLoading} isError={isError} unavailableCustom onSelect={id => {
    const item = data.find(definition => definition.id === id);
    if (!item?.supports_reminder) return;
    navigation.navigate(Routes.Treatment.MeasurementConfiguration, { definitionId: item.id, displayName: item.display_name, valueType: item.value_type, defaultUnitCode: item.default_unit_code, allowedUnitCodes: item.allowed_unit_codes, supportsGoal: item.supports_goal });
  }} />;
}
