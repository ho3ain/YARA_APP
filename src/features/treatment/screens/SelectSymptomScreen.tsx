import { SearchField } from "@/src/components/ui/SearchField";
import { Spinner } from "@/src/components/ui/Spinner";
import type { AppTheme } from "@/src/theme/types";
import { Screen } from "@/src/components/layout/Screen";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { Routes } from "@/src/navigation";

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import React, { useCallback, useEffect, useState, useLayoutEffect } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useSymptomCatalog } from "../hooks/useSymptoms";
import type { Symptom } from "@/src/lib/api/endpoints/symptom";

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

export function SelectSymptomScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();
  const route = useRoute<RouteProp<TreatmentStackParamList, typeof Routes.Treatment.SelectSymptom>>();
  const patientId = route.params?.patientId;

  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({ tabBarStyle: { display: "none" } });
    return () => {
      parent?.setOptions?.({ tabBarStyle: undefined });
    };
  }, [navigation]);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 400);

  const { data: symptoms = [], isLoading, isError } = useSymptomCatalog({
    q: debouncedSearchQuery || undefined,
  });

  const handleSelect = useCallback(
    (symptom: Symptom) => {
      navigation.navigate(Routes.Treatment.SymptomRecipient, {
        patientId,
        symptomDetails: {
          symptomId: symptom.id,
          displayName: symptom.name,
        }
      });
    },
    [navigation, patientId]
  );

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <View style={styles.header}>
        <SearchField
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="جستجوی علائم یا حال روحی..."
          onCancel={navigation.goBack}
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>

      <View style={styles.content}>
        {isLoading && (
          <View style={styles.centerContainer}>
            <Spinner size="large"/>
          </View>
        )}
        {!isLoading && isError && (
          <View style={styles.centerContainer}>
            <AppText color="error">خطایی رخ داد.</AppText>
          </View>
        )}
        {!isLoading && !isError && (
          <FlatList
            data={symptoms}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            renderItem={({ item }) => (
              <Pressable
                onPress={() => handleSelect(item)}
                style={({ pressed }) => [
                  styles.resultItem,
                  {
                    backgroundColor: pressed ? theme.colors.background.secondary : theme.colors.background.primary,
                    borderBottomColor: theme.colors.border.secondary,
                  },
                ]}
              >
                <AppText variant="bodyMd" weight="medium">{item.name}</AppText>
                {item.category && (
                  <AppText variant="captionMd" color="tertiary" numberOfLines={1}>{item.category.name}</AppText>
                )}
              </Pressable>
            )}
            ListEmptyComponent={
              <View style={styles.centerContainer}>
                <AppText color="secondary">موردی یافت نشد.</AppText>
              </View>
            }
          />
        )}
      </View>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: { flexDirection: "row-reverse", alignItems: "center", paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.md },
    content: { flex: 1 },
    centerContainer: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: theme.spacing.xxxl },
    resultItem: { paddingVertical: theme.spacing.lg, paddingHorizontal: theme.spacing.xl, borderBottomWidth: StyleSheet.hairlineWidth, alignItems: "flex-end" },
  });
