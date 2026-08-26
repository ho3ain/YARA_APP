import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState, useMemo } from "react";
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
  const navigation = useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();

  const [isFocused, setIsFocused] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 400);

  const { data: measurements = [], isLoading, isError } = useMeasurementCatalog(debouncedSearchQuery);

  const handleSelect = useCallback(
    (measurement: MeasurementDefinition) => {
      navigation.navigate("Treatment.MeasurementConfiguration" as any, {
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
            color={isFocused ? theme.colors.primary : theme.colors.text.tertiary}
          />
          <TextInput
            style={[
              styles.searchInput,
              { color: theme.colors.text.primary, fontFamily: theme.typography.fontFamily.persian },
            ]}
            placeholder="جستجوی شاخص سلامت..."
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
            <Pressable onPress={() => setSearchQuery("")} style={styles.clearButton}>
              <Ionicons name="close-circle" size={18} color={theme.colors.text.tertiary} />
            </Pressable>
          )}
        </View>

        <Pressable onPress={() => navigation.goBack()} style={styles.cancelButton}>
          <AppText variant="bodyMd" color="primary">انصراف</AppText>
        </Pressable>
      </View>

      <View style={styles.content}>
        {isLoading && (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        )}
        {!isLoading && isError && (
          <View style={styles.centerContainer}>
            <AppText color="error">خطایی رخ داد.</AppText>
          </View>
        )}
        {!isLoading && !isError && (
          <FlatList
            data={measurements}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            onScroll={() => Keyboard.dismiss()}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row-reverse", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12 },
  searchContainer: { flex: 1, flexDirection: "row-reverse", alignItems: "center", height: 48, borderRadius: 12, paddingHorizontal: 12 },
  searchInput: { flex: 1, height: "100%", fontSize: 16, marginRight: 8, textAlign: "right" },
  clearButton: { padding: 4 },
  cancelButton: { marginRight: 16, padding: 8 },
  content: { flex: 1 },
  centerContainer: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 32 },
  resultItem: { paddingVertical: 16, paddingHorizontal: 20, borderBottomWidth: StyleSheet.hairlineWidth, alignItems: "flex-end" },
});
