import { SearchField } from "@/src/components/ui/SearchField";
import { Spinner } from "@/src/components/ui/Spinner";
import type { AppTheme } from "@/src/theme/types";
import { Screen } from "@/src/components/layout/Screen";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useMeasurementCatalog } from "../hooks/useMeasurements";
import type { MeasurementDefinition } from "@/src/lib/api/endpoints/measurement";

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

export function SelectMeasurementScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 400);

  const { data: measurements = [], isLoading, isError } = useMeasurementCatalog(debouncedSearchQuery);
  // This selection flow always submits reminder_enabled=true. Definitions
  // whose catalog contract disables reminders belong to non-reminder entry
  // points, not to a wizard that would only fail at final submission.
  const reminderMeasurements = measurements.filter(
    (measurement) => measurement.supports_reminder,
  );

  const handleSelect = useCallback(
    (measurement: MeasurementDefinition) => {
      navigation.navigate(Routes.Treatment.MeasurementConfiguration, {
        definitionId: measurement.id,
        displayName: measurement.display_name,
        valueType: measurement.value_type,
        defaultUnitCode: measurement.default_unit_code,
        allowedUnitCodes: measurement.allowed_unit_codes,
        supportsGoal: measurement.supports_goal,
      });
    },
    [navigation]
  );

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <View style={styles.header}>
        <SearchField
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="جستجوی شاخص سلامت..."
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
            data={reminderMeasurements}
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
                <AppText variant="bodyMd" weight="medium">{item.display_name}</AppText>
                {item.description && (
                  <AppText variant="captionMd" color="tertiary" numberOfLines={1}>{item.description}</AppText>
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
