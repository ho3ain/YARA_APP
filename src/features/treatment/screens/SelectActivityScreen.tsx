import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { Routes } from "@/src/navigation";

import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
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
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useActivityTemplates } from "../hooks/useActivities";
import type { ActivityTemplate } from "@/src/lib/api/endpoints/activity";

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

export function SelectActivityScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();

  const [isFocused, setIsFocused] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 400);

  const { data: templates = [], isLoading, isError } = useActivityTemplates(debouncedSearchQuery);

  const handleSelect = useCallback(
    (template: ActivityTemplate) => {
      navigation.navigate(Routes.Treatment.ActivityRecipient, {
        activityDetails: {
          templateId: template.id,
          displayName: template.name,
          metricType: template.metric_type,
          unitCode: template.default_unit,
        }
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
              borderColor: isFocused ? theme.colors.primary : theme.colors.border.secondary,
              borderWidth: 1,
            },
          ]}
        >
          <Ionicons name="search-outline" size={20} color={isFocused ? theme.colors.primary : theme.colors.text.tertiary} />
          <TextInput
            style={[styles.searchInput, { color: theme.colors.text.primary, fontFamily: theme.typography.fontFamily.persian }]}
            placeholder="جستجوی فعالیت..."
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
            data={templates}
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
                <AppText variant="bodyMd" weight="medium">{item.name}</AppText>
                {item.category && (
                  <AppText variant="captionMd" color="tertiary" numberOfLines={1}>{item.category}</AppText>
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
