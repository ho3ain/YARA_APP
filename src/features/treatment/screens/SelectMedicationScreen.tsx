import React, { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { SearchField } from "@/src/components/ui/SearchField";
import { Spinner } from "@/src/components/ui/Spinner";
import type { CatalogMedication } from "@/src/lib/api/endpoints/medication";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { CreateCustomMedicationCard } from "../components/CreateCustomMedicationCard";
import { MedicationSearchItem } from "../components/MedicationSearchItem";
import { useMedicationCatalog } from "../hooks/useMedications";

type Nav = NativeStackNavigationProp<TreatmentStackParamList>;
function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function SelectMedicationScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<Nav>();
  const [searchQuery, setSearchQuery] = useState("");
  const query = searchQuery.trim();
  const debounced = useDebounce(query, 400);
  const { data, isLoading, isError } = useMedicationCatalog(debounced);
  const medications = data?.items ?? [];
  const waiting = Boolean(query) && (query !== debounced || isLoading);
  const select = useCallback((medication: CatalogMedication) => {
    navigation.navigate(Routes.Treatment.MedicationRecipient, {
      medicationId: medication.medication_id, medicationName: medication.name, isCustom: false,
    });
  }, [navigation]);
  const createCustom = useCallback(() => {
    if (!query) return;
    navigation.navigate(Routes.Treatment.MedicationRecipient, {
      medicationId: undefined, medicationName: query, isCustom: true,
    });
  }, [navigation, query]);
  const renderItem = useCallback(({ item, index }: { item: CatalogMedication; index: number }) => (
    <MedicationSearchItem item={item} searchQuery={debounced} alternate={index % 2 === 1} onPress={select} />
  ), [debounced, select]);

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="بازگشت" style={styles.back}>
          <AppIcon name="ChevronLeft" size={theme.icons.md} color={theme.colors.text.primary} />
        </Pressable>
        <AppText variant="headingSm" align="center" style={styles.title}>انتخاب دارو</AppText>
        <View style={styles.back} />
      </View>
      <View style={styles.search}>
        <SearchField value={searchQuery} onChangeText={setSearchQuery} placeholder="نام دارو را جست‌وجو کنید"
          inputSize="sm" autoFocus autoCorrect={false} returnKeyType="search" />
      </View>
      {!query ? (
        <View style={styles.center}>
          <AppIcon name="Search" size={theme.icons.xl} color={theme.colors.text.tertiary} />
          <AppText variant="bodySm" color="secondary" align="center">برای یافتن دارو شروع به تایپ کنید</AppText>
        </View>
      ) : waiting ? (
        <View style={styles.center}><Spinner size="large" /></View>
      ) : isError ? (
        <View style={styles.center}>
          <AppText variant="bodySm" color="error" align="center">خطایی در جست‌وجو رخ داد. اتصال خود را بررسی کنید.</AppText>
          <CreateCustomMedicationCard searchQuery={query} onPress={createCustom} />
        </View>
      ) : medications.length === 0 ? (
        <View style={styles.center}>
          {/* Reserved space for a future approved illustration; no fabricated asset. */}
          <View testID="medication-empty-illustration-slot" style={styles.illustrationSlot} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
          <AppText variant="bodyMd" weight="medium" align="center">{`«${debounced}» پیدا نشد`}</AppText>
          <CreateCustomMedicationCard standalone searchQuery={query} onPress={createCustom} />
        </View>
      ) : (
        <FlatList data={medications} keyExtractor={(item) => item.medication_id}
          contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          renderItem={renderItem}
          ListHeaderComponent={<CreateCustomMedicationCard searchQuery={query} onPress={createCustom} />} />
      )}
    </Screen>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    header: { flexDirection: "row", alignItems: "center", paddingHorizontal: theme.spacing.md, minHeight: theme.layout.header.height },
    back: { width: theme.accessibility.touchTarget, minHeight: theme.accessibility.touchTarget, alignItems: "center", justifyContent: "center" },
    title: { flex: 1 },
    search: { paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.sm },
    center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: theme.spacing.xl, gap: theme.spacing.md },
    illustrationSlot: { width: 120, height: 120, borderRadius: theme.radius.xl, backgroundColor: theme.colors.background.secondary },
    list: { paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing["6xl"] },
  });
}
