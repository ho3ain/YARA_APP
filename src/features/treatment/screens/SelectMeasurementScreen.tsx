import React, { useMemo, useState } from "react";
import { Alert } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { CatalogSearchScreen } from "../components/CatalogSearchScreen";
import { useMeasurementCatalog } from "../hooks/useMeasurements";
import {
  catalogMatches,
  measurementCategoryIcon,
} from "../utils/catalogSearchPresentation";

export function SelectMeasurementScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();
  const [query, setQuery] = useState("");
  // Fetch the authoritative catalog once; search does not issue extra requests.
  const { data = [], isLoading, isError } = useMeasurementCatalog("");

  // Only show measurements that support reminders (filter out uncreatable items)
  const availableItems = useMemo(
    () => data.filter((item) => item.supports_reminder),
    [data],
  );

  const entries = useMemo(
    () =>
      availableItems
        .filter((item) =>
          catalogMatches(
            query,
            item.display_name,
            item.description,
            item.slug,
            ...(item.search_keywords ?? []),
          ),
        )
        .map((item) => ({
          id: item.id,
          name: item.display_name,
          subtitle: item.description,
          icon: measurementCategoryIcon(item.category),
        })),
    [availableItems, query],
  );

  const handleCustom = () => {
    const name = query.trim();
    navigation.navigate(Routes.Treatment.MeasurementRecipient, {
      isCustom: true,
      measurementDetails: {
        displayName: name || "اندازه‌گیری دلخواه",
        unitCode: "mg/dL",
        allowedUnitCodes: [
          "mg/dL",
          "mmHg",
          "bpm",
          "kg",
          "°C",
          "%",
          "mmol/L",
          "عدد",
          "بار",
        ],
        valueType: "single",
        isCustom: true,
      },
    });
  };

  return (
    <CatalogSearchScreen
      title="انتخاب شاخص سلامت"
      placeholder="نام شاخص سلامت را جست‌وجو کنید"
      query={query}
      onQuery={setQuery}
      onBack={() => navigation.goBack()}
      entries={entries}
      isLoading={isLoading}
      isError={isError}
      topCustomLabel="افزودن اندازه‌گیری با نام دلخواه"
      onCustom={handleCustom}
      onSelect={(id) => {
        const item = availableItems.find((definition) => definition.id === id);
        if (!item?.supports_reminder) return;
        if (
          !item.default_unit_code ||
          !Array.isArray(item.allowed_unit_codes) ||
          !item.allowed_unit_codes.includes(item.default_unit_code)
        ) {
          Alert.alert(
            "واحد نامعتبر",
            "واحد پیش‌فرض این شاخص در کاتالوگ معتبر نیست. لطفاً بعداً دوباره تلاش کنید.",
          );
          return;
        }
        if (!item.supports_goal) {
          navigation.navigate(Routes.Treatment.MeasurementRecipient, {
            measurementDetails: {
              definitionId: item.id,
              displayName: item.display_name,
              valueType: item.value_type,
              unitCode: item.default_unit_code,
              allowedUnitCodes: item.allowed_unit_codes,
            },
          });
          return;
        }
        navigation.navigate(Routes.Treatment.MeasurementConfiguration, {
          definitionId: item.id,
          displayName: item.display_name,
          valueType: item.value_type,
          defaultUnitCode: item.default_unit_code,
          allowedUnitCodes: item.allowed_unit_codes,
          supportsGoal: item.supports_goal,
        });
      }}
    />
  );
}
