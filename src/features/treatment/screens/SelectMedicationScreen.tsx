import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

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
  const navigation = useNavigation<SelectMedicationNavigationProp>();

  const [isFocused, setIsFocused] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 400);

  const { data, isLoading, isError } = useMedicationCatalog(debouncedSearchQuery);
  const medications = data?.data || [];

  const handleSelectMedication = useCallback(
    (medication: CatalogMedication) => {
      navigation.navigate(Routes.Treatment.MedicationRecipient, {
        medicationId: medication.medication_id,
        medicationName: medication.name,
      });
    },
    [navigation]
  );

  const handleSelectCustomMedication = useCallback(() => {
    if (!searchQuery.trim()) return;
    navigation.navigate(Routes.Treatment.MedicationRecipient, {
      medicationId: undefined, // undefined implies custom
      medicationName: searchQuery.trim(),
    });
  }, [navigation, searchQuery]);

  return (
    <SafeAreaView
      style={[
        styles.container,
        { backgroundColor: theme.colors.background.primary },
      ]}
      edges={["top"]}
    >
      <View style={styles.header}>
        <View
          style={[
            styles.searchContainer,
            {
              backgroundColor: theme.colors.background.secondary,
              borderColor: isFocused
                ? theme.colors.primary
                : theme.colors.border.secondary,
              borderWidth: 1,
            },
          ]}
        >
          <Ionicons
            name="search-outline"
            size={20}
            color={
              isFocused ? theme.colors.primary : theme.colors.text.tertiary
            }
          />
          <TextInput
            style={[
              styles.searchInput,
              {
                color: theme.colors.text.primary,
                fontFamily: theme.typography.fontFamily.persian,
              },
            ]}
            placeholder="نام دارو را جستجو کنید..."
            placeholderTextColor={theme.colors.text.tertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <Pressable
              onPress={() => setSearchQuery("")}
              style={styles.clearButton}
            >
              <Ionicons
                name="close-circle"
                size={18}
                color={theme.colors.text.tertiary}
              />
            </Pressable>
          )}
        </View>

        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.cancelButton}
        >
          <AppText variant="bodyMd" color="primary">
            انصراف
          </AppText>
        </Pressable>
      </View>

      {debouncedSearchQuery.length > 0 ? (
        <View style={styles.content}>
          {isLoading && (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
          )}

          {!isLoading && isError && (
            <View style={styles.centerContainer}>
              <AppText color="error">خطایی در جستجو رخ داد.</AppText>
            </View>
          )}

          {!isLoading && !isError && (
            <FlatList
              data={medications}
              keyExtractor={(item) => item.medication_id}
              keyboardShouldPersistTaps="handled"
              onScroll={() => Keyboard.dismiss()}
              renderItem={({ item }) => (
                <MedicationSearchItem
                  item={item}
                  searchQuery={debouncedSearchQuery}
                  onPress={handleSelectMedication}
                />
              )}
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
          <Ionicons
            name="search-outline"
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchContainer: {
    flex: 1,
    flexDirection: "row-reverse",
    alignItems: "center",
    height: 48,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    height: "100%",
    fontSize: 16,
    marginRight: 8,
    textAlign: "right",
  },
  clearButton: {
    padding: 4,
  },
  cancelButton: {
    marginRight: 16,
    padding: 8,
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
    paddingBottom: 24,
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  emptyIcon: {
    marginBottom: 16,
    opacity: 0.5,
  },
});
