import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Alert } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { CatalogSearchScreen } from "../components/CatalogSearchScreen";
import { COMPREHENSIVE_MEASUREMENT_UNITS } from "../components/MeasurementUnitPickerSheet";
import { useMeasurementCatalog } from "../hooks/useMeasurements";
import { useCustomMeasurementStore } from "../state/customMeasurementStore";
import {
  catalogMatches,
  measurementCategoryIcon,
} from "../utils/catalogSearchPresentation";

export function SelectMeasurementScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();
  const route = useRoute<RouteProp<TreatmentStackParamList, typeof Routes.Treatment.SelectMeasurement>>();
  const patientId = route.params?.patientId;
  const [query, setQuery] = useState("");

  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({ tabBarStyle: { display: "none" } });
    return () => {
      parent?.setOptions?.({ tabBarStyle: undefined });
    };
  }, [navigation]);

  const customMeasurements = useCustomMeasurementStore(
    (state) => state.customMeasurements,
  );
  const hydrate = useCustomMeasurementStore((state) => state.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // Fetch the authoritative catalog once; search does not issue extra requests.
  const { data = [], isLoading, isError } = useMeasurementCatalog("");

  // Only show measurements that support reminders (filter out uncreatable items)
  const availableCatalogItems = useMemo(
    () => data.filter((item) => item.supports_reminder),
    [data],
  );

  const entries = useMemo(() => {
    const catalogEntries = availableCatalogItems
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
        isCustom: false,
      }));

    const customEntries = customMeasurements
      .filter((item) => catalogMatches(query, item.displayName))
      .map((item) => ({
        id: item.id,
        name: item.displayName,
        subtitle: "شاخص سفارشی",
        icon: "HeartPulse" as const,
        isCustom: true,
      }));

    // Local custom measurements appear alongside catalog items
    return [...customEntries, ...catalogEntries];
  }, [availableCatalogItems, customMeasurements, query]);

  const handleCustom = () => {
    const name = query.trim();
    navigation.navigate(Routes.Treatment.MeasurementRecipient, {
      flow: "measurement",
      patientId,
      measurementDetails: {
        displayName: name,
        unitCode: "%",
        allowedUnitCodes: COMPREHENSIVE_MEASUREMENT_UNITS.map((u) => u.code),
        valueType: "single",
        isCustom: true,
        needsConfiguration: true,
      },
    } as any);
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
      hideSubtitles={true}
      hideIcons={true}
      onSelect={(id) => {
        // Check if selected item is a local custom measurement
        const customItem = customMeasurements.find((item) => item.id === id);
        if (customItem) {
          navigation.navigate(Routes.Treatment.MeasurementRecipient, {
            flow: "measurement",
            patientId,
            measurementDetails: {
              displayName: customItem.displayName,
              unitCode: customItem.unitCode,
              allowedUnitCodes:
                customItem.allowedUnitCodes ||
                COMPREHENSIVE_MEASUREMENT_UNITS.map((u) => u.code),
              valueType: customItem.valueType || "single",
              isCustom: true,
              needsConfiguration: false,
            },
          } as any);
          return;
        }

        // Otherwise handle standard catalog item
        const item = availableCatalogItems.find((def) => def.id === id);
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

        navigation.navigate(Routes.Treatment.MeasurementRecipient, {
          flow: "measurement",
          patientId,
          measurementDetails: {
            definitionId: item.id,
            displayName: item.display_name,
            valueType: item.value_type,
            unitCode: item.default_unit_code,
            allowedUnitCodes: item.allowed_unit_codes,
            supportsGoal: false,
            isCustom: false,
            needsConfiguration: false,
          },
        } as any);
      }}
    />
  );
}
