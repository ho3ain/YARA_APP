import { SearchField } from "@/src/components/ui/SearchField";
import { Spinner } from "@/src/components/ui/Spinner";
import type { AppTheme } from "@/src/theme/types";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  StyleSheet,
  View,
} from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { CreateCustomMedicationCard } from "../components/CreateCustomMedicationCard";
import { MedicationSearchItem } from "../components/MedicationSearchItem";
import { useMedicationCatalog } from "../hooks/useMedications";
import type { CatalogMedication } from "@/src/lib/api/endpoints/medication";

type SelectMedicationNavigationProp =
  NativeStackNavigationProp<TreatmentStackParamList>;

// Debounce hook
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);
  return debouncedValue;
}

export function SelectMedicationScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<SelectMedicationNavigationProp>();
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 400);

  const { data, isLoading, isError } = useMedicationCatalog(debouncedSearchQuery);
  const medications = data?.items || [];

  const handleSelectMedication = useCallback(
    (medication: CatalogMedication) => {
      navigation.navigate(Routes.Treatment.MedicationRecipient, {
        medicationId: medication.medication_id,
        medicationName: medication.name,
        isCustom: false,
      });
    },
    [navigation]
  );

  const handleSelectCustomMedication = useCallback(() => {
    if (!searchQuery.trim()) return;
    navigation.navigate(Routes.Treatment.MedicationRecipient, {
      medicationId: undefined, // undefined implies custom
      medicationName: searchQuery.trim(),
      isCustom: true,
    });
  }, [navigation, searchQuery]);

  // P5-34 — stable renderItem: with the memoized row above, keeping this
  // identity means rows re-render only when their real inputs change.
  const renderMedicationItem = useCallback(
    ({ item }: { item: CatalogMedication }) => (
      <MedicationSearchItem
        item={item}
        searchQuery={debouncedSearchQuery}
        onPress={handleSelectMedication}
      />
    ),
    [debouncedSearchQuery, handleSelectMedication],
  );

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <View style={styles.header}>
        <SearchField
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="نام دارو را جستجو کنید..."
          onCancel={navigation.goBack}
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>

      {debouncedSearchQuery.length > 0 ? (
        <View style={styles.content}>
          {isLoading && (
            <View style={styles.centerContainer}>
              <Spinner size="large"/>
            </View>
          )}

          {!isLoading && isError && (
            <View style={styles.centerContainer}>
              <AppText color="error">خطایی در جستجو رخ داد.</AppText>
              {/* A catalog/network failure must not remove the established
                  manual-entry path for the name the user already typed. */}
              <CreateCustomMedicationCard
                searchQuery={searchQuery}
                onPress={handleSelectCustomMedication}
              />
            </View>
          )}

          {!isLoading && !isError && (
            <FlatList
              data={medications}
              keyExtractor={(item) => item.medication_id}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              renderItem={renderMedicationItem}
              ListFooterComponent={
                <View style={styles.listFooter}>
                  <CreateCustomMedicationCard
                    searchQuery={searchQuery}
                    onPress={handleSelectCustomMedication}
                  />
                  <Spacer size={32} />
                </View>
              }
            />
          )}
        </View>
      ) : (
        <View style={styles.emptyContainer}>
          <AppIcon
            name="Search"
            size={48}
            color={theme.colors.text.tertiary}
            style={styles.emptyIcon}
          />
          <AppText
            variant="bodyLg"
            weight="medium"
            color="secondary"
            align="center"
          >
            برای یافتن دارو شروع به تایپ کنید
          </AppText>
          <Spacer size={8} />
          <AppText variant="bodySm" color="tertiary" align="center">
            می‌توانید نام فارسی یا انگلیسی دارو را جستجو کنید
          </AppText>
        </View>
      )}
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
    },
    searchContainer: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      height: 48,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
    },
    searchInput: {
      flex: 1,
      height: "100%",
      fontSize: theme.typography.body.md.fontSize,
      marginEnd: theme.spacing.sm,
      textAlign: "right",
    },


    content: {
      flex: 1,
    },
    centerContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    listFooter: {
      paddingBottom: theme.spacing.xxl,
    },
    emptyContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.xxxl,
    },
    emptyIcon: {
      marginBottom: theme.spacing.lg,
      opacity: 0.5,
    },
  });
