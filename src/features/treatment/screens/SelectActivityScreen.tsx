import React, { useLayoutEffect, useMemo, useState } from "react";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { Routes } from "@/src/navigation/routes";
import { CatalogSearchScreen } from "../components/CatalogSearchScreen";
import { useActivityTemplates } from "../hooks/useActivities";
import {
  activityCategoryIcon,
  catalogMatches,
} from "../utils/catalogSearchPresentation";

export function SelectActivityScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();
  const route = useRoute<RouteProp<TreatmentStackParamList, typeof Routes.Treatment.SelectActivity>>();
  const patientId = route.params?.patientId;
  const [query, setQuery] = useState("");
  const { data = [], isLoading, isError } = useActivityTemplates();

  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({ tabBarStyle: { display: "none" } });
    return () => {
      parent?.setOptions?.({ tabBarStyle: undefined });
    };
  }, [navigation]);

  const entries = useMemo(
    () =>
      data
        .filter((item) =>
          catalogMatches(query, item.name, item.category, item.key),
        )
        .map((item) => ({
          id: item.id,
          name: item.name,
          subtitle: item.category,
          icon: activityCategoryIcon(item.category),
        })),
    [data, query],
  );

  const handleCustom = () => {
    const name = query.trim();
    navigation.navigate(Routes.Treatment.ActivityRecipient, {
      patientId,
      activityDetails: {
        customName: name || "فعالیت دلخواه",
        displayName: name || "فعالیت دلخواه",
        metricType: "completion",
        unitCode: null,
      },
    });
  };

  return (
    <CatalogSearchScreen
      title="انتخاب فعالیت"
      placeholder="نام فعالیت را جست‌وجو کنید"
      query={query}
      onQuery={setQuery}
      onBack={() => navigation.goBack()}
      entries={entries}
      isLoading={isLoading}
      isError={isError}
      topCustomLabel="افزودن فعالیت با نام دلخواه"
      onCustom={handleCustom}
      hideSubtitles={true}
      hideIcons={true}
      onSelect={(id) => {
        const item = data.find((template) => template.id === id);
        if (!item) return;
        navigation.navigate(Routes.Treatment.ActivityRecipient, {
          patientId,
          activityDetails: {
            templateId: item.id,
            displayName: item.name,
            metricType: item.metric_type,
            unitCode: item.default_unit,
          },
        });
      }}
    />
  );
}
